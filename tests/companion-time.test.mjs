import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/companion-time.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:()=>({})});
const {buildCompanionClock,resolveCompanionTimezone}=exports;
test('Yangon default includes exact UTC, local date, weekday, time and half-hour offset',()=>{
 const clock=buildCompanionClock(undefined,new Date('2026-10-10T00:00:00Z'));
 for(const expected of ['2026-10-10T00:00:00.000Z','Asia/Yangon','2026-10-10','Saturday','06:30:00','GMT+06:30'])assert.ok(clock.includes(expected));
});
test('local midnight crosses the UTC date boundary correctly',()=>{
 assert.ok(buildCompanionClock('Asia/Yangon',new Date('2026-10-09T17:29:59Z')).includes('23:59:59'));
 const next=buildCompanionClock('Asia/Yangon',new Date('2026-10-09T17:30:00Z'));
 assert.ok(next.includes('2026-10-10'));assert.ok(next.includes('00:00:00'));
});
test('DST spring gap and autumn repeated hour use the correct offset',()=>{
 const clock=instant=>buildCompanionClock('America/New_York',new Date(instant));
 assert.ok(clock('2026-03-08T06:59:59Z').includes('01:59:59'));
 assert.ok(clock('2026-03-08T07:00:00Z').includes('03:00:00'));
 assert.ok(clock('2026-11-01T05:30:00Z').includes('GMT-04:00'));
 assert.ok(clock('2026-11-01T06:30:00Z').includes('GMT-05:00'));
});
test('invalid identifiers fail rather than silently selecting another timezone',()=>{
 for(const zone of ['', 'Invalid/Zone','+06:30','MMT',' Asia/Yangon','Asia/Yangon\n'])assert.throws(()=>resolveCompanionTimezone(zone));
 assert.equal(resolveCompanionTimezone('Europe/Berlin'),'Europe/Berlin');
});
test('successive clock snapshots are fresh and independent of machine timezone',()=>{
 const first=buildCompanionClock('Asia/Yangon',new Date('2026-10-10T01:00:00Z'));
 const second=buildCompanionClock('Asia/Yangon',new Date('2026-10-10T01:00:01Z'));
 assert.notEqual(first,second);assert.ok(second.includes('07:30:01'));
});
