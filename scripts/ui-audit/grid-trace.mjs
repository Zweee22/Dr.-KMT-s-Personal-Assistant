// Trace the elements on a companion screen whose box edges are off the 8px grid, in DOM order (the first one is
// usually the cause). usage: node grid-trace.mjs <base-url> <dir> [explore|question] [width]  (same <dir> as companion-audit)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [,, base, S, screen = 'question', W = '1440'] = process.argv;
const { link } = JSON.parse(readFileSync(S + '/comp/parent-pin.json', 'utf8'));
const b = await chromium.launch(); const w = +W;
const c = await b.newContext({ viewport: { width: w, height: 900 }, storageState: S + '/comp/parent-state.json', reducedMotion: 'reduce' }); const p = await c.newPage();
await p.route('**/api/**', r => (r.request().method() !== 'GET' && !/\/api\/companion\/explore$/.test(r.request().url().split('?')[0])) ? r.abort() : r.continue());
await p.goto(base + new URL(link).pathname); await p.waitForTimeout(3500);
await (w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: 'Explore' }) : p.locator('[data-bottom-item="explore"]')).click(); await p.waitForTimeout(2500);
if (screen !== 'explore') { await p.getByRole('button', { name: 'Use Google Translate' }).click(); await p.locator('[data-adaptive-question]').waitFor(); await p.waitForTimeout(2500); }
console.log(await p.evaluate(() => { const out = [];
  for (const el of document.querySelectorAll('.pt-wrap *, .pt-wrap')) { const cs = getComputedStyle(el); if (cs.display === 'inline' || cs.display === 'none' || el.closest('.pt-sr')) continue;
    const r = el.getBoundingClientRect(); if (!r.height) continue; const t = r.top + scrollY, bt = r.bottom + scrollY;
    out.push(`${(t % 8 || bt % 8) ? 'OFF' : 'ok '} ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} top=${t} h=${r.height} mt=${cs.marginTop} pt=${cs.paddingTop} lh=${cs.lineHeight} fs=${cs.fontSize}`); if (out.filter(l => l.startsWith("OFF")).length > 200) break; }
  return out.slice(0, 400).join('\n'); }));
await b.close();
