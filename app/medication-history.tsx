'use client';
import { Skeleton } from "@/app/ui/states/state-views";
import { useEffect, useRef, useState } from 'react';
import { medicationStatuses, reportTime, type MedicationDay, type MedicationOccurrence, type MedicationStatus } from '@/lib/medication-occurrences';
const touch = 'cc-btn min-h-12 text-base';
async function read(response: Response): Promise<MedicationDay> {
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Could not confirm this request. Refresh medications to check.');
  const value = await response.json();
  if (!response.ok) throw new Error(typeof value.error === 'string' ? value.error : 'Could not load medications.');
  return value;
}
export default function MedicationHistory({ mode, profileId }: { mode: 'parent' | 'caregiver'; profileId?: string }) {
  const endpoint = mode === 'parent' ? '/api/companion/medications' : `/api/profiles/${encodeURIComponent(profileId ?? '')}/medication-history`;
  const [day,setDay] = useState<MedicationDay | null>(null);
  const [selected,setSelected] = useState('');
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [feedback,setFeedback] = useState('');
  const guard = useRef(false);
  const retry = useRef<{ signature: string; id: string } | null>(null);
  const uncertain = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    async function initial() {
      try {
        const value = await read(await fetch(endpoint, { cache: 'no-store', signal: controller.signal }));
        if (!controller.signal.aborted) { setDay(value); setSelected(value.date); }
      } catch { if (!controller.signal.aborted) setError('Could not load medications. Please refresh.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void initial();
    return () => controller.abort();
  }, [endpoint]);
  async function load(date: string | null) {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError(''); setFeedback('');
    try {
      const value = await read(await fetch(`${endpoint}${date ? `?date=${date}` : ''}`, { cache: 'no-store' }));
      setDay(value); setSelected(value.date); uncertain.current = false;
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load medications.'); }
    finally { guard.current = false; setBusy(false); }
  }
  async function mutate(url: string, payload: Record<string,unknown>, success: string) {
    if (guard.current || uncertain.current) { if (uncertain.current) setError('Please refresh medications to check your previous request first.'); return; }
    guard.current = true; setBusy(true); setError(''); setFeedback('');
    const signature = JSON.stringify({ url, ...payload });
    if (retry.current?.signature !== signature) retry.current = { signature, id: crypto.randomUUID() };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    uncertain.current = true;
    try {
      // Do not abort or auto-retry a write: its result may be uncertain. Retain request ID.
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, requestId: retry.current.id }), cache: 'no-store', signal: controller.signal });
      if (!response.ok && response.status >= 400 && response.status < 500 && response.status !== 409) uncertain.current = false;
      await read(response);
      uncertain.current = true; // Keep writes blocked until saved state has been reloaded.
      setFeedback(success);
      const value = await read(await fetch(`${endpoint}?date=${selected}`, { cache: 'no-store', signal: controller.signal }));
      setDay(value); uncertain.current = false; retry.current = null;
    } catch (failure) {
      setError(uncertain.current ? 'We could not confirm whether this was saved. Refresh medications to check before reporting again.' : failure instanceof Error ? failure.message : 'Could not save this report.');
    } finally { clearTimeout(timeout); guard.current = false; setBusy(false); }
  }
  function report(o: MedicationOccurrence,status: MedicationStatus) {
    void mutate(`/api/companion/medications/${o.id}/acknowledgments`, { expectedRevision: o.revision, status }, 'Your report was saved. You can change it if needed.');
  }
  const reviews = day?.occurrences.filter(o => o.requiresReview && !o.resolution) ?? [];
  return <section aria-labelledby={mode === 'parent' ? 'parent-medications-heading' : 'caregiver-medication-history-heading'}>
    <h2 id={mode === 'parent' ? 'parent-medications-heading' : 'caregiver-medication-history-heading'} className="cc-title text-2xl">{mode === 'parent' ? 'Your medications' : 'Parent’s medication reports'}</h2>
    <p className="mt-3 text-lg text-muted">These are self-reported acknowledgments, not verified medication intake.</p>
    {day && <><p className="mt-2">Today: {day.today} · Current parent timezone: {day.timezone}</p><p className="mt-1 text-base text-muted">History stays on the original scheduled date and timezone.</p></>}
    <div className="my-4 flex flex-wrap items-end gap-3">
      <button type="button" disabled={busy || loading} className={touch} onClick={() => void load(null)}>Today</button>
      {day && <label className="flex flex-col gap-1 font-bold">History date<input type="date" value={selected} min={day.minDate} max={day.today} disabled={busy} onChange={event => { setSelected(event.target.value); }} className={`cc-field min-h-12 text-base`} /></label>}
      <button type="button" disabled={busy || loading} className={touch} onClick={() => void load(selected || null)}>{busy ? 'Please wait…' : 'Refresh medications'}</button>
    </div>
    {day && selected !== day.date && <p role="status" className="mb-3">Tap Refresh medications to view {selected}. Currently showing {day.date}.</p>}
    {error && <p role="alert" className="cc-alert cc-alert-danger my-3 text-lg">{error}</p>}
    {feedback && <p role="status" className="cc-alert cc-alert-ok my-3 text-lg">{feedback}</p>}
    {loading && <><p role="status">Loading medications…</p><Skeleton variant="card" rows={2} decorative /></>}
    {day?.ambiguousCount ? <p role="alert" className="cc-alert cc-alert-warn my-3">Some schedules for this date cannot be determined safely after a schedule or timezone change. No dose was generated for those schedules. Ask your family member to review the schedule.</p> : null}
    {mode === 'caregiver' && reviews.length > 0 && <section className="cc-panel my-5"><h3 className="text-lg font-semibold">Daylight-saving time review</h3><p className="mt-2">These times do not exist on this date. Choose a valid time in the original timezone, or skip this occurrence. This does not report medication intake.</p>{reviews.map(o => <TimeReview key={o.id} occurrence={o} disabled={busy || selected !== day?.date} onReview={(decision,time) => void mutate(`/api/profiles/${encodeURIComponent(profileId ?? '')}/medication-time-reviews`, { occurrenceId: o.id, decision, time }, 'Time review saved.')} />)}</section>}
    {day && !day.occurrences.length && <p className="my-4 rounded-card border border-dashed border-field bg-surface-2 p-5 text-lg">No medication doses are recorded for {day.date}. {mode === 'caregiver' ? 'Add a schedule under Medications to start tracking doses.' : 'Your caregiver adds medicines in their app; they will appear here.'}</p>}
    <ul className="space-y-4">{day?.occurrences.map(o => {
      const blocked = o.requiresReview && (!o.resolution || o.resolution.decision === 'skip');
      return <li key={o.id} className="cc-card cc-rise text-ink">
        <h3 className="text-xl font-semibold">{(o.resolution?.localTime ?? o.localTime).slice(0,5)} — {o.name}</h3>
        <p className="mt-2 text-base text-muted">Scheduled date: {o.localDate} · {o.timezone}</p>
        {o.instructions && <p className="mt-3 whitespace-pre-wrap text-lg">{o.instructions}</p>}
        {o.resolution?.decision === 'time' && <p className="mt-2">Original time {o.localTime.slice(0,5)}; adjusted by your caregiver after daylight-saving review.</p>}
        <p className="cc-pill mt-3 text-base" data-tone={o.status === 'taken' ? 'ok' : o.status ? 'warn' : undefined}>{o.status ? medicationStatuses[o.status] : 'Not confirmed'}</p>
        {o.reportedAt && <p className="mt-1">Reported at {reportTime(o.reportedAt,o.timezone)} ({o.timezone})</p>}
        {blocked && <p className="mt-3">{o.resolution?.decision === 'skip' ? 'This occurrence was skipped by your caregiver after time review.' : 'This time needs your family member’s review. Reporting is unavailable until they choose a valid time.'}</p>}
        {mode === 'parent' && !blocked && <div className="mt-4 flex flex-wrap gap-3">{(Object.keys(medicationStatuses) as MedicationStatus[]).map(status => <button type="button" key={status} disabled={busy || selected !== day?.date || o.revision >= 100} aria-pressed={o.status === status} onClick={() => report(o,status)} className={`${touch} ${o.status === status ? 'cc-btn-primary' : ''}`}>{medicationStatuses[status]}</button>)}</div>}
        {o.revision >= 100 && <p className="mt-2">This dose has reached its correction limit. Ask your family member for help.</p>}
        {o.reports.length > 0 && <details className="mt-4"><summary className="min-h-12 cursor-pointer py-3">Previous reports ({o.reports.length})</summary><ol className="space-y-2">{o.reports.map(r => <li key={r.revision}>Report {r.revision}: {medicationStatuses[r.status]} — {reportTime(r.reportedAt,o.timezone)} ({o.timezone})</li>)}</ol></details>}
      </li>;
    })}</ul>
  </section>;
}
function TimeReview({ occurrence,disabled,onReview }: { occurrence: MedicationOccurrence; disabled: boolean; onReview: (decision: 'time'|'skip',time: string|null) => void }) {
  const [time,setTime] = useState('');
  return <div className="cc-panel mt-4"><p>{occurrence.name}: {occurrence.localDate} {occurrence.localTime.slice(0,5)} ({occurrence.timezone})</p><label className="mt-3 flex flex-col gap-1">Replacement time<input type="time" value={time} disabled={disabled} onChange={event => setTime(event.target.value)} className={`cc-field min-h-12 text-base`} /></label><div className="mt-3 flex flex-wrap gap-3"><button type="button" className={touch} disabled={disabled || !time} onClick={() => onReview('time',time)}>Use this time</button><button type="button" className={touch} disabled={disabled} onClick={() => { if (window.confirm('Skip this occurrence? The original schedule will remain unchanged.')) onReview('skip',null); }}>Skip this occurrence</button></div></div>;
}
