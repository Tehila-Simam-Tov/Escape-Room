"""The films of entering a room (img/films/enter-01..12.mp4), made here frame by frame.
In every room a gate of its own opens, the camera flies through it and glides into the room itself. The room is the room's
own film, given depth, so what is near really passes by faster than what is far; and the last picture of the entrance is
exactly the picture from which the room's film goes on (START below = `from` in src/world/entrances.js).

    python scripts/make-entrances.py [room ...]                 needs: pip install imageio-ffmpeg opencv-python numpy onnxruntime
    python scripts/make-entrances.py --look room second out.jpg   (one picture, to look at)
The depth comes from the open model Depth Anything V2 small (onnx-community/depth-anything-v2-small, onnx/model.onnx);
give its place in DEPTH_MODEL.
"""
import glob, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, imageio_ffmpeg
import numpy as np

FF = imageio_ffmpeg.get_ffmpeg_exe()
MODEL = os.environ.get("DEPTH_MODEL", "scripts/.models/depth-anything-v2-small.onnx")
OUT = "img/films"
W, H, FPS = 1280, 720, 24
LENGTH = 5.4
N = int(LENGTH * FPS)
PASS = 3.0                      # the moment the camera goes through the gate
U, EX, EY = 220, 5.2, 3.0       # the wall of the gate: pixels in a unit, half its width and height in units
TW, TH = int(EX * 2 * U), int(EY * 2 * U)
CX, CY = W / 2, H / 2
# the room's film, and the second of it at which the entrance hands over
FILM = {1: "room-01", 2: "world-02", 3: "room-03", 4: "room-04", 5: "room-05", 6: "world-06", 7: "room-07", 8: "room-08", 9: "treasure", 10: "world-10", 11: "room-11", 12: "heart"}
START = {1: 2.6, 2: 1.8, 3: 2.6, 4: 2.4, 5: 2.0, 6: 2.0, 7: 2.4, 8: 2.8, 9: 2.8, 10: 2.8, 11: 2.4, 12: 3.2}
#        hole       half w, half h   wall     trim    what opens
GATE = {
    1: ("round",   1.15, 1.15, "wood",  "brass", "lens"),    # through the magnifying glass
    2: ("rect",    1.0,  1.2,  "wood",  "brass", "leather"), # the cover of the diary opens
    3: ("rect",    1.25, 1.15, "stone", "brass", "slide"),   # two boards slide apart
    4: ("gear",    1.2,  1.2,  "stone", "brass", "iris"),    # a wheel of the mechanism turns open
    5: ("round",   .8,   .8,   "wood",  "brass", "horn"),    # into the horn of the gramophone
    6: ("arch",    1.05, 1.3,  "stone", "stone", "doors"),   # the carved doors of the library
    7: ("rect",    1.35, 1.1,  "wood",  "brass", "drawers"), # the drawers of the archive move aside
    8: ("rect",    1.5,  1.05, "stone", "brass", "tiles"),   # the tiles of the board turn over, one after another
    9: ("arch",    1.2,  1.3,  "stone", "stone", "slabs"),   # two slabs of rock, and gold behind them
    10: ("rect",   1.35, 1.05, "stone", "frame", "doors"),   # through a gilded frame
    11: ("key",    .55,  1.0,  "lock",  "none",  "none"),    # through the keyhole of the padlock
    12: ("heart",  1.2,  1.1,  "rose",  "brass", "halves"),  # a gate in the shape of a heart
}
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); t = t * t * (3 - 2 * t)
    return float(t) if np.ndim(t) == 0 else t.astype(np.float32)  # plain numbers keep the pictures in float32
blur = lambda im, s: cv2.GaussianBlur(im, (0, 0), s)
src = lambda key: sorted(glob.glob(f"videos/*{key}*"), key=len)[0]
read = lambda path: cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR)

# ------------------------------------------------------------------ what the gates are made of
def tiled(im, w, h, scale=1.0):
    im = cv2.resize(im, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    a = np.hstack([im, im[:, ::-1]]); a = np.vstack([a, a[::-1]])
    return np.tile(a, (h // a.shape[0] + 1, w // a.shape[1] + 1, 1))[:h, :w].astype(np.float32) / 255
def even(im, s=90):  # the same light everywhere
    low = blur(im, s)
    return im / np.maximum(low, .03) * low.mean((0, 1))
def crop(key, l, t, r, b):
    im = read(src(key)); h, w = im.shape[:2]
    return im[int(h * t):int(h * b), int(w * l):int(w * r)]
def level(im, to): return np.clip(im * (to / im.mean()), 0, 1.6)
def planks():  # old boards side by side, each cut from another place in the wood of the chest
    r = np.random.default_rng(4); wood = np.rot90(crop("c44939c7", .36, .74, .49, .97)).copy()
    wood = even(wood.astype(np.float32) / 255, 60)
    out = np.zeros((TH, TW, 3), np.float32); x = 0
    while x < TW:
        w = int(r.uniform(.42, .68) * U); y = -int(r.uniform(0, 500))
        while y < TH:
            k = r.uniform(1.25, 1.6); h = int(wood.shape[0] * k) - 4
            cut = int(r.integers(0, max(1, wood.shape[1] - int(w / k) - 2)))
            b = cv2.resize(wood[:, cut:cut + int(w / k) + 1], (w, h), interpolation=cv2.INTER_CUBIC)[::r.choice([-1, 1]), ::r.choice([-1, 1])] * r.uniform(.8, 1.15)
            e = np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]).astype(np.float32)
            b = b * smooth(0, 7, e)[..., None] * (1 + .5 * np.exp(-((np.arange(w) - 9) / 3.) ** 2))[None, :, None]
            y0, y1, x1 = max(0, y), min(TH, y + h), min(TW, x + w)
            if y1 > y0: out[y0:y1, x:x1] = b[y0 - y:y1 - y, :x1 - x]
            y += h
        x += w
    return out
def ashlar():  # a wall of hewn stones, each cut from another place in the rock
    r = np.random.default_rng(6); rock = even(crop("beb88354", .47, .02, .68, .165).astype(np.float32) / 255, 80) * np.float32([.78, 1, 1.2])
    out = np.zeros((TH, TW, 3), np.float32); h = np.zeros((TH, TW), np.float32); y = -40
    while y < TH:
        rh = int(r.uniform(.62, .95) * U); x = -int(r.uniform(0, 200))
        while x < TW:
            w = int(r.uniform(.9, 1.8) * U);
            k = max(1.1, w / (rock.shape[1] - 4), rh / (rock.shape[0] - 4)); cw, ch = int(w / k), int(rh / k)
            cx, cy = r.integers(0, rock.shape[1] - cw + 1), r.integers(0, rock.shape[0] - ch + 1)
            b = cv2.resize(rock[cy:cy + ch, cx:cx + cw], (w, rh), interpolation=cv2.INTER_CUBIC)[::r.choice([-1, 1]), ::r.choice([-1, 1])] * r.uniform(.82, 1.12)
            yy, xx = np.mgrid[0:rh, 0:w].astype(np.float32); c = 26
            q = np.hypot(np.maximum(abs(xx - w / 2) - w / 2 + c + 5, 0), np.maximum(abs(yy - rh / 2) - rh / 2 + c + 5, 0))
            top = smooth(c, c - 13, q)
            y0, y1, x0, x1 = max(0, y), min(TH, y + rh), max(0, x), min(TW, x + w)
            if y1 > y0 and x1 > x0:
                out[y0:y1, x0:x1] = b[y0 - y:y1 - y, x0 - x:x1 - x]; h[y0:y1, x0:x1] = top[y0 - y:y1 - y, x0 - x:x1 - x]
            x += w
        y += rh
    rough = blur(r.normal(0, 1, (TH, TW)).astype(np.float32), 7) * 2.2
    return out * relief(blur(h, 2.5) + rough * .35, 6)[..., None] * (.35 + .65 * h)[..., None]
def material(kind):
    if kind == "wood": return level(planks(), .34)
    if kind == "stone": return level(ashlar(), .42)
    if kind == "rock": return level(even(tiled(crop("beb88354", .47, .02, .68, .165), TW, TH, 1.6)) * np.float32([.78, 1, 1.2]), .42)
    if kind == "leather": return level(even(tiled(read("img/log/leather.webp"), TW, TH, 1)), .27)
    grain = np.random.default_rng(3).normal(0, 1, (TH, TW)).astype(np.float32)
    grain = blur(grain, 1.2) * .05 + blur(grain, 14) * .9
    base = {"brass": (.33, .53, .72), "rose": (.48, .47, .86)}[kind]
    return np.clip(np.array(base, np.float32) * (1 + grain)[..., None], 0, 1.5)

gx, gy = np.meshgrid((np.arange(TW) + .5) / U - EX, (np.arange(TH) + .5) / U - EY)
gx, gy = gx.astype(np.float32), gy.astype(np.float32)
def hole(kind, hw, hh):
    a = np.arctan2(gy, gx); r = np.hypot(gx, gy)
    if kind == "round": m = r < hw
    elif kind == "gear": m = r < hw * (1 + .055 * np.clip(np.sin(a * 16) * 3, -1, 1))
    elif kind == "rect": m = (abs(gx) < hw) & (abs(gy) < hh)
    elif kind == "arch": m = (abs(gx) < hw) & (gy < hh) & ((gy > -hh + hw) | (np.hypot(gx, gy + hh - hw) < hw))
    elif kind == "heart":
        x, y = gx / hw * 1.15, -gy / hh * 1.12 + .16
        m = (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0
    return m
def relief(height, strength=1.0):  # light from the upper left on a raised shape
    dx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3) * strength; dy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3) * strength
    n = 1 / np.sqrt(dx * dx + dy * dy + 1)
    lit = (dx * .55 + dy * .65 + .75) * n
    return np.clip(.35 + lit * .85, .2, 1.9) + np.clip(lit - .92, 0, 1) ** 2 * 6

def build(room):
    kind, hw, hh, wall, trim, leaf = GATE[room]
    SPIN.clear()
    if wall == "lock":  # the photograph of the padlock itself, its keyhole in the middle of the picture
        im = read("img/key/lock-body.webp").astype(np.float32) / 255
        mask = read("img/key/lock-mask.webp")
        key = ((mask[..., 0] > 120) & (mask[..., 1] < 120)).astype(np.uint8)
        count, lab, stat, mid = cv2.connectedComponentsWithStats(cv2.morphologyEx(key, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))
        k = 1 + int(np.argmax(stat[1:, 4])); key = (lab == k).astype(np.uint8)
        s = hh * 2 * U / stat[k, 3]
        M = np.float32([[s, 0, TW / 2 - mid[k, 0] * s], [0, s, TH / 2 - mid[k, 1] * s]])
        tex = cv2.warpAffine(np.clip(im ** .62 * 1.12, 0, 1.4), M, (TW, TH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        m = blur(cv2.warpAffine(key * 255, M, (TW, TH), flags=cv2.INTER_LINEAR).astype(np.float32) / 255, 5) > .5
        jamb = material("brass")
    else:
        m = hole(kind, hw, hh)
        tex = material(wall)
        if wall == "rose":  # a quilt of raised diamonds
            u, v = (gx + gy) * 1.6, (gx - gy) * 1.6
            e = np.minimum(abs(np.mod(u, 1) - .5), abs(np.mod(v, 1) - .5))
            knot = np.hypot(np.mod(u + .5, 1) - .5, np.mod(v + .5, 1) - .5)
            tex = tex * relief(blur(smooth(0, .3, .5 - np.maximum(abs(np.mod(u, 1) - .5), abs(np.mod(v, 1) - .5))) * 3.2, 5), 2)[..., None]
        s = cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) / U
        jamb = material("rock" if trim == "stone" else "brass")
        wide = .42 if trim == "frame" else .3
        a = np.arctan2(gy, gx)
        q = s / wide
        h = np.clip(np.sin(np.clip(q / .22, 0, 1) * np.pi / 2) * .5 + smooth(.22, .34, q) * -.22 + smooth(.62, .74, q) * .25 - smooth(.86, 1, q) * .5, 0, 1)
        band = smooth(.3, .38, q) * (1 - smooth(.58, .66, q))
        along = (gx + gy) * 9 if kind in ("rect", "arch") else a * 14
        cut = np.sin(along * 2) * np.sin(q * 22 + along) if trim != "stone" else np.sin(along * 1.1) ** 8 * 2
        h = h + band * cut * (.16 if trim != "stone" else -.1)
        lit = relief(blur(h.astype(np.float32), 1.2), 13)
        ring = smooth(1.0, .97, q)[..., None]
        shade = (1 - .55 * np.exp(-np.clip(s - wide, 0, 9) * 6) * (s > wide))[..., None]  # the shadow of the trim on the wall
        body = (material("rock") * 1.15 if trim == "stone" else jamb) * lit[..., None]
        tex = tex * shade * (1 - ring) + body * ring
        if trim == "brass":  # bolts around it
            n = 20
            for i in range(n):
                t = i / n * 2 * np.pi + .08
                d = np.array([np.cos(t), np.sin(t)]); R = np.linspace(.2, 4, 800)
                xs, ys = ((d[0] * R + EX) * U).astype(int), ((d[1] * R + EY) * U).astype(int)
                ok = (xs > 0) & (xs < TW) & (ys > 0) & (ys < TH)
                at = np.argmax(s[ys[ok], xs[ok]] > wide * .5)
                x0, y0 = xs[ok][at], ys[ok][at]; b = 13
                if y0 < b or y0 >= TH - b: continue
                yy, xx = np.mgrid[-b:b, -b:b] / b; rr = xx * xx + yy * yy
                ball = np.clip(.75 - xx * .5 - yy * .6, .2, 1.5) + np.clip(1 - ((xx + .35) ** 2 + (yy + .35) ** 2) * 6, 0, 1)
                al = smooth(1, .8, rr)[..., None]
                tex[y0 - b:y0 + b, x0 - b:x0 + b] = tex[y0 - b:y0 + b, x0 - b:x0 + b] * (1 - al) + np.float32([.33, .62, .9]) * ball[..., None] * al
    # the lamp of the investigators: warm light around the gate
    lamp = (.62 + .75 * np.exp(-(gx ** 2 / 7 + gy ** 2 / 4)))[..., None]
    alpha = blur((~m).astype(np.float32), 1)
    if leaf == "horn":  # the petals of the horn
        jamb = jamb * (.55 + .75 * abs(np.cos(np.arctan2(gy, gx) * 6)) ** .6)[..., None]
    if room == 11: lamp = lamp * 0 + .9
    pack = lambda t, a: (np.dstack([np.clip(t / 1.6, 0, 1), a]) * 255).astype(np.uint8)
    front, side = pack(tex * lamp, alpha), pack(jamb * lamp * .7, alpha)
    if kind == "gear":  # only the wheel turns, not the wall
        rr = np.hypot(gx, gy)
        wheel = smooth(hw + .37, hw + .355, rr); still = smooth(hw + .33, hw + .345, rr)
        front = (pack(tex * lamp, alpha * wheel), pack(tex * lamp, still))
    return front, side, m, leaves(room, leaf, m, hw, hh, lamp)

def raised(base, mask_h, strength=9): return base * relief(blur(mask_h.astype(np.float32), 1.3), strength)[..., None]
def leaves(room, leaf, m, hw, hh, lamp):
    if leaf in ("lens", "horn", "none"): return None
    if leaf in ("doors",):
        d = crop("1fba8de9", .262, .33, .356, .66)  # the carved door in the photograph (its right half is hidden: the left one is mirrored)
        half = d[:, :d.shape[1]].astype(np.float32) / 255
        t = np.zeros((TH, TW, 3), np.float32)
        x0, y0, y1, xm = int((EX - hw) * U), int((EY - hh) * U), int((EY + hh) * U), TW // 2
        one = cv2.resize(level(half, .3), (xm - x0, y1 - y0), interpolation=cv2.INTER_CUBIC)
        t[y0:y1, x0:xm] = one; t[y0:y1, xm:xm + one.shape[1]] = one[:, ::-1]
    else:
        base = material({"leather": "leather", "slide": "wood", "drawers": "wood", "slabs": "rock", "iris": "brass", "tiles": "brass", "halves": "rose"}[leaf])
        h = np.zeros((TH, TW), np.float32)
        inside = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5) / U
        seam = abs(gx)
        near = np.minimum(inside, seam)
        if leaf in ("leather", "slide", "halves"):
            gold = ((near > .09) & (near < .115)) | ((near > .14) & (near < .15))
            h = np.minimum(near, .08) * 10 + gold * .5
            t = base * (1.35 if leaf != "halves" else 1.05)
            t[gold] = np.float32([.35, .68, .98])
            r = np.hypot(abs(gx) - hw * .5, gy)
            orn = (abs(r - .26) < .018) | (abs(r - .2) < .008) | ((r < .17) & (np.sin(np.arctan2(gy, abs(gx) - hw * .5) * 8) * .09 + .08 > r))
            t[orn & m] = np.float32([.35, .68, .98]); h = h + orn * .5
            t = raised(t, h)
        elif leaf == "drawers":
            cw, ch = hw / 2, hh * 2 / 5
            fx, fy = np.mod(gx + hw, cw), np.mod(gy + hh, ch)
            e = np.minimum(np.minimum(fx, cw - fx), np.minimum(fy, ch - fy))
            h = smooth(.02, .05, e) - smooth(.09, .11, e) * .35
            plate = (abs(fx - cw / 2) < .15) & (abs(fy - ch * .42) < .055)
            knob = np.hypot(fx - cw / 2, fy - ch * .72)
            t = base * 1.5; t[plate] = np.float32([.42, .7, .95]); t[knob < .045] = np.float32([.4, .75, 1.1])
            h = h + plate * .4 + np.sqrt(np.clip(1 - (knob / .045) ** 2, 0, 1)) * .8
            t = raised(t, h, 8) * smooth(0, .03, e)[..., None]
        elif leaf == "slabs":
            crack = blur(np.random.default_rng(9).normal(0, 1, (TH, TW)).astype(np.float32), 9) * 12
            h = crack * .25 + np.minimum(seam, .07) * 8
            t = raised(base * 1.1, h, 5)
        elif leaf == "iris":
            r = np.hypot(gx, gy); a = np.arctan2(gy, gx)
            sect = np.mod(a, np.pi / 4) * r
            e = np.minimum(sect, r * np.pi / 4 - sect)
            h = np.minimum(e, .06) * 12 + np.clip(np.sin(r * 34), -.3, .3) * .3
            t = raised(base, h, 7)
        elif leaf == "tiles":
            c = .3; fx, fy = np.mod(gx + hw, c), np.mod(gy + hh, c)
            e = np.minimum(np.minimum(fx, c - fx), np.minimum(fy, c - fy))
            h = np.minimum(e, .035) * 22 + ((e > .06) & (e < .068)) * .4
            t = raised(base, h, 7) * smooth(0, .012, e)[..., None]
    return np.dstack([np.clip(t * lamp, 0, 1.5), m.astype(np.float32)]).astype(np.float32)

# ------------------------------------------------------------------ the room, with depth
def load_room(room):
    c = cv2.VideoCapture(f"{OUT}/{FILM[room]}.mp4")
    frames = []
    for _ in range(int(START[room] * FPS) + 2):
        ok, f = c.read()
        if not ok: break
        frames.append(f)
    import onnxruntime as ort
    opt = ort.SessionOptions(); opt.intra_op_num_threads = 2
    net = ort.InferenceSession(MODEL, opt, providers=["CPUExecutionProvider"])
    step, maps = 12, []
    for i in list(range(0, len(frames), step)) + [len(frames) - 1]:
        x = cv2.resize(frames[i], (518, 294))[..., ::-1].astype(np.float32) / 255
        x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
        d = net.run(None, {"pixel_values": x})[0].squeeze()
        maps.append(cv2.resize(d, (W // 4, H // 4)))
    lo, hi = np.percentile(maps, 2), np.percentile(maps, 98)
    out = []
    for d in maps:
        d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)
        d = blur(cv2.dilate(d, np.ones((7, 7), np.uint8)), 3)     # what is near keeps its edge
        out.append(1 / (1 / 9 + d * (1 / 1.7 - 1 / 9)))           # from 1.7 (near) to 9 (far)
    return frames, out, step

QX, QY = np.meshgrid(np.arange(W // 4, dtype=np.float32) * 4 + 1.5, np.arange(H // 4, dtype=np.float32) * 4 + 1.5)
def room_view(frames, depth, step, at, back, sx, sy, roll):
    i = min(at, len(frames) - 1.001); a = int(i); k = i - a
    im = frames[a] if k < .02 else cv2.addWeighted(frames[a], 1 - k, frames[a + 1], k, 0)
    j = min(i / step, len(depth) - 1.001); b = int(j); Z = depth[b] * (1 - (j - b)) + depth[b + 1] * (j - b)
    c, s = float(np.cos(roll)), float(np.sin(roll))
    vx, vy = (QX - CX) * c - (QY - CY) * s, (QX - CX) * s + (QY - CY) * c
    px, py = vx.copy(), vy.copy()
    keep = 1 / (1 + back * .2)  # a slightly longer lens far away, so the picture reaches the edges
    if back > 1e-4 or abs(sx) + abs(sy) > 1e-4:
        for _ in range(9):
            z = cv2.remap(Z, (px + CX) / 4, (py + CY) / 4, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            f = (z + back) / z * keep
            px = px * .35 + .65 * (vx * f + sx * 360 / z); py = py * .35 + .65 * (vy * f + sy * 360 / z)
    mx, my = cv2.resize(px + CX, (W, H), interpolation=cv2.INTER_LINEAR), cv2.resize(py + CY, (W, H), interpolation=cv2.INTER_LINEAR)
    if back <= 1e-4 and abs(roll) < 1e-5: return im.astype(np.float32) / 255
    return cv2.remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101).astype(np.float32) / 255

# ------------------------------------------------------------------ the camera
def camera(t):
    """How far the gate is, how far behind its place in the room the camera is, and the small sway of a hand."""
    if t < PASS:
        k = t / PASS
        dist = 2.75 - .55 * k - 2.2 * k ** 3.4
    else: dist = -(t - PASS) * 2.7
    e = np.clip((t - 1.0) / (LENGTH - 1 / FPS - 1.0), 0, 1)
    back = 1.7 * (1 - e) ** 2.1
    rest = (1 - smooth(3.4, LENGTH - .05, t))
    return tuple(float(v) for v in (dist, back, np.sin(t * 1.3) * .07 * rest, np.cos(t * 1.7) * .035 * rest, np.sin(t * 1.1 + .4) * .016 * rest))

def over(dst, layer, light=1.0, seen=None):
    a = layer[..., 3:].astype(np.float32) / 255
    dst *= 1 - a; dst += layer[..., :3].astype(np.float32) * (light * 1.6 / 255) * a
    if seen is not None: seen *= 1 - a
def place(tex, dist, sx, sy, roll, ang=0):
    s = 360 / dist / U
    c, n = np.cos(-roll + ang) * s, np.sin(-roll + ang) * s
    ox, oy = CX - sx * 360 / dist, CY - sy * 360 / dist
    M = np.float32([[c, -n, ox - c * TW / 2 + n * TH / 2], [n, c, oy - n * TW / 2 - c * TH / 2]])
    return cv2.warpAffine(tex, M, (W, H), flags=cv2.INTER_LINEAR if s > .5 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
def premul(t): t = t.copy(); t[..., :3] *= t[..., 3:]; return t
def over_pre(dst, layer):
    dst *= 1 - layer[..., 3:]; dst += layer[..., :3]
def quad(dst, tex, box, pts, dist, sx, sy, light=1.0):
    """A flat piece of the texture (box, in units) set at four points of space."""
    pts = np.float32(pts)
    z = pts[:, 2] + dist
    if z.min() < .12: return
    to = np.float32([[CX + (p[0] - sx) * 360 / q, CY + (p[1] - sy) * 360 / q] for p, q in zip(pts, z)])
    l, t, r, b = box
    x0, y0, x1, y1 = int((l + EX) * U), int((t + EY) * U), int((r + EX) * U), int((b + EY) * U)
    L, T, R, B = max(0, int(to[:, 0].min()) - 1), max(0, int(to[:, 1].min()) - 1), min(W, int(to[:, 0].max()) + 2), min(H, int(to[:, 1].max()) + 2)
    if R - L < 2 or B - T < 2 or abs(cv2.contourArea(to)) < 30: return
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [x1 - x0, 0], [x1 - x0, y1 - y0], [0, y1 - y0]]), to - np.float32([L, T]))
    im = cv2.warpPerspective(tex[y0:y1, x0:x1], M, (R - L, B - T), flags=cv2.INTER_LINEAR)
    part = dst[T:B, L:R]
    part *= 1 - im[..., 3:]; part += im[..., :3] * light

def open_leaves(dst, room, tex, t, dist, sx, sy, hw, hh):
    leaf = GATE[room][5]
    d = dist + .32
    go = smooth(.75, 2.5, t)
    if leaf in ("doors", "leather", "halves"):
        a = go * 1.83
        for side in (-1, 1):
            free = side * (hw - hw * np.cos(a)); z = hw * np.sin(a)
            hinge = side * hw
            box = (-hw, -hh, 0, hh) if side < 0 else (0, -hh, hw, hh)
            L, R = (hinge, free) if side < 0 else (free, hinge)
            zl, zr = (0, z) if side < 0 else (z, 0)
            quad(dst, tex, box, [[L, -hh, zl], [R, -hh, zr], [R, hh, zr], [L, hh, zl]], d, sx, sy, 1 + .35 * float(np.sin(min(a, 1.5))))
    elif leaf in ("slide", "slabs"):
        shake = np.sin(t * 60) * .006 * smooth(.4, .7, t) * (1 - go)
        for side in (-1, 1):
            o = side * hw * 1.05 * go + shake
            box = (-hw, -hh, 0, hh) if side < 0 else (0, -hh, hw, hh)
            quad(dst, tex, box, [[box[0] + o, -hh, 0], [box[2] + o, -hh, 0], [box[2] + o, hh, 0], [box[0] + o, hh, 0]], d, sx, sy)
    elif leaf == "drawers":
        ch = hh * 2 / 5
        for r in range(5):
            g = smooth(.6 + r * .16, 2.1 + r * .12, t); side = -1 if r % 2 else 1
            y0, y1 = -hh + r * ch, -hh + (r + 1) * ch; o = side * hw * 2.05 * g; z = -.12 * np.sin(np.pi * min(1, g * 2.5))
            quad(dst, tex, (-hw, y0, hw, y1), [[-hw + o, y0, z], [hw + o, y0, z], [hw + o, y1, z], [-hw + o, y1, z]], d, sx, sy)
    elif leaf == "tiles":
        c = .3; nx, ny = round(hw * 2 / c), round(hh * 2 / c)
        order = np.random.default_rng(5).random((ny, nx))
        for j in range(ny):
            for i in range(nx):
                x, y = -hw + (i + .5) * c, -hh + (j + .5) * c
                g = np.clip((t - .55 - order[j, i] * 1.15 - np.hypot(x, y) * .18) / .75, 0, 1)
                if g >= 1: continue
                a = g * g * 2.6; k = c / 2 * (1 - .5 * smooth(.5, 1, g)); u, z = k * np.cos(a), k * np.sin(a)
                far = g * g * 1.3
                quad(dst, tex, (x - c / 2, y - c / 2, x + c / 2, y + c / 2), [[x - u, y - k, z + far], [x + u, y - k, -z + far], [x + u, y + k, -z + far], [x - u, y + k, z + far]], d, sx, sy, 1 + 1.2 * float(np.sin(a)) ** 2)
    elif leaf == "iris":
        r = np.hypot(gx, gy); th = np.mod(np.arctan2(gy, gx), 2 * np.pi)
        for i in range(8):
            mid = (i + .5) * np.pi / 4; o = go * hw * 1.15; turn = go * .9
            s = 360 / d / U; c, n = np.cos(turn) * s, np.sin(turn) * s
            ox, oy = CX + (np.cos(mid + turn * 1.4) * o - sx) * 360 / d, CY + (np.sin(mid + turn * 1.4) * o - sy) * 360 / d
            if i not in BLADES:
                p = tex.copy(); p[..., 3] *= ((th >= i * np.pi / 4) & (th < (i + 1) * np.pi / 4)); BLADES[i] = premul(p)
            M = np.float32([[c, -n, ox - c * TW / 2 + n * TH / 2], [n, c, oy - n * TW / 2 - c * TH / 2]])
            over_pre(dst, cv2.warpAffine(BLADES[i], M, (W, H), flags=cv2.INTER_LINEAR))
BLADES, SPIN = {}, {}

# grains of dust in the air, in real space: they pass the camera on the way in
rng = np.random.default_rng(12)
DUST = np.c_[rng.uniform(-3, 3, 420), rng.uniform(-1.8, 1.8, 420), rng.uniform(.2, 7, 420), rng.uniform(.4, 1, 420)]
COLOR = {12: (.72, .62, 1.0)}
def dust(dst, t, speed_z, tone):
    lay = np.zeros((H // 2, W // 2), np.float32)
    gone = 2.75 - camera(min(t, PASS))[0] if t < PASS else 2.75 + 3.2 * (1 - np.exp(-(t - PASS) * .9))
    fade = 1 - smooth(LENGTH - .7, LENGTH - .05, t)
    for x, y, z, b in DUST:
        q = z - gone
        if q < .15: continue
        x += np.sin(t * .8 + z * 9) * .05; y += np.cos(t * .6 + z * 7) * .05
        p0 = (int((CX + x * 360 / q) * 8), int((CY + y * 360 / q) * 8))
        q2 = q + speed_z
        p1 = (int((CX + x * 360 / q2) * 8), int((CY + y * 360 / q2) * 8))
        if not (0 < p0[0] < W * 16 and abs(p0[1]) < H * 16): continue
        cv2.line(lay, (p0[0] // 1, p0[1] // 1), p1, float(b * min(1, .9 / q + .15)), max(1, int(1.6 / q)), cv2.LINE_AA, 4)
    lay = cv2.resize(blur(lay, .9) + blur(lay, 4) * 1.6, (W, H))
    dst += lay[..., None] * np.float32(tone) * .75 * fade

def shine(im, t, cx, cy, amount):
    """Light that streams out of the opening towards the viewer."""
    if amount <= .01: return 0
    s = cv2.resize(im, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    s = np.clip(s - .42, 0, 1) * 1.7
    for k in (1.09, 1.18, 1.36):  # drawn out from the middle, again and again
        acc = s.copy()
        for i in (1, 2):
            z = k ** (i / 2)
            acc += cv2.warpAffine(s, np.float32([[z, 0, cx / 4 * (1 - z)], [0, z, cy / 4 * (1 - z)]]), (W // 4, H // 4))
        s = acc / 2.75
    return cv2.resize(blur(s, 2), (W, H)) * amount

def picture(room, t, made):
    front, side, m, leaf, frames, depth, step = made
    kind, hw, hh, *_ , how = GATE[room]
    dist, back, sx, sy, roll = camera(t)
    u = float(np.clip((t - .9) / (LENGTH - 1 / FPS - .9), 0, 1))
    want = START[room] * FPS
    im = room_view(frames, depth, step, want * (.45 * u + .55 * u * u), back, sx, sy, roll)
    ox, oy = CX - sx * 360 / max(dist, .3), CY - sy * 360 / max(dist, .3)
    wait = 1 - smooth(1.0, 3.2, t)
    tone = np.float32(COLOR.get(room, (.5, .8, 1.0)))
    im = im * (1 + .3 * wait) + tone * .1 * wait  # the light that waits behind the gate
    if dist > .12:
        if how == "lens":  # the glass bends the picture until the camera is through
            r = hw * 360 / dist; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
            q = np.clip(np.hypot(X - ox, Y - oy) / r, 0, 1)
            k = (1 - .5 * (1 - q ** 3) * smooth(.1, 1.4, dist)).astype(np.float32)
            im = cv2.remap(im, ox + (X - ox) * k, oy + (Y - oy) * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101)
            glass = np.exp(-(((X - ox) / r + (Y - oy) / r * .6 + 1.3 - t * .75) ** 2) * 14) * .3 * (q < 1) * smooth(.3, 1.3, dist)
            im += glass[..., None].astype(np.float32) * np.float32([1, 1, .9])
        if leaf is not None: open_leaves(im, room, leaf, t, dist, sx, sy, hw, hh)
    turn = (t - PASS) * .22 if kind == "gear" else 0
    n = 26 if how == "horn" else 10
    deep = 1.5 if how == "horn" else .5 if room == 11 else .62
    light = im.copy(); seen = np.ones((H, W, 1), np.float32)
    for k in range(n, 0, -1):  # the thickness of the wall
        d = dist + deep * k / n
        if d < .1: continue
        if how == "horn":  # wide in front, narrow at its end
            g = 1.5 * (1 - k / n) ** 2 + .85
            over(im, place(side, d / g, sx * g, sy * g, roll, k * .012), .62 + .5 * float(np.sin(k * .35)) ** 2, seen)
        else: over(im, place(side, d, sx, sy, roll, turn), .42 + .5 * k / n, seen)  # brighter inside, where the room's light falls
    if dist > .12:
        bright = .92 + .2 * smooth(.8, 2.6, t)
        if how == "horn":
            g = 2.35; over(im, place(front, dist / g, sx * g, sy * g, roll), bright, seen)
        elif kind == "gear":
            over(im, place(front[1], dist, sx, sy, roll), bright, seen); over(im, place(front[0], dist, sx, sy, roll, turn), bright, seen)
        else: over(im, place(front, dist, sx, sy, roll), bright, seen)
    glow = smooth(.7, 1.9, t) * (1 - smooth(2.9, 4.3, t))
    im = im + shine(light * seen, t, ox if dist > .1 else CX, oy if dist > .1 else CY, .62 * glow)
    dust(im, t, .05 + .22 * smooth(1.6, PASS, t) * (1 - smooth(PASS, 4.4, t)), tone)
    return im

def finish(im, t):
    im = np.clip(im, 0, None)
    rest = smooth(LENGTH - 1.3, LENGTH - 1 / FPS, t)
    soft = np.where(im > .8, .8 + (1 - np.exp(-(im - .8) * 2.2)) * .2, im)
    im = soft * (1 - rest) + np.clip(im, 0, 1) * rest  # at the end the picture is the room's own, unchanged
    return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)

def frame(room, i, made):
    t = i / FPS
    fast = .9 < t < 4.6
    if not fast: return finish(picture(room, t, made), t)
    return finish((picture(room, t - .2 / FPS, made) + picture(room, t + .2 / FPS, made)) / 2, t)

def make(room):
    cv2.setNumThreads(1)
    made = (*build(room), *load_room(room))
    out = f"{OUT}/enter-{room:02d}.mp4"
    p = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "format=yuv420p",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-movflags", "+faststart", "-threads", "2", out], stdin=subprocess.PIPE)
    for i in range(N):
        f = frame(room, i, made)
        if i == 0: cv2.imencode(".webp", f, [cv2.IMWRITE_WEBP_QUALITY, 80])[1].tofile(out[:-3] + "webp")
        p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait()
    print(room, os.path.getsize(out) // 1024, "KB", flush=True)

if __name__ == "__main__":
    if sys.argv[1:2] == ["--look"]:
        room = int(sys.argv[2]); made = (*build(room), *load_room(room))
        cv2.imwrite(sys.argv[4], np.vstack([np.hstack([cv2.resize(frame(room, int(float(s) * FPS), made), (426, 240)) for s in sys.argv[3].split(",")])]))
    else:
        rooms = [int(a) for a in sys.argv[1:]] or list(FILM)
        with ProcessPoolExecutor(min(6, max(1, (os.cpu_count() or 4) // 2))) as pool: list(pool.map(make, rooms))
