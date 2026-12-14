// Shared test helper: real settings schema/defaults plus a fake settings reader.
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function transpile(file, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => deps[name], Number, Object, JSON, Set, Array });
  return exports;
}

export const instructions = transpile('lib/companion-instructions.ts', {});
export const lessonVoice = transpile('lib/lesson-voice.ts', {});
export const lessonAuthoringDefaults = transpile('lib/lesson-authoring-defaults.ts', {});
export const schema = transpile('lib/app-settings-schema.ts', { './companion-instructions': instructions, './lesson-voice': lessonVoice, './lesson-authoring-defaults': lessonAuthoringDefaults });
export const aiBehavior = transpile('lib/ai-behavior.ts', { './companion-instructions': instructions });
export const clarification = transpile('lib/explore-clarification.ts', {});
export const exploreGeneration = transpile('lib/explore-generation-instructions.ts', {});
export const defaults = () => JSON.parse(JSON.stringify(schema.DEFAULT_APP_SETTINGS));

/** Fake for '@/lib/app-settings'. `patch` deep-merges over defaults, e.g. { features: { explore: false } }. */
export function appSettingsFake(patch = {}) {
  const merge = (base, change) => {
    if (!change || typeof change !== 'object' || Array.isArray(change)) return change === undefined ? base : change;
    return Object.fromEntries(Object.keys(base).map(key => [key, merge(base[key], change[key])]));
  };
  const settings = merge(defaults(), patch);
  return {
    getAppSettings: async () => settings,
    invalidateAppSettings() {},
    featureDisabledResponse: () => Response.json({ code: 'feature_disabled', error: 'This feature is currently turned off.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }),
  };
}

/** Both module ids a route or page may import. */
export const appSettingsDeps = (patch) => ({ '@/lib/app-settings': appSettingsFake(patch), '@/lib/app-settings-schema': schema, './companion-instructions': instructions, '@/lib/companion-instructions': instructions, '@/lib/ai-behavior': aiBehavior, '@/lib/explore-generation-instructions': exploreGeneration, '@/lib/explore-clarification': clarification });
