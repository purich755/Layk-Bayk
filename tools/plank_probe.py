# Маска OSB-столешницы: показываем, что находит сегментация по цвету
import cv2, numpy as np, sys
for f in sys.argv[1:]:
    im = cv2.imread(f); h, w = im.shape[:2]; s = 800 / h
    sm = cv2.resize(im, (int(w*s), 800))
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
    H, S, V = hsv[...,0], hsv[...,1], hsv[...,2]
    m = ((H >= 8) & (H <= 26) & (S >= 45) & (S <= 170) & (V >= 90)).astype(np.uint8)*255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25,25),np.uint8))
    vis = sm.copy(); vis[m>0] = (vis[m>0]*0.4 + np.array([0,0,255])*0.6).astype(np.uint8)
    cv2.imwrite(f.replace('raw/orig','raw/probe'), np.hstack([sm, vis]))
