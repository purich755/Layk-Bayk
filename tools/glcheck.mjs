// Проверка WebGL-глубины на первом экране: два кадра с разной позицией мыши
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'lbgl-')), { channel: 'chrome', headless: true, viewport: { width: 1440, height: 900 }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = ctx.pages()[0]; const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto('http://localhost:8436/', { waitUntil: 'load' }); await page.waitForTimeout(4000);
console.log('gl layers', await page.evaluate(() => (window.LBHeroGL?.layers || []).length), await page.evaluate(() => document.querySelectorAll('.gl-on').length));
await page.mouse.move(100, 200); await page.waitForTimeout(1500); await page.screenshot({ path: 'raw/sh/gl-a.png' });
await page.mouse.move(1300, 700); await page.waitForTimeout(1500); await page.screenshot({ path: 'raw/sh/gl-b.png' });
console.log(errs.join('\n') || 'no errors'); await ctx.close();
