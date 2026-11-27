import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:()=>({})});return exports;}
const {loadParentHistoryPage}=load('lib/companion-history.ts');
const {restorePrependedScroll}=load('lib/companion-history-scroll.ts');
const id=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
// All rows share a transaction timestamp: role and ID must break ties.
const rows=Array.from({length:45},(_,i)=>({id:id(i+1),user_id:'own',created_at:'2026-10-10T10:00:00.123456+00:00',role:i%2?'assistant':'user',content:'fixture'}));
function client(){return {from(){let filters=[],order=[],limit=100,boundary;const q={select(){return q;},eq(k,v){filters.push([k,v]);return q;},order(k,o){order.push([k,o.ascending]);return q;},limit(n){limit=n;return q;},or(value){const match=value.match(/role\.eq\.(user|assistant),id\.lt\.([^)]*)/);boundary={role:match[1],id:match[2]};assert.ok(value.includes('.123456+00:00'));return q;},maybeSingle:async()=>({data:run()[0]??null}),then(resolve){return Promise.resolve({data:run()}).then(resolve);}};
function run(){return rows.filter(row=>filters.every(([k,v])=>row[k]===v)).filter(row=>!boundary||row.role>boundary.role||(row.role===boundary.role&&row.id<boundary.id)).sort((a,b)=>{for(const[k,asc]of order){if(a[k]!==b[k])return(a[k]<b[k]?-1:1)*(asc?1:-1);}return 0;}).slice(0,limit);}return q;}};}
test('20-row pages traverse equal timestamps without duplicates or skipped rows',async()=>{
 let cursor=null,seen=[];
 do{const page=await loadParentHistoryPage(client(),'own',cursor);assert.ok(page.history.length<=20);seen.push(...page.history.map(row=>row.id));cursor=page.nextCursor;}while(cursor);
 assert.equal(seen.length,45);assert.equal(new Set(seen).size,45);
});
test('malformed and foreign-profile cursors cannot select another profile',async()=>{
 await assert.rejects(loadParentHistoryPage(client(),'own','bad'));
 await assert.rejects(loadParentHistoryPage(client(),'foreign',id(1)));
});
test('prepend scroll adjustment preserves viewport offset and accounts for current position',()=>{
 const element={scrollHeight:1500,scrollTop:40};restorePrependedScroll(element,{height:900,top:40});assert.equal(element.scrollTop,640);
});
test('parent history opens at the newest message once and keeps the reading place when earlier messages are added',()=>{
 // The scroll box is the Astryx ChatLayout (found through the chat root); positioning and prepend restore run before paint.
 const ui=fs.readFileSync('app/assistant/assistant-client.tsx','utf8');
 assert.match(ui,/useLayoutEffect/);assert.match(ui,/querySelector<HTMLElement>\("\.astryx-chat-layout"\)/);
 assert.ok(ui.indexOf('box.scrollTop = box.scrollHeight')>-1);assert.match(ui,/restorePrependedScroll\(box, prepend\.current\)/);
 assert.ok(!/data-history-ready|data-history-loading/.test(ui),'the old reveal-after-positioning markup is gone');
});
