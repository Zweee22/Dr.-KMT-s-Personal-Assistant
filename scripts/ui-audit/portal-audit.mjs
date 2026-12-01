// Caregiver portal audit: 8px grid on portal pages and every My people section, at 1440/820/390.
// usage: node portal-audit.mjs <base-url> <cred.json> [verbose]   cred.json = { "email", "pw" } of a TEST caregiver (never commit it)
// usage: node grid.mjs <base> <cred> [verbose]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [,, base, cred, verbose] = process.argv;
const { email, pw } = JSON.parse(readFileSync(cred, 'utf8'));
const b = await chromium.launch();
const c0 = await b.newContext(); const p0 = await c0.newPage();
await p0.goto(base + '/login'); await p0.locator('input[type=email]').fill(email); await p0.locator('input[type=password]').first().fill(pw);
await p0.locator('button[type=submit]').first().click(); await p0.waitForURL(u => !u.pathname.startsWith('/login')).catch(() => {});
const state = await c0.storageState(); await c0.close();
const pages = ['/', '/courses', '/courses/create', '/dashboard', '/zz-preview/portal', '/zz-preview/portal/lesson', '/zz-preview/portal/editor', '/zz-preview/portal/published'];
const audit = () => { const res = { x: [0, 0], y: [0, 0], off: {} };
  for (const el of document.querySelectorAll('.pt-page [class*="pt-"], .pt-page main, .pt-page header')) {
    if ([...el.classList].some(k => /^x[0-9a-z]{6,}/.test(k)) || el.closest('.pt-legacy, .pt-lesson, .pt-sr, .pt-skel')) continue;
    let rot = false; for (let a = el; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).transform !== 'none') { rot = true; break; } if (rot) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.display === 'inline' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const e = { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left + scrollX, right: r.right + scrollX };
    const name = '.' + [...el.classList].filter(c => c.startsWith('pt-')).slice(0, 2).join('.');
    for (const [k, v] of Object.entries(e)) { const axis = k === 'top' || k === 'bottom' ? 'y' : 'x'; const ok = Math.abs(v - Math.round(v / 8) * 8) < 0.5;
      res[axis][ok ? 0 : 1]++; if (!ok) { const key = `${axis} ${name}`; res.off[key] ??= new Set(); res.off[key].add(`${k}=${Math.round(v * 10) / 10}(%8=${Math.round((v % 8) * 10) / 10})`); } }
  }
  res.off = Object.fromEntries(Object.entries(res.off).map(([k, v]) => [k, [...v].slice(0, 3)])); return res; };
const total = { x: [0, 0], y: [0, 0] }; const offAll = {};
for (const [tag, w, h] of [['laptop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, storageState: state, reducedMotion: 'reduce' }); const p = await c.newPage();
  const take = async where => { const r = await p.evaluate(audit); for (const a of ['x', 'y']) { total[a][0] += r[a][0]; total[a][1] += r[a][1]; }
    for (const [k, v] of Object.entries(r.off)) (offAll[k] ??= new Set()).add(`${tag}${where}: ${v.join(' ')}`); };
  for (const path of pages) { await p.goto(base + path, { waitUntil: 'load' }); await p.waitForTimeout(1800); await take(path); }
  await p.goto(base + '/dashboard'); await p.waitForSelector('.pt-sections', { timeout: 30000 });
  for (const s of ['About', 'Help requests', 'Health', 'Medications', 'Home', 'Reference Photos', 'Companion Access', 'Shared lessons']) {
    await p.locator('.pt-sections button', { hasText: s }).click(); await p.waitForTimeout(2500); await take('/dashboard:' + s); }
  await c.close();
}
await b.close();
for (const a of ['x', 'y']) console.log(`${a.toUpperCase()} edges on the 8px grid: ${total[a][0]} / ${total[a][0] + total[a][1]} (${Math.round(total[a][0] / (total[a][0] + total[a][1]) * 100)}%)`);
const ranked = Object.entries(offAll).sort((a, b) => b[1].size - a[1].size);
console.log(`off-grid component kinds: ${ranked.length}`);
for (const [k, v] of ranked.slice(0, verbose ? 60 : 25)) console.log(' ', k, '→', [...v][0]);
