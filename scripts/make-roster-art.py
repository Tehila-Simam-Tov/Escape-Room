"""The roster of the teams: the canyon behind it (a slow camera that comes back to where it began, so the film repeats
without a seam), the way out into the desert when the roster is signed, and the brass plate that carries a name.

    python scripts/make-roster-art.py          needs what scripts/make-room-flights.py needs (and DEPTH_MODEL)
"""
import importlib.util, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np

spec = importlib.util.spec_from_file_location("entrances", os.path.join(os.path.dirname(os.path.abspath(__file__)), "make-room-flights.py"))
E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
W, H, FPS = E.W, E.H, E.FPS

def canyon():
    im = cv2.resize(E.read(E.src("50a1e431")), (W, H), interpolation=cv2.INTER_AREA)
    im = (np.clip((im / 255.) ** .82 * 1.04, 0, 1) * 255).astype(np.uint8)  # a little more daylight
    import onnxruntime as ort
    opt = ort.SessionOptions(); opt.intra_op_num_threads = 2
    x = cv2.resize(im, (518, 294))[..., ::-1].astype(np.float32) / 255
    x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
    d = ort.InferenceSession(E.MODEL, opt, providers=["CPUExecutionProvider"]).run(None, {"pixel_values": x})[0].squeeze()
    d = cv2.resize(d, (W // 4, H // 4)); lo, hi = np.percentile(d, 2), np.percentile(d, 98)
    d = E.blur(cv2.dilate(np.clip((d - lo) / (hi - lo), 0, 1), np.ones((5, 5), np.uint8)), 3)
    return [im, im], [1 / (1 / 14 + d * (1 / 1.7 - 1 / 14))] * 2

def film(name, seconds, move):
    cv2.setNumThreads(2)
    frames, depth = canyon()
    p = subprocess.Popen([E.FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "format=yuv420p",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-movflags", "+faststart", "-threads", "2", f"{E.OUT}/{name}.mp4"], stdin=subprocess.PIPE)
    for i in range(int(seconds * FPS)):
        t = i / FPS
        f = E.room_view(frames, depth, 12, 0, *move(t))
        f = f + E.shine(f, t, W * .43, H * .33, .22 + .08 * float(np.sin(t / seconds * 2 * np.pi)))
        f = (np.clip(f, 0, 1) * 255).astype(np.uint8)
        if i == 0: cv2.imencode(".webp", f, [cv2.IMWRITE_WEBP_QUALITY, 82])[1].tofile(f"{E.OUT}/{name}.webp")
        p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait(); print(name, os.path.getsize(f"{E.OUT}/{name}.mp4") // 1024, "KB")
def around(t):  # a slow loop of 14 seconds
    a = t / 14 * 2 * np.pi
    return .45 + .4 * float(np.cos(a)), .34 * float(np.sin(a)), .05 * float(np.sin(2 * a)), .006 * float(np.sin(a)) + 1e-4
def away(t):  # forward along the path, faster and faster
    k = t / 2.6
    return .3 - 1.55 * k * k, .02 * float(np.sin(t * 7)) * k, .03 * float(np.sin(t * 9)) * k, 1e-4

def plate():
    im = E.read(E.src("fae25943")); h, w = im.shape[:2]
    im = im[int(h * .195):int(h * .81), int(w * .18):int(w * .82)]
    warm = E.blur(im[..., 2].astype(np.float32) - im[..., 0], 3)
    m = (warm > 12).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + int(np.argmax(st[1:, 4])); x, y, a, b = st[k, :4]
    m = E.blur(cv2.erode((lab == k).astype(np.uint8) * 255, np.ones((5, 5), np.uint8)).astype(np.float32), 1.5)
    out = np.dstack([np.clip((im / 255.) ** .9 * 1.05, 0, 1) * 255, m])[y:y + b, x:x + a].astype(np.uint8)
    out = cv2.resize(out, (900, round(900 * b / a)), interpolation=cv2.INTER_AREA)
    cv2.imencode(".webp", out, [cv2.IMWRITE_WEBP_QUALITY, 86])[1].tofile("img/roster/plate.webp"); print("plate", out.shape)

if __name__ == "__main__":
    plate()
    with ProcessPoolExecutor(2) as pool: [f.result() for f in (pool.submit(film, "roster", 14, around), pool.submit(film, "roster-go", 2.6, away))]
