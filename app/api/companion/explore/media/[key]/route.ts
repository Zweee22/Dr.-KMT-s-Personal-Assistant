import { createServerSupabaseClient } from '@/lib/supabase/server';
export const runtime='nodejs';
export async function GET(_request:Request,context:{params:Promise<{key:string}>}) {
 const unavailable=()=>Response.json({error:'Image unavailable.'},{status:404,headers:{'Cache-Control':'no-store'}});
 try{
 const {key}=await context.params;if(!/^[a-f0-9-]{36}\.webp$/.test(key))return unavailable();
 const supabase=await createServerSupabaseClient();const user=await supabase.auth.getUser();if(user.error||!user.data.user)return unavailable();
 // Private bucket RLS permits admins, published media and the learner's saved references.
 // Keys are random and never reused for different content, so the signed-in browser may keep a copy for a day.
 const result=await supabase.storage.from('explore-lesson-media').download(key);if(result.error||!result.data||result.data.size>5*1024*1024)return unavailable();
 return new Response(await result.data.arrayBuffer(),{headers:{'Content-Type':'image/webp','Cache-Control':'private, max-age=86400, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch{return unavailable();}
}
