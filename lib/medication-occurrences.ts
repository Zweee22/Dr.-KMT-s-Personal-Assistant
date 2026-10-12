export const medicationStatuses = { taken: 'Taken', not_yet: 'Not yet', not_sure: "I'm not sure" } as const;
export type MedicationStatus = keyof typeof medicationStatuses;
export type MedicationReport = { revision: number; status: MedicationStatus; reportedAt: string };
export type MedicationOccurrence = {
  id: string; localDate: string; localTime: string; timezone: string; name: string; instructions: string;
  scheduledAt: string | null; requiresReview: boolean;
  resolution: { decision: 'time' | 'skip'; localTime: string | null; scheduledAt: string | null; reviewedAt: string } | null;
  revision: number; status: MedicationStatus | null; reportedAt: string | null; reports: MedicationReport[];
};
export type MedicationDay = { date: string; today: string; minDate: string; timezone: string; ambiguousCount: number; occurrences: MedicationOccurrence[] };
export function isUuid(value: unknown): value is string { return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value); }
export function medicationDate(value: string | null): string | null {
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) !== value) throw new Error('Choose a valid date.');
  return value;
}
export function validateMedicationReport(body: unknown): { requestId: string; expectedRevision: number; status: MedicationStatus } {
  if (!body || typeof body !== 'object') throw new Error('Invalid report');
  const b = body as Record<string, unknown>;
  if (!isUuid(b.requestId) || !Number.isInteger(b.expectedRevision) || Number(b.expectedRevision) < 0 || Number(b.expectedRevision) >= 100 || typeof b.status !== 'string' || !Object.hasOwn(medicationStatuses,b.status)) throw new Error('Invalid report');
  return { requestId: b.requestId, expectedRevision: Number(b.expectedRevision), status: b.status as MedicationStatus };
}
export function validateTimeReview(body: unknown) {
  if (!body || typeof body !== 'object') throw new Error('Invalid review');
  const b = body as Record<string, unknown>;
  if (!isUuid(b.occurrenceId) || !isUuid(b.requestId) || !['time','skip'].includes(String(b.decision))) throw new Error('Invalid review');
  if (b.decision === 'time' && (typeof b.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time))) throw new Error('Choose a valid time.');
  if (b.decision === 'skip' && b.time != null) throw new Error('Invalid skip');
  return { occurrenceId: b.occurrenceId, requestId: b.requestId, decision: b.decision, time: b.decision === 'time' ? b.time : null };
}
export function reportTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
