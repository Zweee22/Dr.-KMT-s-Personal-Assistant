import { readMedicationDay } from '@/lib/medication-api';
export async function GET(request: Request, context: { params: Promise<{ profileId: string }> }) {
  return readMedicationDay(request, (await context.params).profileId);
}
