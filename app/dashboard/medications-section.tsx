"use client";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton';
import { VStack } from '@astryxdesign/core/VStack';
import type { MedicationSchedule, MedicationVersion } from '@/lib/medication-schedules';
import MedicationHistory from '@/app/medication-history';
import type { ISOTimeString } from '@astryxdesign/core/TimeInput';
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
  return <Card padding={6}>
    <VStack gap={5}>
      <VStack gap={2}>
        <Heading level={3} accessibilityLevel={2}>Medications</Heading>
        <Text>Parent timezone: <Text weight="bold">{timezone}</Text></Text>
        <Text color="secondary">Enter the schedule provided by your parent’s healthcare professional. This section does not give medical advice or send reminders. Changes, pauses, resumptions and archives start on the next parent-local day; today’s schedule stays unchanged.</Text>
        <Text color="secondary">Times affected by daylight-saving gaps require review in the medication reports section below.</Text>
      </VStack>
      {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
      {success && <Banner role="status" status="success" title={success} collapsible={false} />}
      {loading ? <VStack gap={2}><Text role="status" color="secondary">Loading medications…</Text><Skeleton height={96} /></VStack> : <>
        <HStack><Button isDisabled={busy} onClick={() => { setError(''); void reload().catch(() => setError('Could not reload medications. Please try again.')); }} label="Reload medications" /></HStack>
        {!schedules.length && <Text color="secondary">No medication schedules yet.</Text>}
        {schedules.length > 0 && <List hasDividers edge="flush">{schedules.map(schedule => {
          const shown = schedule.current ?? schedule.latest;
          return <ListItem key={schedule.id} align="start"
            label={`${shown.medication_name} — ${shown.local_time.slice(0,5)}`}
            description={<VStack gap={2}>
              <Text color="secondary">{shown.weekdays.length === 7 ? 'Daily' : shown.weekdays.map(day => days[day-1]).join(', ')} · {shown.state} · {shown.timezone_snapshot}</Text>
              {shown.instructions && <Text>{shown.instructions}</Text>}
              {schedule.upcoming && <Text type="supporting" color="secondary">Upcoming: {schedule.upcoming.medication_name}, {schedule.upcoming.local_time.slice(0,5)}, {schedule.upcoming.weekdays.map(day => days[day-1]).join(', ')}, {schedule.upcoming.state}, {schedule.upcoming.timezone_snapshot}. Effective {effectiveLabel(schedule.upcoming)} ({schedule.upcoming.timezone_snapshot}).</Text>}
              {schedule.latest.state !== 'archived' && <HStack gap={2} wrap="wrap">
                <Button isDisabled={busy} onClick={() => { const v = schedule.latest; setEditing(schedule); setName(v.medication_name); setInstructions(v.instructions); setTimes([v.local_time.slice(0,5)]); setWeekdays(v.weekdays); setSuccess(''); setError(''); }} label="Edit dose" />
                <Button isDisabled={busy} onClick={() => void mutate({ action: schedule.latest.state === 'paused' ? 'resume' : 'pause', scheduleId: schedule.id, expectedVersion: schedule.latest.version })} label={schedule.latest.state === 'paused' ? 'Resume' : 'Pause'} />
                <Button isDisabled={busy} onClick={() => setArchiving(schedule)} label="Archive" />
              </HStack>}
            </VStack>} />;
        })}</List>}
        <Divider />
        <form onSubmit={submit} noValidate>
          <VStack gap={5} maxWidth={640}>
            <Heading level={4} accessibilityLevel={3}>{editing ? 'Edit one dose schedule' : 'Add medication'}</Heading>
            <FormLayout>
              <TextInput label="Medication name" isRequired value={name} isDisabled={busy} onChange={value => setName(value.slice(0, 200))} />
              <TextArea label="Dosage / instructions" isOptional htmlMaxLength={2000} value={instructions} isDisabled={busy} onChange={setInstructions} />
            </FormLayout>
            <VStack gap={2} hAlign="start">
              <Text weight="semibold">Dose times ({timezone})</Text>
              {times.map((time,index) => <HStack key={index} gap={2} vAlign="end">
                <TimeInput label={`Dose time ${index+1}`} isRequired isDisabled={busy} value={(time || undefined) as ISOTimeString | undefined} onChange={value => setTimes(current => current.map((entry,i) => i === index ? (value ?? '') : entry))} />
                {times.length > 1 && <Button variant="destructive" isDisabled={busy} onClick={() => setTimes(current => current.filter((_,i) => i !== index))} label={`Remove dose time ${index+1}`} />}
              </HStack>)}
              {!editing && times.length < 8 && <Button isDisabled={busy} onClick={() => setTimes(current => [...current,''])} label="Add dose time" />}
            </VStack>
            <VStack gap={2} hAlign="start">
              <Text weight="semibold">Weekdays</Text>
              <ToggleButtonGroup label="Weekdays" type="multiple" isDisabled={busy} value={weekdays.map(String)} onChange={value => setWeekdays((value as string[]).map(Number).sort())}>
                {days.map((day,index) => <ToggleButton key={day} value={String(index+1)} label={day} />)}
              </ToggleButtonGroup>
              <Button isDisabled={busy} onClick={() => setWeekdays([1,2,3,4,5,6,7])} label="Every day" />
            </VStack>
            <HStack gap={2} wrap="wrap">
              <Button type="submit" variant="primary" isLoading={busy} isDisabled={weekdays.length === 0} label={editing ? 'Save change for next day' : 'Create schedule'} />
              {editing && <Button isDisabled={busy} onClick={reset} label="Cancel edit" />}
            </HStack>
          </VStack>
        </form>
      </>}
      <Divider />
      <MedicationHistory key={profileId} mode="caregiver" profileId={profileId} />
    </VStack>
    <AlertDialog
      isOpen={archiving !== null}
      onOpenChange={open => { if (!open) setArchiving(null); }}
      title="Archive this dose schedule?"
      description="It stops from the next parent-local day. Its history will be kept."
      actionLabel="Archive"
      onAction={() => { const target = archiving; setArchiving(null); if (target) void mutate({ action: 'archive', scheduleId: target.id, expectedVersion: target.latest.version }); }}
    />
  </Card>;
}
