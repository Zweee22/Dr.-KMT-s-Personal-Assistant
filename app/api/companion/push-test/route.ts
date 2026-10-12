import { resolveCompanionAccess } from '@/lib/companion-authorization';
import { createPrivilegedSupabaseClient } from '@/lib/supabase/admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { exportPushTest, pushTestConfig } from '@/lib/web-push-test.mjs';
export const runtime = 'nodejs';
function json(body: object,status=200) { return Response.json(body,{status,headers:{'Cache-Control':'no-store'}}); }
async function access() {
  const resolved=await resolveCompanionAccess();
  if(!resolved.ok||resolved.mode!=='end-user')return null;
  const row=await createPrivilegedSupabaseClient().from('companion_access_codes').select('profile_id').eq('profile_id',resolved.profile.id).maybeSingle();
  return !row.error&&row.data ? resolved : null;
}
export async function GET() {
  if(process.env.WEB_PUSH_TEST_ENABLED!=='true')return json({enabled:false},404);
  try { if(!await access())return json({error:'Please reconnect as the parent.'},403);const config=pushTestConfig(process.env);return json({publicKey:config.publicKey}); }
  catch { return json({error:'Web Push test configuration is unavailable.'},503); }
}
export async function POST(request: Request) {
  if(process.env.WEB_PUSH_TEST_ENABLED!=='true')return json({error:'Test disabled.'},404);
  if(!isSameOriginCompanionRequest(request))return json({error:'Not authorized.'},403);
  try {
    if(!await access())return json({error:'Please reconnect as the parent.'},403);
    const config=pushTestConfig(process.env);
    const text=await request.text();if(text.length>4096)return json({error:'Invalid subscription.'},400);
    try { return json(exportPushTest(JSON.parse(text),config)); }
    catch { return json({error:'Could not export this subscription. Use the installed iPhone app.'},400); }
  } catch { return json({error:'Could not export the test subscription.'},503); }
}
