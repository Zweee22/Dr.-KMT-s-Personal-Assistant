import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { uiDeps } from './helpers/ui-fakes.mjs';

const nodes = node => node && typeof node === 'object' ? [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)] : [];

function screen({ user = { email: 'carer@example.invalid', is_anonymous: false }, wrongCurrent = false, updateError = null } = {}) {
  const values = [], calls = [];
  let cursor = 0;
  const react = { useState(initial) { const i = cursor++; if (!(i in values)) values[i] = initial; return [values[i], next => { values[i] = next; }]; } };
  const auth = {
    getUser: async () => ({ data: { user }, error: null }),
    signInWithPassword: async credentials => { calls.push(['verify', credentials]); return { error: wrongCurrent ? { message: 'Invalid login credentials' } : null }; },
    updateUser: async value => { calls.push(['update', value]); return { error: updateError }; },
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/dashboard/change-password.tsx', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require: name => ({ ...uiDeps, react, 'react/jsx-runtime': jsx, '@/lib/supabase/client': { createBrowserSupabaseClient: () => ({ auth }) } })[name] });
  const render = () => { cursor = 0; return nodes(exports.default()); };
  const fill = (current, next, confirmation) => { values[0] = current; values[1] = next; values[2] = confirmation; };
  const submit = async () => { await render().find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); return render(); };
  const text = tree => tree.filter(n => n.props?.role).map(n => `${n.props.role}:${[n.props.children].flat().join('')}`);
  return { calls, fill, submit, text, values };
}

test('change password re-verifies the current password, then updates exactly once and clears the fields', async () => {
  const s = screen();
  s.fill('old-password', 'new-password-123', 'new-password-123');
  const tree = await s.submit();
  assert.equal(JSON.stringify(s.calls), JSON.stringify([['verify', { email: 'carer@example.invalid', password: 'old-password' }], ['update', { password: 'new-password-123' }]]));
  assert.deepEqual([s.values[0], s.values[1], s.values[2]], ['', '', '']);
  assert.ok(s.text(tree).some(line => line.startsWith('status:Your password has been changed')));
});

test('wrong current password, mismatch, short, unchanged or anonymous sessions never call updateUser', async () => {
  const wrong = screen({ wrongCurrent: true });
  wrong.fill('bad', 'new-password-123', 'new-password-123');
  assert.ok(wrong.text(await wrong.submit()).some(line => line === 'alert:The current password is incorrect.'));
  for (const [current, next, confirmation] of [['old-password', 'new-password-123', 'different-123'], ['old-password', 'short', 'short'], ['same-password', 'same-password', 'same-password']]) {
    const s = screen();
    s.fill(current, next, confirmation);
    await s.submit();
    assert.equal(s.calls.length, 0);
  }
  const parent = screen({ user: { email: undefined, is_anonymous: true } });
  parent.fill('old-password', 'new-password-123', 'new-password-123');
  await parent.submit();
  assert.equal(parent.calls.length, 0);
  assert.equal(wrong.calls.filter(([kind]) => kind === 'update').length, 0);
});

test('a rejected update (e.g. weak password) shows an error and keeps the form for retry', async () => {
  const s = screen({ updateError: { message: 'Password should contain at least one number.' } });
  s.fill('old-password', 'new-password', 'new-password');
  const tree = await s.submit();
  assert.ok(s.text(tree).some(line => line.startsWith('alert:The password could not be changed.') && line.includes('at least one number')));
  assert.equal(s.values[1], 'new-password');
});
