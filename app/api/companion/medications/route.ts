import { readMedicationDay } from '@/lib/medication-api';
import { featureDisabledResponse, getAppSettings } from '@/lib/app-settings';
export async function GET(request: Request) {
  if (!(await getAppSettings()).features.medications) return featureDisabledResponse();
  return readMedicationDay(request);
}
