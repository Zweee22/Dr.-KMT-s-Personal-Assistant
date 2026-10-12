import { submitMedicationReport } from '@/lib/medication-api';
export async function POST(request: Request, context: { params: Promise<{ occurrenceId: string }> }) {
  return submitMedicationReport(request, (await context.params).occurrenceId);
}
