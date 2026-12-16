# Уменьшение вырезок до реальных размеров на странице, фото шлемов, иконки, og-картинка.
import os, json
from PIL import Image, ImageOps, ImageDraw, ImageFont
O='assets/img'
SIZES={'board':900,'skis':900,'helmet':900,'goggles':900,'bike':1400,'bikevip':1100,'ebike':1100,
       'fork':600,'grip':600,'caliper':600,'bb':600,'pedal':600,'chain':600,'derailleur':600}
for k,s in SIZES.items():
    im=Image.open(f'raw/cut-{k}.png'); im.thumbnail((s,s),Image.LANCZOS)
    im.save(f'{O}/cut/{k}.webp','WEBP',quality=80,method=6); print(k, im.size, os.path.getsize(f'{O}/cut/{k}.webp')//1024)
# шлемы
im=ImageOps.exif_transpose(Image.open('assets/img/src/p9.jpg')).convert('RGB')
for w in (1200,800):
    r=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); r.save(f'{O}/photo/helmets-{w}.webp','WEBP',quality=74,method=6); print('helmets',r.size)
# иконка: четыре квадрата как у них на вывеске
def mark(n):
    s=n*4; m=Image.new('RGB',(s,s),'#111317'); d=ImageDraw.Draw(m)
    g=s*0.08; c=(s-3*g)/2
    cols=['#D8301C','#25B83A','#F2D21B','#2230D6']
    for i,col in enumerate(cols):
        x=g+(i%2)*(c+g); y=g+(i//2)*(c+g); d.rectangle([x,y,x+c,y+c],fill=col)
    return m.resize((n,n),Image.LANCZOS)
mark(32).save(f'{O}/favicon-32.png'); mark(180).save(f'{O}/apple-touch-icon.png')
open(f'{O}/favicon.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#111317"/><rect x="3.5" y="3.5" width="15.5" height="15.5" fill="#D8301C"/><rect x="21" y="3.5" width="15.5" height="15.5" fill="#25B83A"/><rect x="3.5" y="21" width="15.5" height="15.5" fill="#F2D21B"/><rect x="21" y="21" width="15.5" height="15.5" fill="#2230D6"/></svg>')
print('icons ok')
