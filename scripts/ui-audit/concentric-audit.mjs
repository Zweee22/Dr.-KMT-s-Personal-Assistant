// Concentric corner audit: for each rounded box sitting near a corner of a rounded container, expected radius =
// max(R - inset, R / 2), inset = distance from the container's outer edge (padding + border) to the child.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
// usage: node concentric-audit.mjs <base-url> <dir> (same <dir>/comp files as companion-audit.mjs). Read-only: writes blocked.
const [,, base, S] = process.argv;
const { link } = JSON.parse(readFileSync(S + '/comp/parent-pin.json', 'utf8'));
const sample = { guides: [{ id: 's1', title: 'How do I use Google Translate?', language: 'en', saved_at: '2026-11-28T10:00:00Z' }] };
const chat = { messages: [{ id: 'a', sender: 'user', text: 'Hi' }, { id: 'b', sender: 'assistant', text: 'Hello' }], nextCursor: null };
const audit = () => { const bad = {}, ok = [0];
  const rad = e => parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0;
  const rotated = e => { for (let a = e; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).transform !== 'none') return true; return false; };
  for (const el of document.querySelectorAll('.pt-page *')) {
    const r = Math.max(...['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].map(k => parseFloat(getComputedStyle(el)[k]) || 0)); if (!r) continue; const b = el.getBoundingClientRect(); if (!b.width || r >= Math.min(b.width, b.height) / 2 - 0.5 || rotated(el)) continue; // pills/circles are concentric by shape
    let p = el.parentElement; while (p && !(rad(p) > 0 && !(rad(p) >= Math.min(p.getBoundingClientRect().width, p.getBoundingClientRect().height) / 2 - 0.5))) p = p.parentElement;
    if (!p || !p.closest('.pt-page')) continue; const pb = p.getBoundingClientRect();
    const L = b.left - pb.left, Rt = pb.right - b.right, T = b.top - pb.top, Bm = pb.bottom - b.bottom;
    const cs = getComputedStyle(el), pcs = getComputedStyle(p);
    for (const [x, y, prop] of [[L, T, 'borderTopLeftRadius'], [Rt, T, 'borderTopRightRadius'], [L, Bm, 'borderBottomLeftRadius'], [Rt, Bm, 'borderBottomRightRadius']]) {
      const outer = parseFloat(pcs[prop]) || 0; if (!outer || x < 0 || y < 0 || x > outer || y > outer) continue; // only children sitting in that corner
      const want = Math.max(outer - Math.min(x, y), outer / 2), have = parseFloat(cs[prop]) || 0;
      const name = el.tagName.toLowerCase() + '.' + [...el.classList].filter(c => c.startsWith('pt-')).join('.') + ' in .' + [...p.classList].filter(c => c.startsWith('pt-')).slice(0, 2).join('.');
      if (Math.abs(have - want) > 1) bad[name] = `${prop}=${have} want=${Math.round(want * 10) / 10} (R=${outer}, inset=${Math.round(Math.min(x, y))})`; else ok[0]++; } }
  return { ok: ok[0], bad }; };
const dose = (id, status) => ({ id, localDate: '2026-12-01', localTime: '08:00:00', timezone: 'Asia/Yangon', name: 'Sample medicine', instructions: 'One tablet.', scheduledAt: '2026-12-01T01:30Z', requiresReview: false, resolution: null, revision: status ? 1 : 0, status, reportedAt: null, reports: [] });
const meds = { date: '2026-12-01', today: '2026-12-01', minDate: '2026-09-01', timezone: 'Asia/Yangon', ambiguousCount: 0, occurrences: [dose('a', 'taken'), dose('b', null)] };
const b = await chromium.launch(); const all = {}; let okAll = 0;
for (const [tag, w, h] of [['laptop', 1440, 900], ['phone', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, storageState: S + '/comp/parent-state.json', reducedMotion: 'reduce' }); const p = await c.newPage();
  await p.route('**/api/**', r => { const u = new URL(r.request().url()); if (r.request().method() !== 'GET' && u.pathname !== '/api/companion/explore') return r.abort();
    if (u.pathname === '/api/chat') return r.fulfill({ json: chat }); if (u.pathname === '/api/companion/medications') return r.fulfill({ json: meds }); if (u.pathname === '/api/companion/explore/saved' && !u.search.includes('id=')) return r.fulfill({ json: sample }); return r.continue(); });
  const take = async where => { const r = await p.evaluate(audit); okAll += r.ok; for (const [k, v] of Object.entries(r.bad)) (all[k] ??= []).push(`${tag} ${where}: ${v}`); };
  const nav = name => w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: name }) : p.locator(`[data-bottom-item="${{ Home: 'home', Ask: 'chat', Explore: 'explore', Messages: 'messages', 'My info': 'info' }[name]}"]`);
  await p.goto(base + new URL(link).pathname); await p.waitForTimeout(3500); await take('home');
  for (const n of ['Ask', 'Explore', 'My info']) { await nav(n).click(); await p.waitForTimeout(2500); await take(n); }
  await nav('Explore').click(); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Use Google Translate', exact: true }).click(); await p.locator('[data-adaptive-question]').waitFor(); await p.waitForTimeout(1500); await take('question');
  await p.locator('.pt-answer.is-no').click(); await p.waitForTimeout(500); await take('try-this');
  const ask = p.locator('.pt-sheet').getByRole('button', { name: 'Ask my caregiver' }); if (await ask.count()) { await ask.click(); await p.waitForTimeout(500); await take('ask'); }
  // Games (progress is device-only localStorage; cleared afterwards)
  await p.goto(base + new URL(link).pathname); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelector('nextjs-portal')?.remove());
  if (w < 1024) { await p.locator('[data-bottom-item="home"]').click(); await p.waitForTimeout(800); }
  await (w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: 'Games' }) : p.getByRole('button', { name: /games/i }).first()).click(); await p.waitForTimeout(1200); await take('games');
  await p.locator('[data-game-topics] [data-suit="spades"]').click(); await p.waitForTimeout(800); await take('game-card');
  await p.locator('[data-card-open]').click(); await p.waitForTimeout(400); await take('lightbox'); await p.keyboard.press('Escape');
  await p.locator('.pt-game-challenge button').click(); await p.waitForTimeout(800); await take('arrange');
  await p.locator('[data-game-arrangement] button').first().click(); await take('arrange-selected');
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('care-companion:card-game')) localStorage.removeItem(k); });
  await p.goto(base + new URL(link).pathname); await p.waitForTimeout(3000); await p.evaluate(() => document.querySelector('nextjs-portal')?.remove());
  if (w < 1024) { await p.locator('[data-bottom-item="home"]').click(); await p.waitForTimeout(800); }
  await (w >= 1024 ? p.locator('[data-companion-wide-nav] button', { hasText: 'Games' }) : p.getByRole('button', { name: /games/i }).first()).click(); await p.waitForTimeout(1200);
  await p.locator('[data-game-topics] .pt-tile').last().click(); await p.locator('.pt-game-lookup summary').click(); await take('card-browser');
  await p.locator('[data-topic-list] [data-suit="clubs"]').click(); await p.waitForTimeout(1200); await take('card-list');
  await p.locator('.pt-card-pick').first().click(); await p.waitForTimeout(800); await take('card-detail');
  await p.goto(base + '/companion/medications'); await p.waitForTimeout(3000); await take('medications');
  await c.close();
}
await b.close();
console.log('concentric pairs ok:', okAll, '| wrong kinds:', Object.keys(all).length);
for (const [k, v] of Object.entries(all)) console.log(' ', k, '→', v[0]);
