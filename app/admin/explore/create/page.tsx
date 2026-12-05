import { getAppSettings } from '@/lib/app-settings';
import LessonCms from '../lesson-cms';
export default async function CreateLessonsPage(){return <LessonCms mode="create" voiceEnabled={(await getAppSettings()).voice.enabled}/>;}
