# Выпрямление столешницы OSB: края стола по цветовой маске -> прямые -> warpPerspective.
#   python tools/plank.py out_dir files...   (H_OUT / W_OUT — размер выхода)
import cv2, numpy as np, sys, os, json
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
W_OUT, H_OUT = 640, 2240
report = {}
def mask_of(sm):
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[...,0], hsv[...,1], hsv[...,2]
    m = ((H >= 8) & (H <= 26) & (S >= 45) & (S <= 170) & (V >= 90)).astype(np.uint8)*255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25,25),np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); return (lab == k).astype(np.uint8)
def fit(pts):
    pts = np.array(pts, np.float32)
    best = None
    rng = np.random.default_rng(1)
    for _ in range(400):  # RANSAC x = a*y + b
        i, j = rng.choice(len(pts), 2, replace=False)
        if pts[i,1] == pts[j,1]: continue
        a = (pts[j,0]-pts[i,0])/(pts[j,1]-pts[i,1]); b = pts[i,0]-a*pts[i,1]
        inl = np.abs(pts[:,0]-(a*pts[:,1]+b)) < 4
        if best is None or inl.sum() > best[0]: best = (inl.sum(), inl)
    p = pts[best[1]]; A = np.vstack([p[:,1], np.ones(len(p))]).T
    a, b = np.linalg.lstsq(A, p[:,0], rcond=None)[0]; return a, b
for f in sys.argv[2:]:
    name = os.path.splitext(os.path.basename(f))[0]
    im = cv2.imread(f); h, w = im.shape[:2]; s = 800 / h
    sm = cv2.resize(im, (int(w*s), 800)); sw = sm.shape[1]
    m = mask_of(sm)
    rows = np.where(m.sum(1) > 30)[0]; y0, y1 = rows.min(), rows.max()
    L, R = [], []
    for y in range(y0 + 10, y1 - 2, 3):
        xs = np.where(m[y])[0]
        if len(xs) < 20: continue
        if xs[0] > 2: L.append((xs[0], y))
        if xs[-1] < sw - 3: R.append((xs[-1], y))
    aL, bL = fit(L); aR, bR = fit(R)
    yt = y0 + 4; yb = 799
    src = np.float32([[aL*yt+bL, yt], [aR*yt+bR, yt], [aR*yb+bR, yb], [aL*yb+bL, yb]]) / s
    dst = np.float32([[0,0],[W_OUT,0],[W_OUT,H_OUT],[0,H_OUT]])
    M = cv2.getPerspectiveTransform(src, dst)
    out = cv2.warpPerspective(im, M, (W_OUT, H_OUT), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(os.path.join(OUT, name + '.png'), out)
    report[name] = {'src': src.round(1).tolist(), 'top_w': float(src[1,0]-src[0,0]), 'bot_w': float(src[2,0]-src[3,0])}
    print(name, 'L', len(L), 'R', len(R), 'top/bot', round(report[name]['top_w']), round(report[name]['bot_w']))
json.dump(report, open(os.path.join(OUT, '_quads.json'), 'w'), indent=1)
