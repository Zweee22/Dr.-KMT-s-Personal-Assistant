import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import * as jsx from 'react/jsx-runtime';
function load(file,deps,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>deps[name],...extra});return exports;}
function launch(access,row={data:{pairing_id:'a'.repeat(43)}}){const calls=[];const page=load('app/companion/page.tsx',{'react/jsx-runtime':jsx,'next/navigation':{redirect:path=>{throw Error('redirect:'+path);}},'@/lib/companion-authorization':{resolveCompanionAccess:async()=>access},'@/lib/supabase/admin':{createPrivilegedSupabaseClient:()=>({from:table=>{calls.push(table);return {select(){return this;},eq(k,v){calls.push([k,v]);return this;},maybeSingle:async()=>row};}})},'@/app/companion-logo':{default:'logo'},'./install-instructions':{default:'instructions'},'./open-pairing-link':{default:'link-form'}});return {page,calls};}
test('mapped parent launch resolves only its verified profile and redirects to existing pairing page',async()=>{
 const f=launch({ok:true,mode:'end-user',profile:{id:'authorized-profile'}});
 await assert.rejects(f.page.default(),new RegExp('redirect:/companion/'+'a'.repeat(43)));
 assert.deepEqual(f.calls,['companion_access_codes',['profile_id','authorized-profile']]);
});
test('unsigned, caregiver, unmapped, revoked and failed lookup never disclose profile or navigate to caregiver login',async()=>{
 for(const [access,row]of [[{ok:false},undefined],[{ok:true,mode:'caregiver',profile:{id:'private',name:'private-name'}},undefined],[{ok:true,mode:'end-user',profile:{id:'private',name:'private-name'}},{data:null}],[{ok:true,mode:'end-user',profile:{id:'private',name:'private-name'}},{error:{message:'private-error'},data:null}]]){
  const f=launch(access,row),tree=await f.page.default(),text=JSON.stringify(tree);assert.ok(!text.includes('private'));assert.ok(!text.includes('/dashboard'));assert.ok(!text.includes('auth_user'));if(!access.ok||access.mode==='caregiver')assert.equal(f.calls.length,0);
 }
});
test('icons have exact dimensions, opaque cream backgrounds and forest-green artwork',async()=>{
 for(const size of [180,192,512]){const path=`public/companion/icon-${size}.png`,metadata=await sharp(path).metadata();assert.equal(metadata.width,size);assert.equal(metadata.height,size);assert.equal(metadata.hasAlpha,false);const {data,info}=await sharp(path).raw().toBuffer({resolveWithObject:true});assert.deepEqual([...data.subarray(0,3)],[247,241,230]);assert.ok(info.channels===3);let green=false;for(let i=0;i<data.length;i+=3){if(data[i]===37&&data[i+1]===75&&data[i+2]===61){green=true;break;}}assert.ok(green);}
});
test('link handoff accepts only same-origin pairing navigation, no automatic pairing',()=>{
 const navigations=[],errors=[];const component=load('app/companion/open-pairing-link.tsx',{'react/jsx-runtime':jsx,react:{useState:()=>['',value=>errors.push(value)]}},{URL,FormData:class{constructor(form){this.form=form;}get(){return this.form.value;}},window:{location:{origin:'https://app.example',replace:path=>navigations.push(path)}}});
 const form=component.default();for(const value of ['https://evil.example/companion/'+'a'.repeat(43),'https://app.example/dashboard','javascript:alert(1)','https://app.example/companion/'+'a'.repeat(43)+'?pin=1234'])form.props.onSubmit({preventDefault(){},currentTarget:{value}});
 assert.equal(navigations.length,0);assert.equal(errors.length,4);
 form.props.onSubmit({preventDefault(){},currentTarget:{value:'https://app.example/companion/'+'a'.repeat(43)}});assert.deepEqual(navigations,['/companion/'+'a'.repeat(43)]);
});

test('parent manifest includes its stable launch URL and existing pairing routes within standalone scope', async () => {
 const route = load('app/companion/manifest.webmanifest/route.ts', {}, { Response });
 const response = route.GET(), manifest = await response.json();
 assert.equal(response.headers.get('content-type'), 'application/manifest+json');
 assert.equal(manifest.name, 'Care Companion');
 assert.equal(manifest.display, 'standalone');
 assert.equal(manifest.start_url, '/companion');
 assert.equal(manifest.scope, '/companion');
 assert.ok(manifest.start_url.startsWith(manifest.scope));
 assert.ok(('/companion/' + 'a'.repeat(43)).startsWith(manifest.scope));
 assert.ok(!'/dashboard'.startsWith(manifest.scope));
 assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512']);
 assert.equal(manifest.background_color, '#f7f1e6');
 assert.equal(manifest.theme_color, '#254b3d');
 const layout = load('app/companion/layout.tsx', {});
 assert.equal(layout.metadata.manifest, '/companion/manifest.webmanifest');
 assert.equal(layout.metadata.appleWebApp.capable, true);
 assert.equal(layout.metadata.icons.apple[0].url, '/companion/icon-180.png');
 assert.ok(!fs.readFileSync('app/layout.tsx', 'utf8').includes('manifest:'));
});
