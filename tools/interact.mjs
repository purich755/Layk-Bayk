// Самопроверка интерактива: node tools/interact.mjs <width> [--reduce]   (env URL, HEADED=1)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const W = +(process.argv[2] || 1440);
const REDUCE = process.argv.includes('--reduce');
const URL = process.env.URL || 'http://localhost:8436/';
const H = W >= 1000 ? 900 : 844;
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'lbi-')), {
  channel: 'chrome', headless: !process.env.HEADED, viewport: { width: W, height: H }, isMobile: W < 700, hasTouch: W < 700,
  reducedMotion: REDUCE ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'],
  args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = ctx.pages()[0];
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.addInitScript(() => { try { localStorage.setItem('lb-season', 'winter'); } catch (e) {} });
await page.goto(URL, { waitUntil: 'load' });
await page.waitForTimeout(3500);
const res = [];
const ok = (name, cond, extra = '') => res.push(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra !== '' ? '  ' + extra : ''}`);
const ev = (f, a) => page.evaluate(f, a);
const go = async (sel, off = 0) => {
  await ev(([sel, off]) => { const el = document.querySelector(sel); const b = el.closest('.pin-spacer') || el; const y = b.getBoundingClientRect().top + scrollY + off;
    window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }, [sel, off]);
  await page.waitForTimeout(800);
};
const center = (sel) => ev((sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); const y = r.top + scrollY - innerHeight * (innerWidth < 900 ? 0.62 : 0.35);
  window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); }, sel);
const click = async (sel) => { await center(sel); await page.waitForTimeout(250); const b = await (await page.$(sel)).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); };
const sum = () => ev(() => document.querySelector('[data-kit-sum]').textContent.replace(/\s/g, ' '));

// общее
const ow = await ev(() => [document.documentElement.scrollWidth, innerWidth]);
ok('нет горизонтального скролла', ow[0] <= ow[1], ow.join('/'));
ok('сезон по умолчанию — зима (из localStorage)', (await ev(() => document.documentElement.dataset.season)) === 'winter');
const pageText = await ev(() => document.body.innerText);
ok('на странице нет ⚠️, «уточнить», рейтингов', !/⚠|уточнить|рейтинг|★|звёзд/i.test(pageText));
ok('шрифты загружены', await ev(async () => { await document.fonts.ready; return ['900 16px "Sofia Sans Extra Condensed"', '16px "Sofia Sans"', '700 16px "Sofia Sans Condensed"'].every((f) => document.fonts.check(f)); }));
ok('знак ₽ берётся из подставного шрифта', await ev(async () => { await document.fonts.load('16px "LB Rub"', '₽'); return document.fonts.check('16px "LB Rub"', '₽'); }));
ok('бегущая строка цен заполнена из data.js', await ev(() => document.querySelectorAll('[data-ticker-track] .tk').length >= 8 && document.querySelector('[data-ticker-track]').textContent.replace(/\s/g, ' ').includes('1 100 ₽')));

// граница сезонов: клавиатура
if (!REDUCE) await page.waitForTimeout(1500);
await page.focus('#season-range');
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900);
ok('стрелка влево на границе → лето', (await ev(() => document.documentElement.dataset.season)) === 'summer');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900);
ok('стрелка вправо → зима', (await ev(() => document.documentElement.dataset.season)) === 'winter');
// граница: перетаскивание мышью
await ev(() => scrollTo(0, 0)); await page.waitForTimeout(300);
const g = await (await page.$('.hero .split-grip')).boundingBox();
await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down();
for (let i = 1; i <= 12; i++) { await page.mouse.move(g.x + g.width / 2 - (W * 0.7 * i) / 12, g.y + g.height / 2); await page.waitForTimeout(16); }
await page.mouse.up(); await page.waitForTimeout(1400);
ok('перетащил границу за середину → лето', (await ev(() => document.documentElement.dataset.season)) === 'summer');
const g2 = await (await page.$('.hero .split-grip')).boundingBox();
await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2); await page.mouse.down();
await page.mouse.move(g2.x + g2.width / 2 + 40, g2.y + g2.height / 2, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(900);
ok('не дотянул до середины → сезон остался', (await ev(() => document.documentElement.dataset.season)) === 'summer');
ok('шапка показывает «Лето» нажатым', (await ev(() => document.querySelector('[data-set-season="summer"]').getAttribute('aria-pressed'))) === 'true');

// лето: комплект
await go('#prokat');
ok('летом зимний комплект скрыт', await ev(() => !document.querySelector('[data-kit="winter"]').offsetParent && !!document.querySelector('[data-kit="summer"]').offsetParent));
ok('велосипед на 1,5 часа = 375 ₽', (await sum()) === '375 ₽', await sum());
await ev(() => { const r = document.querySelector('input[name="s-hours"]'); r.value = '5'; r.dispatchEvent(new Event('input', { bubbles: true })); });
await page.waitForTimeout(100);
ok('велосипед 5 ч: подсказка про сутки', (await ev(() => document.querySelector('[data-hint]').textContent)).includes('1 200–1 700'));
await click('.ride:has(input[value="ebike"])');
ok('электровелосипед 5 ч = 2 500 ₽ и подсказка', (await sum()) === '2 500 ₽' && (await ev(() => document.querySelector('[data-hint]').textContent)).includes('2 500'), await sum());
await click('.ride:has(input[value="sup"])');
ok('сап: без ползунка, 1 300 ₽ в сутки', (await sum()) === '1 300 ₽' && (await ev(() => document.querySelector('[data-hours]').hidden)));
ok('текст WhatsApp летом про сап', decodeURIComponent(await ev(() => document.querySelector('[data-kit-wa]').href)).includes('сап на сутки'));
ok('летом в прокате нет зимних цен', !(await ev(() => document.querySelector('.kit').innerText)).match(/Доска|Лыжи|Шлем/));

// зима из шапки
await click('[data-set-season="winter"]'); await page.waitForTimeout(700);
ok('шапка → зима', (await ev(() => document.documentElement.dataset.season)) === 'winter');
await go('#prokat');
ok('зимой летнего комплекта нет', !(await ev(() => document.querySelector('.kit').innerText)).match(/Электросамокат|в час/));
ok('доска с ботинками по умолчанию 1 100 ₽', (await sum()) === '1 100 ₽', await sum());
ok('палки недоступны с доской', await ev(() => document.querySelector('input[value="poles"]').disabled));
await click('[data-first-time]'); await page.waitForTimeout(500);
ok('«Еду впервые» с доской = 3 650 ₽', (await sum()) === '3 650 ₽', await sum());
ok('на столе 6 вещей', (await ev(() => document.querySelectorAll('.kit-items:not([hidden]) .ki.on').length)) === 6, await ev(() => document.querySelectorAll('.kit-items:not([hidden]) .ki.on').length));
await click('.seg-opt:has(input[value="ski"])');
await click('[data-first-time]'); await page.waitForTimeout(500);
ok('«Еду впервые» с лыжами = 3 300 ₽', (await sum()) === '3 300 ₽', await sum());
await click('.seg-opt:has(input[value="jacket"])');
ok('куртка вместо костюма: 3 000 ₽', (await sum()) === '3 000 ₽', await sum());
const wa = decodeURIComponent(await ev(() => document.querySelector('[data-kit-wa]').href));
ok('сообщение собрано из выбранного', /лыжи с ботинками, шлем, очки, перчатки, палки, куртка\. По прайсу 3 000 ₽\. Рост 175, нога 42/.test(wa.replace(/ /g, ' ')), wa.slice(-120));
await click('[data-kit-copy]'); await page.waitForTimeout(300);
await ev(() => document.querySelector('.ki[data-item="helmet"]').click()); await page.waitForTimeout(300);
ok('шлем со стола убран кликом: 2 700 ₽', (await sum()) === '2 700 ₽' && !(await ev(() => document.querySelector('input[value="helmet"]').checked)), await sum());
await ev(() => document.querySelector('.ki[data-item="helmet"]').click()); await page.waitForTimeout(300);
ok('и положен обратно: 3 000 ₽', (await sum()) === '3 000 ₽', await sum());
ok('«Скопировать» сработал', (await ev(() => document.querySelector('[data-copied]').textContent)).length > 5);

// длинный стол
await go('.long');
await page.waitForTimeout(800);
const loadedImgs = await ev(() => [...document.querySelectorAll('[data-track="winter"] img')].filter((i) => i.complete && i.naturalWidth).length);
ok('кадры стола подгрузились', loadedImgs >= 4, loadedImgs);
const v = await (await page.$('[data-long]')).boundingBox();
const x0 = await ev(() => gsap.getProperty('[data-track="winter"]', 'x'));
await page.mouse.move(v.x + v.width * 0.7, v.y + v.height / 2); await page.mouse.down();
await page.mouse.move(v.x + v.width * 0.2, v.y + v.height / 2, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(1200);
const x1 = await ev(() => gsap.getProperty('[data-track="winter"]', 'x'));
ok('лента тянется рукой', x1 < x0 - 100, `${Math.round(x0)} → ${Math.round(x1)}`);
const vis = await ev(() => { const v = document.querySelector('[data-long]').getBoundingClientRect(); const el = document.elementFromPoint(v.left + v.width / 2, v.top + v.height / 2); return el && el.closest('.lt') ? true : false; });
ok('кадр под курсором — кнопка', vis);
await page.mouse.click(v.x + v.width / 2, v.y + v.height / 2); await page.waitForTimeout(400);
ok('клик открыл лайтбокс', await ev(() => !!document.querySelector('.lb') && !document.querySelector('.lb').hidden));
const l1 = await ev(() => document.querySelector('.lb-label').textContent);
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
ok('стрелка листает в лайтбоксе', l1 !== '' && (await ev(() => document.querySelector('.lb-fig img').src)) !== '');
ok('«Спросить про эту» ведёт в WhatsApp', (await ev(() => document.querySelector('.lb-ask').href)).startsWith('https://wa.me/79371517311?text='));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
ok('Esc закрыл, фокус вернулся на кадр', await ev(() => document.querySelector('.lb').hidden && !!document.activeElement.closest('.lt')));

// разборка
if (!REDUCE) {
  const exAt = (k) => ev((k) => { const st = ScrollTrigger.getAll().find((s) => s.pin && s.trigger.classList.contains('ex-pin')); const y = st.start + (st.end - st.start) * k;
    window.__lenis.scrollTo(y, { immediate: true, force: true }); }, k);
  await exAt(0.62); await page.waitForTimeout(1600);
  const tags = await ev(() => [...document.querySelectorAll('.ex-part .tag')].filter((t) => +getComputedStyle(t).opacity > 0.6).length);
  ok('разобран: 7 ценников видны', tags === 7, tags);
  await exAt(0.99); await page.waitForTimeout(1600);
  ok('собран: «Полное ТО» видно', await ev(() => +getComputedStyle(document.querySelector('.ex-total')).opacity > 0.6));
} else {
  ok('без движения: разборка без пина', await ev(() => !document.querySelector('.ex .pin-spacer')));
}
ok('цены мастерской продублированы списком', (await ev(() => document.querySelectorAll('.price-list li').length)) >= 12);

// насос
await center('[data-pump]'); await page.waitForTimeout(600);
const pb = await (await page.$('[data-pump]')).boundingBox();
await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
await page.mouse.down(); await page.waitForTimeout(1000); await page.mouse.up(); await page.waitForTimeout(200);
const p1 = await ev(() => window.LBPump.p);
ok('удержание 1 с → примерно 40%', p1 > 0.3 && p1 < 0.6, p1.toFixed(2));
await page.waitForTimeout(500);
ok('отпустил — замерла', Math.abs((await ev(() => window.LBPump.p)) - p1) < 0.02);
await page.mouse.down(); await page.waitForTimeout(2000); await page.mouse.up(); await page.waitForTimeout(400);
ok('докачал: «Готово. С вас 0 ₽»', (await ev(() => document.querySelector('[data-pump-live]').textContent)).includes('С вас 0 ₽'));
await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2); await page.waitForTimeout(900);
for (let i = 0; i < 4; i++) { await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2, { delay: 40 }); await page.waitForTimeout(420); }
ok('четыре отдельных нажатия накачали', (await ev(() => window.LBPump.p)) >= 0.99);
await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2); await page.waitForTimeout(900);
await page.focus('[data-pump]'); await page.keyboard.down('Space'); await page.waitForTimeout(2800); await page.keyboard.up('Space'); await page.waitForTimeout(300);
ok('пробел удержанием накачал', (await ev(() => window.LBPump.p)) >= 0.99);

// отзывы
const shownRv = () => ev(() => [...document.querySelectorAll('.rv')].filter((r) => r.offsetParent).length);
ok('отзывов на стене 14', (await shownRv()) === 14, await shownRv());
await click('.chip[data-topic="zima"]'); await page.waitForTimeout(700);
ok('фильтр «Зима» оставил 4', (await shownRv()) === 4 && (await ev(() => [...document.querySelectorAll('.rv')].filter((r) => r.offsetParent).every((r) => r.dataset.topic === 'zima'))), await shownRv());
await click('.chip[data-topic="all"]'); await page.waitForTimeout(700);
ok('«Все» вернул 14', (await shownRv()) === 14, await shownRv());
ok('отзывы видны (не застряли прозрачными)', await ev(() => [...document.querySelectorAll('.rv')].every((r) => +getComputedStyle(r).opacity > 0.9)));
for (let i = 1; i <= 4; i++) await click(`.check-list li:nth-child(${i}) button`);
ok('чек-лист: все четыре отмечены, «Можно ехать»', await ev(() => !document.querySelector('[data-check-ok]').hidden));

// ссылки
ok('все tel: на +79371517311', await ev(() => [...document.querySelectorAll('a[href^="tel:"]')].every((a) => a.getAttribute('href') === 'tel:+79371517311')));
ok('WhatsApp-ссылки с текстом', await ev(() => [...document.querySelectorAll('a[href*="wa.me"]')].every((a) => /text=.+/.test(a.href))));
ok('маршрут — Яндекс Карты с точкой', (await ev(() => document.querySelector('[data-route]').href)).includes('rtext=~54.757539'));
ok('нет пустых ссылок', await ev(() => [...document.querySelectorAll('a')].every((a) => a.getAttribute('href') && a.getAttribute('href') !== '#')));
ok('кнопки в одну строку', await ev(() => [...document.querySelectorAll('.btn')].filter((b) => b.offsetParent).every((b) => b.getBoundingClientRect().height < 64)));
// якорь
await ev(() => scrollTo(0, 0)); await page.waitForTimeout(300);
if (W >= 1100) {
  await click('.nav a[href="#kak-nayti"]'); await page.waitForTimeout(1800);
  ok('якорь «Как найти» доехал', await ev(() => Math.abs(document.getElementById('kak-nayti').getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-h'))) < 30));
}
// подвал виден после прокрутки до конца
await ev(() => window.__lenis ? window.__lenis.scrollTo(document.body.scrollHeight, { immediate: true, force: true }) : scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(800);
ok('подвал виден', await ev(() => { const r = document.querySelector('.foot').getBoundingClientRect(); return r.top < innerHeight && +getComputedStyle(document.querySelector('.foot')).opacity > 0.9; }));
const ow2 = await ev(() => [document.documentElement.scrollWidth, innerWidth]);
ok('и в конце нет горизонтального скролла', ow2[0] <= ow2[1], ow2.join('/'));

// fps при CPU ×4: прокрутка через разборку
if (!REDUCE) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await go('#masterskaya', -200);
  const fps = await ev(async () => {
    const st = document.querySelector('.ex').closest('.pin-spacer') || document.querySelector('.ex');
    const y0 = st.getBoundingClientRect().top + scrollY - 100, dist = innerHeight * 1.6;
    let frames = 0, worst = 0, last = performance.now();
    const t0 = performance.now();
    await new Promise((res) => {
      const step = (t) => { frames++; worst = Math.max(worst, t - last); last = t; const k = Math.min(1, (t - t0) / 3000);
        const y = y0 + dist * k; window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
        if (k < 1) requestAnimationFrame(step); else res(); };
      requestAnimationFrame(step);
    });
    return { fps: frames / 3, worst: Math.round(worst) };
  });
  ok('прокрутка разборки при CPU ×4 ≥ 24 fps', fps.fps >= 24, `${fps.fps.toFixed(1)} fps, худший кадр ${fps.worst} мс`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
}
ok('нет ошибок в консоли', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`\n${W}px${REDUCE ? ' reduce' : ''}:`); console.log(res.join('\n'));
console.log(`\n${res.filter((r) => r.startsWith('OK')).length}/${res.length}`);
await ctx.close();
