// Склейка кадров встык в одну ленту для проверки: node tools/strip.mjs <dir> <out> [h]
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const [dir, out, hArg] = process.argv.slice(2); const H = +(hArg || 400);
const files = (process.env.ORDER ? process.env.ORDER.split(',').map(n => n + '.png') : fs.readdirSync(dir).filter(f => /\.(png|webp|jpg)$/.test(f)).sort());
const bufs = []; let x = 0; const comps = [];
for (const f of files) { const b = await sharp(path.join(dir, f)).resize({ height: H }).toBuffer({ resolveWithObject: true });
  const lab = Buffer.from(`<svg width="${b.info.width}" height="22"><rect width="100%" height="22" fill="#000a"/><text x="4" y="16" font-size="14" fill="#fff" font-family="Arial">${f}</text></svg>`);
  comps.push({ input: b.data, left: x, top: 0 }, { input: lab, left: x, top: 0 }); x += b.info.width; }
await sharp({ create: { width: x, height: H, channels: 3, background: '#000' } }).composite(comps).jpeg({ quality: 82 }).toFile(out); console.log(out, x);
