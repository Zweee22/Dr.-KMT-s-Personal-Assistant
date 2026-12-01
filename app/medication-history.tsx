'use client';
import { useEffect, useRef, useState } from 'react';
import { Confirm, Empty, Notice, TextField } from '@/app/ui/portal/kit';
import { PillGlyph } from '@/app/ui/portal/line-art';
import { medicationStatuses, reportTime, type MedicationDay, type MedicationOccurrence, type MedicationStatus } from '@/lib/medication-occurrences';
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
  const headingId = mode === 'parent' ? 'parent-medications-heading' : 'caregiver-medication-history-heading';
  return <section className="pt-stack pt-meds" aria-labelledby={headingId}>
    <div className="pt-stack is-tight">
      <h2 className="pt-h2" id={headingId}>{mode === 'parent' ? 'Your medications' : 'Parent’s medication reports'}</h2>
      <p className="pt-meta">These are self-reported acknowledgments, not verified medication intake.</p>
      {day && <><p className="pt-text">Today: {day.today} · Current parent timezone: {day.timezone}</p><p className="pt-meta">History stays on the original scheduled date and timezone.</p></>}
    </div>
    <div className="pt-row pt-meds-controls">
      <button type="button" className="pt-btn is-ghost" disabled={busy || loading} onClick={() => void load(null)}>Today</button>
      {day && <TextField type="date" label="History date" min={day.minDate} max={day.today} value={selected} disabled={busy} onChange={setSelected} />}
      <button type="button" className="pt-btn is-primary" disabled={loading || busy} aria-busy={busy || undefined} onClick={() => void load(selected || null)}>Refresh medications</button>
    </div>
    {day && selected !== day.date && <p className="pt-text" role="status">Tap Refresh medications to view {selected}. Currently showing {day.date}.</p>}
    {error && <Notice tone="error" title={error} />}
    {feedback && <Notice tone="ok" title={feedback} />}
    {loading && <p className="pt-meta" role="status">Loading medications…</p>}
    {day?.ambiguousCount ? <Notice tone="error" title="Some schedules for this date cannot be determined safely after a schedule or timezone change. No dose was generated for those schedules. Ask your family member to review the schedule." /> : null}
    {mode === 'caregiver' && reviews.length > 0 && <div className="pt-panel is-tint pt-stack"><h3 className="pt-h3">Daylight-saving time review</h3><p className="pt-text">These times do not exist on this date. Choose a valid time in the original timezone, or skip this occurrence. This does not report medication intake.</p>{reviews.map(o => <TimeReview key={o.id} occurrence={o} disabled={busy || selected !== day?.date} onReview={(decision,time) => void mutate(`/api/profiles/${encodeURIComponent(profileId ?? '')}/medication-time-reviews`, { occurrenceId: o.id, decision, time }, 'Time review saved.')} />)}</div>}
    {day && !day.occurrences.length && <Empty art={<PillGlyph />} headingLevel={3} title={`No medication doses are recorded for ${day.date}.`}>{mode === 'caregiver' ? 'Add a schedule under Medications to start tracking doses.' : 'Your caregiver adds medicines in their app; they will appear here.'}</Empty>}
    {day?.occurrences.map(o => {
      const blocked = o.requiresReview && (!o.resolution || o.resolution.decision === 'skip');
      return <article key={o.id} className="pt-panel pt-stack">
        <div className="pt-stack is-tight">
          <h3 className="pt-h3">{(o.resolution?.localTime ?? o.localTime).slice(0,5)} — {o.name}</h3>
          <p className="pt-meta">Scheduled date: {o.localDate} · {o.timezone}</p>
        </div>
        {o.instructions && <p className="pt-text">{o.instructions}</p>}
        {o.resolution?.decision === 'time' && <p className="pt-text">Original time {o.localTime.slice(0,5)}; adjusted by your caregiver after daylight-saving review.</p>}
        <span className={`pt-tag${o.status === 'taken' ? '' : o.status ? ' is-warn' : ' is-muted'}`}>{o.status ? medicationStatuses[o.status] : 'Not confirmed'}</span>
        {o.reportedAt && <p className="pt-text">Reported at {reportTime(o.reportedAt,o.timezone)} ({o.timezone})</p>}
        {blocked && <p className="pt-text">{o.resolution?.decision === 'skip' ? 'This occurrence was skipped by your caregiver after time review.' : 'This time needs your family member’s review. Reporting is unavailable until they choose a valid time.'}</p>}
        {mode === 'parent' && !blocked && <div className="pt-row">{(Object.keys(medicationStatuses) as MedicationStatus[]).map(status => <button key={status} type="button" className={`pt-btn ${o.status === status ? 'is-primary' : 'is-ghost'}`} disabled={busy || selected !== day?.date || o.revision >= 100} aria-pressed={o.status === status} onClick={() => report(o,status)}>{medicationStatuses[status]}</button>)}</div>}
        {o.revision >= 100 && <p className="pt-text">This dose has reached its correction limit. Ask your family member for help.</p>}
        {o.reports.length > 0 && <details className="pt-about"><summary>Previous reports ({o.reports.length})</summary><ol className="pt-stack is-tight">{o.reports.map(r => <li key={r.revision}>Report {r.revision}: {medicationStatuses[r.status]} — {reportTime(r.reportedAt,o.timezone)} ({o.timezone})</li>)}</ol></details>}
      </article>;
    })}
  </section>;
}
function TimeReview({ occurrence,disabled,onReview }: { occurrence: MedicationOccurrence; disabled: boolean; onReview: (decision: 'time'|'skip',time: string|null) => void }) {
  const [time,setTime] = useState('');
  const [skipping,setSkipping] = useState(false);
  return <div className="pt-stack">
    <p className="pt-text">{occurrence.name}: {occurrence.localDate} {occurrence.localTime.slice(0,5)} ({occurrence.timezone})</p>
    <TextField type="time" id={`review-time-${occurrence.id}`} label="Replacement time" value={time} disabled={disabled} onChange={setTime} />
    <div className="pt-row"><button type="button" className="pt-btn is-primary" disabled={disabled || !time} onClick={() => onReview('time',time)}>Use this time</button><button type="button" className="pt-btn is-ghost" disabled={disabled} onClick={() => setSkipping(true)}>Skip this occurrence</button></div>
    <Confirm open={skipping} title="Skip this occurrence?" description="The original schedule will remain unchanged." actionLabel="Skip" onConfirm={() => { setSkipping(false); onReview('skip',null); }} onCancel={() => setSkipping(false)} />
  </div>;
}
