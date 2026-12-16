import glob, os
from PIL import Image
fs = sorted(glob.glob('raw/cut-*.png')); C = 300
sheet = Image.new('RGB', (C*5, C*((len(fs)+4)//5)), (207,174,120))
for i, f in enumerate(fs):
    im = Image.open(f); im.thumbnail((C-10, C-10))
    sheet.paste(im, ((i%5)*C+5, (i//5)*C+5), im)
sheet.save('raw/sheet-cut.jpg', quality=85); print(len(fs))
