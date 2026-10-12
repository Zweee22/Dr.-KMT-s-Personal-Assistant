import { submitMedicationTimeReview } from '@/lib/medication-api';
export async function POST(request: Request, context: { params: Promise<{ profileId: string }> }) {
  return submitMedicationTimeReview(request, (await context.params).profileId);
}
