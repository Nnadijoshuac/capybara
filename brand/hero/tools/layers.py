# Run from the repo root: python brand/hero/tools/layers.py
# Turn the generated hero layers into transparent web images.
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
SRC='brand/hero/'; OUT='apps/web/public/hero/'
import os; os.makedirs(OUT, exist_ok=True)

def key_out(im, soft=(10, 40)):
    """Make the background colour transparent, sampled along the top edge (the bottom of these strips is scenery)."""
    a = np.asarray(im.convert('RGB')).astype(float)
    top = np.concatenate([a[2:12, 2:40].reshape(-1,3), a[2:12, -40:-2].reshape(-1,3), a[2:12, a.shape[1]//2-20:a.shape[1]//2+20].reshape(-1,3)])
    bg = np.median(top, axis=0)
    d = np.sqrt(((a - bg) ** 2).sum(axis=2))
    lo, hi = soft
    alpha = np.clip((d - lo) / (hi - lo), 0, 1) * 255
    return Image.fromarray(np.dstack([a.astype('uint8'), alpha.astype('uint8')]), 'RGBA'), bg

def trim(im, pad=8):
    bb = im.getbbox(); x0,y0,x1,y1 = bb
    return im.crop((max(x0-pad,0), max(y0-pad,0), min(x1+pad,im.width), min(y1+pad,im.height)))

def save(im, name, width):
    if im.width > width: im = im.resize((width, round(width*im.height/im.width)), Image.LANCZOS)
    im.save(OUT+name+'.webp', quality=88); print(name, im.size, os.path.getsize(OUT+name+'.webp')//1024, 'KB')

hills, bg = key_out(Image.open(SRC+'l1-hills-source.jpg'), (6, 22)); print('hills bg', bg)
save(hills, 'hills', 2400)
river, bg = key_out(Image.open(SRC+'l2-river-source.png')); print('river bg', bg)
save(river, 'river', 2400)
reeds, bg = key_out(Image.open(SRC+'l5-reeds-source.png')); print('reeds bg', bg)
save(reeds, 'reeds', 2400)

# The capybara: flood the surround from the corners so white inside the drawing stays opaque.
cap = Image.open(SRC+'l3-capybara-source.png').convert('RGB')
f = cap.copy()
for xy in [(0,0),(cap.width-1,0),(0,cap.height-1),(cap.width-1,cap.height-1)]:
    ImageDraw.floodfill(f, xy, (255,0,255), thresh=40)
b = np.asarray(f).astype(int)
alpha = np.where((b[:,:,0]==255)&(b[:,:,1]==0)&(b[:,:,2]==255), 0, 255).astype('uint8')
save(trim(Image.fromarray(np.dstack([np.asarray(cap), alpha]), 'RGBA')), 'capybara', 900)

# The sprite sheet: one image per separate item.
life, _ = key_out(Image.open(SRC+'l4-life-source.png'))
mask = np.asarray(life)[:,:,3] > 20
mask = ndimage.binary_dilation(mask, iterations=12)
labels, n = ndimage.label(mask)
objs = sorted(ndimage.find_objects(labels), key=lambda s: s[1].start)
names = ['lilies', 'dragonfly', 'bird', 'cloud']
for name, sl in zip(names, [o for o in objs if (o[0].stop-o[0].start)*(o[1].stop-o[1].start) > 4000]):
    save(trim(life.crop((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))), name, 500)
