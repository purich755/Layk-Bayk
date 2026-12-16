/* Сезон сайта: winter | summer на <html data-season>.
   Им управляют граница на первом экране, переключатель в шапке и полоса в финале. */
(function () {
  const html = document.documentElement;
  const listeners = [];
  const REST = { winter: 76, summer: 24 };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const get = () => (html.dataset.season === 'summer' ? 'summer' : 'winter');

  function applyHidden(s) {
    document.querySelectorAll('[data-only]').forEach((el) => { el.hidden = el.dataset.only !== s; });
    document.querySelectorAll('[data-set-season]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setSeason === s)));
  }

  /* Удержать место чтения: первая секция, верх которой выше середины экрана, остаётся на месте. */
  function anchorEl() {
    const mid = innerHeight * 0.4;
    const secs = [...document.querySelectorAll('main > section, main > .pin-spacer > section')];
    return secs.find((s) => { const r = s.getBoundingClientRect(); return r.bottom > mid; }) || null;
  }

  function set(s, opts = {}) {
    if (s !== 'winter' && s !== 'summer') return;
    const prev = get();
    const anchor = opts.keepPlace ? anchorEl() : null;
    const before = anchor ? anchor.getBoundingClientRect().top : 0;
    html.dataset.season = s;
    try { localStorage.setItem('lb-season', s); } catch (e) {}
    applyHidden(s);
    listeners.forEach((fn) => { try { fn(s, prev, opts); } catch (e) { console.error(e); } });
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    if (anchor) {
      const delta = anchor.getBoundingClientRect().top - before;
      if (Math.abs(delta) > 1) {
        const y = scrollY + delta;
        window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);
      }
    }
  }

  /* Граница: два слоя, --split в процентах. Тянется за ручку, клавиатура — через range. */
  class Split {
    constructor(root, opts = {}) {
      this.root = root; this.opts = opts;
      this.range = root.querySelector('.split-range');
      this.grip = root.querySelector('.split-grip');
      this.pos = REST[get()];
      this.tween = null;
      this.setPos(this.pos);
      this.bindKeys();
      this.bindPointer();
    }
    setPos(p) {
      this.pos = Math.max(0, Math.min(100, p));
      this.root.style.setProperty('--split', this.pos.toFixed(2) + '%');
      if (this.range) {
        this.range.value = String(Math.round(this.pos));
        this.range.setAttribute('aria-valuetext', this.pos >= 50 ? 'Зима' : 'Лето');
      }
    }
    animateTo(p, dur = 0.6, ease = 'power3.out', done) {
      if (this.tween) this.tween.kill();
      if (!window.gsap || reduce.matches) { this.setPos(p); done && done(); return; }
      const o = { v: this.pos };
      this.tween = gsap.to(o, { v: p, duration: dur, ease, onUpdate: () => this.setPos(o.v), onComplete: done });
    }
    toRest(s) { this.animateTo(REST[s]); }
    /* Отпустил дальше середины: граница доезжает до края, сезон меняется, затем встаёт на своё место. */
    release() {
      const s = get();
      const target = this.pos < 50 ? 'summer' : 'winter';
      if (target !== s) {
        this.animateTo(target === 'summer' ? 0 : 100, 0.32, 'power2.in', () => {
          set(target, { source: this });
          this.animateTo(REST[target], 0.7, 'power3.out');
        });
      } else this.animateTo(REST[s], 0.5);
    }
    bindKeys() {
      if (!this.range) return;
      this.range.addEventListener('keydown', (e) => {
        const k = e.key;
        let s = null;
        if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'PageDown' || k === 'Home') s = 'summer';
        if (k === 'ArrowRight' || k === 'ArrowUp' || k === 'PageUp' || k === 'End') s = 'winter';
        if (!s) return;
        e.preventDefault();
        this.root.classList.add('is-touched');
        if (s !== get()) set(s, { source: this, keepPlace: this.opts.keepPlace });
        this.toRest(s);
      });
      this.range.addEventListener('input', () => this.setPos(REST[get()]));
    }
    bindPointer() {
      if (!this.grip) return;
      let start = null;
      const move = (e) => {
        if (!start) return;
        const r = this.root.getBoundingClientRect();
        const dx = e.clientX - start.x;
        if (!start.moved && Math.abs(dx) < 3) return;
        start.moved = true;
        this.setPos(start.p + (dx / r.width) * 100);
      };
      const up = () => {
        if (!start) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        this.root.classList.remove('is-drag');
        const wasMoved = start.moved; start = null;
        if (wasMoved) this.release();
        else { // простой тап по ручке тоже переобувает
          const s = get() === 'winter' ? 'summer' : 'winter';
          this.animateTo(s === 'summer' ? 0 : 100, 0.32, 'power2.in', () => { set(s, { source: this, keepPlace: this.opts.keepPlace }); this.animateTo(REST[s], 0.7); });
        }
      };
      this.grip.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        if (this.tween) this.tween.kill();
        this.root.classList.add('is-touched', 'is-drag');
        start = { x: e.clientX, p: this.pos, moved: false };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      });
      this.grip.addEventListener('dragstart', (e) => e.preventDefault());
    }
    /* Вступление: граница проходит 78% ширины от края и возвращается к своему сезону. */
    intro() {
      if (reduce.matches || !window.gsap) return;
      const s = get();
      const from = s === 'winter' ? 100 : 0;
      const via = s === 'winter' ? 22 : 78;
      this.setPos(from);
      const o = { v: from };
      this.tween = gsap.timeline({ delay: 0.35, onUpdate: () => this.setPos(o.v) })
        .to(o, { v: via, duration: 1.15, ease: 'power2.inOut' })
        .to(o, { v: REST[s], duration: 0.95, ease: 'power3.inOut' });
    }
  }

  const splits = [];
  function init() {
    applyHidden(get());
    document.querySelectorAll('[data-split]').forEach((el) => splits.push(new Split(el, { keepPlace: el.dataset.split !== 'hero' })));
    document.querySelectorAll('[data-set-season]').forEach((b) => b.addEventListener('click', () => {
      const s = b.dataset.setSeason;
      if (s === get()) return;
      set(s, { keepPlace: scrollY > innerHeight * 0.6 });
    }));
    on((s, prev, opts) => splits.forEach((sp) => { if (sp !== opts.source) sp.toRest(s); }));
  }
  function on(fn) { listeners.push(fn); }

  window.LBSeason = { get, set, on, splits, REST, init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
