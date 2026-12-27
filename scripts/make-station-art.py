"""Builds the two great objects of the station as if they were photographed, into img/station/:
the letter board (old oak, brass, twelve niches) and the investigation log lying open on the desk.

Every object is a relief (a height for every pixel). A small renderer lights it: a soft sun with real shadows through a
window, the light of the room, and the reflections of the room on the brass. The wood, the paper, the leather and the
ornament of the brass plate come from the source photos in videos/ (not in git).

    python scripts/make-station-art.py [board|tall|log] [--draft]      (needs: pip install opencv-python numpy pillow)
"""
import glob, json, os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = "img/station"
os.makedirs(OUT, exist_ok=True)
DRAFT = "--draft" in sys.argv
rng = np.random.default_rng(12)
F = np.float32
LETTERS = "האהבההיאאוצר"
FONT = "C:/Windows/Fonts/FRANKB.TTF"

lin = lambda im: (im.astype(F) / 255) ** 2.2
def read(path): return cv2.cvtColor(cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
def photo(key): return read(sorted(glob.glob(f"videos/*{key}*.jpg"), key=len)[0])
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s) if s > 0 else a
def smooth(x, a=0., b=1.):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(h, w, s, sy=None):
    n = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(F), (0, 0), s, sigmaY=sy or s); return n / (n.std() + 1e-6)
def cloud(h, w, s):  # large soft noise, made small and enlarged
    k = max(1, int(s / 3)); return cv2.resize(noise(h // k + 2, w // k + 2, 3), (w, h), interpolation=cv2.INTER_CUBIC)
def save(name, im, q=84):
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f"{OUT}/{name}.webp", quality=q, method=6)
    print(name, im.shape[:2], os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB", flush=True)

# ---------------------------------------------------------------- the relief
class Relief:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.z = np.zeros((h, w), F); s.rgb = np.zeros((h, w, 3), F) + F(.1); s.metal = np.zeros((h, w), F); s.rough = np.ones((h, w), F) * F(.7)
    def copy(s):
        c = Relief.__new__(Relief); c.__dict__.update(s.__dict__)
        for k in ("z", "rgb", "metal", "rough"): setattr(c, k, getattr(s, k).copy())
        return c
    def mat(s, m, rgb=None, metal=None, rough=None):
        if rgb is not None: s.rgb = s.rgb * (1 - m[..., None]) + (rgb if np.ndim(rgb) == 3 else F(rgb)) * m[..., None]
        if metal is not None: s.metal = s.metal * (1 - m) + metal * m
        if rough is not None: s.rough = s.rough * (1 - m) + rough * m
    def shape(s, draw, up=2):  # a mask drawn with PIL, with clean edges
        im = Image.new("L", (s.w * up, s.h * up)); draw(ImageDraw.Draw(im), up)
        return np.asarray(im.resize((s.w, s.h), Image.BOX), F) / 255
def inside(m): return cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5)
def box(x0, y0, x1, y1, r=0): return lambda d, u: d.rounded_rectangle([x0 * u, y0 * u, x1 * u, y1 * u], r * u, fill=255)
def disc(x, y, r): return lambda d, u: d.ellipse([(x - r) * u, (y - r) * u, (x + r) * u, (y + r) * u], fill=255)
def text(x, y, s, size, of=None):
    """Letters centred by their own shape (of: the letter whose height they are all centred by)."""
    def draw(d, u):
        t = s[::-1] if any("א" <= c <= "ת" for c in s) else s; font = ImageFont.truetype(FONT, int(size * u))
        l, _, rr, _ = d.textbbox((0, 0), t, font=font); _, a, _, b = d.textbbox((0, 0), of or t, font=font)
        d.text((x * u - (l + rr) / 2, y * u - (a + b) / 2), t, font=font, fill=255)
    return draw

BRASS = (.80, .50, .185)
def brass(r, m, shade=1.0, rough=.3, metal=1.0):
    r.mat(m, np.stack([np.ones((r.h, r.w), F) * c for c in BRASS], -1) * (shade * (1 + .06 * r.n1))[..., None], metal, rough + .05 * r.n1 + .03 * r.n2)
def dome(r, x, y, rad, up):  # a nail with a round head
    m = r.shape(disc(x, y, rad)); d = np.clip(inside(m) / rad, 0, 1)
    r.z = np.where(m > .5, r.z.max(where=m > .5, initial=0) * 0 + r.z + up * np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)), r.z)
    brass(r, m, .95, .26)

# ---------------------------------------------------------------- the light
def room(size=512):
    """What the brass sees: a warm hall of stone, a tall window high on the left, a fainter one on the right."""
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j].astype(F)
    e = np.stack([.30 - .16 * y, .20 - .12 * y, .115 - .08 * y], -1)
    def window(cx, cy, w, h, c):
        m = ((abs(x - cx) < w) & (abs(y - cy) < h)).astype(F) * (1 - .85 * ((abs((x - cx) % (w * .67) - w * .33) < .012) | (abs((y - cy) % (h * .5) - h * .25) < .012)))
        e[...] += m[..., None] * F(c)
    window(-.42, -.50, .26, .30, (7.5, 6.2, 4.4)); window(.62, -.25, .12, .34, (2.4, 1.8, 1.1)); window(.05, .72, .5, .05, (1.6, .9, .4))
    return [blur(e, s) for s in (3, 9, 22, 48, 95)]
ROOM = room()

def light(r, sun=(-.55, -.62), slope=.85, window=None, strength=3.4, ambient=1.0, focal=2.2, expose=1.0, only=None):
    z = r.z; h, w = z.shape
    gx = cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(z, cv2.CV_32F, 0, 1, ksize=3) / 8
    il = 1 / np.sqrt(gx * gx + gy * gy + 1); N = (-gx * il, -gy * il, il)
    # shadows: the sun is a disc, so they are sharp at the foot and soft further away
    n = 5 if DRAFT else 12
    lit = np.zeros_like(z); a0 = np.arctan2(sun[1], sun[0]); reach = float(z.max() - z.min())
    for i in range(n):
        a = a0 + .13 * np.sqrt((i + .5) / n) * np.cos(i * 2.4); sl = slope * (1 + .16 * np.sqrt((i + .5) / n) * np.sin(i * 2.4))
        t, block = 1.5, np.full_like(z, -9.)
        while t < reach / sl:
            block = np.maximum(block, cv2.warpAffine(z, F([[1, 0, np.cos(a) * t], [0, 1, np.sin(a) * t]]), (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE) - z - sl * t)
            t += 1.5 + t * .03
        lit += smooth(-block, -.6, .6)
    lit /= n
    # how much of the room every point sees
    dirs, ao = 8 if DRAFT else 14, np.zeros_like(z)
    for i in range(dirs):
        a = 2 * np.pi * (i + .5) / dirs; hor = np.zeros_like(z)
        for t in (2, 4, 8, 14, 24, 40, 64, 100):
            hor = np.maximum(hor, (cv2.warpAffine(z, F([[1, 0, np.cos(a) * t], [0, 1, np.sin(a) * t]]), (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE) - z) / t)
        ao += 1 / (1 + hor * hor)
    ao /= dirs
    k = 1 / np.sqrt(1 + slope * slope); L = (np.cos(a0) * k, np.sin(a0) * k, slope * k)
    yy, xx = np.mgrid[0:h, 0:w].astype(F)
    vx, vy = (w / 2 - xx) / (w * focal), (h / 2 - yy) / (w * focal); il = 1 / np.sqrt(vx * vx + vy * vy + 1); V = (vx * il, vy * il, il)
    dot = lambda p, q: p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
    nl = np.clip(dot(N, L), 0, 1); nv = np.clip(dot(N, V), .02, 1)
    H = [V[i] + L[i] for i in range(3)]; il = 1 / np.sqrt(dot(H, H)); H = [c * il for c in H]
    nh = np.clip(dot(N, H), 0, 1); al = np.clip(r.rough, .12, 1) ** 2
    D = al ** 2 / (np.pi * (nh * nh * (al ** 2 - 1) + 1) ** 2); G = 1 / (4 * np.maximum(nl * (1 - al / 2) + al / 2, .05) * np.maximum(nv * (1 - al / 2) + al / 2, .05))
    F0 = .04 * (1 - r.metal[..., None]) + r.rgb * r.metal[..., None]
    fres = F0 + (np.maximum(1 - r.rough[..., None], F0) - F0) * ((1 - nv) ** 5)[..., None]
    suncol = F([1.0, .80, .55]) * strength * (lit * nl * (window if window is not None else 1))[..., None]
    diffuse = r.rgb * (1 - r.metal[..., None])
    sky = np.clip(.72 - .45 * N[1] - .25 * N[0], .2, 1.4)[..., None] * F([.50, .40, .30]) * ambient
    R = [2 * nv * N[i] - V[i] for i in range(3)]
    mx, my = ((R[0] + 1) * 255.5).astype(F), ((R[1] + 1) * 255.5).astype(F)
    lev = np.clip((r.rough - .1) / .7, 0, 1) * 4; env = np.zeros((h, w, 3), F)
    for i, e in enumerate(ROOM):
        k = np.clip(1 - abs(lev - i), 0, 1)
        if k.max() > 0: env += cv2.remap(e, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * k[..., None]
    spec = env * fres * (ao ** 1.5)[..., None] * ambient + suncol * np.minimum(D * G, 14)[..., None] * F0
    if only == "shine": return np.clip(1 - np.exp(-spec * expose), 0, 1) ** (1 / 2.2)
    return develop(diffuse * (suncol + sky * (ao ** 1.3)[..., None]) + spec, expose)

def develop(c, expose):
    c = c * expose; hot = np.clip(c - 1.1, 0, 5); c = c + blur(hot, 6) * .35 + blur(hot, 30) * .35
    c = np.clip(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0, 1) ** (1 / 2.2)
    return np.clip(c + rng.normal(0, .006, c.shape[:2]).astype(F)[..., None], 0, 1)

def sunlight(h, w, x, y, s, tilt=.42):
    """The sun through a tall window with bars: soft patches of light lying across the scene."""
    m = np.zeros((h, w), np.uint8)
    for i in range(3):
        for j in range(3):
            px, py = x + i * s * .62, y + j * s * .80; a, b = s * .55, s * .72
            q = [(px, py), (px + a, py), (px + a, py + b), (px, py + b)]
            cv2.fillPoly(m, [np.int32([(X + (Y - y) * tilt, Y - (X - x) * .12) for X, Y in q])], 255)
    return blur(m.astype(F) / 255, s * .035)

# ---------------------------------------------------------------- the materials
def flatten(im, s):  # takes the photographer's light off, keeps the grain and the colour
    lum = blur(im.mean(-1), s)[..., None]; return im / np.maximum(lum, 4) * F(1)
def boards(h, w, edges, zoom=1.25, tone=(.066, .037, .021), contrast=1.25):
    """Planks lying side by side: each one a piece of the old table, with its cracks and knots."""
    t = photo("7aecf479").astype(F)
    parts = [t[1110:1528, 2095:2715], t[1215:1528, 5:760], t[1110:1528, 2095:2715][:, ::-1], t[1215:1528, 5:760][::-1]]
    rgb, z = np.zeros((h, w, 3), F), np.zeros((h, w), F)
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        p = flatten(parts[i % 4], 70); H = b - a
        k = max(zoom, H / p.shape[0]); p = cv2.resize(p, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        p = np.concatenate([p, p[:, ::-1]] * (w // p.shape[1] + 2), 1); o = int(rng.integers(0, p.shape[1] - w))
        p = p[:H, o:o + w]; g = p.mean(-1)
        a2, b2 = max(a, 0), min(b, h); p, g = p[a2 - a:b2 - a], g[a2 - a:b2 - a]
        rgb[a2:b2] = np.clip(p, .1, 3) ** contrast * F(tone) * rng.uniform(.85, 1.15)
        d = np.minimum(np.arange(H), H - 1 - np.arange(H)).astype(F)[a2 - a:b2 - a, None] + cloud(b2 - a2, w, 40) * 1.2
        z[a2:b2] = (blur(g, 1.6) - 1) * 3.2 + 7 * smooth(d, 0, 9) + rng.uniform(-1.5, 1.5)
        rgb[a2:b2] *= (.25 + .75 * smooth(d, -1, 7))[..., None]
    return rgb, z

# ---------------------------------------------------------------- the letter board
def board(name, W, H, rows, sw, sh, frame, plate, edges, title):
    r = Relief(W, H); r.n1, r.n2 = cloud(H, W, 60), cloud(H, W, 9)
    r.rgb, r.z = boards(H, W, edges); r.rough[:] = .80
    fx0, fy0, fx1, fy1 = frame; T = 62
    # iron-brass straps behind the frame, nailed to the planks
    for sx in ([W * .045, W * .955] if W > H else []):
        m = r.shape(box(sx - 42, -20, sx + 42, H + 20)); r.z = np.where(m > .5, 8 + 12 * smooth(inside(m), 0, 6) + r.n2 * .3, r.z); brass(r, m, .55, .40)
        for y in range(70, H, 150): dome(r, sx, y, 17, 13)
    # the frame: thick oak with a moulding; the tray inside it is deep and dark
    out, inn = r.shape(box(fx0, fy0, fx1, fy1, 10)), r.shape(box(fx0 + T, fy0 + T, fx1 - T, fy1 - T, 4))
    g, gz = boards(H, W, [-40, H // 2, H + 40], 1.5, (.090, .040, .019)); d = inside(out)
    prof = 46 * smooth(d, 0, 16) - 13 * np.exp(-((d - 26) / 4.5) ** 2) + 9 * np.exp(-((d - 40) / 7) ** 2)
    r.z = np.where(out > .5, prof + gz * .5, r.z); r.mat(out, g, 0, .52)
    ring = out * np.exp(-((d - 26) / 3.4) ** 2); brass(r, ring, .9, .3)
    di = inside(inn); r.z = np.where(inn > .5, 46 - 74 * smooth(di, 0, 12) + gz * .4, r.z); r.mat(inn, g * .30, 0, .75)
    # brass corners of the frame
    for cx, cy, ax, ay in ((fx0, fy0, 1, 1), (fx1, fy0, -1, 1), (fx0, fy1, 1, -1), (fx1, fy1, -1, -1)):
        pts = [(-9, -9), (150, -9), (128, 26), (150, T + 4), (92, T + 4), (T + 4, 92), (T + 4, 150), (26, 128), (-9, 150)]
        m = r.shape(lambda q, u: q.polygon([((cx + ax * a) * u, (cy + ay * b) * u) for a, b in pts], fill=255)); d = inside(m)
        r.z = np.where(m > .5, 50 + 8 * smooth(d, 0, 5) - 3 * np.exp(-((d - 11) / 2) ** 2), r.z); brass(r, m, .85, .3)
        for a, b in ((30, 30), (112, 28), (28, 112)): dome(r, cx + ax * a, cy + ay * b, 10, 9)
    # the niches
    slots, n = [], 0
    for y, words in rows:
        total = sum(len(w) * sw + (len(w) - 1) * 15 for w in words) + (len(words) - 1) * 74; x = (W + total) / 2
        for w_i, w in enumerate(words):
            for _ in w: slots.append((x - sw, y)); x -= sw + 15; n += 1
            if w_i < len(words) - 1:
                m = r.shape(box(x - 29.5 - 5, y + 14, x - 29.5 + 5, y + sh - 14, 5)); r.z += m * 12 * smooth(inside(m), 0, 5); brass(r, m, .8, .3)
                for k in (.5,): dome(r, x - 29.5, y + sh * k, 15, 13)
            x -= 59
    floor = r.z.copy()
    for i, (x, y) in enumerate(slots):
        o, q = r.shape(box(x - 1, y - 1, x + sw + 1, y + sh + 1, 13)), r.shape(box(x + 9, y + 9, x + sw - 9, y + sh - 9, 8))
        d = inside(o); r.z = np.where(o > .5, -28 + 15 * smooth(d, 0, 6), r.z); brass(r, o, .72, .34)
        d = inside(q); r.z = np.where(q > .5, -13 - 45 * smooth(d, 0, 7), r.z); r.mat(q, (.030, .015, .008), 0, .85)
        # the keyhole waiting inside
        cx, cy = x + sw / 2, y + sh * .46
        e = r.shape(lambda dr, u: (dr.ellipse([(cx - 25) * u, (cy - 32) * u, (cx + 25) * u, (cy + 18) * u], fill=255), dr.polygon([((cx - 17) * u, cy * u), ((cx + 17) * u, cy * u), ((cx + 23) * u, (cy + 50) * u), ((cx - 23) * u, (cy + 50) * u)], fill=255)))
        d = inside(e); r.z = np.where(e > .5, -52 + 8 * smooth(d, 0, 6), r.z); brass(r, e, .42, .42)
        e = r.shape(lambda dr, u: (dr.ellipse([(cx - 9) * u, (cy - 17) * u, (cx + 9) * u, (cy + 1) * u], fill=255), dr.polygon([((cx - 4) * u, (cy - 6) * u), ((cx + 4) * u, (cy - 6) * u), ((cx + 9) * u, (cy + 27) * u), ((cx - 9) * u, (cy + 27) * u)], fill=255)))
        r.z -= e * 26; r.mat(e, (.006, .003, .002), 0, .9)
        # its number, on a small coin of brass
        m = r.shape(disc(cx, y + sh + 34, 21)); d = inside(m); r.z = np.where(m > .5, -28 + 9 * smooth(d, 0, 5) - 2 * np.exp(-((d - 5) / 1.4) ** 2), r.z); brass(r, m, .8, .32)
        m = r.shape(text(cx, y + sh + 34, str(i + 1), 27)); r.z -= m * 3; r.mat(m, (.03, .014, .006), .2, .6)
    # the great plate: the ornament is that of the photographed brass plate
    px, py, pw, ph = plate
    p = photo("fae25943"); hh, ww = p.shape[:2]; p = p[int(hh * .213):int(hh * .803), int(ww * .194):int(ww * .806)]
    c = 230; small = cv2.resize(p.astype(F).mean(-1), (int(p.shape[1] * ph / p.shape[0]), ph), interpolation=cv2.INTER_AREA)
    c = small.shape[1] // 2 - 6; L, R = small[:, :c], small[:, -c:]
    mid = small[:, c - 60:c + 60]; need = pw - 2 * c
    tile = np.concatenate([mid, mid[:, ::-1]] * (max(need, 0) // 240 + 1), 1)[:, :max(need, 0)]
    lum = np.concatenate([L, tile, R], 1)[:, :pw]; relief = np.clip(lum / np.maximum(blur(lum, 16), 1) - 1, -.8, .8)
    m = r.shape(lambda q, u: (q.rectangle([px * u, py * u, (px + pw) * u, (py + ph) * u], fill=255), [q.ellipse([(a - 22) * u, (b - 22) * u, (a + 22) * u, (b + 22) * u], fill=0) for a in (px, px + pw) for b in (py, py + ph)]))
    R2 = np.zeros((H, W), F); R2[py:py + ph, px:px + pw] = relief; edge = smooth(inside(m), 2, 9); d = inside(m)
    R2 *= edge * (1 - smooth(blur(r.shape(box(px + ph * .20, py + ph * .20, px + pw - ph * .20, py + ph * .80, 40)), 9)))
    R2 = np.where(abs(R2) < .10, R2 * .25, R2)
    r.z = np.where(m > .5, 58 + 12 * smooth(d, 0, 7) + R2 * 9, r.z); brass(r, m, 1.0, .29); r.mat(m * np.clip(-R2 * 2.2, 0, .85), (.10, .045, .014), .7, .5)
    t = r.shape(text(px + pw / 2, py + ph * .5, title, ph * .38, "ה")); d = inside(t); r.z -= np.minimum(d, 5) * 1.6 * (t > .5); r.mat(t, (.050, .022, .009), .35, .5)
    for a in (px + 30, px + pw - 30):
        for b in (py + 30, py + ph - 30): dome(r, a, b, 11, 9)
    # sand that the wind left in the corners and on the ledge
    sand = smooth(noise(H, W, 5) * .5 + r.n2 * .5 + 2.6 * (np.exp(-np.abs(np.arange(H, dtype=F)[:, None] - fy1 - 5) / 9)) - 2.0, 0, 1) * (1 - inn) * (r.metal < .3)
    r.z += sand * (3 + rng.normal(0, .5, (H, W)).astype(F)); r.mat(sand * .85, (.52, .30, .13), 0, .95)
    r.z += r.n2 * .10 * r.metal

    full = r.copy()
    for i, (x, y) in enumerate(slots):   # the letters: thick blocks of polished brass
        q = full.shape(box(x + 13, y + 13, x + sw - 13, y + sh - 13, 9)); d = inside(q)
        full.z = np.where(q > .5, -20 + 32 * smooth(d, 0, 9) - 3.2 * np.exp(-((d - 16) / 2.2) ** 2) + r.n2 * .16, full.z); brass(full, q, 1.12, .24)
        t = full.shape(text(x + sw / 2, y + sh * .5, LETTERS[i], sh * .84, "ה")); d = inside(t)
        full.z -= np.minimum(d, 7) * 1.5 * (t > .5); full.mat(t, (.045, .018, .007), .3, .42)
    win = .30 + .95 * sunlight(H, W, -W * .02, -H * .12, max(W, H) * .30) + .25 * smooth(1 - np.hypot(np.linspace(-1, 1, W)[None] * .8, np.linspace(-1, 1, H)[:, None]).astype(F), 0, 1)
    save(f"{name}-empty", light(r, window=win, expose=.92)); save(f"{name}-full", light(full, window=win, expose=.92))
    # the same board when a strong light passes in front of it; only what glitters
    # (the letters are kept apart, so that a letter not found yet does not give itself away)
    for tag, x in (("shine", r), ("shine-full", full)):
        save(f"{name}-{tag}", light(x, sun=(.5, -.4), slope=1.5, strength=5, ambient=.55, only="shine") * (.25 + .75 * smooth(x.metal, .3, .9))[..., None], 72)
    json.dump({"w": W, "h": H, "slots": [[round(100 * v, 3) for v in (x / W, y / H, sw / W, sh / H)] for x, y in slots]}, open(f"{OUT}/{name}.json", "w"))

# ---------------------------------------------------------------- the investigation log on the desk
def log():
    W, H = 2400, 2900
    r = Relief(W, H); r.n1, r.n2 = cloud(H, W, 60), cloud(H, W, 9)
    r.rgb, r.z = boards(H, W, [-60, 330, 700, 1090, 1450, 1830, 2210, 2570, 2960], 1.3, (.092, .052, .029)); r.rough[:] = .82
    def sheet(cx, cy, w, h, ang, z, im=None, rim=16):
        M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, 1); M[:, 2] += (cx - w / 2, cy - h / 2)
        m = cv2.warpAffine(np.ones((h, w), F), M, (W, H), flags=cv2.INTER_AREA)
        if im is None: im = np.clip(lin(cv2.resize(PAPER[0], (w, h))) * 1.0, 0, 1); wave = 1.0
        else:
            pic = lin(cv2.resize(im, (w - 2 * rim, h - 2 * rim), interpolation=cv2.INTER_AREA)); im = np.ones((h, w, 3), F) * F([.80, .72, .56]); im[rim:-rim, rim:-rim] = pic * F([.95, .85, .68]); wave = .4
        c = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_LINEAR); r.z = np.where(m > .5, z + cloud(H, W, 90) * 1.6 * wave, r.z); r.mat((m > .5).astype(F), c, 0, .6)
    PAPER = [read("img/log/paper-right.webp"), read("img/log/paper-left.webp")]
    sheet(180, 300, 430, 560, 14, 12); sheet(2235, 1290, 420, 560, -11, 12); sheet(2270, 230, 380, 280, 9, 15, read("img/desert/plateau.webp")); sheet(120, 1330, 380, 280, -8, 15, read("img/desert/canyon.webp"))
    # the cover: tooled leather with a gilt line and brass corners
    X0, Y0, X1, Y1 = 262, 118, 2138, 1602; mid = (X0 + X1) // 2
    m = r.shape(box(X0, Y0, X1, Y1, 26)); d = inside(m); grain = noise(H, W, 2.2) * .5 + noise(H, W, 5) * .5
    base = 46; r.z = np.where(m > .5, base * smooth(d, -4, 20) + 5 + grain * .9 - 4 * np.exp(-((d - 24) / 2.5) ** 2), r.z)
    r.mat(m, np.stack([.150 + 0 * d, .052 + 0 * d, .023 + 0 * d], -1) * (1 + .22 * r.n1 + .10 * grain + .5 * np.exp(-d / 9))[..., None], 0, .42 + .05 * grain)
    brass(r, m * np.exp(-((d - 24) / 2.2) ** 2) * smooth(grain, -1.6, -.6), 1.05, .3)
    for cx, cy, ax, ay in ((X0, Y0, 1, 1), (X1, Y0, -1, 1), (X0, Y1, 1, -1), (X1, Y1, -1, -1)):
        q = r.shape(lambda dr, u: dr.polygon([((cx + ax * a) * u, (cy + ay * b) * u) for a, b in ((-5, -5), (128, -5), (110, 18), (74, 30), (56, 56), (30, 74), (18, 110), (-5, 128))], fill=255)); e = inside(q)
        r.z = np.where(q > .5, base + 6 + 8 * smooth(e, 0, 5), r.z); brass(r, q, .9, .3); dome(r, cx + ax * 25, cy + ay * 25, 9, 8)
    # the pages: a thick block whose edges show, each page rising from the spine and falling slowly to its edge
    xx = np.arange(W, dtype=F)[None]; box_ = {}
    for side, (a, b, pap) in {"right": (mid, X1 - 44, PAPER[0]), "left": (X0 + 44, mid, PAPER[1])}.items():
        y0, y1 = Y0 + 36, Y1 - 44; outw = 1 if side == "right" else -1
        for k in range(9, 0, -1):   # the sheets below
            j = rng.uniform(-1.2, 1.2); q = r.shape(box(a - (0 if outw > 0 else k * 3 + j), y0 + 4, b + (k * 3 + j if outw > 0 else 0), y1 + k * 2.6 + j, 5), 1)
            r.z = np.where(q > .5, base + 34 - k * 3.4, r.z); r.mat(q, F([.66, .50, .29]) * rng.uniform(.72, 1.08), 0, .8)
        q = r.shape(box(a, y0, b, y1, 5)); u = np.clip((xx - a) / (b - a), 0, 1); u = u if outw > 0 else 1 - u
        lump = 20 * np.exp(-((u - .10) / .09) ** 2) + 44 * (1 - np.exp(-u / .022)) - 13 * u ** 1.5 + 3 * np.sin(u * 5 + .6)
        img = cv2.resize(pap, (b - a, y1 - y0), interpolation=cv2.INTER_CUBIC); g = np.zeros((H, W), F); c = np.zeros((H, W, 3), F)
        lum = img.astype(F).mean(-1); g[y0:y1, a:b] = np.clip(lum / blur(lum, 12) - 1, -.25, .25); c[y0:y1, a:b] = np.clip(lin(img) * F([.98, .85, .64]), 0, 1)
        r.z = np.where(q > .5, base + 36 + lump + g * 4.5 + cloud(H, W, 160) * 1.5 + noise(H, W, .9) * .10, r.z); r.mat((q > .5).astype(F), c, 0, .82)
        box_[side] = [a, y0, b, y1]
    # a ribbon of red cloth out of the spine
    rx = mid + 6 * np.sin(np.arange(H, dtype=F) / 130)[:, None] + np.clip(np.arange(H, dtype=F)[:, None] - 1500, 0, 999) * .22
    q = ((abs(xx - rx) < 9) & (np.arange(H)[:, None] > Y0 + 30) & (np.arange(H)[:, None] < 1735 - abs(xx - rx) * 1.5)).astype(F)
    under = np.maximum(blur(r.z, 7), r.z * .6); r.z = np.where(q > .5, under + 5, r.z); r.mat(q, F([.33, .022, .018]) * (1 + .12 * noise(H, W, 1.1))[..., None], 0, .6)
    # the things on the desk
    def put(mask, cx, cy, w, ang):
        h = int(w * mask.shape[0] / mask.shape[1]); a = cv2.resize(mask, (w, h), interpolation=cv2.INTER_AREA); M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, 1); M[:, 2] += (cx - w / 2, cy - h / 2)
        return cv2.warpAffine(a, M, (W, H))
    shape = json.load(open("src/world/key-shape.json")); im = Image.new("L", (760, 1840)); dr = ImageDraw.Draw(im)
    dot = lambda pts: [(380 + a * 1760, 920 - b * 1760) for a, b in pts]
    dr.polygon(dot(shape["outline"]), fill=255); [dr.polygon(dot(q), fill=0) for q in shape["holes"]]; key = np.asarray(im, F) / 255
    m = put(key, 2262, 760, 190, -9); d = inside(m); r.z = np.where(m > .5, 14 + 14 * np.sqrt(np.clip(1 - (1 - np.minimum(d / 11, 1)) ** 2, 0, 1)), r.z); brass(r, m, 1.1, .25)
    cx, cy = 138, 850; yy = np.arange(H, dtype=F)[:, None]; rad = np.hypot(xx - cx, yy - cy); ang = np.arctan2(yy - cy, xx - cx)
    m = (rad < 118).astype(F); r.z = np.where(m > .5, 52 * smooth(118 - rad, 0, 14) - 22 * smooth(96 - rad, 0, 9), r.z); brass(r, m, .95, .26)
    q = smooth(88 - rad, -1, 1); r.mat(q, (.78, .66, .43), 0, .5)
    ticks = q * ((abs((ang / (np.pi / 36) + .5) % 1 - .5) * rad * np.pi / 36 < 1.3) & (rad > 72) & (rad < 84)); r.mat(ticks.astype(F), (.05, .025, .012), 0, .6)
    star = q * (rad < 66 * (1 / (1 + 2.6 * abs(np.sin(2 * ang))))); r.mat(star.astype(F), (.34, .17, .05), 0, .6)
    al = ang - .9; nd = q * ((abs(np.sin(al)) * rad < 8 * (1 - rad / 74)) & (rad < 74)); r.z += nd * 9; r.mat((nd * (np.cos(al) > 0)).astype(F), (.38, .025, .015), .2, .35); r.mat((nd * (np.cos(al) <= 0)).astype(F), (.10, .09, .08), .8, .3)
    dome(r, cx, cy, 8, 13)
    q = r.shape(lambda dr, u: dr.line([(2180 * u, 1705 * u), (1560 * u, 1672 * u)], fill=255, width=22 * u)); t = np.clip(inside(q) / 11, 0, 1); r.z = np.where(q > .5, r.z + 17 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)), r.z)
    r.mat(q, (.30, .035, .02), 0, .3); r.mat(q * (xx < 1612), (.62, .40, .19), 0, .7); r.mat(q * (xx < 1577), (.03, .03, .03), .3, .4); brass(r, q * (xx > 2135), 1, .28)
    win = .46 + .82 * sunlight(H, W, 250, -160, 1130, .30)
    im = light(r, sun=(-.62, -.5), slope=.8, window=win, strength=2.5, ambient=.85, focal=3, expose=.62)
    cut = 1780
    save("log-desk", im[:cut], 84); save("log-desk-below", im[cut:], 80)
    for side, (a, y0, b, y1) in box_.items(): save(f"log-{side}", cv2.resize(im[y0 + 6:y1 - 6, a + 4:b - 4], (640, 1020), interpolation=cv2.INTER_AREA), 80)
    print("pages (% of the scene)", {k: [round(100 * v, 2) for v in (a / W, y0 / cut, (b - a) / W, (y1 - y0) / cut)] for k, (a, y0, b, y1) in box_.items()})

A, B, C = "האהבה", "היא", "אוצר"
JOBS = {
    "board": lambda: board("board", 2400, 1360, [(598, [A, B, C])], 138, 212, (118, 470, 2282, 998), (800, 176, 800, 336), [-40, 330, 700, 1050, 1390], "לוח האותיות"),
    "tall": lambda: board("board-tall", 1080, 1620, [(480, [A]), (816, [B]), (1152, [C])], 160, 222, (26, 352, 1054, 1530), (190, 60, 700, 330), [-60, 340, 720, 1090, 1450, 1800], "לוח האותיות"),
    "log": log,
}
if __name__ == "__main__":
    for j in [a for a in sys.argv[1:] if a in JOBS] or JOBS: JOBS[j]()
