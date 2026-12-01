// Companion (parent) UI audit: font sizes, weights, line heights and the 8px grid on Explore, a lesson question,
// the 'Try this' sheet, 'Ask my caregiver', the overview, Games (topics, card, arrange, card browser, card list) and Ask, at 1440/820/390. Read-only: every write is blocked,
// the saved-guides list is a sample served in the browser only.
// usage (from a folder with 'npm i playwright'): node companion-audit.mjs <base-url> <dir> [verbose]
//   <dir>/comp/parent-pin.json = { "link": "<companion pairing link>" }, <dir>/comp/parent-state.json = Playwright storageState
//   of a paired TEST parent session (pair via the portal's Companion Access > Set new PIN; PINs are single-use).
// Never commit those two files.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [,, base, S, verbose] = process.argv;
const { link } = JSON.parse(readFileSync(S + '/comp/parent-pin.json', 'utf8'));
const path = new URL(link).pathname;
const audit = () => { const res = { x: [0, 0], y: [0, 0], off: {}, sizes: {}, weights: {}, lh: {} };
  for (const el of document.querySelectorAll('.pt-page [class*="pt-"], .pt-page main, .pt-page header, .pt-page section, .pt-page h2, .pt-page h3, .pt-page p, .pt-page button, .pt-page figure')) {
    if (el.closest('.pt-sr, .pt-skel, [hidden]') || el.closest('[data-companion-bar], [data-companion-bottom-bar]')) continue;
    let rot = false; for (let a = el; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).transform !== 'none') { rot = true; break; } if (rot) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const name = el.tagName.toLowerCase() + '.' + [...el.classList].filter(c => c.startsWith('pt-')).slice(0, 2).join('.');
    if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      const fs = cs.fontSize; (res.sizes[fs] ??= new Set()).add(name); (res.weights[cs.fontWeight] ??= new Set()).add(name);
      const lh = parseFloat(cs.lineHeight); if (!isNaN(lh) && lh % 8) (res.lh[lh] ??= new Set()).add(name); }
    if (cs.display === 'inline') continue;
    const sheet = el.closest('.pt-sheet'); if (el.matches('.pt-sheet, .pt-sheet-wrap, .pt-sheet-backdrop')) continue;
    // Inside a sheet (fixed to the screen), measure from the sheet's own corner.
    const o = sheet ? sheet.getBoundingClientRect() : { top: -scrollY, left: -scrollX };
    const e = { top: r.top - o.top, bottom: r.bottom - o.top, left: r.left - o.left, right: r.right - o.left };
    for (const [k, v] of Object.entries(e)) { const axis = k === 'top' || k === 'bottom' ? 'y' : 'x'; const ok = Math.abs(v - Math.round(v / 8) * 8) < 0.5;
      res[axis][ok ? 0 : 1]++; if (!ok) { const key = `${axis} ${name}`; (res.off[key] ??= new Set()).add(`${k}=${Math.round(v * 10) / 10}`); } }
  }
  for (const k of ['off', 'sizes', 'weights', 'lh']) res[k] = Object.fromEntries(Object.entries(res[k]).map(([a, v]) => [a, [...v].slice(0, 4)])); return res; };
// Sample medication day (browser only; TEST – Father has no medicines).
const dose = (id, t, name, status) => ({ id, localDate: '2026-12-01', localTime: t, timezone: 'Asia/Yangon', name, instructions: 'One tablet after breakfast.', scheduledAt: '2026-12-01T01:30Z', requiresReview: false, resolution: null, revision: status ? 1 : 0, status, reportedAt: status ? '2026-12-01T02:00:00Z' : null, reports: status ? [{ revision: 1, status, reportedAt: '2026-12-01T02:00:00Z' }] : [] });
const medsSample = { date: '2026-12-01', today: '2026-12-01', minDate: '2026-09-01', timezone: 'Asia/Yangon', ambiguousCount: 0, occurrences: [dose('a', '08:00:00', 'Metformin 500 mg', 'taken'), dose('b', '20:00:00', 'Amlodipine 5 mg', null)] };
const total = { x: [0, 0], y: [0, 0] }; const off = {}, sizes = {}, weights = {}, lh = {};
const b = await chromium.launch(); const errs = [];
for (const [tag, w, h] of [['laptop', 1440, 900], ['tablet', 820, 1180], ['phone', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 1000, storageState: S + '/comp/parent-state.json', reducedMotion: 'reduce' }); const p = await c.newPage();
  await p.route('**/api/**', r => { const u = r.request().url();
    if (r.request().method() !== 'GET' && !/\/api\/companion\/explore$/.test(u.split('?')[0])) return r.abort();
    if (r.request().method() === 'GET' && /\/api\/companion\/medications(\?|$)/.test(u)) return r.fulfill({ json: medsSample });
    if (r.request().method() === 'GET' && /\/api\/companion\/explore\/saved(\?|$)/.test(u) && !u.includes('id=')) return r.fulfill({ json: { guides: [
      { id: 's1', title: 'How do I use Google Translate?', language: 'en', saved_at: '2026-11-28T10:00:00Z' },
      { id: 's2', title: 'Using Google Maps to find the clinic', language: 'en', saved_at: '2026-11-20T10:00:00Z' } ] } });
    return r.continue(); });
  p.on('pageerror', e => errs.push(e.message.split('\n')[0]));
  const take = async where => { const r = await p.evaluate(audit); for (const a of ['x', 'y']) { total[a][0] += r[a][0]; total[a][1] += r[a][1]; }
    for (const [dst, src] of [[off, r.off], [sizes, r.sizes], [weights, r.weights], [lh, r.lh]]) for (const [k, v] of Object.entries(src)) (dst[k] ??= new Set()).add(`${tag} ${where}: ${v.join(' ')}`); };
  await p.goto(base + path); await p.waitForTimeout(3500);
  await (w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: 'Explore' }) : p.locator('[data-bottom-item="explore"]')).click(); await p.waitForTimeout(2500); await take('explore');
  await p.getByRole('button', { name: 'Use Google Translate', exact: true }).click(); await p.locator('[data-adaptive-question]').waitFor({ timeout: 20000 }); await p.waitForTimeout(2500); await take('question');
  await p.locator('.pt-answer.is-no').click(); await p.waitForTimeout(600); await take('try-this');
  const ask = p.locator('.pt-sheet').getByRole('button', { name: 'Ask my caregiver' }); if (await ask.count()) { await ask.click(); await p.waitForTimeout(600); await take('ask'); await p.keyboard.press('Escape'); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Review lesson' }).click(); await p.waitForTimeout(500); await take('overview');
  // Games (progress lives in localStorage only) and the Ask screen (nothing is sent).
  const nav = async (wide, narrow) => { await p.goto(base + path); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelector('nextjs-portal')?.remove()); /* dev-only badge covers the bottom bar */ if (w < 1024) { await p.locator('[data-bottom-item="home"]').click(); await p.waitForTimeout(800); } await (w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: wide }) : narrow(p)).click(); await p.waitForTimeout(1200); };
  await nav('Games', q => q.getByRole('button', { name: /games/i }).first()); await take('games');
  await p.locator('[data-game-topics] [data-suit="spades"]').click(); await p.waitForTimeout(800); await take('game-card');
  await p.locator('.pt-game-challenge button').click(); await p.waitForTimeout(800); await take('arrange');
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('care-companion:card-game')) localStorage.removeItem(k); });
  await nav('Games', q => q.getByRole('button', { name: /games/i }).first()); await p.locator('[data-game-topics] .pt-tile').last().click(); await p.waitForTimeout(800); await take('card-browser');
  await p.locator('[data-topic-list] [data-suit="clubs"]').click(); await p.waitForTimeout(1500); await take('card-list');
  await nav('Ask', q => q.locator('[data-bottom-item="chat"]')); await take('ask-chat');
  await p.goto(base + '/companion/medications'); await p.waitForTimeout(3000); await take('medications');
  await c.close();
}
await b.close();
const show = (title, o) => { console.log(title); for (const [k, v] of Object.entries(o).sort()) console.log('  ', k, '→', [...v].slice(0, verbose ? 6 : 2).join(' | ').slice(0, 300)); };
show('font sizes:', sizes); show('weights:', weights); show('line heights not on 8:', lh);
for (const a of ['x', 'y']) console.log(`${a.toUpperCase()} edges on 8px grid: ${total[a][0]} / ${total[a][0] + total[a][1]} (${Math.round(total[a][0] / (total[a][0] + total[a][1]) * 100)}%)`);
console.log('off-grid kinds:', Object.keys(off).length); for (const [k, v] of Object.entries(off).sort((a, b) => b[1].size - a[1].size).slice(0, 30)) console.log('  ', k, '→', [...v][0].slice(0, 160));
console.log('errors:', errs.length ? [...new Set(errs)] : 'none');
