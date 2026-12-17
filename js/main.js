/* Общее: цены из data.js, Lenis, длинный стол с лайтбоксом, напильник, карта маршрута, копирование. */
(function () {
  const D = window.LB;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!window.gsap;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin, DrawSVGPlugin);

  /* ---------- цены и тексты из data.js ---------- */
  const path = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  $$('[data-price]').forEach((el) => { const v = path(D, el.dataset.price); if (typeof v === 'number') el.textContent = D.rub(v); });
  $$('[data-text]').forEach((el) => { const v = D[el.dataset.text]; if (v) el.textContent = v; });
  $$('a[href^="tel:"]').forEach((a) => (a.href = 'tel:' + D.tel));
  $$('[data-wa]').forEach((a) => (a.href = D.waLink(a.dataset.wa)));
  $$('[data-route]').forEach((a) => (a.href = D.route));

  /* ---------- копировать номер ---------- */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove(); return ok;
    }
  }
  const cp = $('[data-copy-phone]');
  if (cp) cp.addEventListener('click', async () => {
    const ok = await copy(D.phone);
    const out = $('[data-copied-phone]'); out.textContent = ok ? 'Номер скопирован: ' + D.phone : D.phone;
    setTimeout(() => (out.textContent = ''), 5000);
  });

  /* ---------- Lenis ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1 });
    window.__lenis = lenis;
    if (hasGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      ScrollTrigger.addEventListener('refresh', () => lenis.resize());
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    }
  }
  // якоря: с учётом шапки
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const el = id === 'top' ? document.body : document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-h')) || 64;
    const y = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - hdr + (id === 'masterskaya' ? hdr : 0);
    lenis ? lenis.scrollTo(y, { duration: 1.1 }) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    if (id !== 'top') { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  }));

  /* ---------- длинный стол ---------- */
  const M = window.LB_MEDIA || { table: [], bikes: [] };
  const view = $('[data-long]');
  const tracks = { winter: $('[data-track="winter"]'), summer: $('[data-track="summer"]') };
  const lists = { winter: M.table, summer: M.bikes };
  const drags = {};
  function fillTrack(season) {
    const tr = tracks[season];
    if (!tr || tr.childElementCount) return;
    lists[season].forEach((it, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lt'; b.setAttribute('role', 'listitem'); b.dataset.i = i;
      const what = it.kind === 'велосипед' ? 'Велосипед' : it.kind === 'лыжи' ? 'Лыжи' : 'Сноуборд';
      b.setAttribute('aria-label', `${what}${it.brand ? ' ' + it.brand : ''}, открыть крупно`);
      const big = it.src[0], small = it.src[it.src.length - 1];
      const img = document.createElement('img');
      img.alt = ''; img.width = small.w; img.height = small.h; img.decoding = 'async'; img.draggable = false;
      img.dataset.src = small.f;
      img.dataset.srcset = it.src.map((s) => `${s.f} ${s.w}w`).join(', ');
      img.sizes = `${Math.round((big.w / big.h) * 78)}vh`;
      b.style.aspectRatio = `${small.w} / ${small.h}`;
      b.appendChild(img);
      if (it.brand) { const t = document.createElement('span'); t.className = 'lt-brand tag'; t.textContent = it.brand; b.appendChild(t); }
      tr.appendChild(b);
    });
  }
  function wakeImages(season) {
    $$('img[data-src]', tracks[season]).forEach((img) => { img.srcset = img.dataset.srcset; img.src = img.dataset.src; img.removeAttribute('data-src'); });
  }
  function bounds(tr) { return { minX: Math.min(0, view.clientWidth - tr.scrollWidth), maxX: 0 }; }
  function makeDrag(season) {
    const tr = tracks[season];
    if (!hasGsap || drags[season] || !tr) return;
    drags[season] = Draggable.create(tr, {
      type: 'x', bounds: bounds(tr), inertia: true, edgeResistance: 0.85, dragClickables: true, allowContextMenu: true,
      zIndexBoost: false, minimumMovement: 6,
      onPress() { view.classList.add('is-drag'); this.applyBounds(bounds(tr)); },
      onRelease() { view.classList.remove('is-drag'); },
      onClick(e) { const b = e.target.closest('.lt'); if (b) openLB(season, +b.dataset.i, b); },
    })[0];
  }
  function showFrame(season, i) {
    const tr = tracks[season]; const b = tr.children[i]; if (!b) return;
    const x = gsap.getProperty(tr, 'x');
    const l = b.offsetLeft + x, r = l + b.offsetWidth, w = view.clientWidth;
    let nx = x;
    if (l < 0) nx = -b.offsetLeft + 24; else if (r > w) nx = -(b.offsetLeft + b.offsetWidth - w) - 24;
    const bd = bounds(tr); nx = Math.max(bd.minX, Math.min(0, nx));
    if (nx !== x) gsap.to(tr, { x: nx, duration: reduce ? 0 : 0.45, ease: 'power2.out', onUpdate: () => drags[season] && drags[season].update() });
  }
  Object.entries(tracks).forEach(([season, tr]) => {
    if (!tr) return;
    tr.addEventListener('focusin', (e) => { const b = e.target.closest('.lt'); if (b && b.matches(':focus-visible')) showFrame(season, +b.dataset.i); });
    tr.addEventListener('keydown', (e) => {
      const b = e.target.closest('.lt'); if (!b) return;
      let n = null;
      if (e.key === 'ArrowRight') n = b.nextElementSibling; if (e.key === 'ArrowLeft') n = b.previousElementSibling;
      if (e.key === 'Home') n = tr.firstElementChild; if (e.key === 'End') n = tr.lastElementChild;
      if (n) { e.preventDefault(); n.focus(); showFrame(season, +n.dataset.i); }
    });
    // без GSAP — клик работает обычным образом
    if (!hasGsap) tr.addEventListener('click', (e) => { const b = e.target.closest('.lt'); if (b) openLB(season, +b.dataset.i, b); });
  });
  function initLong() {
    const s = LBSeason.get();
    fillTrack(s); makeDrag(s);
  }
  initLong();
  LBSeason.on((s) => { fillTrack(s); makeDrag(s); if (loaded) wakeImages(s); if (drags[s]) { gsap.set(tracks[s], { x: 0 }); drags[s].applyBounds(bounds(tracks[s])); drags[s].update(); } });
  addEventListener('resize', () => Object.entries(drags).forEach(([s, d]) => { d.applyBounds(bounds(tracks[s])); }));

  /* ---------- лайтбокс ---------- */
  let lb = null, lbState = null;
  function buildLB() {
    lb = document.createElement('div');
    lb.className = 'lb'; lb.hidden = true;
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Кадр крупно');
    lb.setAttribute('data-lenis-prevent', '');
    lb.innerHTML = `
      <div class="lb-fig"><img alt=""></div>
      <div class="lb-bar">
        <span class="lb-label"></span>
        <a class="btn btn-main lb-ask" target="_blank" rel="noopener">Спросить про эту</a>
        <button type="button" class="btn btn-ghost lb-copy">Скопировать</button>
      </div>
      <button type="button" class="lb-x" aria-label="Закрыть"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 3l16 16M19 3 3 19" stroke="currentColor" stroke-width="2.6"/></svg></button>
      <button type="button" class="lb-nav lb-prev" aria-label="Предыдущий кадр"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M14 3 6 11l8 8" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></button>
      <button type="button" class="lb-nav lb-next" aria-label="Следующий кадр"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M8 3l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></button>`;
    document.body.appendChild(lb);
    $('.lb-x', lb).addEventListener('click', closeLB);
    $('.lb-prev', lb).addEventListener('click', () => stepLB(-1));
    $('.lb-next', lb).addEventListener('click', () => stepLB(1));
    $('.lb-copy', lb).addEventListener('click', async (e) => { const ok = await copy(lbState.text); e.currentTarget.textContent = ok ? 'Скопировано' : 'Не вышло'; setTimeout(() => (e.currentTarget.textContent = 'Скопировать'), 2500); });
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('lb-fig')) closeLB(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLB();
      else if (e.key === 'ArrowRight') stepLB(1);
      else if (e.key === 'ArrowLeft') stepLB(-1);
      else if (e.key === 'Tab') { // ловушка фокуса
        const f = $$('button, a[href]', lb).filter((x) => !x.hidden); const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    let sx = null;
    const fig = $('.lb-fig', lb);
    fig.addEventListener('pointerdown', (e) => (sx = e.clientX));
    fig.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) stepLB(dx < 0 ? 1 : -1); });
  }
  function renderLB() {
    const { season, i } = lbState; const it = lists[season][i];
    const img = $('.lb-fig img', lb);
    img.src = it.src[0].f; img.width = it.src[0].w; img.height = it.src[0].h;
    const what = it.kind === 'велосипед' ? 'велосипед' : it.kind === 'лыжи' ? 'лыжи' : 'сноуборд';
    const name = `${what[0].toUpperCase() + what.slice(1)}${it.brand ? ' ' + it.brand : ''}`;
    img.alt = name + ' на столе мастерской';
    $('.lb-label', lb).textContent = name;
    const pron = it.kind === 'лыжи' ? 'Свободны' : 'Свободен';
    lbState.text = it.brand
      ? `Здравствуйте! На сайте понравились ${it.kind === 'лыжи' ? 'лыжи' : what} ${it.brand}${it.kind === 'лыжи' ? '' : ''}. ${pron}? Пришлю фото`
      : `Здравствуйте! На сайте понравился ${what}, пришлю фото. ${pron}?`;
    if (it.kind === 'доска' && it.brand) lbState.text = `Здравствуйте! На сайте понравилась доска ${it.brand}. Свободна? Пришлю фото`;
    if (it.kind === 'доска' && !it.brand) lbState.text = 'Здравствуйте! На сайте понравилась доска, пришлю фото. Свободна?';
    if (it.kind === 'лыжи' && !it.brand) lbState.text = 'Здравствуйте! На сайте понравились лыжи, пришлю фото. Свободны?';
    $('.lb-ask', lb).href = D.waLink(lbState.text);
  }
  function openLB(season, i, from) {
    if (!lb) buildLB();
    lbState = { season, i, from };
    renderLB();
    lb.hidden = false; lenis && lenis.stop();
    $('.lb-x', lb).focus();
  }
  function stepLB(d) { const n = lists[lbState.season].length; lbState.i = (lbState.i + d + n) % n; renderLB(); }
  function closeLB() { lb.hidden = true; lenis && lenis.start(); const b = tracks[lbState.season].children[lbState.i]; (b || lbState.from)?.focus({ preventScroll: true }); if (b) showFrame(lbState.season, lbState.i); }

  /* ---------- карта маршрута ---------- */
  const MAP = { z: 14, lon0: 55.972, lon1: 56.104, lat0: 54.744, lat1: 54.792, w: 1538, h: 969 };
  const tx = (lon) => ((lon + 180) / 360) * 2 ** MAP.z * 256;
  const ty = (lat) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** MAP.z * 256;
  const px = (lat, lon) => [tx(lon) - tx(MAP.lon0), ty(lat) - ty(MAP.lat1)];
  const svgMap = $('.routes-svg');
  if (svgMap) {
    const NS = 'http://www.w3.org/2000/svg';
    const pts = [
      { id: 'necklace', name: '«Уфимское ожерелье»', ll: [54.76624, 55.9956], dx: 20, anchor: 'start' },
      { id: 'gorsovet', name: 'Горсовет', ll: [54.77302, 56.02694], dx: 22, anchor: 'start' },
      { id: 'trail', name: 'Тропа здоровья', ll: [54.7856, 56.09183], dx: -20, anchor: 'end' },
    ];
    const g = $('.route-pts', svgMap);
    pts.forEach((p) => {
      const [x, y] = px(...p.ll);
      const el = document.createElementNS(NS, 'g'); el.setAttribute('class', 'rp'); el.dataset.only = 'summer';
      el.innerHTML = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/><text x="${(x + p.dx).toFixed(1)}" y="${(y + 10).toFixed(1)}" text-anchor="${p.anchor}">${p.name}</text>`;
      g.appendChild(el);
    });
    const [hx, hy] = px(...D.coords);
    const home = document.createElementNS(NS, 'g'); home.setAttribute('class', 'rp-home');
    home.innerHTML = `<rect x="${(hx - 17).toFixed(1)}" y="${(hy - 17).toFixed(1)}" width="34" height="34"/><text x="${(hx + 30).toFixed(1)}" y="${(hy + 11).toFixed(1)}">Лайк Байк</text>`;
    g.appendChild(home);
    // линия выезда: по 50 лет СССР к Рихарда Зорге и дальше в лес
    const way = [D.coords, [54.75899, 55.99726], [54.7615, 55.994], [54.7645, 55.9935], [54.76624, 55.9956]].map((ll) => px(...ll));
    const d = 'M' + way.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join(' L');
    $('.route-line', svgMap).setAttribute('d', d);
  }
  function drawRoute() {
    const line = $('.route-line'); if (!line || !hasGsap || reduce) { if (line) line.style.strokeDashoffset = '0'; return; }
    if (LBSeason.get() !== 'summer') return;
    gsap.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut' });
  }
  const mapFig = $('[data-map]');
  if (mapFig) {
    let seen = false;
    new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting && !seen) { seen = true; drawRoute(); io.disconnect(); } }), { threshold: 0.4 }).observe(mapFig);
    LBSeason.on((s) => { if (s === 'summer' && seen) drawRoute(); });
  }

  /* ---------- напильник по канту ---------- */
  const file = $('.ski-file path');
  if (file) {
    new IntersectionObserver((es, io) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.disconnect();
      if (!hasGsap || reduce) return;
      gsap.timeline({ delay: 0.4 })
        .set(file, { opacity: 1 })
        .fromTo(file, { strokeDashoffset: 0.08 }, { strokeDashoffset: -1, duration: 1.6, ease: 'power1.inOut' })
        .to(file, { opacity: 0, duration: 0.3 }, '-=0.3');
    }), { threshold: 0.55 }).observe(file.closest('figure'));
  }

  /* ---------- бегущая строка цен: всё из data.js ---------- */
  const tkTrack = $('[data-ticker-track]');
  const MARK = '<svg class="tk-mark" viewBox="0 0 10 10" aria-hidden="true"><rect width="4.6" height="4.6" fill="#D8301C"/><rect x="5.4" width="4.6" height="4.6" fill="#25B83A"/><rect y="5.4" width="4.6" height="4.6" fill="#F2D21B"/><rect x="5.4" y="5.4" width="4.6" height="4.6" fill="#2230D6"/></svg>';
  const W = D.winter, S = D.summer;
  const TK = {
    winter: [['Доска или лыжи с ботинками', W.base.board], ['Шлем', W.add.helmet.price], ['Очки', W.add.goggles.price], ['Костюм', W.wear.suit.price],
      ['Канты доски', W.service.edgeBoard], ['Парафин', W.service.wax], ['Полное ТО велосипеда', D.workshop.fullService]],
    summer: [['Велосипед', S.items.bike.hour, 'в час'], ['VIP-велосипед', S.items.vip.hour, 'в час'], ['С детским креслом', S.items.child.hour, 'в час'],
      ['Электровелосипед', S.items.ebike.hour, 'в час'], ['Сап', S.items.sup.day, 'в сутки'], ['Полное ТО велосипеда', D.workshop.fullService]],
  };
  let tkTween = null, tkW = 0;
  function fillTicker() {
    if (!tkTrack) return;
    const one = TK[LBSeason.get()].map(([n, p, u]) => `<span class="tk">${n} <b>${D.rub(p)}</b>${u ? `<small>${u}</small>` : ''}${MARK}</span>`).join('');
    tkTrack.innerHTML = one;
    const w = tkTrack.scrollWidth || 1;
    const set = one.repeat(Math.max(1, Math.ceil(innerWidth / w)));
    tkTrack.innerHTML = set + set;
    tkW = tkTrack.scrollWidth / 2;
    if (tkTween) tkTween.kill();
    if (!hasGsap || reduce) return;
    gsap.set(tkTrack, { x: 0 });
    tkTween = gsap.to(tkTrack, { x: -tkW, duration: tkW / 70, ease: 'none', repeat: -1 });
  }
  if (tkTrack) {
    fillTicker();
    LBSeason.on(fillTicker);
    document.fonts && document.fonts.ready.then(fillTicker);
    let lw = innerWidth;
    addEventListener('resize', () => { if (Math.abs(innerWidth - lw) > 40) { lw = innerWidth; fillTicker(); } });
    // прокрутили быстрее — строка на миг ускоряется, потом успокаивается
    if (hasGsap && !reduce) ScrollTrigger.create({
      trigger: '[data-ticker]', start: 'top bottom', end: 'bottom top',
      onToggle(self) { if (tkTween) self.isActive ? tkTween.play() : tkTween.pause(); },
      onUpdate(self) {
        if (!tkTween) return;
        const k = 1 + Math.min(Math.abs(self.getVelocity()) / 350, 5);
        gsap.to(tkTween, { timeScale: k, duration: 0.15, overwrite: true, onComplete: () => gsap.to(tkTween, { timeScale: 1, duration: 1.2, ease: 'power2.out' }) });
      },
    });
  }

  /* ---------- отзывы: фильтр, появление, колонки на разной скорости ---------- */
  const chips = $$('.crew-filter .chip');
  const cards = $$('.rv');
  const wall = $('[data-wall]');
  chips.forEach((c) => c.addEventListener('click', () => {
    const t = c.dataset.topic;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    const show = cards.filter((r) => t === 'all' || r.dataset.topic === t);
    cards.forEach((r) => r.classList.toggle('is-off', !show.includes(r)));
    if (wall) wall.scrollLeft = 0;
    if (hasGsap && !reduce) gsap.fromTo(show, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.035, ease: 'power2.out', overwrite: true, clearProps: 'transform,opacity,visibility' });
  }));
  if (hasGsap && !reduce && cards.length) {
    gsap.set(cards, { autoAlpha: 0, y: 36 });
    ScrollTrigger.batch(cards, {
      start: 'top 94%', once: true,
      onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.07, ease: 'power3.out', overwrite: true, clearProps: 'transform' }),
    });
    const star = $('.crew-star');
    if (star) gsap.fromTo(star, { y: 60, rotation: -2.5, autoAlpha: 0 }, { y: 0, rotation: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: star, start: 'top 92%', once: true } });
    gsap.matchMedia().add('(min-width: 1100px)', () => {
      [['1', -90], ['2', -40]].forEach(([c, y]) => {
        const col = $(`.wall-col[data-col="${c}"]`);
        if (col) gsap.fromTo(col, { y: 0 }, { y, ease: 'none', scrollTrigger: { trigger: wall, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    });
  }

  /* ---------- чек-лист перед выездом ---------- */
  const check = $('[data-check]');
  if (check) {
    const bs = $$('.check-list button', check);
    bs.forEach((b) => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      const all = bs.every((x) => x.getAttribute('aria-pressed') === 'true');
      $('[data-check-ok]', check).hidden = !all;
      $('[data-check-wait]', check).hidden = all;
      if (on && hasGsap && !reduce) gsap.fromTo(b, { scale: 0.96 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', clearProps: 'transform' });
    }));
  }

  /* ---------- заголовки въезжают снизу ---------- */
  if (hasGsap && !reduce) {
    const heads = $$('.long .h2, .ski .h2, .pump .h2, .crew .h2, .routes .h2, .final .h2');
    heads.forEach((h) => gsap.fromTo(h, { yPercent: 28, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%', once: true } }));
  }

  /* ---------- лёгкий параллакс крупных фото ---------- */
  if (hasGsap && !reduce) {
    [['.crew-photo img', 6], ['.final-photo img', 8]].forEach(([sel, amt]) => {
      const el = $(sel); if (!el) return;
      gsap.set(el, { scale: 1 + amt / 50 });
      gsap.fromTo(el, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('.crew-photo, .final-photo').forEach((f) => (f.style.overflow = 'hidden'));
  }

  /* ---------- после загрузки: тяжёлые кадры стола ---------- */
  let loaded = false;
  const afterLoad = () => {
    loaded = true;
    setTimeout(() => { wakeImages(LBSeason.get()); }, 300);
    // глубина первого экрана — после загрузки, чтобы не мешать первому кадру
    const gl = document.createElement('script'); gl.src = 'js/hero-gl.js?v=2'; document.body.appendChild(gl);
    if (hasGsap) {
      ScrollTrigger.refresh();
      const hero = LBSeason.splits.find((s) => s.root.dataset.split === 'hero');
      if (hero && scrollY < innerHeight * 0.5) hero.intro();
    }
  };
  if (document.readyState === 'complete') afterLoad(); else addEventListener('load', afterLoad, { once: true });
  // ResizeObserver: высота страницы изменилась (шрифты, картинки) — обновить триггеры
  if (hasGsap) {
    let lastH = document.body.scrollHeight, t;
    new ResizeObserver(() => { const h = document.body.scrollHeight; if (Math.abs(h - lastH) < 4) return; lastH = h; clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150); }).observe(document.body);
  }
})();
