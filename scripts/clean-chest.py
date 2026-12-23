"""Cleans the edge of the chest cut-out: a solid body, a crisp 1px anti-aliased edge, no soft halo,
and no loose specks. usage: python scripts/clean-chest.py src/assets/fx/chest-closed.png src/assets/fx/chest-closed-clean.webp"""
import sys
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
a = np.asarray(im.split()[3]).astype(np.float32)
# 1. a hard ramp: the soft halo (low alpha) goes, the body becomes opaque
solid = np.clip((a - 150) / 70, 0, 1)
# 2. keep only the largest connected shape (removes flying specks)
mask = solid > 0.5
h, w = mask.shape
label = np.zeros((h, w), np.int32)
sizes = {}
cur = 0
for y in range(h):
    for x in range(w):
        if mask[y, x] and not label[y, x]:
            cur += 1
            q = deque([(y, x)]); label[y, x] = cur; n = 0
            while q:
                cy, cx = q.popleft(); n += 1
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                        label[ny, nx] = cur; q.append((ny, nx))
            sizes[cur] = n
keep = max(sizes, key=sizes.get)
body = (label == keep).astype(np.uint8) * 255
# fill holes inside the body
inv = Image.fromarray(255 - body)
body_img = Image.fromarray(body)
# 3. erode 1px (eats the coloured fringe), then a light blur for a clean anti-aliased edge
body_img = body_img.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
alpha = np.asarray(body_img).astype(np.float32) / 255
alpha = np.minimum(alpha, np.maximum(solid, (label == keep)))
im.putalpha(Image.fromarray((alpha * 255).astype(np.uint8)))
im = im.crop(im.split()[3].getbbox())
im.save(out, "WEBP", quality=92, method=6)
print("saved", out, im.size)
