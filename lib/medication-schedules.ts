/** Shared display/input types; database RPC independently validates every mutation. */
export type MedicationVersion = { schedule_id: string; version: number; medication_name: string; instructions: string; local_time: string; weekdays: number[]; state: 'active' | 'paused' | 'archived'; timezone_snapshot: string; effective_from: string; effective_until: string | null };
export type MedicationSchedule = { id: string; current: MedicationVersion | null; upcoming: MedicationVersion | null; latest: MedicationVersion };
export function groupMedicationVersions(versions: MedicationVersion[], now = Date.now()): MedicationSchedule[] {
  const grouped = new Map<string, MedicationVersion[]>();
  for (const version of versions) grouped.set(version.schedule_id, [...(grouped.get(version.schedule_id) ?? []), version]);
  return [...grouped].map(([id, rows]) => {
    rows.sort((a,b) => a.version - b.version);
    const latest = rows.at(-1)!;
    const current = rows.find(row => Date.parse(row.effective_from) <= now && (!row.effective_until || Date.parse(row.effective_until) > now)) ?? null;
    return { id, current, upcoming: Date.parse(latest.effective_from) > now ? latest : null, latest };
  }).sort((a,b) => (a.current ?? a.latest).local_time.localeCompare((b.current ?? b.latest).local_time));
}
export function validateMedicationInput(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid schedule');
  const input = value as Record<string, unknown>;
  if (typeof input.action !== 'string' || !['create','edit','pause','resume','archive'].includes(input.action)) throw new Error('Invalid action');
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (input.action === 'create') {
    if (typeof input.requestId !== 'string' || !uuid.test(input.requestId)) throw new Error('Invalid request');
  } else if (typeof input.scheduleId !== 'string' || !uuid.test(input.scheduleId) || !Number.isInteger(input.expectedVersion) || Number(input.expectedVersion) < 1 || Number(input.expectedVersion) > 999_999_999) throw new Error('Invalid schedule');
  if (input.action === 'create' || input.action === 'edit') {
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 200 || typeof input.instructions !== 'string' || input.instructions.trim().length > 2000) throw new Error('Enter a medication name and instructions within the limits.');
    if (!Array.isArray(input.times) || input.times.length < 1 || input.times.length > (input.action === 'edit' ? 1 : 8) || input.times.some(time => typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) || new Set(input.times).size !== input.times.length) throw new Error('Choose distinct times between 00:00 and 23:59.');
    if (!Array.isArray(input.weekdays) || input.weekdays.length < 1 || input.weekdays.length > 7 || input.weekdays.some(day => !Number.isInteger(day) || day < 1 || day > 7) || new Set(input.weekdays).size !== input.weekdays.length) throw new Error('Choose at least one weekday.');
  }
  return input;
}
