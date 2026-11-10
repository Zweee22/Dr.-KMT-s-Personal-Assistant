import { resolveExploreAdmin } from '@/lib/explore-admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { caregiverActions, caregiverStatuses, projectManagedCaregiver, validCaregiverName } from '@/lib/administration-users';
import { createClient } from '@supabase/supabase-js';
const json=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
 const admin=await resolveExploreAdmin();if(!admin)return json({error:'Administrator access required.'},403);
 const query=new URL(request.url).searchParams,page=query.get('page')??'0',status=query.get('status')??'all';
 if(!/^\d{1,6}$/.test(page)||(status!=='all'&&!caregiverStatuses.includes(status as typeof caregiverStatuses[number])))return json({error:'Choose a valid page and status.'},400);
 try{const result=await admin.supabase.rpc('admin_list_caregivers',{p_page:Number(page),p_status:status});
 if(result.error)return json({error:'User management is unavailable. Its approved database setup may still be pending.'},503);
 const rows=result.data??[];return json({users:rows.slice(0,20).map(projectManagedCaregiver),hasMore:rows.length>20});}catch{return json({error:'Unable to load accounts. Please try again.'},503);}
}
export async function POST(request:Request){
 if(!isSameOriginCompanionRequest(request))return json({error:'Invalid request origin.'},403);
 const admin=await resolveExploreAdmin();if(!admin)return json({error:'Administrator access required.'},403);
 try{
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Use a JSON request.'},400);
  const reader=request.body?.getReader();if(!reader)return json({error:'Invalid request.'},400);let size=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return json({error:'Request too large.'},413);}chunks.push(value);}}finally{reader.releaseLock();}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!body||!caregiverActions.includes(body.action)||typeof body.userId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(body.userId)||!Number.isSafeInteger(body.revision)||body.revision<1||(body.action==='rename'&&!validCaregiverName(body.name)))return json({error:'Check the account, action and display name.'},400);
  if(body.action==='reset-password'){
   const configured=process.env.ADMIN_PASSWORD_RESET_ORIGIN;if(!configured)return json({error:'Password recovery address has not been configured.'},503);
   const origin=new URL(configured);if(origin.origin!==configured||!(origin.protocol==='https:'||(process.env.NODE_ENV==='development'&&origin.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(origin.hostname))))return json({error:'Password recovery address is invalid.'},503);
   const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return json({error:'Password recovery unavailable.'},503);
   const claim=await admin.supabase.rpc('admin_request_caregiver_reset',{p_user_id:body.userId,p_revision:body.revision});
   if(claim.error||typeof claim.data!=='string'||!claim.data.trim()||claim.data.length>254)return json({error:'The account changed or a reset was requested recently. Refresh and wait before trying again.'},409);
   // Supabase delivers recovery mail. An isolated implicit-flow public client
   // avoids creating a PKCE verifier in the ADMIN's browser for another person.

   const recovery=createClient(url,key,{auth:{flowType:'implicit',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   const sent=await recovery.auth.resetPasswordForEmail(claim.data,{redirectTo:`${configured}/auth/reset-password`});
   return sent.error?json({error:'Recovery email could not be requested. Refresh and wait before retrying.'},503):json({message:'Password recovery requested. The account owner must use the private email link.'});
  }
  const result=await admin.supabase.rpc('admin_manage_caregiver',{p_user_id:body.userId,p_action:body.action,p_revision:body.revision,p_name:body.action==='rename'?body.name.trim():null});
  if(result.error||result.data!==true)return json({error:result.error?.code==='40001'?'This account changed. Refresh before trying again.':'This action is not allowed for this account.'},result.error?.code==='40001'?409:400);
  return json({message:'Account updated.'});
 }catch{return json({error:'Unable to update the account. Check the request and try again.'},400);}
}
