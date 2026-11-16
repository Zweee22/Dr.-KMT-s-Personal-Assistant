// Shared test helper: the real lib/server-timing.ts (routes import it as '@/lib/server-timing').
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import asyncHooks from 'node:async_hooks';

const exports = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/server-timing.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
  { exports, require: name => { if (name === 'node:async_hooks') return asyncHooks; throw new Error(`unmocked ${name}`); }, performance, Map, Number, Math });
export const serverTiming = exports;
