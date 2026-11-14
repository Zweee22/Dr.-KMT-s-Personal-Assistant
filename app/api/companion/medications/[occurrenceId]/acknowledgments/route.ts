import { submitMedicationReport } from '@/lib/medication-api';
import { featureDisabledResponse, getAppSettings } from '@/lib/app-settings';
export async function POST(request: Request, context: { params: Promise<{ occurrenceId: string }> }) {
  if (!(await getAppSettings()).features.medications) return featureDisabledResponse();
  return submitMedicationReport(request, (await context.params).occurrenceId);
}
