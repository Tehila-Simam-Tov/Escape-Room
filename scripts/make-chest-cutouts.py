"""Cuts the chest of the game (twelve padlocks, half sunk in the sand) out of its photograph, on a transparent background:
src/assets/fx/chest-closed.webp, chest-open.webp (from the clip where the lid rises, with warm light inside) and chest-red.webp
(the decoy of room 4: the same chest, painted red).

    python scripts/make-chest-cutouts.py       (needs: pip install opencv-python pillow imageio-ffmpeg; the clips in videos/)
"""
import glob, io, subprocess
import cv2, imageio_ffmpeg, numpy as np
from PIL import Image

OUT = "src/assets/fx/chest-%s.webp"
SIZE = 760
# outlines, in % of the picture; grabCut then finds the exact edge near them
CLOSED = [(17,45.5),(17.6,42),(19.5,36),(22,32),(25,30.5),(33,28.5),(44,26),(54,23.2),(63,20.8),(72,18.6),(79,18.2),(81.5,20.5),(84,26),(85.6,33),(86.4,41),(86.6,48),(87.1,66),(87,69),(82,73.5),(79,76.5),(74,78),(68,79),(60,81.5),(50,84.5),(45,84.5),(38,82),(30,79),(24,77.5),(20,78.5),(17.2,72)]
OPEN = [(19.3,26),(22,20.5),(26,17.8),(35,15.5),(48,11.5),(60,8.4),(73,5.4),(77.6,5.6),(79.5,11),(81.5,22),(83,38),(83.6,51),(84.2,68),(84,75.5),(80,78.5),(77,81),(70,86.5),(66,84),(58,86.5),(50,89.5),(44,89.5),(38,87.5),(30,83.5),(23.5,83.5),(19.6,79),(19.3,53),(33.5,51.5),(30,46.5),(25,37)]

def cut(rgb, outline):
    k = 1100 / rgb.width
    small = rgb.resize((1100, round(rgb.height * k)), Image.LANCZOS)
    img = cv2.cvtColor(np.array(small), cv2.COLOR_RGB2BGR)
    h, w = img.shape[:2]
    full = np.zeros((h, w), np.uint8)
    cv2.fillPoly(full, [(np.array(outline) * [w / 100, h / 100]).astype(np.int32)], 1)
    outer, inner = cv2.dilate(full, np.ones((11, 11))), cv2.erode(full, np.ones((19, 19)))
    m = np.full((h, w), cv2.GC_BGD, np.uint8)
    m[outer > 0] = cv2.GC_PR_BGD; m[full > 0] = cv2.GC_PR_FGD; m[inner > 0] = cv2.GC_FGD
    cv2.grabCut(img, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    a = ((m == 1) | (m == 3)).astype(np.uint8) * 255
    a = cv2.morphologyEx(cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((5, 5))), cv2.MORPH_CLOSE, np.ones((9, 9)))
    n, label, stats, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(label == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)  # only the chest itself
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3))), (0, 0), 1)
    out = small.convert("RGBA"); out.putalpha(Image.fromarray(a))
    return out

def save(im, name):
    im = im.crop(im.getchannel("A").getbbox()); im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    im.save(OUT % name, quality=86)
    print(name, im.size)

closed = cut(Image.open("src/assets/finale/golden/shot-locks.webp").convert("RGB"), CLOSED)
save(closed, "closed")
rgb = np.array(closed).astype(float)
light = rgb[..., :3].max(axis=2, keepdims=True) / 255
rgb[..., :3] = np.clip(light ** .8 * [235, 42, 46] + light ** 3 * [20, 90, 80], 0, 255)
save(Image.fromarray(rgb.astype(np.uint8), "RGBA"), "red")

raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-ss", "2.42", "-i", glob.glob("videos/*b3e48b3d*")[0], "-frames:v", "1",
                      "-f", "image2pipe", "-c:v", "png", "-"], check=True, capture_output=True).stdout
opened = cut(Image.open(io.BytesIO(raw)).convert("RGB"), OPEN)
rgb = np.array(opened).astype(float)
h, w = rgb.shape[:2]
y, x = np.mgrid[0:h, 0:w]
inside = np.zeros((h, w), np.uint8)
cv2.fillPoly(inside, [(np.array([(21,27.5),(75,16.5),(81.5,47),(77,46),(34,51.5)]) * [w / 100, h / 100]).astype(np.int32)], 1)
glow = np.exp(-(((x / w - .53) / .26) ** 2 + ((y / h - .52) / .3) ** 2)) * cv2.GaussianBlur(inside.astype(float), (0, 0), 3)
rgb[..., :3] = 255 - (255 - rgb[..., :3]) * (1 - glow[..., None] * np.array([.95, .72, .32]))
save(Image.fromarray(rgb.astype(np.uint8), "RGBA"), "open")
