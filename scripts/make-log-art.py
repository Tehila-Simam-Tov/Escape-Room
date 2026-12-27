"""Cuts the real materials of the investigation log out of the source photos in videos/ (not in git) into img/log/:
old paper, leather, the desk with the seal stamp on it, a red wax seal and the brass plate.

    python scripts/make-log-art.py            (needs: pip install opencv-python numpy)
"""
import glob, os
import cv2
import numpy as np

OUT = "img/log"
os.makedirs(OUT, exist_ok=True)

def photo(key):
    path = sorted(glob.glob(f"videos/*{key}*.jpg"), key=len)[0]
    return cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR).astype(np.float32)

def save(name, im, quality=84):
    ok, data = cv2.imencode(".webp", np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    data.tofile(f"{OUT}/{name}.webp")
    print(name, im.shape[:2], len(data) // 1024, "KB")

def flat(im, quad, size):
    """The part of the photo inside the four corners, seen straight from above."""
    w, h = size
    m = cv2.getPerspectiveTransform(np.float32(quad), np.float32([(0, 0), (w, 0), (w, h), (0, h)]))
    return cv2.warpPerspective(im, m, size, flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)

def even(im, tone, spread, strength=1.0):
    """Takes the lamp's light off the material and leaves its own grain, folds and stains, around one tone (BGR)."""
    light = cv2.GaussianBlur(im, (0, 0), spread)
    return np.float32(tone) * (1 + (im / np.maximum(light, 1) - 1) * strength)

table = photo("7aecf479")
K = table.shape[1] / 1600   # the corners below were marked on a 1600 px wide copy
pts = lambda *p: [(x * K, y * K) for x, y in p]
rng = np.random.default_rng(12)

# ---- the paper: the sheet on the table
sheet = flat(table, pts((990, 315), (1195, 370), (865, 745), (530, 612)), (900, 1200))
paper = even(sheet, (188, 217, 234), 130, 1.15)
fibre = cv2.GaussianBlur(rng.normal(0, 1, paper.shape[:2]).astype(np.float32), (0, 0), .8)
paper += fibre[..., None] * 5
save("paper-right", paper)
save("paper-left", paper[::-1, ::-1] * np.float32((.985, .99, .995)))

# ---- the leather: a clean part of the old cover, mirrored so that it repeats without a seam
book = photo("1fba8de9")
bx, by = int(book.shape[1] * .30), int(book.shape[0] * .42)
skin = flat(book, [(bx + x, by + y) for x, y in ((572, 432), (684, 408), (704, 442), (620, 458))], (300, 220))
skin = even(skin, (28, 50, 92), 60, 1.3) + cv2.GaussianBlur(rng.normal(0, 1, (220, 300)).astype(np.float32), (0, 0), 1)[..., None] * 7
skin = np.hstack([skin, skin[:, ::-1]])
save("leather", np.vstack([skin, skin[::-1]]))

# ---- the desk: the table itself, without the dark wall behind it, its shadows opened to daylight
wood = table[int(188 * K):]
light = cv2.GaussianBlur(cv2.cvtColor(wood.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 260)
wood = wood * (np.clip(80 / np.maximum(light, 12), .8, 3)[..., None] ** .7)
wood = 255 * (np.clip(wood, 0, 255) / 255) ** (1 / 1.25)
save("desk", cv2.resize(wood, (1920, int(1920 * wood.shape[0] / wood.shape[1])), interpolation=cv2.INTER_AREA), 80)

# ---- the wax seal, cut out by its red and seen from above
x, y = int(1055 * K), int(645 * K)
wax = table[y:int(775 * K), x:int(1235 * K)]
b, g, r = cv2.split(wax)
red = ((r > 38) & (r > 2.6 * g) & (b > g * .75)).astype(np.uint8)
red = cv2.morphologyEx(cv2.morphologyEx(red, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.MORPH_OPEN, np.ones((13, 13), np.uint8))
edge = max(cv2.findContours(red, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
shape = np.pad(cv2.drawContours(np.zeros_like(red), [edge], -1, 255, -1), 80)   # the shine on the wax is not red: close it
shape = cv2.morphologyEx(shape, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (111, 111)))[80:-80, 80:-80]
shape = cv2.erode(shape, np.ones((3, 3), np.uint8))
shape = cv2.GaussianBlur(shape, (0, 0), 1.6)
bx, by, bw, bh = cv2.boundingRect(edge)
cut = np.dstack([255 * (np.clip(wax, 0, 255) / 255) ** (1 / 1.2), shape])[by:by + bh, bx:bx + bw]
save("seal", cv2.resize(cut, (260, 250), interpolation=cv2.INTER_CUBIC), 88)

# ---- the brass plate that carries the letter
plate = photo("fae25943")
h, w = plate.shape[:2]
p = plate[int(h * .19):int(h * .84), int(w * .17):int(w * .83)]
solid = (cv2.cvtColor(p.astype(np.uint8), cv2.COLOR_BGR2HSV)[..., 0] < 45) & (p[..., 2] > 60) & (p[..., 2] > 1.2 * p[..., 0])
edge = max(cv2.findContours(cv2.morphologyEx(cv2.morphologyEx(solid.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)), cv2.MORPH_OPEN, np.ones((61, 61), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
shape = cv2.GaussianBlur(cv2.erode(cv2.drawContours(np.zeros(p.shape[:2], np.uint8), [edge], -1, 255, -1), np.ones((5, 5), np.uint8)), (0, 0), 1.5)
bx, by, bw, bh = cv2.boundingRect(edge)
save("plate", cv2.resize(np.dstack([p, shape])[by:by + bh, bx:bx + bw], (520, int(520 * bh / bw)), interpolation=cv2.INTER_AREA), 86)
