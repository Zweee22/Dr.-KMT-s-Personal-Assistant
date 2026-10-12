import 'server-only';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import { createPrivilegedSupabaseClient } from '@/lib/supabase/admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { isUuid, medicationDate, validateMedicationReport, validateTimeReview } from '@/lib/medication-occurrences';
export function medicationJson(body: object, status = 200) { return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }); }
function rpcFailure(error: { code?: string }) {
  const status = error.code === '42501' ? 403 : error.code === '40001' ? 409 : error.code === '22023' ? 400 : error.code === '54000' ? 422 : 503;
  return medicationJson({ error: status === 409 ? 'This record changed. Refresh medications before trying again.' : status === 400 ? 'Check the date or details. This dose may need your family member’s help.' : status === 422 ? 'This request exceeds the medication history limit. Ask your family member for help.' : 'Could not access medications. Please refresh or ask your family member for help.' }, status);
}
export async function readMedicationDay(request: Request, profileId?: string) {
  const access = await resolveCompanionAccess(profileId ?? null);
  if (!access.ok) return medicationJson({ error: 'Please reconnect to Care Companion.' }, access.status);
  if (access.mode !== (profileId === undefined ? 'end-user' : 'caregiver')) return medicationJson({ error: 'Not authorized.' }, 403);
  let date: string | null;
  try { date = medicationDate(new URL(request.url).searchParams.get('date')); }
  catch { return medicationJson({ error: 'Choose a valid date.' }, 400); }
  try {
    const result = await createPrivilegedSupabaseClient().rpc('get_medication_day', { p_profile_id: access.profile.id, p_actor: access.user.id, p_date: date });
    if (result.error) return rpcFailure(result.error);
    if (!result.data || !Array.isArray(result.data.occurrences)) throw new Error();
    return medicationJson(result.data);
  } catch { return medicationJson({ error: 'Could not load medications. Please try again.' }, 503); }
}
export async function submitMedicationReport(request: Request, occurrenceId: string) {
  if (!isSameOriginCompanionRequest(request)) return medicationJson({ error: 'Not authorized.' }, 403);
  const access = await resolveCompanionAccess();
  if (!access.ok) return medicationJson({ error: 'Please reconnect to Care Companion.' }, access.status);
  if (access.mode !== 'end-user') return medicationJson({ error: 'Only the parent can report medications.' }, 403);
  try {
    if (!isUuid(occurrenceId)) throw new Error();
    const input = validateMedicationReport(await request.json());
    try {
      const result = await createPrivilegedSupabaseClient().rpc('acknowledge_medication', { p_occurrence_id: occurrenceId, p_actor: access.user.id, p_request_id: input.requestId, p_expected_revision: input.expectedRevision, p_status: input.status });
      return result.error ? rpcFailure(result.error) : medicationJson(result.data);
    } catch { return medicationJson({ error: 'We could not confirm the report. Refresh medications to check it.' }, 503); }
  } catch { return medicationJson({ error: 'Check your report and try again.' }, 400); }
}
export async function submitMedicationTimeReview(request: Request, profileId: string) {
  if (!isSameOriginCompanionRequest(request)) return medicationJson({ error: 'Not authorized.' }, 403);
  const access = await resolveCompanionAccess(profileId);
  if (!access.ok) return medicationJson({ error: 'Caregiver access required.' }, access.status);
  if (access.mode !== 'caregiver') return medicationJson({ error: 'Caregiver access required.' }, 403);
  try {
    const input = validateTimeReview(await request.json());
    try {
      const result = await createPrivilegedSupabaseClient().rpc('review_medication_time', { p_profile_id: access.profile.id, p_actor: access.user.id, p_occurrence_id: input.occurrenceId, p_request_id: input.requestId, p_decision: input.decision, p_time: input.time });
      return result.error ? rpcFailure(result.error) : medicationJson({ ok: true });
    } catch { return medicationJson({ error: 'Could not confirm the time review. Refresh before trying again.' }, 503); }
  } catch { return medicationJson({ error: 'Choose a valid time or skip this occurrence.' }, 400); }
}
