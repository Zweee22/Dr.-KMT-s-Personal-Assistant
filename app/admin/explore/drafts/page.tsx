import { getAppSettings } from '@/lib/app-settings';
import LessonCms from '../lesson-cms';

export default async function ReviewDraftsPage() {
 return <LessonCms mode="drafts" voiceEnabled={(await getAppSettings()).voice.enabled} />;
}
