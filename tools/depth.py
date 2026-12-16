# Карты глубины для первого экрана (Depth Anything V2 small, ONNX). Ближе = светлее.
#   python -I -X utf8 tools/depth.py
import os, numpy as np
from PIL import Image, ImageFilter
import onnxruntime as ort
from huggingface_hub import hf_hub_download
mp = hf_hub_download("onnx-community/depth-anything-v2-small", "onnx/model.onnx")
sess = ort.InferenceSession(mp, providers=["CPUExecutionProvider"])
JOBS = [('winter-1600', 1024), ('summer-1600', 1024), ('winter-m-720', 512), ('summer-m-720', 512)]
for name, outw in JOBS:
    im = Image.open(f'assets/img/hero/{name}.webp').convert('RGB')
    W, H = im.size
    # вход кратен 14, по длинной стороне 518
    s = 518 / max(W, H); w14 = max(14, round(W * s / 14) * 14); h14 = max(14, round(H * s / 14) * 14)
    x = np.asarray(im.resize((w14, h14), Image.BICUBIC), dtype=np.float32) / 255.0
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    d = sess.run(None, {sess.get_inputs()[0].name: x})[0].squeeze()
    lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
    d = np.clip((d - lo) / (hi - lo), 0, 1) ** 0.85
    oh = round(outw * H / W)
    dimg = Image.fromarray((d * 255).astype(np.uint8)).resize((outw, oh), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2))
    out = f'assets/img/hero/{name.replace("-1600", "").replace("-720", "")}-depth.webp'
    dimg.save(out, 'WEBP', quality=80); print(out, dimg.size, os.path.getsize(out) // 1024, 'КБ')
