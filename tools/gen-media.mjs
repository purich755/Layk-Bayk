// js/media.js из assets/img/manifest.json: кадры длинного стола и летней ленты.
import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync('assets/img/manifest.json', 'utf8'));
const pick = (arr) => arr.map((it) => ({ id: it.id, brand: it.brand, kind: it.kind,
  src: it.src.map((s) => ({ f: 'assets/img/' + s.f, w: s.w, h: s.h })) }));
const out = { table: pick(m.table), bikes: pick(m.bikes) };
fs.writeFileSync('js/media.js', '/* Сгенерировано tools/gen-media.mjs */\nwindow.LB_MEDIA = ' + JSON.stringify(out) + ';\n');
console.log('table', out.table.length, 'bikes', out.bikes.length);
