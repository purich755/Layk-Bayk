// Скриншоты: node tools/shot.mjs <width> <out-prefix> [season] [targets...]
//   target: "#id" | "#id+300" | "y:1200" | "full"   (DPR=1 по умолчанию, env DPR)
//   env URL, RM=1 (reduced motion), SPLIT=50 (граница посередине), FIRST=1 («Еду впервые»), EXPLODE=0.5, PUMP=1
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [W = '1440', out = 'screenshots/s', season = 'winter', ...targets] = process.argv.slice(2);
const w = +W, h = w >= 1000 ? 900 : 844;
const URL = process.env.URL || 'http://localhost:8436/';
fs.mkdirSync(path.dirname(out), { recursive: true });
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'lb-')), {
  channel: 'chrome', headless: true, viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DPR || 1),
  isMobile: w < 700, hasTouch: w < 700, reducedMotion: process.env.RM ? 'reduce' : 'no-preference',
});
const page = ctx.pages()[0];
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text()));
await page.addInitScript((s) => { try { localStorage.setItem('lb-season', s); } catch (e) {} }, season);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForTimeout(3600);
if (process.env.SPLIT) await page.evaluate((v) => { const s = LBSeason.splits[0]; s.tween && s.tween.kill(); s.setPos(+v); }, process.env.SPLIT);
if (process.env.FIRST) await page.evaluate(() => document.querySelector('[data-first-time]')?.click());
const go = async (t) => {
  if (t === 'full' || !t) return;
  let y;
  if (t.startsWith('y:')) y = +t.slice(2);
  else if (t.startsWith('ex:')) y = await page.evaluate((k) => { const st = ScrollTrigger.getAll().find((s) => s.pin && s.trigger.classList.contains('ex-pin')); return st.start + (st.end - st.start) * k; }, +t.slice(3));
  else { const [sel, off] = t.split('+'); y = await page.evaluate(([sel, off]) => { const el = document.querySelector(sel); const sp = el.closest('.pin-spacer'); const base = sp || el; return base.getBoundingClientRect().top + scrollY + (+off || 0); }, [sel, off || 0]); }
  await page.evaluate((y) => { window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }, y);
  await page.waitForTimeout(1400);
};
let i = 0;
for (const t of (targets.length ? targets : ['y:0'])) {
  await go(t);
  if (process.env.PUMP && t.includes('pump')) {
    const b = await page.$('[data-pump]'); const bb = await b.boundingBox();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(2800); await page.mouse.up(); await page.waitForTimeout(300);
  }
  const f = `${out}-${String(++i).padStart(2, '0')}.png`;
  await page.screenshot({ path: f, fullPage: t === 'full' });
  console.log(f);
}
const ow = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
console.log('scrollWidth/innerWidth', ow.join('/'));
if (errs.length) console.log(errs.join('\n'));
await ctx.close();
