import 'server-only';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { validateCompanionImage } from './companion-image-server';
import { createPrivilegedSupabaseClient } from './supabase/admin';
import type { LessonMedia } from './explore';
export const LESSON_MEDIA_BUCKET = 'explore-lesson-media';
export const LESSON_MEDIA_BYTES = 5 * 1024 * 1024;
export async function normalizeLessonImage(bytes: Buffer, mime: string) {
 await validateCompanionImage(bytes,mime,LESSON_MEDIA_BYTES);
 const {data,info}=await sharp(bytes,{limitInputPixels:40_000_000,failOn:'warning'}).rotate().resize(2048,2048,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer({resolveWithObject:true});
 if(data.length>LESSON_MEDIA_BYTES)throw Error('Image too large');
 return {data,width:info.width,height:info.height};
}
export async function storeLessonImage(bytes: Buffer,mime: string): Promise<LessonMedia> {
 const image=await normalizeLessonImage(bytes,mime);const key=`${randomUUID()}.webp`;
 const result=await createPrivilegedSupabaseClient().storage.from(LESSON_MEDIA_BUCKET).upload(key,image.data,{contentType:'image/webp',upsert:false});
 if(result.error)throw Error('Upload unavailable');
 return {key,width:image.width,height:image.height,alt:'Uploaded instructional image',attribution:'Administrator supplied',reviewed:false};
}
