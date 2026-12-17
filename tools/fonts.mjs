// Шрифты Google локально: по одному woff2 на начертание, только нужные знаки (параметр text=).
// Пишет css/fonts.css.   node tools/fonts.mjs
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CHARS = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюяАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ' +
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' +
  '\u00A0\u202F .,:;!?…—–-‑«»"\'„“”()[]#/\\№₽·×+%&*@_=<>°';
const FACES = [
  ['Sofia Sans Extra Condensed', ':wght@700..900', 'sofia-xc', 'normal', '700 900', CHARS],
  ['Sofia Sans Extra Condensed', ':ital,wght@1,800..900', 'sofia-xc-i', 'italic', '800 900', CHARS],
  ['Sofia Sans', ':wght@400..800', 'sofia', 'normal', '400 800', CHARS],
  ['Sofia Sans Condensed', ':wght@500..800', 'sofia-c', 'normal', '500 800', CHARS],
  // в Sofia Sans нет знака рубля: берём только его из Roboto Condensed, браузер подставит сам
  ['LB Rub', ':wght@400..900', 'rub', 'normal', '400 900', '₽', 'Roboto Condensed'],
];
fs.mkdirSync('assets/fonts', { recursive: true });
const out = ['/* Google Fonts, сабсет под этот сайт: одно начертание — один файл */'];
let total = 0;
for (const [fam, spec, name, style, weight, chars, srcFam] of FACES) {
  const url = `https://fonts.googleapis.com/css2?family=${(srcFam || fam).replace(/ /g, '+')}${spec}&text=${encodeURIComponent(chars)}&display=swap`;
  const css = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
  const src = [...css.matchAll(/url\(([^)]+)\) format\('woff2'\)/g)].map((m) => m[1]);
  if (src.length !== 1) throw new Error(`${fam}: файлов ${src.length}\n${css}`);
  const buf = Buffer.from(await (await fetch(src[0])).arrayBuffer());
  fs.writeFileSync(`assets/fonts/${name}.woff2`, buf); total += buf.length;
  console.log(name.padEnd(14), (buf.length / 1024).toFixed(1) + 'КБ');
  out.push(`@font-face { font-family: '${fam}'; font-style: ${style}; font-weight: ${weight}; font-display: swap;${name === 'rub' ? ' unicode-range: U+20BD;' : ''} src: url(../assets/fonts/${name}.woff2) format('woff2'); }`);
}
fs.writeFileSync('css/fonts.css', out.join('\n') + '\n');
console.log('всего', (total / 1024).toFixed(0) + 'КБ');
