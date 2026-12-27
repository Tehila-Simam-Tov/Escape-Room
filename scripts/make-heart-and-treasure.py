"""Two films that are made here, frame by frame (needs: pip install imageio-ffmpeg opencv-python numpy).

  treasure   room 9: the treasure hall, with the jar in the middle taken out of every frame, and much more light
  heart      room 12, its opening: streams of light gather over a sea of light, and a heart of crystal bursts out of them
  heart-grow room 12, behind the questions: the crystal heart is put together, piece by piece, with every answer
  heart-open room 12, after the last answer: the heart fills the sky

    python scripts/make-heart-and-treasure.py [name ...]
    python scripts/make-heart-and-treasure.py --look name second out.jpg      (one frame, to look at)
"""
import glob, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, imageio_ffmpeg
import numpy as np

FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = "img/films"
W, H, FPS = 1280, 720, 24
src = lambda key: sorted(glob.glob(f"videos/*{key}*"), key=len)[0]
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
blur = lambda im, s: cv2.GaussianBlur(im, (0, 0), s)
def glow(im, s):  # a wide blur, cheaply
    k = 8
    small = cv2.resize(im, (im.shape[1] // k, im.shape[0] // k), interpolation=cv2.INTER_AREA)
    return cv2.resize(blur(small, s / k), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_LINEAR)

def writer(name, extra=""):
    return subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", extra + "format=yuv420p",
                             "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-movflags", "+faststart", "-threads", "3", f"{OUT}/{name}.mp4"], stdin=subprocess.PIPE)
def save(path, frame): cv2.imencode(".webp", frame, [cv2.IMWRITE_WEBP_QUALITY, 84])[1].tofile(path)

# ------------------------------------------------------------------ the treasure hall
# the jar (left, top, right, bottom) in a picture of 640x360, second by second
JAR = np.array([(302, 215, 341, 274), (301, 213, 343, 277), (299, 210, 346, 282), (296, 206, 351, 288), (292, 201, 355, 294), (286, 194, 360, 301), (281, 185, 366, 308), (276, 174, 372, 316)], float)
def without_jar(f, t):
    l, top, r, b = (np.interp(t, np.arange(8) + JAR_AT, JAR[:, i]) * 2 for i in range(4))
    w = r - l
    x0, x1, y0, y1 = int(l - w * .16), int(r + w * .2), int(top - w * .16), int(b + w * .07)
    n = max(6, int(w * .12))
    left, right = f[y0:y1, x0 - n:x0].mean(1), f[y0:y1, x1:x1 + n].mean(1)
    k = np.linspace(0, 1, x1 - x0)[None, :, None]
    ease = k * k * (3 - 2 * k)
    fill = left[:, None] * (1 - ease) + right[:, None] * ease
    # the haze behind the jar is soft; the top of the stone keeps its own rows
    stone = int((b - w * .2) - y0)
    soft = haze(f[y0:y0 + stone + 8, x0:x1], y1 - y0)
    keep = np.clip((np.arange(y1 - y0) - stone + 6) / 12, 0, 1)[:, None, None]
    fill = soft * (1 - keep) + fill * keep
    fill += blur(np.random.default_rng(int(t * 8)).normal(0, 1, fill.shape[:2]).astype(np.float32), 1.2)[..., None] * 3
    mask = np.zeros((y1 - y0, x1 - x0), np.float32)
    e = max(3, int(w * .05)); mask[e:-e, e:-e] = 1
    mask = blur(mask, e * .6)[..., None]
    f[y0:y1, x0:x1] = fill * mask + f[y0:y1, x0:x1] * (1 - mask)
    return f
def haze(part, rows, k=4):
    """The light behind the jar, led in from above and from both sides, as softly as possible."""
    h, w = part.shape[0] // k, part.shape[1] // k
    a = cv2.resize(part, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)
    a[1:, 1:-1] = np.linspace(0, 1, w)[None, 1:-1, None] * (a[1:, -1:] - a[1:, :1]) + a[1:, :1]
    for _ in range(700):
        below = np.concatenate([a[2:, 1:-1], a[-1:, 1:-1]])  # nothing is led in from the stone
        a[1:, 1:-1] = (a[:-1, 1:-1] + below + a[1:, :-2] + a[1:, 2:]) / 4
    big = cv2.resize(a, (part.shape[1], part.shape[0]), interpolation=cv2.INTER_CUBIC)
    return np.concatenate([big, np.repeat(big[-1:], max(0, rows - big.shape[0]), 0)])[:rows]
JAR_AT = 0.5  # the pictures the places were measured in lie half a second in

def bright(f, t):
    x = np.clip(f / 255, 0, 1)
    x = x ** (1 / 1.75)                                     # daylight comes into the hall
    x *= np.array([.93, 1.03, 1.12], np.float32)
    grey = x.mean(2, keepdims=True); x = grey + (x - grey) * 1.22
    top = np.clip(x.mean(2, keepdims=True) - .66, 0, 1) * np.array([.5, .85, 1.0], np.float32)  # the gold glitters
    x += glow(top, 26) * .8 + blur(top, 3) * .6
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)          # the ray of sun, wider and warmer
    x += (np.exp(-(((xx - 650) + (yy - 330) * .2) / 250) ** 2) * .13 * (1 - yy / H * .5))[..., None] * np.array([.55, .85, 1.0], np.float32)
    return np.where(x > .7, .7 + .3 * (1 - np.exp(-(x - .7) / .3)), x)

class Dust:
    def __init__(self, n, seed=4):
        r = np.random.default_rng(seed); self.p = r.random((n, 5))
    def on(self, x, t):
        layer = np.zeros((H, W), np.float32)
        px = ((self.p[:, 0] + .012 * t * (self.p[:, 2] - .3) + .008 * np.sin(t * .8 + self.p[:, 3] * 6)) % 1) * (W - 9) + 4
        py = ((self.p[:, 1] - .016 * t * (.4 + self.p[:, 2])) % 1) * (H - 9) + 4
        a = .35 + .65 * np.sin(t * (1 + self.p[:, 4] * 1.5) + self.p[:, 3] * 6.28) ** 2
        for i in range(len(px)): cv2.circle(layer, (int(px[i] * 8), int(py[i] * 8)), int(8 * (.6 + 1.6 * self.p[i, 4] ** 3)), float(a[i]), -1, cv2.LINE_AA, 3)
        layer = blur(layer, .8) + blur(layer, 5) * 2.2
        return x + layer[..., None] * np.array([.45, .8, 1.0], np.float32) * .8

def treasure_frames(first=0):
    raw = subprocess.Popen([FF, "-v", "error", "-ss", str(first), "-i", src("4ce87e28"), "-vf", f"fps={FPS},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    dust = Dust(150)
    i = round(first * FPS)
    while i < 5.2 * FPS:
        b = raw.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        t = i / FPS
        f = np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32)
        yield t, np.clip(dust.on(bright(without_jar(f, t), t), t) * 255, 0, 255).astype(np.uint8)
        i += 1
    raw.kill()

# ------------------------------------------------------------------ the heart
def _line(a):
    return np.stack([16 * np.sin(a) ** 3, -(13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)) - 2.5], -1) / 14.5
_a = np.linspace(0, 2 * np.pi, 4001); _q = _line(_a)
_way = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(_q, axis=0).T))]); _way /= _way[-1]
def heart_line(u):  # u 0..1 around the heart, at an even pace; height about 2, centre about 0
    return _line(np.interp(u, _way, _a))
rgb = lambda *c: np.array(c, np.float32)
GOLD, ROSE, PEARL = rgb(1, .66, .22), rgb(1, .22, .30), rgb(1, .93, .80)

def clouds(seed, w=2048, h=1024):  # soft noise that repeats, so it can drift
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32)
    for o in range(7):
        n = 4 * 2 ** o
        g = np.pad(r.random((n // 2, n)).astype(np.float32), 2, mode="wrap")
        k = w / n
        big = cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        out += big[int(2 * k):int(2 * k) + h, int(2 * k):int(2 * k) + w] * .56 ** o
    return (out - out.min()) / (out.max() - out.min())

class Heart:
    """A heart of crystal over a sea of light. cx, cy, size: its place (part of the picture). born: when it is born out of the light.
    bursts: when light bursts out of it. grow: it is put together piece by piece, all along the film."""
    def __init__(self, cx, cy, size, born=2.5, bursts=(2.5, 4.3, 6.2), length=10.0, grow=False, w=W, h=H):
        self.__dict__.update(cx=cx, cy=cy, size=size, born=born, bursts=bursts, length=length, grow=grow, w=w, h=h, k=h / 720)
        self.sky = clouds(3); self.sky2 = clouds(8)
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(np.float32)
        r = np.random.default_rng(12)
        # the crystal: rings of facets, front and back
        U, rings = 34, np.array([0, .30, .56, .78, .93, 1.0])
        faces = []
        for side in (1, -1):
            P = [np.concatenate([heart_line((np.arange(U + 1) + (.5 if q % 2 else 0)) / U) * v, np.full((U + 1, 1), side * .52 * np.sqrt(1 - v * v))], 1) for q, v in enumerate(rings)]
            for q in range(len(rings) - 1):
                for u in range(U):
                    A, B, C, D = P[q][u], P[q][u + 1], P[q + 1][u], P[q + 1][u + 1]
                    if q % 2: faces += [(A, C, D), (A, D, B)]
                    else: faces += [(A, C, B), (B, C, D)]
        F = np.array(faces); F = F[np.linalg.norm(np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]), axis=1) > 1e-5]
        N = np.cross(F[:, 1] - F[:, 0], F[:, 2] - F[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True)
        mid = F.mean(1); flip = (N * (mid * [.6, .6, 1.6])).sum(1) < 0; N[flip] *= -1
        self.F, self.N, self.mid, self.tint = F, N, mid, r.random(len(F))
        self.order = np.argsort(np.argsort(-mid[:, 1] + r.normal(0, .12, len(F)))) / len(F)
        self.fly = r.normal(0, 1, (len(F), 3)) * [2.6, 1.6, 1.2]
        # streams of light that are drawn into the middle
        n = 5200; self.sa = r.random(n) * 6.28; self.sr = 2 + r.random(n) * 7; self.sz = r.normal(0, 1.4, n); self.sw = r.random(n); self.sc = r.random(n)
        # the bursts: shells in the shape of a heart, and light to all sides, also towards us
        m = self.m = 5200
        d = np.concatenate([heart_line(r.random(m)) * 1.05, r.normal(0, .28, (m, 1))], 1) * (1 + r.normal(0, .03, (m, 1)))
        free = r.random(m) < .45; q = r.normal(0, 1, (m, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); d[free] = q[free]
        self.d, self.v = d, np.where(free, 3 + r.random(m) * 9, 3.4 + r.integers(0, 3, m) * 2.6); self.life = 1.2 + r.random(m) * 2.8; self.bc = r.random(m); self.bp = r.random(m) * 6.28; self.bs = .5 + r.random(m) ** 3 * 2.2
        # small hearts that fly out with them
        c = 46; q = r.normal(0, 1, (c, 3)); q[:, 2] = -np.abs(q[:, 2]) * .9; self.hd = q / np.linalg.norm(q, axis=1, keepdims=True); self.hv = 2.5 + r.random(c) * 5; self.hr = r.random((c, 3))
        # slow glitter in the air
        self.air = r.random((420, 5))

    def splat(self, L, x, y, a, col):
        h, w = self.h, self.w
        ok = (x > 1) & (x < w - 2) & (y > 1) & (y < h - 2) & (a > .004)
        x, y, a = x[ok], y[ok], a[ok]; col = col[ok]
        ix, iy = x.astype(np.int64), y.astype(np.int64); fx, fy = x - ix, y - iy
        for dx, dy, q in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            at = (iy + dy) * w + ix + dx
            for c in range(3): L[..., c] += np.bincount(at, q * a * col[:, c], h * w).reshape(h, w)

    def frame(self, t):
        w, h, k, xx, yy = self.w, self.h, self.k, self.xx, self.yy
        hor = h * .70
        size = self.size * h * (1 + .05 * t / self.length); cx, cy = self.cx * w, self.cy * h + np.sin(t * .9) * h * .006
        since = [t - b for b in self.bursts if t >= b]
        kick = sum(np.exp(-a * 1.9) for a in since)
        full = smooth(0, self.length, t) if self.grow else smooth(self.born - .1, self.born + .5, t)
        gathering = 0 if self.grow else smooth(0, self.born, t) * (1 - smooth(self.born, self.born + .4, t))
        power = .6 * full + .9 * gathering ** 3 + 1.6 * kick
        dim = min(1, self.size / .28) ** 1.6  # a small heart must not drown in the light of its own bursts
        shake = kick * 5 * k; sx, sy = shake * np.sin(t * 43), shake * np.cos(t * 37)
        cx += sx; cy += sy
        X, Y = xx - cx, yy - cy; dist = np.sqrt(X * X + Y * Y) / (self.size * h)
        # ---- the sky of the sunrise: rose above, gold below, and clouds that take their light from the heart
        v = np.clip(yy / hor, 0, 1)[..., None]
        x = (1 - v) * rgb(.60, .24, .36) + v * rgb(1.0, .64, .34); x = x + (v ** 5) * rgb(.0, .16, .22)
        z = 1 + .5 * v[..., 0]
        def look(tex, sc, dx, dy, ox=0., oy=0.):
            return cv2.remap(tex, np.mod((X + ox) * sc / k / z + dx, 2047).astype(np.float32), np.mod((yy - hor + oy) * sc * 1.9 / k / z + dy, 1023).astype(np.float32), cv2.INTER_LINEAR)
        ux, uy = X / (dist + .4) / (self.size * h), Y / (dist + .4) / (self.size * h)
        for tex, sc, dx, dy, lo, hi, op in ((self.sky, 1.15, 300 + t * 9, 700, .42, .66, .8), (self.sky2, 1.9, 900 - t * 20, 420, .44, .64, .9)):
            a = look(tex, sc, dx, dy); b = look(tex, sc, dx, dy, -ux * 26 * k, -uy * 26 * k)
            dens = smooth(lo, hi, a - .10 * np.exp(-((yy / hor - .42) / .3) ** 2)) * op; lit = np.clip(.42 + (a - b) * 5.5, 0, 1.25)
            near = np.exp(-(dist / 3.4) ** 2) * (.35 + power * .55)
            col = rgb(.66, .30, .38) * (1 - lit[..., None]) + rgb(1.0, .76, .60) * lit[..., None] + (near * lit)[..., None] * rgb(.60, .36, .20)
            top = col.max(2, keepdims=True); col = col * np.where(top > .7, .7 + .3 * (1 - np.exp(-(top - .7) / .3)), top) / top
            x = x * (1 - dens[..., None]) + col * dens[..., None]
        ang = np.arctan2(Y, X)
        ray = lambda n, sp, ph, e: np.clip(np.sin(ang * n + t * sp + ph), 0, 1) ** e
        rays = (ray(7, .20, 0, 3) + ray(11, -.15, 1, 4) * .9 + ray(23, .10, 2, 6) * .6) * np.exp(-dist * .24) * smooth(.3, 1.6, dist)
        L = (rays * power * .60)[..., None] * rgb(1, .72, .34) + (np.exp(-(dist / 1.7) ** 2) * power * .42)[..., None] * rgb(1, .60, .30)
        L += (np.exp(-(dist / (.25 + .5 * kick)) ** 2) * kick * 3)[..., None] * PEARL
        # waves of light run out through the air
        for a in since: L += (np.exp(-((dist - .6 - a * 4.2) / (.10 + a * .14)) ** 2) * np.exp(-a * 1.3) * 1.1)[..., None] * rgb(1, .74, .42)
        P = np.zeros((h, w, 3), np.float32)
        cam = 6.0
        def put(q, a, col, s):  # places in space -> picture; what is near is larger and brighter
            depth = cam + q[:, 2]; ok = depth > .5; f = cam / np.maximum(depth, .5)
            self.splat(P, cx + q[:, 0] * f * size, cy + q[:, 1] * f * size, np.where(ok, a * s * dim * np.minimum(f, 4) ** 1.4 * k * k, 0), col)
        mix = lambda c: np.where((c < .5)[:, None], GOLD, np.where((c < .78)[:, None], ROSE * .8 + GOLD * .2, PEARL))
        if not self.grow and t < self.born + .3:
            for back in np.arange(0, .13, .016):
                p = np.clip((t - back - self.sw * self.born * .55) / (self.born * .45), 0, 1); r = self.sr * (1 - p ** 1.7)
                a = self.sa + p ** 2 * 5
                put(np.stack([np.cos(a) * r, np.sin(a) * r * .62, self.sz * (1 - p)], 1), (p > 0) * (p < 1) * (.4 + 1.4 * p) * (1 - back * 6), mix(self.sc), .8 + self.sw)
        for q, a in enumerate(since):
            some = np.roll(np.arange(self.m), q * 1500)
            for back in np.arange(0, .13, .013):
                ta = a - back
                if ta <= 0: continue
                go = (1 - np.exp(-ta * 1.25)) / 1.25
                pos = self.d[some] * (self.v * go)[:, None]; pos[:, 1] += ta ** 2 * .16
                put(pos, np.clip(1 - ta / self.life[some], 0, 1) ** 1.2 * (.65 + .35 * np.sin(ta * 11 + self.bp)) * (1 - back * 6.5), mix(self.bc), self.bs * 2.4)
        A = self.air
        put(np.stack([(A[:, 0] - .5) * 9, ((A[:, 1] - t * .02 * (1 + A[:, 2])) % 1 - .3) * 5, A[:, 3] * 5 - 3.4], 1), .4 + .6 * np.sin(t * (1 + A[:, 4] * 2) + A[:, 2] * 9) ** 2, mix(A[:, 4]), 1.6)
        x = 1 - (1 - np.clip(x, 0, 1)) * np.exp(-L)
        # ---- the crystal itself
        beat = 1 + .045 * np.exp(-((t * 1.15) % 1) * 5) * full + .16 * kick * (0 if self.grow else 1)
        grown = 1 if self.grow else 1 - np.exp(-max(0, t - self.born) * 5) * np.cos(max(0, t - self.born) * 9)
        gem = np.zeros((h * 2, w * 2, 3), np.uint8); al = np.zeros((h * 2, w * 2), np.uint8)
        if self.grow or t > self.born:
            q = .62 * np.sin(t * .75 + .4); c, s_ = np.cos(q), np.sin(q); e = .10 * np.sin(t * .5)
            R = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]]) @ np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]])
            V = self.F.copy()
            seen = np.ones(len(V), bool); fresh = np.zeros(len(V))
            if self.grow:
                p = smooth(0, 1, (t - self.order * self.length * .90) / 1.0)
                V = self.mid[:, None] + (V - self.mid[:, None]) * (.3 + .7 * p)[:, None, None] + (self.fly * ((1 - p) ** 2)[:, None])[:, None]
                seen = p > .01; fresh = np.exp(-np.clip(t - self.order * self.length * .90 - .9, 0, 9) * 1.6) * (p > .5)
            V = V @ R.T; N = self.N @ R.T
            f = cam / (cam - V[..., 2]); xy = np.stack([cx + V[..., 0] * f * size * beat * grown, cy + V[..., 1] * f * size * beat * grown], -1)
            depth = V[..., 2].mean(1)
            half = N + [0, 0, 1]; half /= np.linalg.norm(half, axis=1, keepdims=True) + 1e-6
            env = .5 + .5 * np.sin(N[:, 0] * 7 + N[:, 1] * 5 + q * 6 + self.tint * 1.6)
            up = np.clip(-N[:, 1] * .55 - N[:, 0] * .35 + N[:, 2] * .55, 0, 1)
            spec = np.clip(half @ np.array([-.35, -.45, .82]), 0, 1) ** 26 + np.clip(half @ np.array([.55, -.1, .83]), 0, 1) ** 40 * .8
            rim = (1 - np.clip(N[:, 2], 0, 1)) ** 2
            col = rgb(.62, .03, .12) + (up * .62)[:, None] * rgb(.75, .16, .18) + (env ** 3 * .55)[:, None] * rgb(1, .50, .30) + (rim * .75)[:, None] * rgb(1, .66, .28) + (spec * 1.5 + fresh * .9 + kick * .16)[:, None] * rgb(1, .88, .66)
            col = np.clip((1 - np.exp(-col * 1.22)) * 255, 0, 255)
            for n in np.argsort(depth):
                if N[n, 2] < -.02 and not self.grow or not seen[n]: continue
                poly = (xy[n] * 2).astype(np.int32)
                cv2.fillConvexPoly(gem, poly, tuple(float(v) for v in col[n])); cv2.fillConvexPoly(al, poly, 255)
                cv2.polylines(gem, [poly], True, tuple(float(min(255, v * 1.12 + 22)) for v in col[n]), 1)
        g = cv2.resize(gem, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; m = (cv2.resize(al, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)[..., None]
        x = x * (1 - m) + g
        shine = np.clip(g.min(2, keepdims=True) - .42, 0, 1) * rgb(1, .85, .6)
        Q = P * 1.1 + blur(P, 1.1 * k) * 1.5 + glow(P, 9 * k) * 1.1 + glow(P, 34 * k) * .8 + glow(g, 40 * k) * (.55 + .5 * power) * (1 - m * .75) + glow(g, 14 * k) * .35 * (1 - m) + blur(shine, 3 * k) * .9 + glow(shine, 18 * k) * 2.2
        x = 1 - (1 - np.clip(x, 0, 1)) * np.exp(-Q * (1 - m * (1 - dim) * 1.05))
        # ---- small hearts fly out, some of them right past us
        over = np.zeros((h, w, 3), np.float32); oa = np.zeros((h, w), np.float32); shape = heart_line(np.linspace(0, 1, 40, endpoint=False))
        for q, a in enumerate(since):
            for n in range(len(self.hd)):
                if (n + q) % 2 or a > 3.4: continue
                go = (1 - np.exp(-a * .9)) / .9; pos = self.hd[n] * self.hv[n] * go; pos[1] += a * a * .12 if False else 0
                dep = cam + pos[2]
                if dep < .9: continue
                f = cam / dep; s1 = size * f * (.05 + .06 * self.hr[n, 0]) * min(1, a * 5); tw = np.cos(a * (1.5 + self.hr[n, 1] * 3) + n)
                an = (self.hr[n, 2] - .5) * 1.4; pt = shape * [tw, 1]; pt = pt @ np.array([[np.cos(an), -np.sin(an)], [np.sin(an), np.cos(an)]])
                pt = (np.array([cx + pos[0] * f * size, cy + (pos[1] + a * a * .10) * f * size]) + pt * s1)
                fade = float(np.clip((3.4 - a) / 1.6, 0, 1)); base = rgb(.86, .06, .16) if n % 3 else rgb(.95, .58, .20)
                for half_, tone in ((slice(0, 21), .55 + .5 * abs(tw)), ([*range(20, 40), 0], .95 + .35 * tw)):  # folded in the middle, as a jewel
                    c1 = np.clip(base * tone + max(0, tone - 1) * 1.1, 0, 1)
                    cv2.fillPoly(over, [(pt[half_] * 8).astype(np.int32)], tuple(float(v * fade) for v in c1), cv2.LINE_AA, 3)
                    cv2.fillPoly(oa, [(pt[half_] * 8).astype(np.int32)], fade, cv2.LINE_AA, 3)
        if since:
            over, oa = blur(over, .9 * k), blur(oa, .9 * k); x = x * (1 - oa[..., None]) + over; x = 1 - (1 - np.clip(x, 0, 1)) * np.exp(-glow(over, 12 * k) * .8)
        # ---- the sea: everything above it shines in it, broken by small waves and by the rings of the bursts
        d = np.clip((yy - hor) / (h - hor), 0, 1)
        wave = (np.sin(yy / k * (.9 - .62 * d) + t * 2.1 + np.sin(xx / k * .011 + t * .6) * 2) * .6 + np.sin(xx / k * .045 * (1.4 - d) + yy / k * .23 - t * 1.7) * .4) * (1.2 + d * 11) * k
        for a in since:
            rd = np.sqrt((X / (h * .9)) ** 2 + ((yy - hor - h * .05) / (h * .22)) ** 2) - a * 1.25
            wave = wave + np.exp(-(rd / .10) ** 2) * np.sin(rd * 40) * 26 * k * np.exp(-a * .9)
        mir = cv2.remap(x.astype(np.float32), (xx + wave * 1.1).astype(np.float32), np.clip(hor - (yy - hor) * 1.55 + wave * 1.4, 0, h - 1).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        sea = mir * (rgb(.86, .74, .74) - d[..., None] * .16)
        spark = np.clip(np.sin(xx / k * .21 + np.sin(yy / k * .5 + t * 2) * 3) * np.sin(yy / k * 1.1 - t * 3.1) - .72, 0, 1) * 3 * np.exp(-(X / (w * (.07 + .22 * d))) ** 2) * (.35 + power)
        sea = 1 - (1 - np.clip(sea, 0, 1)) * np.exp(-spark[..., None] * rgb(1, .78, .46))
        on = smooth(hor - 1.5 * k, hor + 1.5 * k, yy)[..., None]
        x = x * (1 - on) + sea * on
        x = 1 - (1 - np.clip(x, 0, 1)) * np.exp(-(np.exp(-((yy - hor) / (16 * k)) ** 2) * (.30 + .3 * power))[..., None] * rgb(1, .80, .52))
        # what flies nearest to us passes in front of the sea too
        x = 1 - (1 - x) * np.exp(-(P * .8 + glow(P, 8 * k) * .6) * on)
        return np.clip(x[..., ::-1] * 255, 0, 255).astype(np.uint8)

HEARTS = {
    "heart": dict(cx=.5, cy=.17, size=.145, length=10),
    "heart-grow": dict(cx=.5, cy=.33, size=.25, length=12, grow=True, bursts=(11.0,)),
    "heart-open": dict(cx=.5, cy=.42, size=.28, born=.9, bursts=(.9, 2.5, 4.2), length=7.5),
}
_heart = {}
def heart_frame(job):  # one frame, in a process of its own
    name, i = job
    cv2.setNumThreads(1)
    if name not in _heart: _heart[name] = Heart(**HEARTS[name])
    return _heart[name].frame(i / FPS)

def make(name):
    if name == "treasure":
        out = writer(name, "setpts=1.7*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1,")
        for i, (t, f) in enumerate(treasure_frames()):
            if i == 0: save(f"{OUT}/{name}.webp", f)
            if i == 30: save("img/rooms/room-09.webp", cv2.resize(f, (1920, 1080), interpolation=cv2.INTER_LANCZOS4))
            out.stdin.write(f.tobytes())
    else:
        out = writer(name)
        with ProcessPoolExecutor(max(2, (os.cpu_count() or 4) // 2)) as pool:
            for i, f in enumerate(pool.map(heart_frame, [(name, i) for i in range(int(HEARTS[name]["length"] * FPS))], chunksize=6)):
                if i == 0: save(f"{OUT}/{name}.webp", f)
                out.stdin.write(f.tobytes())
        if name == "heart-open": save("img/rooms/room-12.webp", Heart(**{**HEARTS[name], "w": 1920, "h": 1080}).frame(3.1))
    out.stdin.close(); out.wait()
    print(name, os.path.getsize(f"{OUT}/{name}.mp4") // 1024, "KB", flush=True)

if __name__ == "__main__":
    if sys.argv[1:2] == ["--look"]:
        name, at, path = sys.argv[2], float(sys.argv[3]), sys.argv[4]
        f = next(treasure_frames(at))[1] if name == "treasure" else Heart(**HEARTS[name]).frame(at)
        cv2.imwrite(path, f)
    else:
        for n in sys.argv[1:] or ["treasure", *HEARTS]: make(n)
