# Сборка картинок сайта из оригиналов (assets/img/src, raw/orig, raw/rect).
#   python -I -X utf8 tools/build.py [part...]   части: table bikes hero photos cut tex og
# Все фото — только их собственные снимки. Цвета не перекрашиваем: выравниваем экспозицию и баланс.
import sys, os, json, io
import numpy as np, cv2
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/img/src'); ORIG = os.path.join(ROOT, 'raw/orig'); RECT = os.path.join(ROOT, 'raw/rect')
OUT = os.path.join(ROOT, 'assets/img')
parts = set(sys.argv[1:]) or {'table', 'bikes', 'hero', 'photos', 'cut', 'tex', 'og'}
man_path = os.path.join(OUT, 'manifest.json')
manifest = json.load(open(man_path, encoding='utf8')) if os.path.exists(man_path) else {}

def load(path):
    return ImageOps.exif_transpose(Image.open(path)).convert('RGB')

def save_webp(im, path, q=78):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6)
    return os.path.getsize(path)

def sizes(im, name, widths=None, heights=None, q=78, folder='photo'):
    out = []
    for v in (widths or heights):
        r = v / (im.width if widths else im.height)
        if r > 1.001: continue
        w, h = round(im.width * r), round(im.height * r)
        f = f'{folder}/{name}-{v}.webp'
        kb = save_webp(im.resize((w, h), Image.LANCZOS), os.path.join(OUT, f), q) // 1024
        out.append({'f': f, 'w': w, 'h': h, 'kb': kb})
    if not out:  # меньше любого размера: кладём как есть
        f = f'{folder}/{name}-{im.width if widths else im.height}.webp'
        kb = save_webp(im, os.path.join(OUT, f), q) // 1024
        out.append({'f': f, 'w': im.width, 'h': im.height, 'kb': kb})
    manifest[f'{folder}/{name}'] = out
    print(name, [(o['w'], o['h'], o['kb']) for o in out])
    return out

def auto_level(im, lo=0.4, hi=99.6, strength=0.7):
    """Мягкое выравнивание экспозиции: растяжка по перцентилям яркости, без смены оттенков."""
    a = np.asarray(im).astype(np.float32)
    y = a @ np.array([0.299, 0.587, 0.114], np.float32)
    p0, p1 = np.percentile(y, lo), np.percentile(y, hi)
    k = 255 / max(p1 - p0, 1)
    b = np.clip((a - p0) * k, 0, 255)
    return Image.fromarray((a + (b - a) * strength).clip(0, 255).astype(np.uint8))

def gray_world(im, mask=None, strength=0.6, target=None):
    a = np.asarray(im).astype(np.float32)
    m = a[mask] if mask is not None else a.reshape(-1, 3)
    mean = m.mean(0)
    tgt = np.array(target, np.float32) if target is not None else np.full(3, mean.mean())
    g = 1 + (tgt / np.maximum(mean, 1) - 1) * strength
    return Image.fromarray((a * g).clip(0, 255).astype(np.uint8))

def level_horizon(im, deg):
    return im.rotate(deg, Image.BICUBIC, expand=False) if deg else im

def tone_curve(im, gamma=1.0, lift=0.0):
    a = np.asarray(im).astype(np.float32) / 255
    a = np.power(a, gamma) * (1 - lift) + lift
    return Image.fromarray((a * 255).clip(0, 255).astype(np.uint8))

def darken_region(im, ys=(0, .55), xs=None, amount=.35, gamma=1.5):
    """Затемнение самого фото кривой (гамма) с плавной маской, без плашки поверх."""
    a = np.asarray(im).astype(np.float32) / 255
    h, w = a.shape[:2]
    yy = np.linspace(0, 1, h)[:, None]
    t = np.clip((ys[1] - yy) / max(ys[1] - ys[0], 1e-3), 0, 1)
    m = t * t * (3 - 2 * t)  # smoothstep
    if xs is not None:
        xx = np.linspace(0, 1, w)[None, :]
        u = np.clip(1 - np.abs(xx - xs[0]) / xs[1], 0, 1); m = m * (u * u * (3 - 2 * u))
    m = (m * amount)[..., None]
    dark = np.power(a, gamma) * 0.82
    return Image.fromarray(((a * (1 - m) + dark * m) * 255).clip(0, 255).astype(np.uint8))

def darken_ellipse(im, c=(.3, .3), r=(.4, .3), amount=.7, gamma=2.0):
    """Затемнение самого фото тональной кривой в мягком эллипсе под заголовком (без плашки)."""
    a = np.asarray(im).astype(np.float32) / 255
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx / w - c[0]) / r[0]) ** 2 + ((yy / h - c[1]) / r[1]) ** 2)
    t = np.clip(1.25 - d, 0, 1)
    m = (t * t * (3 - 2 * t) * amount)[..., None]
    dark = np.power(a, gamma) * 0.52
    return Image.fromarray(((a * (1 - m) + dark * m) * 255).clip(0, 255).astype(np.uint8))

# ---------- длинный стол ----------
TABLE = ['g068', 'g076', 'g077', 'p119', 'g098', 'g122', 'g104', 'g107', 'g116', 'g128',
         'g129', 'g130', 'g135', 'g141', 'g140', 'p87', 'g142', 'p125', 'p144', 'p96']
BRAND = {'g076': 'Head', 'g128': 'Head', 'g122': 'Fischer', 'p144': 'Fischer', 'p119': 'Atomic',
         'g142': 'Ride', 'g130': 'Blizzard'}
KIND = {}
for n in TABLE: KIND[n] = 'лыжи' if n in ('g076', 'p119', 'g122', 'g107', 'g128', 'g130', 'g141', 'p87', 'p144') else 'доска'

def osb_mask(a):
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    return (H >= 8) & (H <= 26) & (S >= 45) & (S <= 170) & (V >= 90)

if 'table' in parts:
    imgs = {n: Image.open(os.path.join(RECT, n + '.png')).convert('RGB') for n in TABLE}
    means = {n: np.asarray(im)[osb_mask(np.asarray(im))].mean(0) for n, im in imgs.items()}
    target = np.median(np.array(list(means.values())), 0)
    print('OSB target', target.round(1))
    items = []
    for n in TABLE:
        im = gray_world(imgs[n], osb_mask(np.asarray(imgs[n])), strength=0.85, target=target)
        # срезаем верх: самый вытянутый дальний край стола
        im = im.crop((0, int(im.height * 0.06), im.width, im.height))
        o = sizes(im, n, heights=[1400, 760], q=74, folder='table')
        items.append({'id': n, 'brand': BRAND.get(n, ''), 'kind': KIND[n], 'src': o})
    manifest['table'] = items

# ---------- велосипеды у белой стены (летняя лента) ----------
BIKES = [('p143', SRC), ('g108', ORIG), ('p126', SRC), ('g120', ORIG), ('g034', ORIG), ('g124', ORIG)]
BIKE_LABEL = {'p143': 'GT', 'g108': 'GT', 'g120': '', 'g034': '', 'p126': '', 'g124': ''}
if 'bikes' in parts:
    items = []
    for n, d in BIKES:
        im = load(os.path.join(d, n + '.jpg'))
        im = auto_level(im, strength=0.5)
        if im.width > im.height * 1.46:  # широкий кадр: обрезаем до 1.45 вокруг велосипеда
            w = int(im.height * 1.45); x = (im.width - w) // 2; im = im.crop((x, 0, x + w, im.height))
        o = sizes(im, n, heights=[1400, 760], q=74, folder='bikes')
        items.append({'id': n, 'brand': BIKE_LABEL.get(n, ''), 'kind': 'велосипед', 'src': o})
    manifest['bikes'] = items

# ---------- первый экран ----------
if 'hero' in parts:
    w = load(os.path.join(SRC, 'p111.jpg'))
    w = auto_level(w, strength=0.55)
    w = darken_ellipse(w, c=(.24, .33), r=(.46, .3), amount=.85, gamma=2.3)
    sizes(w, 'winter', widths=[2400, 1600, 1000], q=72, folder='hero')
    s = load(os.path.join(SRC, 'p148.jpg'))
    s = auto_level(s, strength=0.45)
    s = darken_ellipse(s, c=(.8, .8), r=(.38, .32), amount=.8, gamma=2.1)
    sizes(s, 'summer', widths=[2400, 1600, 1000], q=72, folder='hero')
    # телефон: вертикальные кадры
    wm = load(os.path.join(SRC, 'p110.jpg'))
    wm = auto_level(wm, strength=0.5); wm = darken_ellipse(wm, c=(.35, .14), r=(.7, .2), amount=.85, gamma=2.3)
    sizes(wm, 'winter-m', widths=[1080, 720], q=72, folder='hero')
    sm = load(os.path.join(SRC, 'p25.jpg'))
    sm = auto_level(sm, strength=0.45); sm = darken_ellipse(sm, c=(.62, .86), r=(.7, .2), amount=.8, gamma=2.1)
    sizes(sm, 'summer-m', widths=[1080, 720], q=72, folder='hero')

# ---------- обычные фото ----------
if 'photos' in parts:
    sizes(auto_level(load(os.path.join(SRC, 'p24.jpg')), strength=.45), 'crowd', widths=[2200, 1400, 800])
    sizes(auto_level(load(os.path.join(SRC, 'p75.jpg')), strength=.45), 'master', widths=[1400, 900, 600])
    sizes(auto_level(load(os.path.join(SRC, 'p62.jpg')), strength=.35), 'river', widths=[1200, 800])
    sizes(load(os.path.join(SRC, 'p27.jpg')), 'sup', widths=[576])
    sizes(auto_level(load(os.path.join(SRC, 'p148.jpg')), strength=.45), 'yard', widths=[2400, 1600, 1000])
    sizes(auto_level(load(os.path.join(SRC, 'p64.jpg')), strength=.45), 'wall', widths=[1200, 700])

# ---------- вырезки ----------
def cut(path, name, box=None, model='isnet-general-use', crop_tight=True, max_side=1400, rotate=0, pre=None):
    from rembg import remove, new_session
    global _sess
    try: _sess
    except NameError: _sess = {}
    if model not in _sess: _sess[model] = new_session(model)
    im = load(path) if isinstance(path, str) else path
    if rotate: im = im.rotate(rotate, Image.BICUBIC, expand=True)
    if box: im = im.crop(tuple(int(v * (im.width if i % 2 == 0 else im.height)) for i, v in enumerate(box)))
    if pre: im = pre(im)
    im.thumbnail((2000, 2000))
    rgba = remove(im, session=_sess[model])
    a = np.asarray(rgba).copy()
    al = a[..., 3]
    # чистим одиночные островки
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > 40).astype(np.uint8))
    if n > 1:
        keep = np.zeros(n, bool); big = st[1:, cv2.CC_STAT_AREA].max()
        keep[1:] = st[1:, cv2.CC_STAT_AREA] > big * 0.04
        a[..., 3] = np.where(keep[lab], al, 0)
    rgba = Image.fromarray(a)
    if crop_tight: rgba = rgba.crop(rgba.getbbox())
    rgba.thumbnail((max_side, max_side), Image.LANCZOS)
    f = f'cut/{name}.webp'
    os.makedirs(os.path.join(OUT, 'cut'), exist_ok=True)
    rgba.save(os.path.join(OUT, f), 'WEBP', quality=82, method=6)
    rgba.save(os.path.join(ROOT, 'raw', 'cut-' + name + '.png'))
    manifest[f'cut/{name}'] = {'f': f, 'w': rgba.width, 'h': rgba.height, 'kb': os.path.getsize(os.path.join(OUT, f)) // 1024}
    print('cut', name, rgba.size, manifest[f'cut/{name}']['kb'], 'КБ')

if 'cut' in parts:
    only = os.environ.get('CUT', '').split(',') if os.environ.get('CUT') else None
    jobs = {
        'board': lambda: cut(os.path.join(RECT, 'p125.png'), 'board', box=(0, .02, 1, 1)),
        'skis': lambda: cut(os.path.join(RECT, 'p119.png'), 'skis', box=(0, .02, 1, 1)),
        'helmet': lambda: cut(os.path.join(SRC, 'p9.jpg'), 'helmet', box=(0, .5, .33, 1)),
        'goggles': lambda: cut(os.path.join(SRC, 'p70.jpg'), 'goggles', box=(.12, .3, .9, .95)),
        'bike': lambda: cut(os.path.join(SRC, 'p143.jpg'), 'bike', box=(.08, .02, .92, .98), max_side=1800, model=os.environ.get('BIKEMODEL','birefnet-general-lite')),
        'bikevip': lambda: cut(os.path.join(SRC, 'p126.jpg'), 'bikevip', box=(0, .2, 1, .8)),
        'ebike': lambda: cut(os.path.join(ORIG, 'g037.jpg'), 'ebike', box=(0, .14, 1, .62)),
        'fork': lambda: cut(os.path.join(SRC, 'p69.jpg'), 'fork', box=(.0, 0, .38, 1)),
        'grip': lambda: cut(os.path.join(SRC, 'p35.jpg'), 'grip'),
        'caliper': lambda: cut(os.path.join(SRC, 'p42.jpg'), 'caliper', box=(0, 0, .8, 1)),
        'bb': lambda: cut(os.path.join(SRC, 'p49.jpg'), 'bb'),
        'pedal': lambda: cut(os.path.join(SRC, 'p46.jpg'), 'pedal'),
        'chain': lambda: cut(os.path.join(SRC, 'p80.jpg'), 'chain', box=(.33, .38, .62, .78)),
        'derailleur': lambda: cut(os.path.join(SRC, 'p60.jpg'), 'derailleur', box=(.05, .2, .95, .85)),
    }
    for k, fn in jobs.items():
        if only and k not in only: continue
        fn()

# ---------- фактуры ----------
def seamless(im, blend=.18):
    """Бесшовная плитка: сдвиг на половину и растушёвка швов."""
    a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]
    out = a.copy()
    bx, by = int(w * blend), int(h * blend)
    # горизонтальный шов
    for i in range(bx):
        t = i / bx; out[:, i] = a[:, i] * t + a[:, w - bx + i] * (1 - t)
    out = out[:, :w - bx]
    a2 = out.copy(); h2 = a2.shape[0]
    for j in range(by):
        t = j / by; out[j] = a2[j] * t + a2[h2 - by + j] * (1 - t)
    out = out[:h2 - by]
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))

if 'tex' in parts:
    os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
    # OSB: чистая столешница с выпрямленного кадра без предметов
    osb = Image.open(os.path.join(RECT, 'g137.png')).convert('RGB')
    osb = osb.crop((40, int(osb.height * .35), osb.width - 40, int(osb.height * .35) + 900))
    osb = seamless(osb).resize((560, 740), Image.LANCZOS)
    osb.save(os.path.join(OUT, 'tex/osb.webp'), 'WEBP', quality=72, method=6)
    # голубой верстак: фон кадра с педалью / грипсой
    b = load(os.path.join(SRC, 'p35.jpg'))
    b = b.crop((0, int(b.height * .64), b.width, int(b.height * .97)))
    b = seamless(b, blend=.12).resize((1100, 400), Image.LANCZOS)
    b.save(os.path.join(OUT, 'tex/bench.webp'), 'WEBP', quality=72, method=6)
    # плитка пола у белой стены
    t = load(os.path.join(SRC, 'p126.jpg'))
    t = t.crop((0, int(t.height * .78), t.width, t.height))
    t.thumbnail((1600, 1600)); t.save(os.path.join(OUT, 'tex/tile.webp'), 'WEBP', quality=72, method=6)
    planks = []
    for n, flip in (('g093', False), ('g093', True)):
        im = Image.open(os.path.join(RECT, n + '.png')).convert('RGB')
        im = gray_world(im, osb_mask(np.asarray(im)), strength=.9, target=(181.6, 159.4, 124.9))
        im = im.crop((80, int(im.height * .26), im.width - 80, int(im.height * .26) + 1500))
        if flip: im = ImageOps.flip(im)
        planks.append(im)
    tw = sum(p.width for p in planks); table = Image.new('RGB', (tw, 1500))
    x = 0
    for p_ in planks: table.paste(p_, (x, 0)); x += p_.width
    table = table.resize((1200, round(1500 * 1200 / tw)), Image.LANCZOS)
    table.save(os.path.join(OUT, 'tex/osb-table.webp'), 'WEBP', quality=70, method=6)
    print('tex ok', table.size, os.path.getsize(os.path.join(OUT, 'tex/osb-table.webp')) // 1024)

if 'og' in parts:
    s = load(os.path.join(SRC, 'p148.jpg'))
    s = ImageOps.fit(s, (1200, 630), Image.LANCZOS, centering=(.45, .55))
    s.save(os.path.join(ROOT, 'raw', 'og-base.jpg'), quality=90)
    print('og base ok')

json.dump(manifest, open(man_path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
