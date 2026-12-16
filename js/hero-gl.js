/* Первый экран в глубину: каждое фото сезона рисуется WebGL-шейдером по своей карте глубины
   (Depth Anything V2). Ближние предметы смещаются за курсором сильнее дальних, при прокрутке
   камера чуть наезжает. Граница сезонов остаётся прежней: каждый слой режется своим clip-path.
   Без WebGL или при prefers-reduced-motion остаются обычные <img>. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = document.querySelector('.hero-stage');
  if (!stage) return;
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl') || probe.getContext('experimental-webgl'))) return;

  const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const FS = `precision mediump float;
    uniform sampler2D uImg, uDep; uniform vec2 uRes, uSize, uPos, uOff; uniform float uZoom;
    varying vec2 v;
    void main(){
      float ra = uRes.x / uRes.y, ia = uSize.x / uSize.y;
      vec2 sc = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.);
      vec2 c = (1. - sc) * uPos + sc * .5;
      vec2 uv = (1. - sc) * uPos + v * sc;
      uv = c + (uv - c) * (0.955 - uZoom * 0.03);
      vec2 p = uv;
      for (int i = 0; i < 5; i++) {
        float d = texture2D(uDep, p).r;
        p = uv + uOff * sc * (d - .42) - (uv - c) * uZoom * .075 * d;
      }
      gl_FragColor = vec4(texture2D(uImg, p).rgb, 1.);
    }`;

  const touch = matchMedia('(hover: none)').matches;
  const layers = [];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let zoom = 0, tzoom = 0, raf = 0, visible = true, t0 = performance.now();

  function shader(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function texture(gl, img, unit) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

  async function setup(layer) {
    const img = layer.querySelector('picture img');
    if (!img.complete || !img.naturalWidth) await new Promise((r) => img.addEventListener('load', r, { once: true }));
    const src = img.currentSrc || img.src;
    const mob = /-m-\d+\.webp/.test(src);
    const season = layer.classList.contains('hero-winter') ? 'winter' : 'summer';
    const [photo, depth] = await Promise.all([loadImg(src), loadImg(`assets/img/hero/${season}${mob ? '-m' : ''}-depth.webp`)]);
    let L = layers.find((x) => x.layer === layer);
    if (!L) {
      const cv = document.createElement('canvas');
      cv.className = 'hero-gl'; cv.setAttribute('aria-hidden', 'true');
      img.closest('picture').after(cv);
      const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
      if (!gl) return;
      const pr = gl.createProgram();
      gl.attachShader(pr, shader(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shader(gl, gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
      gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = {}; ['uImg', 'uDep', 'uRes', 'uSize', 'uPos', 'uOff', 'uZoom'].forEach((n) => (u[n] = gl.getUniformLocation(pr, n)));
      gl.uniform1i(u.uImg, 0); gl.uniform1i(u.uDep, 1);
      L = { layer, img, cv, gl, u, src: '' };
      layers.push(L);
    }
    const { gl, u } = L;
    if (L.tImg) { gl.deleteTexture(L.tImg); gl.deleteTexture(L.tDep); }
    L.tImg = texture(gl, photo, 0); L.tDep = texture(gl, depth, 1);
    L.src = src;
    gl.uniform2f(u.uSize, photo.naturalWidth, photo.naturalHeight);
    const op = getComputedStyle(img).objectPosition.split(' ').map((s) => parseFloat(s) / 100);
    gl.uniform2f(u.uPos, op[0] || 0.5, 1 - (op[1] || 0.5)); // y перевёрнут вместе с текстурой
    resize(L);
    draw(L);
    layer.classList.add('gl-on');
  }

  function resize(L) {
    const r = L.layer.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    L.cv.width = Math.max(2, Math.round(r.width * dpr)); L.cv.height = Math.max(2, Math.round(r.height * dpr));
    L.gl.viewport(0, 0, L.cv.width, L.cv.height);
    L.gl.uniform2f(L.u.uRes, L.cv.width, L.cv.height);
  }
  function draw(L) {
    const { gl, u } = L;
    gl.uniform2f(u.uOff, mouse.x * 0.028, mouse.y * 0.02);
    gl.uniform1f(u.uZoom, zoom);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function frame(t) {
    raf = 0;
    if (touch) { const s = (t - t0) / 1000; mouse.tx = Math.sin(s * 0.45) * 0.55; mouse.ty = Math.cos(s * 0.33) * 0.35; }
    mouse.x += (mouse.tx - mouse.x) * 0.075; mouse.y += (mouse.ty - mouse.y) * 0.075;
    zoom += (tzoom - zoom) * 0.12;
    layers.forEach(draw);
    const moving = touch || Math.abs(mouse.tx - mouse.x) > 0.001 || Math.abs(mouse.ty - mouse.y) > 0.001 || Math.abs(tzoom - zoom) > 0.001;
    if (visible && moving) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    mouse.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    mouse.ty = -((e.clientY - r.top) / r.height - 0.5) * 2;
    kick();
  });
  stage.addEventListener('pointerleave', () => { mouse.tx = 0; mouse.ty = 0; kick(); });
  addEventListener('scroll', () => { tzoom = Math.min(1, scrollY / (innerHeight * 0.9)); kick(); }, { passive: true });
  new IntersectionObserver((es) => es.forEach((e) => { visible = e.isIntersecting; kick(); })).observe(stage);
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => layers.forEach((L) => {
      if ((L.img.currentSrc || L.img.src) !== L.src) setup(L.layer); else { resize(L); draw(L); }
    }), 120);
  });

  stage.querySelectorAll('.hero-layer').forEach((layer) => setup(layer).catch(() => {}));
  kick();
  window.LBHeroGL = { layers };
})();
