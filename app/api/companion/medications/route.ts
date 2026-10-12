import { readMedicationDay } from '@/lib/medication-api';
export async function GET(request: Request) { return readMedicationDay(request); }
