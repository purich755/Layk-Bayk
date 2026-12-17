// og.jpg 1200×630: их двор с жёлтой вывеской + название. node tools/og.mjs
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const root = path.resolve('.').replace(/\\/g, '/');
const html = `<!doctype html><html><head><meta charset=utf-8><style>
@font-face{font-family:D;src:url(/assets/fonts/sofia-xc-i.woff2);font-style:normal;font-weight:800 900}
@font-face{font-family:C;src:url(/assets/fonts/sofia.woff2);font-weight:400 800}
body{margin:0;width:1200px;height:630px;position:relative;overflow:hidden;font-family:C}
.w{position:absolute;inset:0;background:url(/assets/img/hero/winter-1600.webp) 30% 55%/cover;clip-path:inset(0 52% 0 0)}
.s{position:absolute;inset:0;background:url(/assets/img/hero/summer-2400.webp) -150px -330px/2700px auto;clip-path:inset(0 0 0 48%)}
.l{position:absolute;top:0;bottom:0;left:48%;width:6px;margin-left:-3px;background:#D6DC2B}
h1{position:absolute;left:44px;top:34px;margin:0;font:900 104px/.84 D;color:#FFFDF2;text-transform:uppercase}
h2{position:absolute;right:44px;bottom:112px;margin:0;font:900 100px/.84 D;color:#FFFDF2;text-transform:uppercase;text-align:right;text-shadow:0 2px 18px rgba(27,34,51,.55)}
.b{position:absolute;left:0;right:0;bottom:0;height:86px;background:#EEF2F1;border-top:5px solid #D6DC2B;display:flex;align-items:center;justify-content:space-between;padding:0 44px;box-sizing:border-box}
.b b{font:900 44px D;color:#1B2233;text-transform:uppercase}.b span{font:700 24px C;color:#1B2233}
</style></head><body><div class=w></div><div class=s></div><div class=l></div>
<h1>Зимой<br>на кантах</h1><h2>Летом<br>на колёсах</h2>
<div class=b><b>Лайк Байк</b><span>Прокат и мастерская на 50 лет СССР, 9 в Уфе</span></div></body></html>`;
fs.writeFileSync('raw/og.html', html);
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'lbog-')), { channel: 'chrome', headless: true, viewport: { width: 1200, height: 630 }, args: ['--allow-file-access-from-files'] });
const page = ctx.pages()[0];
await page.route('http://localhost:8436/__og', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
await page.goto('http://localhost:8436/__og'); await page.waitForTimeout(1200);
await page.screenshot({ path: 'assets/img/og.jpg', type: 'jpeg', quality: 86 }); await ctx.close(); console.log('og ok');
