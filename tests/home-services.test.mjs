import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function fixture() {
  let cursor = 0;
  const state = [], effects = [], writes = [], reads = [];
  const row = { home_address: 'Fixture home', has_elevator: true, home_notes: 'The Wi-Fi password is written on a card near the router', internet_provider: 'Fixture ISP', internet_service_phone: '123', wifi_network_name: 'Fixture network', electricity_notes: 'Fixture utility', notes: 'Connection instructions' };
  const client = { auth: { getUser: async () => ({ data: { user: { id: 'caregiver' } } }) }, from: table => {
    assert.equal(table, 'home_services');
    return { select: fields => { reads.push(fields); return { eq: (key, id) => { assert.equal(key, 'user_id'); assert.equal(id, 'profile'); return { maybeSingle: async () => ({ data: row }) }; } }; }, upsert: async (values, options) => { assert.equal(options.onConflict, 'user_id'); writes.push(values); return {}; } };
  } };
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/dashboard/home-services-section.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: name => ({ react: { useEffect: effect => effects.push(effect), useState: initial => { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; } }, 'react/jsx-runtime': { jsx, jsxs: jsx }, '@/lib/supabase/client': { createBrowserSupabaseClient: () => client }, '@/app/ui/states/state-views': { Skeleton: 'skeleton' } })[name] });
  function render() { cursor = 0; return exports.default({ caregiverId: 'caregiver', profileId: 'profile' }); }
  function nodes(node) { return node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : []; }
  return { render, nodes, effects, state, reads, writes, row };
}

test('caregiver retains home, internet, utilities and instructions without credential reads or writes', async () => {
  const f = fixture(); f.render(); f.effects[0]();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(f.reads[0].includes('wifi_network_name'));
  assert.ok(!f.reads[0].includes('wifi_password'));
  assert.ok(!Object.hasOwn(f.state[0], 'wifi_password'));
  const nodes = f.nodes(f.render());
  assert.equal(nodes.filter(n => n.type === 'input' && n.props.type === 'password').length, 0);
  assert.ok(JSON.stringify(nodes).includes('Keep passwords outside Care Companion'));
  for (let i = 0; i < 3; i++) {
    const forms = f.nodes(f.render()).filter(n => n.type === 'form');
    forms[i].props.onSubmit({ preventDefault() {} });
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(f.writes.length, 3);
  assert.equal(f.writes[0].home_notes, f.row.home_notes);
  assert.equal(f.writes[0].has_elevator, true);
  assert.equal(f.writes[1].wifi_network_name, f.row.wifi_network_name);
  assert.equal(f.writes[1].internet_provider, f.row.internet_provider);
  assert.equal(f.writes[1].internet_service_phone, f.row.internet_service_phone);
  assert.equal(f.writes[2].notes, f.row.notes);
  for (const write of f.writes) assert.ok(!Object.hasOwn(write, 'wifi_password'));
});

test('forward migration removes only the credential column and fails on dependencies', () => {
  const sql = fs.readFileSync('supabase/migrations/20261009120000_remove_wifi_password.sql', 'utf8').replace(/--[^\n]*/g, '').trim();
  assert.equal(sql.replace(/\s+/g, ' '), 'BEGIN; ALTER TABLE public.home_services DROP COLUMN wifi_password RESTRICT; COMMIT;');
});

test('context uses connection information but ignores a legacy credential property', () => {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/buildContext.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: () => ({ constitution: 'Fixture rules' }) });
  const context = exports.buildContext({}, null, [], [], [], {
    wifi_network_name: 'Fixture network', internet_provider: 'Fixture ISP', internet_service_phone: '123',
    home_notes: 'Look at the card near the router', wifi_password: 'SYNTHETIC_CREDENTIAL_MARKER',
  });
  assert.ok(context.includes('Fixture network'));
  assert.ok(context.includes('Fixture ISP'));
  assert.ok(!context.includes('Look at the card near the router'));
  assert.ok(!context.includes('SYNTHETIC_CREDENTIAL_MARKER'));
});
