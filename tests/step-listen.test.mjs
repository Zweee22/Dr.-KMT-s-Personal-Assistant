import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { astryxModule, nodes as walk, textOf } from './helpers/astryx-fakes.mjs';
function load(file, deps = {}, globals = {}) {
 const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:n=>deps[n]??astryxModule(n),...globals}); return exports;
}
const copy=load('lib/learner-copy.ts'), labels=load('lib/explore-copy.ts',{'./learner-copy':copy});
const nodes=walk;const voice=load('lib/lesson-voice.ts');
function fixture({language='English', voices=[{lang:'en-GB',localService:true}],unsupported=false,fetchImpl=async()=>({ok:true,blob:async()=>({})}),playImpl=()=>Promise.resolve()}={}){
 const fetches=[],audios=[],revoked=[];
 class Audio{constructor(){this.src='';this.plays=[];audios.push(this);}play(){this.plays.push(this.src);return playImpl(this);}pause(){this.paused=true;}}
 const states=[],refs=[],slots=[],events={},docEvents={},spoken=[],timers=new Map();let s=0,r=0,e=0,cancelled=0,id=0;
 const synth={getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>cancelled++,addEventListener:(name,fn)=>events[name]=fn,removeEventListener:name=>delete events[name]};
 const doc={hidden:false,addEventListener:(name,fn)=>docEvents[name]=fn,removeEventListener:name=>delete docEvents[name]};
 const react={useState:v=>{const i=s++;if(!(i in states))states[i]=v;return[states[i],next=>states[i]=next];},useRef:v=>refs[r++]??={current:v},useEffect:(fn,deps)=>{const i=e++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j])){old?.cleanup?.();slots[i]={deps,run:fn};}}};
 const mod=load('app/assistant/step-listen.tsx',{react,'react/jsx-runtime':jsx,'@/lib/learner-copy':copy,'@/lib/explore-copy':labels,'@/lib/lesson-voice':voice},{window:unsupported?{}:{speechSynthesis:synth,SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}},document:doc,queueMicrotask, setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:n=>timers.delete(n),Audio,AbortController,fetch:(...args)=>{fetches.push(args);return fetchImpl(...args);},URL:{createObjectURL:()=>'blob:clip',revokeObjectURL:u=>revoked.push(u)}});
 let props={title:'Find a place',instruction:'Type a destination.',safetyNote:'Stay still.',active:true,language};
 const render=(next={})=>{props={...props,...next};s=r=e=0;const tree=nodes(mod.default(props));for(const slot of slots)if(slot.run){slot.cleanup=slot.run();delete slot.run;}return tree;};
 return{fetches,audios,revoked,render,spoken,events,docEvents,doc,timers,voices,mod,cancelled:()=>cancelled,unmount:()=>slots.forEach(slot=>slot.cleanup?.())};
}
const button=tree=>tree.find(n=>n.type==='button');const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('English Listen reads title, instruction and safety only on demand, supports Stop and ignores stale events',async()=>{
 const f=fixture();let tree=f.render();await flush();assert.equal(f.spoken.length,0);
 button(tree).props.onClick();assert.equal(f.spoken.length,1);const u=f.spoken[0];assert.equal(u.lang,'en-GB');assert.ok(u.text.includes('Find a place. Type a destination. Stay still.'));
 u.onstart();tree=f.render();assert.equal(button(tree).props['aria-pressed'],true);assert.ok([].concat(button(tree).props.children).some(c=>c?.props?.['aria-hidden']==='true'),'the button carries a speaker/stop icon');
 button(tree).props.onClick();assert.equal(f.cancelled(),2);assert.equal(button(f.render()).props['aria-pressed'],false);
 u.onerror();assert.ok(!f.render().some(n=>textOf(n)===labels.getExploreCopy().audioUnavailable));f.unmount();
});

test('Burmese uses only a Burmese voice and never falls back to English',async()=>{
 const f=fixture({language:'Burmese'});button(f.render()).props.onClick();await flush();assert.equal(f.spoken.length,0);assert.ok(f.render().some(n=>textOf(n)===labels.getExploreCopy('Burmese').noBurmeseVoice));
 f.voices.push({lang:'my-MM',localService:true});f.events.voiceschanged();button(f.render()).props.onClick();assert.equal(f.spoken[0].lang,'my-MM');f.spoken[0].onstart();f.unmount();
 const mixed=fixture();button(mixed.render({instruction:'နေရာကို ရှာပါ။'})).props.onClick();assert.equal(mixed.spoken.length,0);mixed.unmount();
});

test('unsupported browser and delayed voice lists give clear feedback without autoplay',async()=>{
 const f=fixture({unsupported:true});button(f.render()).props.onClick();await flush();assert.ok(f.render().some(n=>textOf(n)===labels.getExploreCopy().audioUnavailable));f.unmount();
 const g=fixture({voices:[]});g.render();await flush();assert.equal(g.spoken.length,0);g.voices.push({lang:'en-US',localService:false});g.events.voiceschanged();assert.equal(g.spoken.length,0);button(g.render()).props.onClick();assert.equal(g.spoken[0].lang,'en-US');g.spoken[0].onend();assert.equal(button(g.render()).props['aria-pressed'],false);g.unmount();
});

test('step/language changes, leaving Explore, opening chatbot and backgrounding cancel owned playback',()=>{
 for(const change of [{title:'Next step'}, {active:false}, {language:'Burmese'}]){
 const f=fixture();button(f.render()).props.onClick();f.spoken[0].onstart();const before=f.cancelled();f.render(change);assert.ok(f.cancelled()>before);f.unmount();
 }
 // Opening chat/leaving the guide unmounts the control in Explore.
 const f=fixture();button(f.render()).props.onClick();const before=f.cancelled();f.unmount();assert.ok(f.cancelled()>before);
 const g=fixture();button(g.render()).props.onClick();g.doc.hidden=true;g.docEvents.visibilitychange();assert.equal(button(g.render()).props['aria-pressed'],false);g.unmount();
});

test('speech errors and failure to start restore Listen with unavailable feedback',()=>{
 for(const mode of ['error','timeout']){const f=fixture();button(f.render()).props.onClick();if(mode==='error')f.spoken[0].onerror();else [...f.timers.values()][0]();assert.equal(button(f.render()).props['aria-pressed'],false);assert.ok(f.render().some(n=>textOf(n)===labels.getExploreCopy().audioUnavailable));f.unmount();}
});
test('icon-only control retains localized accessible Listen/Stop labels, native button and identical playback',()=>{
 for(const language of ['English','Burmese']) {
  const f=fixture({language,voices:[{lang:language==='Burmese'?'my-MM':'en-GB',localService:true}]});const c=labels.getExploreCopy(language);
  let tree=f.render({iconOnly:true});let control=button(tree);assert.equal(control.props['aria-label'],c.listen);assert.equal(control.props.type,'button');assert.equal(control.props.title,c.listen,'icon-only button; its label is also its tooltip');
  assert.ok(!nodes(control).some(n=>n.props.children===c.listen));control.props.onClick();assert.equal(f.spoken.length,1);
  tree=f.render();control=button(tree);assert.equal(control.props['aria-label'],c.stopAudio);assert.equal(control.props['aria-pressed'],true);control.props.onClick();assert.equal(button(f.render()).props['aria-pressed'],false);f.unmount();
 }
});

const clipPlays=f=>f.audios.flatMap(a=>a.plays).filter(src=>src==='blob:clip');
// The cloud path primes speechSynthesis inside the tap with one silent utterance (iPhone fallback); count only audible ones.
const voiced=f=>f.spoken.filter(u=>u.volume!==0);
test('cloud voice plays the server clip and does not use speechSynthesis',async()=>{
 const f=fixture();button(f.render({cloudVoice:true})).props.onClick();
 assert.deepEqual(f.audios[0].plays,[''],'the player is primed inside the tap');await flush();
 assert.equal(f.fetches[0][0],'/api/companion/listen');assert.equal(JSON.parse(f.fetches[0][1].body).text,'Find a place. Type a destination. Stay still.');
 assert.deepEqual(clipPlays(f),['blob:clip']);assert.equal(voiced(f).length,0);
 let tree=f.render();assert.equal(button(tree).props['aria-pressed'],true);assert.ok(tree.some(n=>textOf(n)===labels.getExploreCopy().audioPlaying));
 f.audios[0].onended();assert.equal(button(f.render()).props['aria-pressed'],false);assert.deepEqual(f.revoked,['blob:clip']);f.unmount();
 const g=fixture();button(g.render({cloudVoice:true})).props.onClick();await flush();g.doc.hidden=true;g.docEvents.visibilitychange();
 assert.ok(g.audios[0].paused);assert.deepEqual(g.revoked,['blob:clip']);assert.equal(button(g.render()).props['aria-pressed'],false);g.unmount();
});
test('server refusal, timeout and play rejection fall back to the phone voice',async()=>{
 const f=fixture({fetchImpl:async()=>({ok:false,status:429})});button(f.render({cloudVoice:true})).props.onClick();await flush();
 assert.equal(voiced(f).length,1);assert.ok(!f.render().some(n=>textOf(n)===labels.getExploreCopy().audioUnavailable));f.unmount();
 const g=fixture({fetchImpl:(url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted'))))});
 button(g.render({cloudVoice:true})).props.onClick();await flush();assert.equal(voiced(g).length,0);[...g.timers.values()][0]();await flush();assert.equal(voiced(g).length,1);g.unmount();
 const h=fixture({playImpl:a=>a.src?Promise.reject(new Error('NotAllowedError')):Promise.resolve()});button(h.render({cloudVoice:true})).props.onClick();await flush();
 assert.equal(voiced(h).length,1);assert.deepEqual(h.revoked,['blob:clip']);h.unmount();
});
test('stop during fetch never plays',async()=>{
 let answer;const f=fixture({fetchImpl:()=>new Promise(resolve=>answer=resolve)});button(f.render({cloudVoice:true})).props.onClick();
 assert.equal(button(f.render()).props['aria-pressed'],true);button(f.render()).props.onClick();assert.ok(f.fetches[0][1].signal.aborted);
 answer({ok:true,blob:async()=>({})});await flush();assert.deepEqual(clipPlays(f),[]);assert.equal(voiced(f).length,0);assert.equal(button(f.render()).props['aria-pressed'],false);f.unmount();
});
test('a prop change during cloud playback restores the Listen button',async()=>{
 const f=fixture();button(f.render({cloudVoice:true})).props.onClick();await flush();assert.equal(button(f.render()).props['aria-pressed'],true);
 f.render({title:'Next step'});assert.ok(f.audios[0].paused);assert.deepEqual(f.revoked,['blob:clip']);assert.equal(button(f.render()).props['aria-pressed'],false);f.unmount();
});
test('Burmese text never calls the server',async()=>{
 const f=fixture({voices:[{lang:'my-MM',localService:true}]});button(f.render({cloudVoice:true,title:'နေရာကို ရှာပါ။'})).props.onClick();await flush();
 assert.equal(f.fetches.length,0);assert.equal(voiced(f).length,1);f.unmount();
 const g=fixture();button(g.render({cloudVoice:true,instruction:'x'.repeat(1600)})).props.onClick();await flush();assert.equal(g.fetches.length,0);assert.equal(voiced(g).length,1);g.unmount();
});
test('cloud tap primes speech silently inside the tap so the phone-voice fallback can speak on iPhone',async()=>{
 const f=fixture({fetchImpl:async()=>({ok:false,status:503})});button(f.render({cloudVoice:true})).props.onClick();
 assert.equal(f.spoken.length,1,'primed synchronously, before any await');assert.equal(f.spoken[0].volume,0);assert.equal(f.spoken[0].text.trim(),'');
 await flush();assert.equal(voiced(f).length,1);assert.ok(voiced(f)[0].text.includes('Find a place.'));f.unmount();
 const g=fixture();button(g.render()).props.onClick();assert.equal(g.spoken.length,1,'the phone-only path is unchanged');assert.notEqual(g.spoken[0].volume,0);g.unmount();
 const h=fixture({unsupported:true});button(h.render({cloudVoice:true})).props.onClick();await flush();assert.equal(h.fetches.length,1,'unsupported speech still tries the AI clip');h.unmount();
});
test('English steps that will use the AI clip do not warn about a missing English phone voice',async()=>{
 const f=fixture({voices:[]});let tree=f.render({cloudVoice:true});await flush();tree=f.render();
 assert.ok(!tree.some(n=>textOf(n)===labels.getExploreCopy().noEnglishVoice));f.unmount();
 const g=fixture({voices:[]});g.render();await flush();assert.ok(g.render().some(n=>textOf(n)===labels.getExploreCopy().noEnglishVoice),'phone-only steps still warn');g.unmount();
 const h=fixture({voices:[]});h.render({cloudVoice:true,title:'နေရာကို ရှာပါ။'});await flush();assert.ok(h.render().some(n=>textOf(n)===labels.getExploreCopy().noBurmeseVoice),'Burmese still warns');h.unmount();
});
