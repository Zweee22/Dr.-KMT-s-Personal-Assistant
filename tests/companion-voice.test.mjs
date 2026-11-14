import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { appSettingsDeps, appSettingsFake } from './helpers/app-settings-fake.mjs';
const settingsDeps = appSettingsDeps();
function load(file, deps, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: name => deps[name] ?? settingsDeps[name], Request, Response, File, Buffer, Blob, AbortSignal, AbortController, DOMException, ...globals });
  return exports;
}
function route(options = {}) {
  const calls = [];
  const deps = {
    openai: { default: class { constructor(config) { calls.push(['config',config]); this.audio = { transcriptions: { create: async input => { calls.push(['openai',input]); if (options.failure) throw Error('private detail'); return { text: options.text ?? 'Hello' }; } } }; } } },
    '@/lib/companion-authorization': { resolveCompanionAccess: async () => options.access ?? { ok: true, mode: 'end-user', user: { id: 'fixture' }, profile: { id: 'fixture-profile' } } },
    '@/lib/companion-request-origin': { isSameOriginCompanionRequest: () => options.origin !== false },
    '@/lib/supabase/admin': { createPrivilegedSupabaseClient: () => ({ rpc: async (name,args) => { calls.push(['quota',name,args]); return options.quota ?? { data: true }; } }) },

    ...(options.deps ?? {}),
  };
  const handler = load('app/api/companion/transcribe/route.ts',deps,{process:{env:{OPENAI_API_KEY:'test-placeholder'}}});
  const body = options.body ?? Buffer.from([0,0,0,12,102,116,121,112,77,52,65,32]);
  return { calls, post: () => handler.POST(new Request('https://test.invalid/api/companion/transcribe', { method:'POST', headers:{'content-type': options.mime ?? 'audio/mp4'}, body })) };
}
test('transcription is parent-only, same-origin and refuses malformed/oversized recordings before billing', async () => {
  for (const options of [{origin:false},{access:{ok:false}},{access:{ok:true,mode:'caregiver'}},{mime:'text/plain'},{body:Buffer.from('bad')},{body:Buffer.alloc(2*1024*1024+1)}]) {
    const f = route(options), response = await f.post();
    assert.ok([400,403,413].includes(response.status));
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(f.calls.some(c=>c[0]==='openai'||c[0]==='quota'),false);
  }
});
test('persistent quota failure fails closed; exhausted quota gives friendly typed-input fallback', async () => {
  for (const quota of [{data:false},{data:null},{error:{message:'private detail'},data:true}]) {
    const f = route({quota}), response = await f.post();
    assert.equal(response.status,quota.data===false?429:503);
    assert.equal(f.calls.some(c=>c[0]==='openai'),false);
    assert.ok(!(await response.text()).includes('private detail'));
  }
});
test('MP4 and WebM transcribe with bounded settings, verified identity and no chat submission', async () => {
  for (const options of [{},{mime:'audio/webm;codecs=opus',body:Buffer.from([0x1a,0x45,0xdf,0xa3,0])}]) {
    const f=route(options), response=await f.post();
    assert.equal(response.status,200); assert.deepEqual(await response.json(),{text:'Hello'});
    assert.equal(f.calls.find(c=>c[0]==='quota')[1],'admit_companion_transcription');
    const input=f.calls.find(c=>c[0]==='openai')[1]; assert.equal(input.model,'gpt-4o-mini-transcribe'); assert.ok(input.file.size<=2*1024*1024);
    assert.equal(f.calls[0][1].maxRetries,0); assert.equal(f.calls[0][1].timeout,30000);
  }
});
test('provider failure and empty speech return generic errors without leaking internal details', async () => {
  for (const options of [{failure:true},{text:'  '}]) {
    const f=route(options), response=await f.post(); assert.equal(response.status,options.failure?503:422);
    assert.ok(!(await response.text()).includes('private detail'));
  }
});
function recorderFixture({ denied=false, unsupported=false, pendingTranscript=false }={}) {
  const states=[], refs=[], effects=[], transcripts=[], requests=[];
  let index=0, refIndex=0, instance, tick, now=0, stopped=0, finish;
  const react={useState:initial=>{const n=index++;if(!(n in states))states[n]=initial;return [states[n],value=>states[n]=value];},useRef:initial=>refs[refIndex++]??(refs[refIndex-1]={current:initial}),useCallback:fn=>fn,useEffect:fn=>effects.push(fn)};
  class Recorder {
    static isTypeSupported(type) { return type==='audio/mp4'; }
    constructor(){
      // Capture the simulated native recorder for lifecycle assertions.
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      instance=this;this.state='inactive';}
    start(){this.state='recording';}
    stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['audio'])});this.pending=this.onstop?.();}
  }
  const component=load('app/assistant/voice-input.tsx',{react,'react/jsx-runtime':jsx},{
    navigator:unsupported?{}:{mediaDevices:{getUserMedia:async()=>{if(denied)throw new DOMException('denied','NotAllowedError');return {getTracks:()=>[{stop:()=>stopped++}]};}}},MediaRecorder:Recorder,
    document:{addEventListener(){},removeEventListener(){},hidden:false},
    Date:{now:()=>now},setInterval:fn=>{tick=fn;return 1;},clearInterval(){},
    fetch:async(url)=>{requests.push(url);if(pendingTranscript)await new Promise(resolve=>{finish=resolve;});return Response.json({text:'spoken words'});},
  });
  const render=()=>{index=0;refIndex=0;return component.default({disabled:false,onTranscript:text=>transcripts.push(text)});};
  const elements=node=>node&&typeof node==='object'?[node,...[node.props?.children].flat(Infinity).flatMap(elements)]:[];
  const button=label=>elements(render()).find(n=>n.type==='button'&&(n.props['aria-label']===label||n.props.children===label));
  render(); effects[0]();
  return {states,transcripts,requests,button,recording:()=>instance,advance:()=>{now=60000;tick();},stopped:()=>stopped,finish:()=>finish()};
}
test('record, Stop and automatic 60-second stop populate draft callback only and release microphone',async()=>{
  for(const auto of [false,true]){
    const f=recorderFixture();await f.button('Record a voice message').props.onClick();
    await new Promise(resolve=>setImmediate(resolve)); assert.equal(f.states[0],'recording');
    if(auto)f.advance();else f.button('Stop').props.onClick();
    await f.recording().pending;
    assert.deepEqual(f.transcripts,['spoken words']); assert.deepEqual(f.requests,['/api/companion/transcribe']);assert.ok(f.stopped()>0);assert.equal(f.states[0],'idle');
  }
});
test('Cancel discards recording without upload and permission/unsupported errors remain visible',async()=>{
  const f=recorderFixture();await f.button('Record a voice message').props.onClick();await new Promise(resolve=>setImmediate(resolve));
  f.button('Cancel').props.onClick();await f.recording().pending;
  assert.equal(f.requests.length,0);assert.equal(f.transcripts.length,0);assert.ok(f.stopped()>0);
  for(const options of [{denied:true},{unsupported:true}]){const g=recorderFixture(options);await g.button('Record a voice message').props.onClick();await new Promise(resolve=>setImmediate(resolve));assert.ok(g.states[2]);assert.equal(g.requests.length,0);}
});

test('Cancel during transcription suppresses a late result without modifying the draft',async()=>{
  const f=recorderFixture({pendingTranscript:true});f.button('Record a voice message').props.onClick();await new Promise(resolve=>setImmediate(resolve));
  f.button('Stop').props.onClick();assert.equal(f.states[0],'transcribing');
  f.button('Cancel').props.onClick();f.finish();await f.recording().pending;
  assert.equal(f.transcripts.length,0);assert.equal(f.states[0],'idle');
});

test('voice input switched off by an administrator refuses before access checks, quota or transcription', async () => {
  const f = route({ deps: { '@/lib/app-settings': appSettingsFake({ features: { voiceInput: false } }) } });
  const response = await f.post();
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'feature_disabled');
  assert.ok(!f.calls.some(([kind]) => kind === 'quota' || kind === 'openai'));
});
