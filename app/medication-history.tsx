'use client';
import { useEffect, useRef, useState } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { DateInput } from '@astryxdesign/core/DateInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Text } from '@astryxdesign/core/Text';
import { TimeInput, type ISOTimeString } from '@astryxdesign/core/TimeInput';
import { Token } from '@astryxdesign/core/Token';
import { VStack } from '@astryxdesign/core/VStack';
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
  return <VStack gap={5} as="section" aria-labelledby={headingId}>
    <VStack gap={2}>
      <Heading level={2} id={headingId}>{mode === 'parent' ? 'Your medications' : 'Parent’s medication reports'}</Heading>
      <Text color="secondary">These are self-reported acknowledgments, not verified medication intake.</Text>
      {day && <><Text>Today: {day.today} · Current parent timezone: {day.timezone}</Text><Text type="supporting" color="secondary">History stays on the original scheduled date and timezone.</Text></>}
    </VStack>
    <HStack gap={3} wrap="wrap" vAlign="end">
      <Button size="lg" isDisabled={busy || loading} onClick={() => void load(null)} label="Today" />
      {day && <DateInput label="History date" min={day.minDate as ISODateString} max={day.today as ISODateString} value={(selected || undefined) as ISODateString | undefined} isDisabled={busy} onChange={value => { setSelected(value ?? ''); }} />}
      <Button size="lg" isDisabled={loading} isLoading={busy} onClick={() => void load(selected || null)} label="Refresh medications" />
    </HStack>
    {day && selected !== day.date && <Text role="status">Tap Refresh medications to view {selected}. Currently showing {day.date}.</Text>}
    {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    {feedback && <Banner role="status" status="success" title={feedback} collapsible={false} />}
    {loading && <VStack gap={2}><Text role="status" color="secondary">Loading medications…</Text><Skeleton height={120} /></VStack>}
    {day?.ambiguousCount ? <Banner role="alert" status="warning" title="Some schedules for this date cannot be determined safely after a schedule or timezone change. No dose was generated for those schedules. Ask your family member to review the schedule." collapsible={false} /> : null}
    {mode === 'caregiver' && reviews.length > 0 && <Card padding={5} variant="muted"><VStack gap={3}><Heading level={3} accessibilityLevel={3}>Daylight-saving time review</Heading><Text>These times do not exist on this date. Choose a valid time in the original timezone, or skip this occurrence. This does not report medication intake.</Text>{reviews.map(o => <TimeReview key={o.id} occurrence={o} disabled={busy || selected !== day?.date} onReview={(decision,time) => void mutate(`/api/profiles/${encodeURIComponent(profileId ?? '')}/medication-time-reviews`, { occurrenceId: o.id, decision, time }, 'Time review saved.')} />)}</VStack></Card>}
    {day && !day.occurrences.length && <EmptyState title={`No medication doses are recorded for ${day.date}.`} description={mode === 'caregiver' ? 'Add a schedule under Medications to start tracking doses.' : 'Your caregiver adds medicines in their app; they will appear here.'} isCompact />}
    {day?.occurrences.map(o => {
      const blocked = o.requiresReview && (!o.resolution || o.resolution.decision === 'skip');
      return <Card key={o.id} padding={5}><VStack gap={3}>
        <Heading level={3} accessibilityLevel={3}>{(o.resolution?.localTime ?? o.localTime).slice(0,5)} — {o.name}</Heading>
        <Text type="supporting" color="secondary">Scheduled date: {o.localDate} · {o.timezone}</Text>
        {o.instructions && <Text>{o.instructions}</Text>}
        {o.resolution?.decision === 'time' && <Text>Original time {o.localTime.slice(0,5)}; adjusted by your caregiver after daylight-saving review.</Text>}
        <HStack><Token size="lg" label={o.status ? medicationStatuses[o.status] : 'Not confirmed'} color={o.status === 'taken' ? 'green' : o.status ? 'orange' : 'gray'} /></HStack>
        {o.reportedAt && <Text>Reported at {reportTime(o.reportedAt,o.timezone)} ({o.timezone})</Text>}
        {blocked && <Text>{o.resolution?.decision === 'skip' ? 'This occurrence was skipped by your caregiver after time review.' : 'This time needs your family member’s review. Reporting is unavailable until they choose a valid time.'}</Text>}
        {mode === 'parent' && !blocked && <HStack gap={3} wrap="wrap">{(Object.keys(medicationStatuses) as MedicationStatus[]).map(status => <Button key={status} size="lg" variant={o.status === status ? 'primary' : 'secondary'} isDisabled={busy || selected !== day?.date || o.revision >= 100} aria-pressed={o.status === status} onClick={() => report(o,status)} label={medicationStatuses[status]} />)}</HStack>}
        {o.revision >= 100 && <Text>This dose has reached its correction limit. Ask your family member for help.</Text>}
        {o.reports.length > 0 && <Collapsible trigger={<Text weight="semibold">Previous reports ({o.reports.length})</Text>} defaultIsOpen={false}><List listStyle="decimal" density="compact">{o.reports.map(r => <ListItem key={r.revision} label={<Text>Report {r.revision}: {medicationStatuses[r.status]} — {reportTime(r.reportedAt,o.timezone)} ({o.timezone})</Text>} />)}</List></Collapsible>}
      </VStack></Card>;
    })}
  </VStack>;
}
function TimeReview({ occurrence,disabled,onReview }: { occurrence: MedicationOccurrence; disabled: boolean; onReview: (decision: 'time'|'skip',time: string|null) => void }) {
  const [time,setTime] = useState('');
  const [skipping,setSkipping] = useState(false);
  return <VStack gap={3}>
    <Text>{occurrence.name}: {occurrence.localDate} {occurrence.localTime.slice(0,5)} ({occurrence.timezone})</Text>
    <TimeInput label="Replacement time" value={(time || undefined) as ISOTimeString | undefined} isDisabled={disabled} onChange={value => setTime(value ?? '')} />
    <HStack gap={2} wrap="wrap"><Button isDisabled={disabled || !time} onClick={() => onReview('time',time)} label="Use this time" /><Button isDisabled={disabled} onClick={() => setSkipping(true)} label="Skip this occurrence" /></HStack>
    <AlertDialog isOpen={skipping} onOpenChange={setSkipping} title="Skip this occurrence?" description="The original schedule will remain unchanged." actionLabel="Skip" onAction={() => { setSkipping(false); onReview('skip',null); }} />
  </VStack>;
}
