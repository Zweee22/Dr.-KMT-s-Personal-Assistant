// Manual acceptance only. Never imported by the test suite/build.
// Requires explicit target/write confirmation; uses real USER JWTs, no service key.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const env=process.env;
const phase1=env.CMS_ACCEPTANCE_PHASE1==='YES';
if(phase1&&env.CMS_ACCEPTANCE_DISPOSABLE_TARGET!=='YES')throw Error('Phase 1 acceptance requires a disposable non-production target.');

if(env.CMS_ACCEPTANCE_TARGET_CONFIRMED!=='YES'||env.CMS_ACCEPTANCE_ALLOW_WRITES!=='YES')throw Error('Confirm the target, recovery point and retained test-edition writes first. See docs/Explore_CMS_Acceptance.md.');
const url=env.CMS_ACCEPTANCE_SUPABASE_URL;
if(!url||url!==env.NEXT_PUBLIC_SUPABASE_URL)throw Error('Explicit target must equal the application Supabase URL.');
const publicKey=env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const tokens={admin:env.CMS_ACCEPTANCE_ADMIN_JWT,caregiver:env.CMS_ACCEPTANCE_CAREGIVER_JWT,learner:env.CMS_ACCEPTANCE_LEARNER_JWT};
if(!publicKey||Object.values(tokens).some(t=>!t))throw Error('Supply the public project key and three private user JWTs.');
const run=env.CMS_ACCEPTANCE_RUN_ID;
if(!run||!/^[a-z0-9-]{1,25}$/.test(run))throw Error('Set a fresh short lowercase run ID. Reuse is refused.');
async function call(role,path,method='GET',body){
 const response=await fetch(`${url}/${path}`,{method,headers:{apikey:publicKey,Authorization:`Bearer ${tokens[role]}`,'Content-Type':'application/json',Prefer:'return=representation'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{data=null;}
 return {ok:response.ok,status:response.status,data};
}
async function must(role,path,method,body){const r=await call(role,path,method,body);assert.ok(r.ok,`${role} ${method??'GET'} ${path.split('?')[0]} failed (HTTP ${r.status}; ${r.data?.code??'no code'}). No credentials/body logged.`);return r.data;}
async function denied(role,path,method,body){const r=await call(role,path,method,body);assert.ok(!r.ok&&[401,403,400].includes(r.status),`Expected denial for ${role}; HTTP ${r.status}`);assert.ok(['42501','P0001','22023'].includes(r.data?.code),`Unexpected rejection code ${r.data?.code??'none'} (not accepted as authorization proof).`);}
const users={};
for(const role of Object.keys(tokens)){const user=await must(role,'auth/v1/user');assert.equal(user.is_anonymous,role==='learner');users[role]=user.id;const allowed=await must(role,'rest/v1/rpc/is_explore_admin','POST',{});assert.equal(allowed,role==='admin');}
assert.equal(new Set(Object.values(users)).size,3,'Use three distinct existing accounts.');
const idA=`cms-acceptance-${run}-a`,idB=`cms-acceptance-${run}-b`;
for(const id of [idA,idB]){const found=await must('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${id}&select=lesson_id`);assert.equal(found.length,0,'Fresh run ID required.');const editions=await must('admin',`rest/v1/explore_lesson_editions?lesson_id=eq.${id}&select=version`);assert.equal(editions.length,0,'Fresh run ID required.');}
const guide=JSON.parse(fs.readFileSync(new URL('../content/explore/google-translate-text.en.v2.json',import.meta.url),'utf8'));
const alias=`CMS acceptance ${run} shared request`;
const content=id=>({id,topic:'google-translate',language:'en',aliases:[alias],reviewDue:new Date(Date.now()+30*86400000).toISOString().slice(0,10),guide:structuredClone(guide)});
const draft=(id,c)=>({lesson_id:id,language:'en',content:c,revision:999,updated_by:users.caregiver});
for(const role of ['caregiver','learner']){
 // The existing admin UUID ensures even a broken grant cannot add a new role.
 await denied(role,'rest/v1/explore_admins','POST',{auth_user_id:users.admin});
 await denied(role,'rest/v1/explore_lesson_drafts','POST',draft(idA,content(idA)));
 await denied(role,'rest/v1/rpc/publish_explore_lesson','POST',{p_id:idA,p_language:'en',p_revision:1});
}
let c=content(idA);
let [row]=await must('admin','rest/v1/explore_lesson_drafts','POST',draft(idA,c));assert.equal(row.updated_by,users.admin);let revision=row.revision;
async function update(id,next,expected=revision){const rows=await must('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${id}&language=eq.en&revision=eq.${expected}`,'PATCH',{content:next,revision:1});assert.equal(rows.length,1);return rows[0].revision;}
const publish=(id,rev)=>call('admin','rest/v1/rpc/publish_explore_lesson','POST',{p_id:id,p_language:'en',p_revision:rev});
assert.ok(!(await publish(idA,null)).ok,'NULL revision must fail.');
const malformed=[
 x=>delete x.reviewDue,
 x=>x.aliases={},
 x=>x.reviewDue='2027-02-31',
 x=>x.guide.steps.slice(0,5).forEach((step,i)=>step.sourceIds=[`cms-source-${i}`]),
 x=>x.guide.title='',
 x=>x.guide.steps=[],
 x=>delete x.guide.steps[0].checkpoint.noInstruction,
 x=>x.guide.steps[0].checkpoint.completion=true,
 x=>x.guide.steps[0].instruction=42,
 x=>x.guide.steps[0].visualId='https://untrusted.invalid/image.png',
];
for(const mutate of malformed){const bad=structuredClone(c);mutate(bad);revision=await update(idA,bad);assert.ok(!(await publish(idA,revision)).ok,'Malformed direct-RPC publication must fail.');}
revision=await update(idA,c);const old=revision;
const results=await Promise.all([call('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${idA}&revision=eq.${old}`,'PATCH',{content:c}),call('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${idA}&revision=eq.${old}`,'PATCH',{content:c})]);
assert.equal(results.reduce((n,r)=>n+(r.data?.length??0),0),1,'Only one same-revision update may win.');
[row]=await must('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${idA}&select=revision`);revision=row.revision;
assert.ok(!(await publish(idA,old)).ok,'Stale revision must fail.');
const parallel=await Promise.all([publish(idA,revision),publish(idA,revision)]);assert.equal(parallel.filter(r=>r.ok).length,1,'Concurrent identical publishing has one winner.');const first=parallel.find(r=>r.ok);assert.equal(first.data,1,'New IDs start at v1.');
assert.ok(!(await publish(idA,revision)).ok,'Identical republish must fail.');
for(const role of ['admin','caregiver','learner']){
 const visible=await must(role,`rest/v1/explore_lesson_editions?lesson_id=eq.${idA}&select=version,content`);assert.equal(visible.length,phase1&&role!=='admin'?0:1);
 await denied(role,'rest/v1/explore_lesson_editions','POST',{lesson_id:idA,language:'en',version:999,content:c,published_by:users.admin});
 await denied(role,`rest/v1/explore_lesson_editions?lesson_id=eq.${idA}`,'PATCH',{version:999});
 await denied(role,`rest/v1/explore_lesson_editions?lesson_id=eq.${idA}`,'DELETE');
 if(role!=='admin'){const hidden=await must(role,`rest/v1/explore_lesson_drafts?lesson_id=eq.${idA}&select=content`);assert.equal(hidden.length,0);}
}
if(phase1){
 for(const role of ['caregiver','learner']){
  await denied(role,'rest/v1/explore_saved_guides?select=id,guide');
  await denied(role,'rest/v1/rpc/read_explore_guides','POST',{p_profile_id:'cms-acceptance',p_auth_user_id:users.learner,p_id:null});
 }
}
let b=content(idB);const [brow]=await must('admin','rest/v1/explore_lesson_drafts','POST',draft(idB,b));assert.ok(!(await publish(idB,brow.revision)).ok,'Latest A owns alias.');
c.aliases=[`CMS acceptance ${run} A only`];revision=await update(idA,c);const second=await publish(idA,revision);assert.ok(second.ok);assert.equal(second.data,2);
const freed=await publish(idB,brow.revision);assert.ok(freed.ok,'Historical alias must be released after latest A removes it.');assert.equal(freed.data,1);
c.aliases=[alias];revision=await update(idA,c);assert.ok(!(await publish(idA,revision)).ok,'Latest B owns alias now.');
// Delete/recreate cannot reuse a prior revision; published editions stay intact.
await must('admin',`rest/v1/explore_lesson_drafts?lesson_id=eq.${idA}`,'DELETE');const [recreated]=await must('admin','rest/v1/explore_lesson_drafts','POST',draft(idA,c));assert.ok(recreated.revision>revision);assert.ok(!(await publish(idA,revision)).ok);
console.log('PASS: real-session roles/RLS, direct malformed RPCs, NULL/stale/ABA revisions, concurrent saves, version allocation, immutable editions and latest-alias ownership.');
console.log('Retained immutable fixture IDs:',idA,idB);
console.log('Still perform the documented cookie/API, built-in v3/v4, Storage, Saved Guide and rollback acceptance checks.');
