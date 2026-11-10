import { resolveExploreAdmin } from '@/lib/explore-admin';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { LESSON_MEDIA_BYTES, storeLessonImage } from '@/lib/explore-media-server';
export const runtime='nodejs';
export async function POST(request:Request) {
 if(!isSameOriginCompanionRequest(request))return Response.json({error:'Invalid origin.'},{status:403});
 if(!await resolveExploreAdmin())return Response.json({error:'Administrator required.'},{status:403});
 const mime=request.headers.get('content-type')?.split(';')[0];
 if(!mime||!['image/png','image/jpeg','image/webp'].includes(mime)||!request.body)return Response.json({error:'Choose PNG, JPEG or WebP.'},{status:400});
 const reader=request.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>LESSON_MEDIA_BYTES){await reader.cancel();return Response.json({error:'Maximum image size is 5 MiB.'},{status:413});}chunks.push(value);}
 const media=await storeLessonImage(Buffer.concat(chunks),mime);return Response.json({media},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Image invalid or Storage unavailable. Check the image and CMS Storage setup.'},{status:400});}finally{reader.releaseLock();}
}
