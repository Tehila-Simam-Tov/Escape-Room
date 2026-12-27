"""Two films that are made here, frame by frame (needs: pip install imageio-ffmpeg opencv-python numpy).

  treasure   room 9: the treasure hall, with the jar in the middle taken out of every frame, and much more light
  heart      room 12, its opening: grains of light rise from the sand of the desert, gather into a heart, and it bursts into light
  heart-grow room 12, behind the questions: the heart is drawn in light, a little more with every answer
  heart-open room 12, after the last answer: the heart fills the sky

    python scripts/make-heart-and-treasure.py [name ...]
    python scripts/make-heart-and-treasure.py --look name second out.jpg      (one frame, to look at)
"""
import glob, os, subprocess, sys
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
COLD = np.array([.17, .54, 1.0], np.float32)  # gold (blue, green, red)
HOT = np.array([.62, .88, 1.0], np.float32)

class Heart:
    """cx, cy, size: where the heart is (part of the picture's height). times: gathered, burst. grow: only drawn, slowly."""
    def __init__(self, cx, cy, size, gather=(0.2, 3.0), burst=3.5, length=9.0, grow=False, w=W, h=H):
        self.__dict__.update(cx=cx, cy=cy, size=size, gather=gather, burst=burst, length=length, grow=grow, w=w, h=h)
        im = cv2.imdecode(np.fromfile(src("50a1e431"), np.uint8), 1)
        self.bg = cv2.resize(im, (int(w * 1.16), int(h * 1.16)), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        r = np.random.default_rng(12); n = self.n = 7000
        u = r.random(n)
        self.u = u
        fillin = np.where(r.random(n) < .62, 1 - np.abs(r.normal(0, .035, n)), r.random(n) ** .5)
        self.home = heart_line(u) * fillin[:, None] + r.normal(0, .012, (n, 2))
        self.edge = fillin > .85
        # where each grain lies in the sand: along the trail that leads into the gorge
        depth = r.random(n) ** .7
        self.sand = np.stack([.52 + (r.normal(0, .17, n)) * (.25 + depth), .56 + depth * .46], -1)
        self.wait = r.random(n); self.sz = .5 + r.random(n) ** 4 * 1.9; self.ph = r.random(n) * 6.28; self.r1 = r.random(n)
        # the burst: hearts of sparks, one outside the other, and a free fountain of light
        m = self.m = 6500
        ring = r.integers(0, 4, m); d = heart_line(r.random(m)) * (1 + r.normal(0, .035, (m, 1)))
        free = r.random(m) < .34; a = r.random(m) * 6.28
        d[free] = np.stack([np.cos(a), np.sin(a)], -1)[free] * r.random((m, 1))[free] ** .5 * 1.5
        self.dir = d; self.v = np.where(free, 4.2, 1.5 + ring * 1.25) * (1 + r.normal(0, .03, m)); self.life = 1.5 + r.random(m) * 3.2; self.bs = .6 + r.random(m) ** 3 * 1.8; self.bph = r.random(m) * 6.28

    def splat(self, layer, x, y, a, s):
        h, w = layer.shape
        ok = (x > 2) & (x < w - 3) & (y > 2) & (y < h - 3) & (a > .01)
        x, y, a, s = x[ok], y[ok], a[ok], s[ok]
        ix, iy = x.astype(int), y.astype(int)
        fx, fy = x - ix, y - iy
        for dx in (0, 1):
            for dy in (0, 1):
                np.add.at(layer, (iy + dy, ix + dx), a * s * (fx if dx else 1 - fx) * (fy if dy else 1 - fy))

    def frame(self, t):
        w, h = self.w, self.h
        beat = self.burst
        after = t - beat
        # the camera goes slowly into the gorge; the ground trembles when the heart bursts
        z = 1.03 + .10 * (t / self.length)
        shake = 0 if self.grow or after < 0 else np.exp(-after * 2.2) * 5 * h / 720
        M = np.array([[z / 1.16 * 1.0, 0, 0], [0, z / 1.16, 0]], np.float32)
        M[0, 2] = w / 2 - self.bg.shape[1] / 2 * M[0, 0] + shake * np.sin(t * 41); M[1, 2] = h * .5 - self.bg.shape[0] * .5 * M[1, 1] + shake * np.cos(t * 37)
        x = cv2.warpAffine(self.bg, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        lay = np.zeros((h, w), np.float32)
        S = self.size * h; cx, cy = self.cx * w, self.cy * h
        breath = 1 + .025 * np.sin(max(0, after) * 2.1)
        home = np.stack([cx + self.home[:, 0] * S * breath, cy + self.home[:, 1] * S * breath], -1)
        twinkle = .55 + .45 * np.sin(t * (2 + self.r1 * 3) + self.ph)
        if self.grow:
            # from the lower point the light climbs on both sides
            order = np.abs(self.u - .5) * 2
            start = self.length * .92 * (1 - np.abs(order - 1)) * .93 + self.wait * .35
            k = smooth(0, 1.5, t - start)
        else:
            a, b = self.gather
            start = a + self.wait * (b - a) * .5
            k = smooth(0, (b - a) * .55, t - start)
        s0 = np.stack([self.sand[:, 0] * w, self.sand[:, 1] * h], -1)
        curl = np.sin(k * np.pi)[:, None] * np.stack([np.cos(self.ph + k * 5), np.sin(self.ph + k * 5) * .6], -1) * h * .13
        p = s0 + (home - s0) * k[:, None] + curl
        rise = smooth(0, .4, t - start)
        if self.grow: full = smooth(0, self.length, t)
        else: full = smooth(self.gather[1] - .7, beat, t)
        self.splat(lay, p[:, 0], p[:, 1], rise * twinkle * np.where(k > .98, np.where(self.edge, 1.5, .55), .8), self.sz * (h / 720) ** 2)
        power = full * .7
        if not self.grow and after > 0:
            flash = np.exp(-after * 1.5); power += 1.8 * flash + .5 * smooth(0, 1.5, after)
            # sparks fly as hearts, slow down in the air, and fall; each one leaves a short trail
            # (three times, one after another, each time wider)
            for shot, (late, reach) in enumerate(((0, 1), (1.3, 1.25), (2.7, 1.5))):
              power += .8 * np.exp(-max(0, after - late) * 2) * (after > late) * (shot > 0)
              some = np.roll(np.arange(self.m), shot * 1700)[: self.m if shot == 0 else self.m * 3 // 4]
              for back, dim in ((0, 1), (.035, .6), (.07, .35), (.11, .2)):
                ta = after - late - back
                if ta <= 0: continue
                go = (1 - np.exp(-ta * 1.7)) / 1.7
                bx = cx + self.dir[some, 0] * self.v[:len(some)] * go * S * 1.5 * reach; by = cy + self.dir[some, 1] * self.v[:len(some)] * go * S * 1.5 * reach + ta ** 2 * h * .018
                self.splat(lay, bx, by, np.clip(1 - ta / self.life[some], 0, 1) ** 1.3 * (.6 + .4 * np.sin(ta * 9 + self.bph[some])) * dim * 3.2, self.bs[some] * (h / 720) ** 2)
        # the heart itself, a body of light
        body = np.zeros((h, w), np.float32)
        if power > .02:
            if self.grow:
                q = heart_line(np.linspace(0, 1, 400)); seen = np.abs(np.abs(np.linspace(0, 1, 400) - .5) * 2)
                on = seen < (t / self.length) * 1.12
                pts = np.stack([cx + q[:, 0] * S, cy + q[:, 1] * S], -1)
                for i in range(399):
                    if on[i] and on[i + 1]: cv2.line(body, tuple((pts[i] * 8).astype(int)), tuple((pts[i + 1] * 8).astype(int)), .9, max(1, int(h / 300)), cv2.LINE_AA, 3)
                inner = smooth(.8, 1, t / self.length)
            else: inner = 1; pts = np.stack([cx + heart_line(np.linspace(0, 1, 300))[:, 0] * S * breath, cy + heart_line(np.linspace(0, 1, 300))[:, 1] * S * breath], -1); cv2.polylines(body, [(pts * 8).astype(np.int32)], True, 1.0, max(2, int(h / 200)), cv2.LINE_AA, 3)
            gy, gx = np.mgrid[0:h, 0:w].astype(np.float32); core = .16 + .75 * np.exp(-(((gx - cx) ** 2 + (gy - cy + S * .15) ** 2) / (S * .62) ** 2))
            solid = np.zeros((h, w), np.float32); cv2.fillPoly(solid, [(pts * 8).astype(np.int32)], 1.0, cv2.LINE_AA, 3)
            body = (body * 1.2 + blur(solid, S * .06) * core * inner) * min(power, 1.5)
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        dx, dy = xx - cx, yy - cy; dist = np.sqrt(dx * dx + dy * dy) / S
        ang = np.arctan2(dy, dx)
        rays = (np.clip(np.sin(ang * 9 + t * .22), 0, 1) ** 3 * .6 + np.clip(np.sin(ang * 14 - t * .16 + 1), 0, 1) ** 4 * .5) * np.exp(-dist * .42) * smooth(.5, 1.5, dist)
        lamp = np.exp(-(dist / 3.6) ** 2)
        ground = smooth(.5 * h, 1.0 * h, yy) * np.exp(-(dx / (w * .36)) ** 2)
        # daylight stays; only the sky behind the heart is deeper, so the light can be seen on it
        grey = x.mean(2, keepdims=True); x = np.clip(grey + (x - grey) * 1.15, 0, 1)
        x *= 1 - (.46 * np.exp(-(dist / 2.4) ** 2) + .05)[..., None] * np.array([1.12, 1.0, .82], np.float32)
        x = x * (1 + (ground * min(power, 1.6) * .42)[..., None] * np.array([.6, .9, 1.1], np.float32))
        grains = lay * 1.3 + blur(lay, 1.2 * h / 720) * 1.5 + glow(lay, 10 * h / 720) * .8 + glow(lay, 42 * h / 720) * .5
        if not self.grow: grains *= 1 + 1.6 * (1 - full)
        gold = grains + body * .75 + blur(body, 4 * h / 720) * .55 + glow(body, 22 * h / 720) * .9 + glow(body, 60 * h / 720) * 1.5 + rays * power * .62 + lamp * power * .16
        hot = np.clip(lay - .5, 0, 3) * .7 + body ** 2 * .3
        if not self.grow and after > 0:
            r = after * 2.4  # a wave of light runs over the sand
            gd = np.sqrt((dx / (h * .75)) ** 2 + ((yy - h * .80) / (h * .2)) ** 2)
            gold = gold + np.exp(-((gd - r) / .16) ** 2) * np.exp(-after * 1.0) * 1.3 * smooth(.52 * h, .64 * h, yy) + np.exp(-after * 2.4) * .75 * np.exp(-(dist / 5) ** 2)
        # light is laid over light as on film: gold first, white only in the very heart of it
        x = 1 - (1 - np.clip(x, 0, 1)) * np.exp(-(gold[..., None] * COLD + hot[..., None] * HOT))
        return np.clip(x * 255, 0, 255).astype(np.uint8)

HEARTS = {
    "heart": dict(cx=.5, cy=.205, size=.15, length=10),
    "heart-grow": dict(cx=.5, cy=.30, size=.235, length=12, grow=True, burst=99),
    "heart-open": dict(cx=.5, cy=.42, size=.27, gather=(-1.2, 1.3), burst=1.6, length=7.5),
}

def make(name):
    if name == "treasure":
        out = writer(name, "setpts=1.7*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1,")
        for i, (t, f) in enumerate(treasure_frames()):
            if i == 0: save(f"{OUT}/{name}.webp", f)
            if i == 30: save("img/rooms/room-09.webp", cv2.resize(f, (1920, 1080), interpolation=cv2.INTER_LANCZOS4))
            out.stdin.write(f.tobytes())
    else:
        heart = Heart(**HEARTS[name]); out = writer(name)
        for i in range(int(heart.length * FPS)):
            f = heart.frame(i / FPS)
            if i == 0: save(f"{OUT}/{name}.webp", f)
            out.stdin.write(f.tobytes())
        if name == "heart-open": save("img/rooms/room-12.webp", Heart(**{**HEARTS[name], "w": 1920, "h": 1080}).frame(5.2))
    out.stdin.close(); out.wait()
    print(name, os.path.getsize(f"{OUT}/{name}.mp4") // 1024, "KB", flush=True)

if __name__ == "__main__":
    if sys.argv[1:2] == ["--look"]:
        name, at, path = sys.argv[2], float(sys.argv[3]), sys.argv[4]
        f = next(treasure_frames(at))[1] if name == "treasure" else Heart(**HEARTS[name]).frame(at)
        cv2.imwrite(path, f)
    else:
        for n in sys.argv[1:] or ["treasure", *HEARTS]: make(n)
