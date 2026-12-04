import { getAppSettings } from '@/lib/app-settings';
import LessonCms from '../lesson-cms';
export default async function EditLessonsPage(){return <LessonCms mode="edit" voiceEnabled={(await getAppSettings()).voice.enabled}/>;}
