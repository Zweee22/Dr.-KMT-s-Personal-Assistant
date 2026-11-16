"use client";
import { Skeleton } from "@/app/ui/states/state-views";
import { useEffect, useRef, useState, type FormEvent } from 'react';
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
    const values = { name, instructions, times, weekdays };
    if (editing) void mutate({ action: 'edit', scheduleId: editing.id, expectedVersion: editing.latest.version, ...values });
    else {
      const signature = JSON.stringify(values);
      if (creation.current?.signature !== signature) creation.current = { signature, id: crypto.randomUUID() };
      void mutate({ action: 'create', requestId: creation.current.id, ...values });
    }
  }
  return <section className="mt-5 rounded-xl border p-5">
    <h3 className="text-lg font-semibold">Medications</h3>
    <p className="mt-2">Parent timezone: <strong>{timezone}</strong></p>
    <p className="mt-2 text-sm text-gray-600">Enter the schedule provided by your parent’s healthcare professional. This section does not give medical advice or send reminders. Changes, pauses, resumptions and archives start on the next parent-local day; today’s schedule stays unchanged.</p>
    <p className="mt-2 text-sm text-gray-600">Times affected by daylight-saving gaps require review in the medication reports section below.</p>
    {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
    {success && <p role="status" className="mt-4 text-green-800">{success}</p>}
    {loading ? <div className="mt-4"><p role="status">Loading medications…</p><Skeleton variant="card" rows={2} decorative /></div> : <>
      <button type="button" disabled={busy} className="mt-4 rounded-lg border px-4 py-3" onClick={() => { setError(''); void reload().catch(() => setError('Could not reload medications. Please try again.')); }}>Reload medications</button>
      {!schedules.length && <p className="mt-4">No medication schedules yet.</p>}
      <ul className="mt-4 space-y-3">{schedules.map(schedule => {
        const shown = schedule.current ?? schedule.latest;
        return <li key={schedule.id} className="rounded-xl border p-4">
          <h4 className="font-semibold">{shown.medication_name} — {shown.local_time.slice(0,5)}</h4>
          <p>{shown.weekdays.length === 7 ? 'Daily' : shown.weekdays.map(day => days[day-1]).join(', ')} · {shown.state} · {shown.timezone_snapshot}</p>
          {shown.instructions && <p className="mt-2 whitespace-pre-wrap">{shown.instructions}</p>}
          {schedule.upcoming && <p className="mt-2 text-sm">Upcoming: {schedule.upcoming.medication_name}, {schedule.upcoming.local_time.slice(0,5)}, {schedule.upcoming.weekdays.map(day => days[day-1]).join(', ')}, {schedule.upcoming.state}, {schedule.upcoming.timezone_snapshot}. Effective {effectiveLabel(schedule.upcoming)} ({schedule.upcoming.timezone_snapshot}).</p>}
          {schedule.latest.state !== 'archived' && <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="rounded-lg border px-4 py-3" onClick={() => { const v = schedule.latest; setEditing(schedule); setName(v.medication_name); setInstructions(v.instructions); setTimes([v.local_time.slice(0,5)]); setWeekdays(v.weekdays); setSuccess(''); setError(''); }}>Edit dose</button>
            <button type="button" disabled={busy} className="rounded-lg border px-4 py-3" onClick={() => void mutate({ action: schedule.latest.state === 'paused' ? 'resume' : 'pause', scheduleId: schedule.id, expectedVersion: schedule.latest.version })}>{schedule.latest.state === 'paused' ? 'Resume' : 'Pause'}</button>
            <button type="button" disabled={busy} className="rounded-lg border px-4 py-3" onClick={() => { if (window.confirm('Archive this dose schedule from the next parent-local day? Its history will be kept.')) void mutate({ action: 'archive', scheduleId: schedule.id, expectedVersion: schedule.latest.version }); }}>Archive</button>
          </div>}
        </li>;
      })}</ul>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <h4 className="font-semibold">{editing ? 'Edit one dose schedule' : 'Add medication'}</h4>
        <label className="flex flex-col gap-1">Medication name<input required maxLength={200} value={name} disabled={busy} onChange={event => setName(event.target.value)} className="rounded-lg border p-3" /></label>
        <label className="flex flex-col gap-1">Dosage / instructions (optional)<textarea maxLength={2000} value={instructions} disabled={busy} onChange={event => setInstructions(event.target.value)} className="rounded-lg border p-3" /></label>
        <fieldset disabled={busy} className="space-y-2"><legend>Dose times ({timezone})</legend>{times.map((time,index) => <div key={index} className="flex gap-2"><input type="time" required aria-label={`Dose time ${index+1}`} value={time} onChange={event => setTimes(current => current.map((value,i) => i === index ? event.target.value : value))} className="rounded-lg border p-3" />{times.length > 1 && <button type="button" aria-label={`Remove dose time ${index+1}`} onClick={() => setTimes(current => current.filter((_,i) => i !== index))} className="rounded-lg border px-4">Remove</button>}</div>)}{!editing && times.length < 8 && <button type="button" className="rounded-lg border px-4 py-3" onClick={() => setTimes(current => [...current,''])}>Add dose time</button>}</fieldset>
        <fieldset disabled={busy}><legend>Weekdays</legend><button type="button" className="my-2 rounded-lg border px-4 py-3" onClick={() => setWeekdays([1,2,3,4,5,6,7])}>Every day</button><div className="flex flex-wrap gap-3">{days.map((day,index) => <label key={day} className="flex items-center gap-2 py-2"><input type="checkbox" checked={weekdays.includes(index+1)} onChange={event => setWeekdays(current => event.target.checked ? [...current,index+1].sort() : current.filter(value => value !== index+1))} />{day}</label>)}</div></fieldset>
        <button type="submit" disabled={busy || weekdays.length === 0} className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">{busy ? 'Saving…' : editing ? 'Save change for next day' : 'Create schedule'}</button>
        {editing && <button type="button" disabled={busy} onClick={reset} className="ml-3 rounded-lg border px-4 py-3">Cancel edit</button>}
      </form>
    </>}
    <div className="mt-8 border-t pt-6"><MedicationHistory key={profileId} mode="caregiver" profileId={profileId} /></div>
  </section>;
}
