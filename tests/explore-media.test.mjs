import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import sharp from 'sharp';import * as crypto from 'node:crypto';
import React from 'react';import * as jsx from 'react/jsx-runtime';import {renderToStaticMarkup} from 'react-dom/server';
import { astryxModule } from './helpers/astryx-fakes.mjs';
function load(file,deps={},extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,require:n=>deps[n]??astryxModule(n)??{},Buffer,structuredClone,TextEncoder,Date,Request,Response,URL,AbortSignal,...extra});return exports;}
const visuals=load('lib/explore-visuals.ts');const guide=load('lib/explore.ts', { './lesson-photo-match': load('lib/lesson-photo-match.ts'),'./explore-visuals':visuals});
const media={key:'12345678-1234-1234-1234-123456789abc.webp',width:640,height:480,alt:'Example search field',attribution:'Original teaching image',reviewed:true};
const limits=load('lib/companion-image-limits.ts');const images=load('lib/companion-image-server.ts',{sharp,'./companion-image-limits':limits});
const imageServer=load('lib/explore-media-server.ts',{sharp,'node:crypto':crypto,'./companion-image-server':images});
test('media references accept stable private object identities, never URLs, paths or extra fields',()=>{
 assert.ok(guide.validLessonMedia(media));for(const change of [{key:'https://bad/image.webp'},{key:'../image.webp'},{width:0},{height:99999},{alt:''},{attribution:'https://bad'},{reviewed:'yes'},{url:'https://bad'}])assert.equal(guide.validLessonMedia({...media,...change}),false);
});
test('PNG, JPEG and WebP are decoded, normalized and stripped of metadata; spoofed and oversized input rejected',async()=>{
 for(const format of ['png','jpeg','webp']){const bytes=await sharp({create:{width:40,height:30,channels:3,background:'white'}}).toFormat(format).withMetadata().toBuffer();const result=await imageServer.normalizeLessonImage(bytes,`image/${format}`);const metadata=await sharp(result.data).metadata();assert.equal(metadata.format,'webp');assert.equal(metadata.width,40);assert.equal(metadata.height,30);assert.equal(metadata.exif,undefined);assert.equal(metadata.icc,undefined);}
 const pixels=Buffer.alloc(4*8*3);pixels.fill(255,4*4*3);const animated=await sharp(pixels,{raw:{width:4,height:8,pageHeight:4,channels:3}}).webp({loop:0,delay:[100,100]}).toBuffer();assert.equal((await sharp(animated).metadata()).pages,2);await assert.rejects(imageServer.normalizeLessonImage(animated,'image/webp'));
 await assert.rejects(imageServer.normalizeLessonImage(Buffer.from('<svg></svg>'),'image/png'));
 await assert.rejects(imageServer.normalizeLessonImage(Buffer.alloc(5*1024*1024+1),'image/png'));
 const bytes=await sharp({create:{width:40,height:30,channels:3,background:'white'}}).png().toBuffer();await assert.rejects(imageServer.normalizeLessonImage(bytes,'image/jpeg'));
});
test('upload denies unauthenticated, learner and caregiver callers and cross-origin requests before any storage write',async()=>{
 let stored=0;for(const access of [null,null,null]){const route=load('app/api/admin/explore/media/route.ts',{'@/lib/explore-admin':{resolveExploreAdmin:async()=>access},'@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>true},'@/lib/explore-media-server':{LESSON_MEDIA_BYTES:100,storeLessonImage:()=>{stored++;}}});assert.equal((await route.POST(new Request('https://test',{method:'POST',body:'x'}))).status,403);}assert.equal(stored,0);
 const route=load('app/api/admin/explore/media/route.ts',{'@/lib/explore-admin':{resolveExploreAdmin:async()=>({})},'@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>false}});assert.equal((await route.POST(new Request('https://test',{method:'POST'}))).status,403);
});
test('authorized upload returns an unreviewed immutable reference and rejects oversized streams',async()=>{
 const route=load('app/api/admin/explore/media/route.ts',{'@/lib/explore-admin':{resolveExploreAdmin:async()=>({})},'@/lib/companion-request-origin':{isSameOriginCompanionRequest:()=>true},'@/lib/explore-media-server':{LESSON_MEDIA_BYTES:3,storeLessonImage:async()=>({...media,reviewed:false})}});
 const response=await route.POST(new Request('https://test',{method:'POST',headers:{'content-type':'image/png'},body:'ok'}));assert.equal(response.status,200);assert.equal((await response.json()).media.reviewed,false);
 assert.equal((await route.POST(new Request('https://test',{method:'POST',headers:{'content-type':'image/png'},body:'long'}))).status,413);
 const sql=fs.readFileSync('supabase/migrations/20261110180000_explore_cms_media.sql','utf8');assert.ok(sql.includes("false,5242880"));assert.ok(sql.includes("a->'reviewed' IS DISTINCT FROM 'true'::jsonb"));assert.ok(fs.readFileSync('lib/explore-media-server.ts','utf8').includes('upsert:false'));
});
test('media checks learner pairing and approved catalog before using storage, while CMS preview still works', async () => {
 const cases = [
  { mode: null, status: 404 }, { mode: 'caregiver', status: 404 },
  { mode: 'end-user', approved: false, status: 404 },
  { mode: 'end-user', approved: true, status: 200 },
  { mode: 'end-user', approved: true, missing: true, status: 404 },
  { mode: null, admin: true, status: 200 },
 ];
 for (const config of cases) {
  let downloads = 0;
  const db = { storage: { from: bucket => ({ download: async key => {
   downloads++; assert.equal(bucket, 'explore-lesson-media'); assert.equal(key, media.key);
   return config.missing ? { error: {} } : { data: new Blob(['image']) };
  } }) } };
  const route = load('app/api/companion/explore/media/[key]/route.ts', {
   '@/lib/companion-authorization': { resolveCompanionAccess: async () => ({ ok: Boolean(config.mode), mode: config.mode, profile: { language: 'my' } }) },
   '@/lib/explore-admin': { resolveExploreAdmin: async () => config.admin ? { supabase: db } : null },
   '@/lib/explore-approved-server': { exploreLanguage: language => language },
   '@/lib/explore-published': { canOpenPublishedMedia: async (key, language, client) => {
    assert.equal(client, db); assert.equal(key, media.key); assert.equal(language, 'my'); return config.approved;
   } },
   '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => db },
  });
  const response = await route.GET(new Request('https://test'), { params: Promise.resolve({ key: media.key }) });
  assert.equal(response.status, config.status);
  assert.equal(downloads, config.approved || config.admin ? 1 : 0);
  assert.match(response.headers.get('Cache-Control'), /no-store/);
 }
});
test('uploaded image renders in the existing frame with accessible description and private route',()=>{
 const component=load('app/assistant/explore-visual.tsx',{react:React,'react/jsx-runtime':jsx,'@/lib/explore-visuals':visuals,'@/lib/learner-copy':{getLearnerCopy:()=>({lang:'en'})},'@/lib/explore-copy':{getExploreCopy:()=>({exampleScreen:'Example screen'})}}).default;
 const html=renderToStaticMarkup(React.createElement(component,{id:null,media,language:'en'}));assert.ok(html.includes(`/api/companion/explore/media/${media.key}`));assert.ok(html.includes('alt="Example search field"'));assert.ok(html.includes('Original teaching image'));
});
