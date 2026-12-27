"""The films of entering a room, made here frame by frame. No doors and no gates: from its first moment the camera is inside
the room, flying low between the things in it towards its heart. The room is the room's own film, given depth, so what is
near sweeps past while what is far stands still; a wave of light runs into the depth and wakes the room on the way.

    enter-01..12  the flight into the room (LENGTH seconds)
    stay-01..12   goes on from its last picture: the camera keeps gliding around the heart of the room while the room moves.
                  It ends exactly where it began, so it repeats without a seam for as long as the words are on the screen.

    python scripts/make-room-flights.py [room ...]                  needs: pip install imageio-ffmpeg opencv-python numpy onnxruntime
    python scripts/make-room-flights.py --look room second out.jpg   (pictures to look at; seconds may be a list: 0,1.5,3)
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
CX, CY = W / 2, H / 2
LENGTH, STAY, DISSOLVE = 5.4, 9.0, 1.4
ZOOM = .88                      # a little inside the frame, so the camera has room to move
LANDS = (.5, .37)               # where on the screen the heart of the room comes to rest: above the words
# zoom: another lens than ZOOM · near: how close the nearest things are
# film · the heart of the room in it (x, y) · how deep the camera goes in · where it comes from (right, down, roll)
# used: the second of the film reached at the end of the flight · back: the second it dissolves back to · end: the last second used
ROOMS = {
    1: dict(film="room-01", heart=(.46, .56), deep=.8, start=(.55, -.42, .10), used=3.2, back=2.0, end=5.4),   # low over the desk of the investigators
    2: dict(film="world-02", heart=(.52, .5), deep=.85, start=(-.6, -.2, -.09), used=1.6, back=0),             # past the rocks to the diary and its thread of light
    3: dict(film="room-03", heart=(.48, .42), deep=.75, start=(.7, .1, .08), used=2.6, back=.6),               # along the locks
    4: dict(film="room-04", heart=(.62, .42), deep=1.15, start=(-.7, .3, -.12), used=2.2, back=.3, near=2.9),   # under the wheels, to the great clock
    5: dict(film="room-05", heart=(.42, .5), deep=.95, start=(.65, -.25, .10), used=2.4, back=.2, end=5.6),    # through the music, to the horn
    6: dict(film="world-06", heart=(.5, .55), deep=.9, start=(-.55, -.4, -.08), used=2.0, back=.3, end=4.4),   # over the great open book
    7: dict(film="room-07", heart=(.48, .48), deep=1.0, start=(.6, -.35, .09), used=2.4, back=.3),             # along the drawers of the archive
    8: dict(film="room-08", heart=(.5, .45), deep=.85, start=(-.6, .2, -.10), used=3.4, back=2.2),             # to the board as its tiles light up
    9: dict(film="treasure", heart=(.5, .5), deep=.9, start=(.55, .25, .08), used=3.4, back=.8, end=6.4),      # between the hills of gold, to the sunbeam
    10: dict(film="world-10", heart=(.56, .4), deep=.85, start=(-.65, -.3, -.09), used=3.0, back=1.8),         # over the desk, to the frames that light up
    11: dict(film="room-11", heart=(.58, .5), deep=1.15, start=(-.6, .35, -.10), used=2.2, back=.2, near=3.8),           # through the old library, to the book
    12: dict(film="heart", heart=(.5, .22), deep=.12, start=(.5, .1, .12), used=4.4, back=3.4, zoom=1.0),                # over the sea of light, to the crystal heart
}
TONE = {12: (.74, .66, 1.0)}

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); t = t * t * (3 - 2 * t)
    return float(t) if np.ndim(t) == 0 else t.astype(np.float32)  # plain numbers keep the pictures in float32
blur = lambda im, s: cv2.GaussianBlur(im, (0, 0), s)
src = lambda key: sorted(glob.glob(f"videos/*{key}*"), key=len)[0]
read = lambda path: cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_COLOR)

# ------------------------------------------------------------------ the room, with depth
STEP = 12
def load_room(room):
    c = cv2.VideoCapture(f"{OUT}/{ROOMS[room]['film']}.mp4"); frames = []
    while len(frames) < ROOMS[room].get("end", 99) * FPS:
        ok, f = c.read()
        if not ok: break
        frames.append(f)
    import onnxruntime as ort
    opt = ort.SessionOptions(); opt.intra_op_num_threads = 2
    net = ort.InferenceSession(MODEL, opt, providers=["CPUExecutionProvider"])
    maps = []
    for i in list(range(0, len(frames), STEP)) + [len(frames) - 1]:
        x = cv2.resize(frames[i], (518, 294))[..., ::-1].astype(np.float32) / 255
        x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
        maps.append(cv2.resize(net.run(None, {"pixel_values": x})[0].squeeze(), (W // 2, H // 2)))
    near = ROOMS[room].get("near", 1.7)                          # further where a thin thing stands close to the camera
    lo, hi = np.percentile(maps, 2), np.percentile(maps, 98)
    out = []
    for d in maps:
        d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)
        d = cv2.dilate(d, np.ones((5, 5), np.uint8))              # what is near keeps its edge
        out.append(1 / (1 / 9 + d * (1 / near - 1 / 9)))          # from 1.7 (near) to 9 (far)
    return frames, out

TX, TY = np.meshgrid(np.arange(W, dtype=np.float32) + .5 - CX, np.arange(H, dtype=np.float32) + .5 - CY)
GW, GH = 480, 270               # the net on which the depth of the new view is found
def depth_at(depth, step, i):
    j = min(i / step, len(depth) - 1.001); b = int(j)
    return depth[b] * (1 - (j - b)) + depth[b + 1] * (j - b)
def seen_from(Z, back, sx, sy, roll, zoom):
    """The depth of the picture as a camera sees it that stands `back` behind its place (less than 0: in front of it)."""
    z = cv2.resize(Z, (W, H), interpolation=cv2.INTER_NEAREST)
    f = (z + back) / z * zoom
    vx, vy = (TX - sx * 360 / z) / f, (TY - sy * 360 / z) / f
    c, n = float(np.cos(roll)), float(np.sin(roll))
    gx = ((vx * c + vy * n + CX) * GW / W).astype(np.int32); gy = ((vy * c - vx * n + CY) * GH / H).astype(np.int32)
    ok = (gx >= 0) & (gx < GW) & (gy >= 0) & (gy < GH) & (z + back > .15)
    out = np.full(GW * GH, 99, np.float32)
    np.minimum.at(out, gy[ok] * GW + gx[ok], z[ok])      # what is near hides what is behind it
    out = out.reshape(GH, GW)
    out[out > 90] = 0
    near = np.ones((3, 3), np.uint8)
    out = np.where(out == 0, cv2.erode(np.where(out == 0, 99, out), near), out); out[out > 90] = 0   # pinholes
    for _ in range(90):                                  # what was hidden until now belongs to what is far
        empty = out == 0
        if not empty.any(): break
        out = np.where(empty, cv2.dilate(out, near), out)
    return cv2.medianBlur(np.where(out == 0, 9, out).astype(np.float32), 5)
def room_view(frames, depth, step, at, back, sx, sy, roll, zoom=None, with_depth=False):
    i = min(at, len(frames) - 1.001); a = int(i); k = i - a
    im = frames[a] if k < .02 else cv2.addWeighted(frames[a], 1 - k, frames[a + 1], k, 0)
    zoom = 1 / (1 + max(back, 0) * .2) if zoom is None else zoom
    Z = depth_at(depth, step, i)
    # Keep the entrance as a stable 2D camera move. Per-pixel depth remapping
    # lets estimation noise pull entire objects around like soft jelly.
    z = np.full((H, W), 9.0, dtype=np.float32)
    c, n = float(np.cos(roll)), float(np.sin(roll))
    f = (z + back) / z * zoom
    mx = (TX * c - TY * n) * f + sx * 360 / z + CX - .5; my = (TX * n + TY * c) * f + sy * 360 / z + CY - .5
    im = cv2.remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101).astype(np.float32) / 255
    return (im, cv2.resize(Z, (W, H), interpolation=cv2.INTER_LINEAR)) if with_depth else im

# ------------------------------------------------------------------ the camera
def arrive(room, depth):
    """The place where the camera comes to rest, with the heart of the room at LANDS."""
    r = ROOMS[room]; Z = depth_at(depth, STEP, r["used"] * FPS)
    x, y = r["heart"]; z = float(Z[int(y * (H // 2)), int(x * (W // 2))])
    f = (z - r["deep"]) / z * r.get("zoom", ZOOM)
    sx = ((x * W - CX) - (LANDS[0] * W - CX) * f) * z / 360
    sy = ((y * H - CY) - (LANDS[1] * H - CY) * f) * z / 360
    # never so far aside that the edge of the film is seen
    lim = lambda half: (half - half * (4 - r["deep"]) / 4 * r.get("zoom", ZOOM)) * 4 / 360 * .8
    return -r["deep"], float(np.clip(sx, -lim(CX), lim(CX))), float(np.clip(sy, -lim(CY), lim(CY))), 0.0
def flight(room, t, end):
    k = float(np.clip(t / (LENGTH - 1 / FPS), 0, 1))
    e = 1 - (1 - k) ** 2.6            # in with speed, and softly to rest
    side = (1 - k) ** 1.9
    x, y, roll = ROOMS[room]["start"]
    curve = float(np.sin(k * 2 * np.pi)) * (1 - k) * np.sign(x)   # not a straight line: it banks between the things on its way
    back = .4 * (1 - e) * (ROOMS[room].get("zoom", 0) < 1) + end[0] * e
    return back, float(end[1] * e + x * side * .8 - curve * .3), end[2] * e + y * side * .8, float(roll * side - curve * .05)
def floating(t, end):
    a = t / STAY * 2 * np.pi; way = -1 if end[1] > 0 else 1
    c1, c2 = float(1 - np.cos(a)) / 2, float(1 - np.cos(2 * a)) / 2
    return end[0] - min(.32, -end[0] * .4) * c1, end[1] + way * (.36 * c1 - .1 * c2), end[2] - .1 * c2, way * .014 * c2
def content(room, t, count):
    """Which picture of the film is seen t seconds after the start, and what it dissolves into: (first, second or None, how much)."""
    r = ROOMS[room]; used, back, end = r["used"], r["back"], count / FPS
    rate = (end - back - DISSOLVE) / STAY   # so that the stay comes back to exactly where it began
    if t < LENGTH:
        k = t / LENGTH; a = float(np.clip(2 - rate * LENGTH / used, .15, 1.6))
        return used * (a * k + (1 - a) * k * k) * FPS, None, 0
    s = used + (t - LENGTH) * rate
    if s < end - DISSOLVE: return s * FPS, None, 0
    if s < end: return s * FPS, (back + s - (end - DISSOLVE)) * FPS, smooth(end - DISSOLVE, end, s)
    return (back + s - (end - DISSOLVE)) * FPS, None, 0

# ------------------------------------------------------------------ the air: dust, light and the wave that wakes the room
rng = np.random.default_rng(12)
DUST = np.c_[rng.uniform(-3, 3, 460), rng.uniform(-1.8, 1.8, 460), rng.uniform(.1, 6, 460), rng.uniform(.35, 1, 460)]
def dust(im, sway, went, speed, tone, amount):
    lay = np.zeros((H // 2, W // 2), np.float32)
    for x, y, z, b in DUST:
        q = (z - went) % 6
        if q < .16: continue
        near = min(1, (q - .16) * 4) * min(1, (6 - q))
        x += np.sin(sway + z * 9) * .08; y += np.cos(sway + z * 7) * .08
        q2 = q + speed
        p0 = (int((CX + x * 360 / q) * 8), int((CY + y * 360 / q) * 8)); p1 = (int((CX + x * 360 / q2) * 8), int((CY + y * 360 / q2) * 8))
        if not (0 < p0[0] < W * 16 and 0 < p0[1] < H * 16): continue
        cv2.line(lay, (p0[0] // 2, p0[1] // 2), (p1[0] // 2, p1[1] // 2), float(b * near * min(1, .9 / q + .12)), max(1, min(5, int(1.4 / q))), cv2.LINE_AA, 3)
    lay = cv2.resize(blur(lay, .8) + blur(lay, 4) * 1.5, (W, H))
    im += lay[..., None] * np.float32(tone) * amount
def shine(im, t, cx, cy, amount):
    """The bright parts of the picture stream out as rays."""
    if amount <= .01: return 0
    s = cv2.resize(im, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    s = np.clip(s - .5, 0, 1) * 1.7
    for k in (1.09, 1.18, 1.36):
        acc = s.copy()
        for i in (1, 2):
            z = k ** (i / 2)
            acc += cv2.warpAffine(s, np.float32([[z, 0, cx / 4 * (1 - z)], [0, z, cy / 4 * (1 - z)]]), (W // 4, H // 4))
        s = acc / 2.75
    return cv2.resize(blur(s, 2), (W, H)) * amount

def picture(room, t, made):
    frames, depth = made; tone = np.float32(TONE.get(room, (.58, .82, 1.0)))
    end = arrive(room, depth)
    staying = t >= LENGTH
    pose = floating(t - LENGTH, end) if staying else flight(room, t, end)
    first, second, mix = content(room, t, len(frames))
    im, z = room_view(frames, depth, STEP, first, *pose, zoom=ROOMS[room].get("zoom", ZOOM), with_depth=True)
    if second is not None: im = im * (1 - mix) + room_view(frames, depth, STEP, second, *pose, zoom=ROOMS[room].get("zoom", ZOOM)) * mix
    still = smooth(LENGTH - 1.4, LENGTH, t)
    if not staying:
        far = z + pose[0]
        # before the wave the room rests in warm haze; the wave passes from what is near to what is far
        front = -.6 + 11 * smooth(0, 3.3, t) ** 1.25
        woken = smooth(-.5, .7, front - far)[..., None]
        edge = np.exp(-((far - front) / .55) ** 2)[..., None].astype(np.float32)
        haze = (.34 * (1 - np.exp(-far / 4)) + .06)[..., None].astype(np.float32) * (1 - woken)
        low = (im * .8) * (1 - haze) + tone * .8 * haze
        im = low * (1 - woken) + im * woken
        im = im + edge * (im * .5 + tone * .1) * (1 - still)
        # No radial light rays or ray bursts in the entrance films.
        im = im + shine(im, t, CX, H * LANDS[1], 0)
    k = min(t / LENGTH, 1)
    sway = (t - LENGTH) / STAY * 2 * np.pi
    went = 5.2 * (1 - (1 - k) ** 2.2) + (max(0, t - LENGTH) / STAY) * 6   # the dust, too, comes back to its place
    dust(im, sway, went, .02 + .2 * (1 - k) ** 1.5, tone, 0)
    return im

def finish(im, t):
    im = im + (im - blur(im, 1.6)) * .55                       # the film is seen from close by: a little sharper
    im = np.where(im > .82, .82 + (1 - np.exp(-(np.maximum(im, .82) - .82) * 3)) * .18, im)
    return (np.clip(im, 0, 1) * smooth(-.25, .3, t) * 255 + .5).astype(np.uint8)
def frame(room, i, made):
    t = i / FPS
    return finish(picture(room, t, made), t)

def write(name, frames):
    out = f"{OUT}/{name}.mp4"
    p = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "format=yuv420p",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-movflags", "+faststart", "-threads", "2", out], stdin=subprocess.PIPE)
    for i, f in enumerate(frames):
        if i == 0: cv2.imencode(".webp", f, [cv2.IMWRITE_WEBP_QUALITY, 80])[1].tofile(f"{OUT}/{name}.webp")
        p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait(); print(name, os.path.getsize(out) // 1024, "KB", flush=True)
def make(room):
    cv2.setNumThreads(1)
    made = load_room(room); n = round(LENGTH * FPS)
    write(f"enter-{room:02d}", (frame(room, i, made) for i in range(n)))
    write(f"stay-{room:02d}", (frame(room, n + i, made) for i in range(round(STAY * FPS))))

def make_enter(room):
    cv2.setNumThreads(1)
    made = load_room(room); n = round(LENGTH * FPS)
    write(f"enter-{room:02d}", (frame(room, i, made) for i in range(n)))

if __name__ == "__main__":
    if sys.argv[1:2] == ["--enter-only"]:
        rooms = [int(a) for a in sys.argv[2:]]
        with ProcessPoolExecutor(min(6, max(1, (os.cpu_count() or 4) // 2))) as pool:
            list(pool.map(make_enter, rooms))
    elif sys.argv[1:2] == ["--look"]:
        room = int(sys.argv[2]); made = load_room(room)
        cv2.imwrite(sys.argv[4], np.hstack([cv2.resize(frame(room, round(float(s) * FPS), made), (426, 240)) for s in sys.argv[3].split(",")]))
    else:
        rooms = [int(a) for a in sys.argv[1:]] or list(ROOMS)
        with ProcessPoolExecutor(min(6, max(1, (os.cpu_count() or 4) // 2))) as pool: list(pool.map(make, rooms))
