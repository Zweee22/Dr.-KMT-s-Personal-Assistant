import { resolveCompanionAccess } from '@/lib/companion-authorization';
import { createPrivilegedSupabaseClient } from '@/lib/supabase/admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { groupMedicationVersions, validateMedicationInput } from '@/lib/medication-schedules';
const fields = 'schedule_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from,effective_until';
function json(body: object, status = 200) { return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }); }
type Context = { params: Promise<{ profileId: string }> };
export async function GET(_request: Request, context: Context) {
  const { profileId } = await context.params;
  const access = await resolveCompanionAccess(profileId);
  if (!access.ok) return json({ error: 'Could not access medications.' }, access.status);
  if (access.mode !== 'caregiver') return json({ error: 'Caregiver access required.' }, 403);
  try {
    const result = await access.supabase.from('medication_schedule_versions').select(fields).eq('profile_id', access.profile.id);
    if (result.error) throw new Error();
    return json({ timezone: access.profile.timezone, schedules: groupMedicationVersions(result.data ?? []) });
  } catch { return json({ error: 'Could not load medications. Please try again.' }, 503); }
}
export async function POST(request: Request, context: Context) {
  if (!isSameOriginCompanionRequest(request)) return json({ error: 'Could not save medication.' }, 403);
  const { profileId } = await context.params;
  const access = await resolveCompanionAccess(profileId);
  if (!access.ok) return json({ error: 'Could not access medications.' }, access.status);
  if (access.mode !== 'caregiver') return json({ error: 'Caregiver access required.' }, 403);
  let input: Record<string, unknown>;
  try { input = validateMedicationInput(await request.json()); }
  catch { return json({ error: 'Check the medication name, instructions, dose times and weekdays.' }, 400); }
  try {
    const result = await createPrivilegedSupabaseClient().rpc('manage_caregiver_medication', { p_profile_id: access.profile.id, p_actor: access.user.id, p_input: input });
    if (result.error) return json({ error: result.error.code === '40001' ? 'This schedule changed. Reload medications before editing again.' : 'Could not save medication. Please check the details and try again.' }, result.error.code === '40001' ? 409 : result.error.code === '22023' ? 400 : 503);
    return json({ ok: true });
  } catch { return json({ error: 'Could not save medication. Please try again.' }, 503); }
}
