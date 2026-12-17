/* Комплект: считает сумму по прайсу из data.js и собирает текст сообщения. Ничего не отправляет сам. */
(function () {
  const D = window.LB;
  const rub = D.rub;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const formW = $('[data-kit="winter"]');
  const formS = $('[data-kit="summer"]');
  const sumEl = $('[data-kit-sum]');
  const msgEl = $('[data-kit-msg]');
  const waEl = $('[data-kit-wa]');
  const copyBtn = $('[data-kit-copy]');
  const copiedEl = $('[data-copied]');
  let current = { text: '', sum: 0 };

  const hoursWord = (h) => {
    const s = String(h).replace('.', ',');
    if (!Number.isInteger(h)) return s + ' часа';
    const n = h % 10, t = h % 100;
    if (n === 1 && t !== 11) return s + ' час';
    if (n >= 2 && n <= 4 && (t < 12 || t > 14)) return s + ' часа';
    return s + ' часов';
  };

  /* ---------- стол: что лежит ---------- */
  const shown = new Set();
  function place(item, on) {
    const el = $(`.ki[data-item="${item}"]`, document.querySelector(`.kit-items:not([hidden])`) || document);
    if (!el) return;
    const was = shown.has(el);
    if (on === was) return;
    on ? shown.add(el) : shown.delete(el);
    const rot = (el.dataset.rot ||= String(((Math.random() * 2 + 2) * (Math.random() < 0.5 ? -1 : 1)).toFixed(1)));
    if (el.hasAttribute('data-ghost')) { // лежит на столе всегда, выбранное — в полный цвет
      el.classList.toggle('on', on);
      if (!window.gsap || reduce) return;
      gsap.killTweensOf(el);
      if (on) gsap.fromTo(el, { y: -22, scale: 1.1, rotation: +rot - 8 }, { y: 0, scale: 1, rotation: +rot, duration: 0.45, ease: 'back.out(2.2)' });
      else gsap.to(el, { y: 0, scale: 1, rotation: 0, duration: 0.3, ease: 'power2.out' });
      return;
    }
    const ride = el.classList.contains('ki-ride') || el.classList.contains('ki-paper-big');
    const base = ride ? { xPercent: el.classList.contains('ki-paper-big') ? -50 : 0, yPercent: -50 } : {};
    if (!window.gsap || reduce) {
      el.classList.toggle('on', on);
      if (window.gsap) gsap.set(el, { ...base, rotation: on ? +rot : 0, x: 0, y: 0 });
      return;
    }
    gsap.killTweensOf(el);
    if (on) {
      el.classList.add('on');
      gsap.fromTo(el, { ...base, x: -30, y: -70, rotation: +rot - 9, scale: 1.08, autoAlpha: 0 },
        { ...base, x: 0, y: 0, rotation: +rot, scale: 1, autoAlpha: 1, duration: 0.35, ease: 'power2.out' });
    } else {
      gsap.to(el, { x: () => el.parentElement.offsetWidth * 1.1, rotation: +rot + 14, duration: 0.35, ease: 'power2.in',
        onComplete: () => { el.classList.remove('on'); gsap.set(el, { x: 0 }); } });
    }
  }

  /* ---------- зима ---------- */
  function readW() {
    const base = $('input[name="w-base"]:checked', formW).value;
    const poles = $('input[value="poles"]', formW);
    poles.disabled = base !== 'ski';
    if (poles.disabled) poles.checked = false;
    const add = $$('input[name="w-add"]:checked', formW).map((i) => i.value);
    const wear = $('input[name="w-wear"]:checked', formW).value;
    const h = +$('input[name="w-height"]', formW).value;
    const f = +$('input[name="w-foot"]', formW).value;
    return { base, add, wear, h, f };
  }
  function renderW() {
    const st = readW();
    let sum = D.winter.base[st.base];
    const names = [st.base === 'board' ? 'сноуборд с ботинками' : 'лыжи с ботинками'];
    st.add.forEach((k) => { sum += D.winter.add[k].price; names.push(D.winter.add[k].name); });
    if (st.wear !== 'none') { sum += D.winter.wear[st.wear].price; names.push(D.winter.wear[st.wear].name); }
    $('[data-out="height"]', formW).textContent = st.h + ' см';
    $('[data-out="foot"]', formW).textContent = String(st.f);
    const text = `Здравствуйте! Хочу взять: ${names.join(', ')}. По прайсу ${rub(sum)}. Рост ${st.h}, нога ${st.f}. Свободно? На какой срок цена и какой залог?`;
    out(sum, text);
    // стол
    place('board', st.base === 'board'); place('ski', st.base === 'ski');
    ['helmet', 'goggles', 'gloves', 'poles', 'back'].forEach((k) => place(k, st.add.includes(k)));
    place('suit', st.wear === 'suit'); place('jacket', st.wear === 'jacket');
    $('.ki[data-item="poles"]').classList.toggle('na', st.base !== 'ski');
  }

  /* ---------- лето ---------- */
  function renderS() {
    const id = $('input[name="s-item"]:checked', formS).value;
    const it = D.summer.items[id];
    const hrsBox = $('[data-hours]', formS);
    const hint = $('[data-hint]', formS);
    const hrs = +$('input[name="s-hours"]', formS).value;
    let sum, text;
    if (it.day) {
      hrsBox.hidden = true;
      sum = it.day;
      text = `Здравствуйте! Хочу взять ${it.name} на сутки. По прайсу ${rub(sum)}. Свободно? Какой залог?`;
    } else {
      hrsBox.hidden = false;
      $('[data-out="hours"]', formS).textContent = hoursWord(hrs);
      sum = it.hour * hrs;
      text = `Здравствуйте! Хочу взять ${it.name} на ${hoursWord(hrs)}. По прайсу ${rub(sum)}. Свободно? Какой залог?`;
    }
    const h = !it.day && hrs >= 5 && it.hint5 ? D.summer.hints[it.hint5] : '';
    hint.hidden = !h; hint.textContent = h;
    out(sum, text);
    ['bike', 'vip', 'ebike', 'child', 'scooter', 'sup'].forEach((k) => place(k, k === id));
  }

  function out(sum, text) {
    current = { sum, text };
    sumEl.textContent = rub(sum);
    msgEl.textContent = text;
    waEl.href = D.waLink(text);
  }
  const render = () => (LBSeason.get() === 'winter' ? renderW() : renderS());

  // вещь на столе можно взять рукой: тот же выбор, что в списке справа
  const itemsW = $('.kit-items[data-only="winter"]');
  if (itemsW) itemsW.addEventListener('click', (e) => {
    const el = e.target.closest('.ki[data-ghost]'); if (!el) return;
    const k = el.dataset.item;
    if (k === 'suit' || k === 'jacket') {
      const cur = $('input[name="w-wear"]:checked', formW).value;
      $(`input[name="w-wear"][value="${cur === k ? 'none' : k}"]`, formW).checked = true;
    } else {
      const i = $(`input[name="w-add"][value="${k}"]`, formW); if (!i || i.disabled) return;
      i.checked = !i.checked;
    }
    renderW();
  });
  formW.addEventListener('input', renderW);
  formW.addEventListener('change', renderW);
  formS.addEventListener('input', renderS);
  formS.addEventListener('change', renderS);
  $('[data-first-time]', formW).addEventListener('click', () => {
    const base = $('input[name="w-base"]:checked', formW).value;
    const set = D.winter.firstTime[base];
    $$('input[name="w-add"]', formW).forEach((i) => { i.checked = set.includes(i.value); });
    $(`input[name="w-wear"][value="${D.winter.firstTime.wear}"]`, formW).checked = true;
    renderW();
  });

  copyBtn.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(current.text); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = current.text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove();
    }
    copiedEl.textContent = ok ? 'Текст скопирован. Вставьте его в любой мессенджер или прочитайте по телефону' : current.text;
    clearTimeout(copyBtn._t); copyBtn._t = setTimeout(() => (copiedEl.textContent = ''), 6000);
  });

  LBSeason.on(() => { shown.forEach((el) => el.classList.remove('on')); shown.clear(); render(); });
  render();
  window.LBKit = { render, get current() { return current; } };
})();
