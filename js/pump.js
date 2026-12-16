/* Насос: держишь кнопку — спущенная шина округляется, стрелка манометра ползёт вверх.
   Отпустил — замерла. Отдельные нажатия добавляют по четверти. */
(function () {
  const svg = document.querySelector('.wheel');
  const btn = document.querySelector('[data-pump]');
  if (!svg || !btn) return;
  const label = btn.querySelector('[data-pump-label]');
  const live = document.querySelector('[data-pump-live]');
  const tire = svg.querySelector('.tire'), tread = svg.querySelector('.tire-tread');
  const needle = document.querySelector('.g-needle');
  const ticks = document.querySelector('.g-ticks');
  const spokes = svg.querySelector('.spokes');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const CX = 260, CY = 260, R = 186; // средняя линия шины
  const FULL_MS = 2500;

  // спицы
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, b = a + (i % 2 ? 0.5 : -0.5);
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', (CX + Math.cos(b) * 20).toFixed(1)); l.setAttribute('y1', (CY + Math.sin(b) * 20).toFixed(1));
    l.setAttribute('x2', (CX + Math.cos(a) * 150).toFixed(1)); l.setAttribute('y2', (CY + Math.sin(a) * 150).toFixed(1));
    spokes.appendChild(l);
  }
  // шкала манометра 0–4, дуга 240°
  const A0 = -210, A1 = 30;
  for (let v = 0; v <= 8; v++) {
    const a = ((A0 + ((A1 - A0) * v) / 8) * Math.PI) / 180;
    const big = v % 2 === 0;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', (100 + Math.cos(a) * (big ? 62 : 68)).toFixed(1)); l.setAttribute('y1', (100 + Math.sin(a) * (big ? 62 : 68)).toFixed(1));
    l.setAttribute('x2', (100 + Math.cos(a) * 78).toFixed(1)); l.setAttribute('y2', (100 + Math.sin(a) * 78).toFixed(1));
    ticks.appendChild(l);
    if (big) {
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', (100 + Math.cos(a) * 47).toFixed(1)); t.setAttribute('y', (100 + Math.sin(a) * 47 + 5).toFixed(1));
      t.textContent = String(v / 2); ticks.appendChild(t);
    }
  }

  // Контур шины: окружность, у спущенной низ приплюснут и раздут вбок
  function tirePath(p) {
    const flat = (1 - p) * 0.2 * R; // насколько поднят низ
    const yMax = CY + R - flat;
    const pts = [];
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      let x = CX + Math.cos(t) * R, y = CY + Math.sin(t) * R;
      if (y > yMax) {
        const over = (y - yMax) / Math.max(flat, 0.001);
        y = yMax; x = CX + Math.cos(t) * R * (1 + 0.1 * (1 - p) * Math.min(1, over * 1.4));
      } else if (Math.sin(t) > 0.35) {
        x = CX + Math.cos(t) * R * (1 + 0.07 * (1 - p) * (Math.sin(t) - 0.35));
      }
      pts.push(x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return 'M' + pts.join(' L') + ' Z';
  }

  let p = 0, holding = false, last = 0, raf = 0, pressAt = 0, pressP = 0, done = false;
  function draw() {
    const d = tirePath(p);
    tire.setAttribute('d', d); tread.setAttribute('d', d);
    const jitter = holding && p < 1 ? (Math.random() - 0.5) * 3 : 0;
    needle.style.transform = `rotate(${(A0 + 90 + (A1 - A0) * p * 0.75 + jitter).toFixed(2)}deg)`;
    btn.style.setProperty('--p', p.toFixed(3));
  }
  function finish() {
    done = true; holding = false;
    btn.classList.add('is-done');
    label.textContent = 'Готово. С вас 0 ₽';
    live.textContent = 'Готово. С вас 0 ₽';
  }
  function tick(t) {
    const dt = Math.min(64, t - last); last = t;
    if (holding && !done) {
      p = Math.min(1, p + dt / FULL_MS);
      if (p >= 1) finish();
    }
    draw();
    if (holding) raf = requestAnimationFrame(tick); else raf = 0;
  }
  function start() {
    if (done) { // ещё раз: спускаем
      done = false; btn.classList.remove('is-done'); label.textContent = 'Держите, чтобы накачать'; live.textContent = '';
      if (window.gsap && !reduce) { const o = { v: p }; gsap.to(o, { v: 0, duration: 0.6, ease: 'power2.out', onUpdate: () => { p = o.v; draw(); } }); } else { p = 0; draw(); }
      return false;
    }
    holding = true; pressAt = performance.now(); pressP = p;
    last = performance.now(); if (!raf) raf = requestAnimationFrame(tick);
    return true;
  }
  function stop() {
    if (!holding) return;
    holding = false;
    // короткое нажатие: засчитываем четверть шкалы
    if (performance.now() - pressAt < 280 && !done) {
      const target = Math.min(1, Math.max(p, pressP + 0.25));
      if (window.gsap && !reduce) { const o = { v: p }; gsap.to(o, { v: target, duration: 0.3, ease: 'power2.out', onUpdate: () => { p = o.v; draw(); }, onComplete: () => { if (p >= 1) finish(); } }); }
      else { p = target; draw(); if (p >= 1) finish(); }
    }
    draw();
  }

  btn.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); if (start()) btn.setPointerCapture?.(e.pointerId); });
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('lostpointercapture', stop);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); }
    else if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
  });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stop(); } });
  btn.addEventListener('click', (e) => e.preventDefault());
  draw();
  window.LBPump = { get p() { return p; } };
})();
