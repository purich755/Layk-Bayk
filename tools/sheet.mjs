// Контактный лист: node tools/sheet.mjs <dir> <out.jpg> [cell]
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const [dir, out, cellArg] = process.argv.slice(2); const C = +(cellArg || 260);
const files = fs.readdirSync(dir).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
const cols = 6, rows = Math.ceil(files.length / cols);
const comps = [];
for (let i = 0; i < files.length; i++) {
  const img = await sharp(path.join(dir, files[i])).rotate().resize(C, C, { fit: 'contain', background: '#222' }).toBuffer();
  const label = Buffer.from(`<svg width="${C}" height="24"><rect width="100%" height="24" fill="#000a"/><text x="6" y="17" font-size="15" fill="#fff" font-family="Arial">${files[i]}</text></svg>`);
  comps.push({ input: img, left: (i % cols) * C, top: Math.floor(i / cols) * C }, { input: label, left: (i % cols) * C, top: Math.floor(i / cols) * C });
}
await sharp({ create: { width: cols * C, height: rows * C, channels: 3, background: '#111' } }).composite(comps).jpeg({ quality: 80 }).toFile(out);
console.log(out, files.length);
