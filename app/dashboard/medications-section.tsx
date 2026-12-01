"use client";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Confirm, Notice, TextAreaField, TextField } from '@/app/ui/portal/kit';
import { CalendarGlyph, ClockGlyph, PillGlyph, PlusGlyph, TrashGlyph } from '@/app/ui/portal/line-art';
import type { MedicationSchedule, MedicationVersion } from '@/lib/medication-schedules';
import MedicationHistory from '@/app/medication-history';
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function effectiveLabel(version: MedicationVersion) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: version.timezone_snapshot, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(version.effective_from));
}
export default function MedicationsSection({ profileId, timezone }: { profileId: string; timezone: string }) {
  const [schedules, setSchedules] = useState<MedicationSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [times, setTimes] = useState(['08:00']);
  const [weekdays, setWeekdays] = useState([1,2,3,4,5,6,7]);
  const [editing, setEditing] = useState<MedicationSchedule | null>(null);
  const [archiving, setArchiving] = useState<MedicationSchedule | null>(null);
  const guard = useRef(false);
  const creation = useRef<{ signature: string; id: string } | null>(null);
  async function read(response: Response) {
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Could not load or save medications. Please try again.');
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not save medications.');
    return data;
  }
  async function reload(signal?: AbortSignal) {
    const data = await read(await fetch(`/api/profiles/${encodeURIComponent(profileId)}/medications`, { cache: 'no-store', signal }));
    if (!Array.isArray(data.schedules)) throw new Error('Could not load medications.');
    if (!signal?.aborted) setSchedules(data.schedules);
  }
  useEffect(() => {
    const controller = new AbortController();
    async function loadInitial() {
      try {
        const data = await read(await fetch(`/api/profiles/${encodeURIComponent(profileId)}/medications`, { cache: 'no-store', signal: controller.signal }));
        if (!Array.isArray(data.schedules)) throw new Error('Invalid response');
        if (!controller.signal.aborted) setSchedules(data.schedules);
      } catch { if (!controller.signal.aborted) setError('Could not load medications. Please try again.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void loadInitial();
    return () => controller.abort();
    // The dashboard keys this section by profile and timezone.
  }, [profileId, timezone]);
  function reset() { setEditing(null); setName(''); setInstructions(''); setTimes(['08:00']); setWeekdays([1,2,3,4,5,6,7]); creation.current = null; }
  async function mutate(input: Record<string, unknown>) {
    if (guard.current) return;
    guard.current = true; setBusy(true); setError(''); setSuccess('');
    try {
      await read(await fetch(`/api/profiles/${encodeURIComponent(profileId)}/medications`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), cache: 'no-store' }));
      reset(); setSuccess(input.action === 'create' ? 'Medication schedule created.' : 'Change saved. It takes effect no earlier than the next parent-local day.');
      await reload();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save medication. Please try again.'); }
    finally { guard.current = false; setBusy(false); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setSuccess(''); setError('Enter the medication name.'); return; }
    if (times.some(time => !time)) { setSuccess(''); setError('Enter every dose time.'); return; }
    const values = { name, instructions, times, weekdays };
    if (editing) void mutate({ action: 'edit', scheduleId: editing.id, expectedVersion: editing.latest.version, ...values });
    else {
      const signature = JSON.stringify(values);
      if (creation.current?.signature !== signature) creation.current = { signature, id: crypto.randomUUID() };
      void mutate({ action: 'create', requestId: creation.current.id, ...values });
    }
  }
  const stateTag = (state: string) => state === 'paused' ? 'is-warn' : state === 'archived' ? 'is-muted' : '';
  return <div className="pt-stack is-loose">
    <section className="pt-intro pt-stack" aria-labelledby="meds-title">
      <div className="pt-between">
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="meds-title">Medications</h2>
          <p className="pt-meta"><ClockGlyph className="pt-inline" /> Parent timezone: <strong>{timezone}</strong></p>
        </div>
        {!loading && <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => { setError(''); void reload().catch(() => setError('Could not reload medications. Please try again.')); }}>Reload medications</button>}
      </div>
      <p className="pt-text">Enter the schedule provided by your parent’s healthcare professional. This section does not give medical advice or send reminders.</p>
      <details className="pt-about"><summary>When changes take effect</summary>
        <p className="pt-text">Changes, pauses, resumptions and archives start on the next parent-local day; today’s schedule stays unchanged.</p>
        <p className="pt-hint">Times affected by daylight-saving gaps require review in the medication reports section below.</p>
      </details>
      {error && <Notice tone="error" title={error} />}
      {success && <Notice tone="ok" title={success} />}
    </section>

    {loading ? <div className="pt-list" aria-busy="true"><p className="pt-sr" role="status">Loading medications…</p><div className="pt-skel is-row" /></div> : <>
      {!schedules.length ? <div className="pt-empty"><PillGlyph className="pt-empty-glyph" /><h3 className="pt-h3">No medication schedules yet</h3>
        <p className="pt-meta">Add the first one below.</p></div>
        : <ul className="pt-list" aria-label="Medication schedules">{schedules.map(schedule => {
          const shown = schedule.current ?? schedule.latest;
          return <li key={schedule.id} className="pt-panel pt-med">
            <span className="pt-avatar is-large"><PillGlyph /></span>
            <div className="pt-stack is-tight">
              <h3 className="pt-h3">{shown.medication_name} <span className="pt-med-time">{shown.local_time.slice(0,5)}</span></h3>
              <div className="pt-row is-tight">
                <span className={`pt-tag ${stateTag(shown.state)}`}>{shown.state[0].toUpperCase() + shown.state.slice(1)}</span>
                <span className="pt-meta"><CalendarGlyph className="pt-inline" /> {shown.weekdays.length === 7 ? 'Daily' : shown.weekdays.map(day => days[day-1]).join(', ')} · {shown.timezone_snapshot}</span>
              </div>
              {shown.instructions && <p className="pt-text">{shown.instructions}</p>}
              {schedule.upcoming && <p className="pt-hint">Upcoming: {schedule.upcoming.medication_name}, {schedule.upcoming.local_time.slice(0,5)}, {schedule.upcoming.weekdays.map(day => days[day-1]).join(', ')}, {schedule.upcoming.state}, {schedule.upcoming.timezone_snapshot}. Effective {effectiveLabel(schedule.upcoming)} ({schedule.upcoming.timezone_snapshot}).</p>}
              {schedule.latest.state !== 'archived' && <div className="pt-row is-tight">
                <button type="button" className="pt-btn is-soft" disabled={busy} onClick={() => { const v = schedule.latest; setEditing(schedule); setName(v.medication_name); setInstructions(v.instructions); setTimes([v.local_time.slice(0,5)]); setWeekdays(v.weekdays); setSuccess(''); setError(''); }}>Edit dose</button>
                <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => void mutate({ action: schedule.latest.state === 'paused' ? 'resume' : 'pause', scheduleId: schedule.id, expectedVersion: schedule.latest.version })}>{schedule.latest.state === 'paused' ? 'Resume' : 'Pause'}</button>
                <button type="button" className="pt-btn is-quiet-danger" disabled={busy} onClick={() => setArchiving(schedule)}>Archive</button>
              </div>}
            </div>
          </li>;
        })}</ul>}

      <form onSubmit={submit} noValidate className="pt-panel pt-form" aria-labelledby="med-form-title">
        <h2 className="pt-h2" id="med-form-title">{editing ? 'Edit one dose schedule' : 'Add medication'}</h2>
        <TextField id="med-name" label="Medication name" required value={name} disabled={busy} onChange={value => setName(value.slice(0, 200))} />
        <TextAreaField id="med-instructions" label="Dosage / instructions" optional maxLength={2000} rows={3} value={instructions} disabled={busy} onChange={setInstructions} />
        <fieldset className="pt-fieldset pt-stack">
          <legend className="pt-label">Dose times ({timezone})</legend>
          {times.map((time,index) => <div key={index} className="pt-row is-tight pt-dose">
            <TextField id={`dose-${index}`} label={`Dose time ${index+1}`} type="time" required disabled={busy} value={time}
              onChange={value => setTimes(current => current.map((entry,i) => i === index ? value : entry))} />
            {times.length > 1 && <button type="button" className="pt-icon-btn is-danger" aria-label={`Remove dose time ${index+1}`} disabled={busy} onClick={() => setTimes(current => current.filter((_,i) => i !== index))}><TrashGlyph /></button>}
          </div>)}
          {!editing && times.length < 8 && <div className="pt-row"><button type="button" className="pt-btn is-soft" disabled={busy} onClick={() => setTimes(current => [...current,''])}><PlusGlyph />Add dose time</button></div>}
        </fieldset>
        <fieldset className="pt-fieldset pt-stack">
          <legend className="pt-label">Weekdays</legend>
          <div className="pt-days" role="group" aria-label="Weekdays">
            {days.map((day,index) => { const value = index + 1; const on = weekdays.includes(value);
              return <button key={day} type="button" className="pt-day" aria-pressed={on} disabled={busy}
                onClick={() => setWeekdays(current => on ? current.filter(entry => entry !== value) : [...current, value].sort())}>{day}</button>; })}
            <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => setWeekdays([1,2,3,4,5,6,7])}>Every day</button>
          </div>
          {weekdays.length === 0 && <p className="pt-hint">Choose at least one day.</p>}
        </fieldset>
        <div className="pt-row">
          <button type="submit" className="pt-btn is-primary" disabled={busy || weekdays.length === 0}>{busy ? 'Saving…' : editing ? 'Save change for next day' : 'Create schedule'}</button>
          {editing && <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={reset}>Cancel edit</button>}
        </div>
      </form>
    </>}

    <section className="pt-panel pt-legacy" aria-label="Medication reports">
      <MedicationHistory key={profileId} mode="caregiver" profileId={profileId} />
    </section>
    <Confirm open={archiving !== null} danger title="Archive this dose schedule?" description="It stops from the next parent-local day. Its history will be kept."
      actionLabel="Archive" onCancel={() => setArchiving(null)}
      onConfirm={() => { const target = archiving; setArchiving(null); if (target) void mutate({ action: 'archive', scheduleId: target.id, expectedVersion: target.latest.version }); }} />
  </div>;
}
