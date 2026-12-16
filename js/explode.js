/* До винтика: детали вылетают каждая со своего места на велосипеде, ложатся на верстак,
   прорисовываются линии и ценники, потом всё собирается обратно и выходит «Полное ТО». */
(function () {
  const sec = document.querySelector('.ex');
  const stage = document.querySelector('[data-ex]');
  if (!sec || !stage || !window.gsap) return;
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);
  const bike = stage.querySelector('.ex-bike');
  const parts = [...stage.querySelectorAll('.ex-part')];
  const svg = stage.querySelector('.ex-lines');
  const total = stage.querySelector('.ex-total');
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 900;
  let tl, st;

  // Высота сцены на десктопе: под шапкой и заголовком, без пустых полей
  function sizeStage() {
    if (mobile()) { stage.style.height = ''; return; }
    const head = sec.querySelector('.ex-head');
    const h = Math.max(520, innerHeight - head.getBoundingClientRect().height - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-h')) - 40);
    stage.style.height = h + 'px';
  }

  // Точка на велосипеде в координатах сцены (без учёта текущих трансформаций деталей)
  function bikePoint(p) {
    const [fx, fy] = p.dataset.from.split(',').map(Number);
    const sr = stage.getBoundingClientRect(), br = bike.getBoundingClientRect();
    return { x: br.left - sr.left + (br.width * fx) / 100, y: br.top - sr.top + (br.height * fy) / 100 };
  }
  function partBox(p) {
    const sr = stage.getBoundingClientRect();
    const img = p.querySelector('img');
    const prev = gsap.getProperty(img, 'transform');
    const r = img.getBoundingClientRect();
    return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width, h: r.height };
  }

  function buildLines() {
    const sr = stage.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    svg.innerHTML = '';
    return parts.map((p) => {
      const a = bikePoint(p), b = partBox(p);
      // линия от края детали к точке на велосипеде
      const ang = Math.atan2(a.y - b.y, a.x - b.x);
      const rr = Math.min(b.w, b.h) * 0.5;
      const sx = b.x + Math.cos(ang) * rr, sy = b.y + Math.sin(ang) * rr;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)} L${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', a.x.toFixed(1)); dot.setAttribute('cy', a.y.toFixed(1)); dot.setAttribute('r', mobile() ? 4 : 6);
      svg.append(path, dot);
      return { path, dot };
    });
  }

  function build() {
    if (tl) { tl.kill(); tl = null; }
    if (st) { st.kill(); st = null; }
    parts.forEach((p) => gsap.set([p.querySelector('img'), p.querySelector('.tag')], { clearProps: 'all' }));
    gsap.set(total, { clearProps: 'all' });
    sizeStage();
    const lines = buildLines();
    if (reduce) { gsap.set(total, { autoAlpha: 1 }); return; }

    tl = gsap.timeline({ defaults: { ease: 'none' } });
    parts.forEach((p, i) => {
      const img = p.querySelector('img'), tag = p.querySelector('.tag');
      const a = bikePoint(p), b = partBox(p);
      const rot = [-38, 24, -18, 30, -26, 20, -32][i % 7];
      tl.fromTo(img, { x: a.x - b.x, y: a.y - b.y, scale: 0.15, rotation: rot, autoAlpha: 0 },
        { x: 0, y: 0, scale: 1, rotation: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, i * 0.012);
      tl.fromTo(lines[i].path, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.2, ease: 'power1.inOut' }, 0.3 + i * 0.012);
      tl.fromTo(lines[i].dot, { autoAlpha: 0, scale: 0, transformOrigin: '50% 50%' }, { autoAlpha: 1, scale: 1, duration: 0.08 }, 0.42 + i * 0.01);
      tl.fromTo(tag, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.4 + i * 0.015);
    });
    tl.to({}, { duration: 0.18 }, 0.6); // пауза 55–78%
    // сборка обратно 78–100%
    parts.forEach((p, i) => {
      const img = p.querySelector('img'), tag = p.querySelector('.tag');
      const a = bikePoint(p), b = partBox(p);
      tl.to(tag, { autoAlpha: 0, duration: 0.06 }, 0.78);
      tl.to(lines[i].path, { drawSVG: '0%', duration: 0.1 }, 0.78);
      tl.to(lines[i].dot, { autoAlpha: 0, duration: 0.06 }, 0.84);
      tl.to(img, { x: a.x - b.x, y: a.y - b.y, scale: 0.15, autoAlpha: 0, rotation: 0, duration: 0.16, ease: 'power2.in' }, 0.8 + i * 0.004);
    });
    tl.fromTo(total, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.06, ease: 'power2.out' }, 0.94);
    tl.duration(1);

    st = ScrollTrigger.create({
      trigger: sec.querySelector('.ex-pin'),
      start: 'top top',
      end: () => '+=' + Math.round(innerHeight * (mobile() ? 0.7 : 1.6)),
      pin: true, scrub: 1, animation: tl, invalidateOnRefresh: true,
    });
  }

  let w = innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; build(); ScrollTrigger.refresh(); } });
  // Размеры картинок заданы атрибутами, поэтому раскладка известна до загрузки: пин создаём сразу
  build();
  window.LBExplode = { build };
})();
