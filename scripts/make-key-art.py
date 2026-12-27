"""Prepares the art of the lock-opening film (src/world/KeyFilmScene.js) out of two pictures in videos/ (not in git):
the macro of the brass padlock and the ornate golden key.

    python scripts/make-key-art.py [lock] [key] [font.ttf]      (needs: pip install opencv-python numpy; fonttools for the letters)

img/key/lock-back.webp   the picture behind the lock's body, with the shackle carried on below the top edge of the body
img/key/lock-body.webp   the whole picture; the body is cut out of it by the mask
img/key/lock-mask.webp   red: the body · green: the grooves of the ornament · blue: the keyhole
img/key/key.webp         the key, upright · src/world/key-shape.json its outline and holes
src/world/letter-shapes.json   outlines of the letters of the locks (only with a font: Frank Ruhl Libre, OFL)
"""
import glob, json, os, sys
import cv2
import numpy as np

os.makedirs("img/key", exist_ok=True)
read = lambda key: cv2.imdecode(np.fromfile(glob.glob(f"videos/*{key}*")[0], np.uint8), cv2.IMREAD_COLOR)
def save(name, im, q):
    cv2.imencode(".webp", im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tofile(f"img/key/{name}.webp")
    print(name, im.shape, os.path.getsize(f"img/key/{name}.webp") // 1024, "KB")

W = 1920

def cutout(im, marks, turns):
    """grabCut on a small copy (it is slow on a large picture); the edge is smoothed when it comes back to full size."""
    h, w = im.shape[:2]
    f = min(1, 640 / max(h, w))
    small = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    m = cv2.resize(marks, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
    cv2.grabCut(small, m, None, np.zeros((1, 65)), np.zeros((1, 65)), turns, cv2.GC_INIT_WITH_MASK)
    m = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    return (cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), .8 / f) > .5).astype(np.uint8)

def lock():
    im = read("40440e4f")
    im = cv2.resize(im, (W, round(im.shape[0] * W / im.shape[1])), interpolation=cv2.INTER_AREA)
    k = W / 2576  # the outlines below were measured on a picture 2576 wide
    poly = lambda pts: (np.array(pts) * k).round().astype(np.int32)
    body = poly([(693, 595), (706, 562), (845, 478), (1000, 443), (1640, 322), (1668, 336), (1692, 385), (1745, 610), (1800, 760), (1836, 920), (1826, 1060), (1772, 1170), (1684, 1262),
                 (1540, 1348), (1400, 1396), (1290, 1414), (1130, 1400), (1000, 1342), (890, 1245), (830, 1120), (790, 900), (750, 740), (700, 640)])
    h, w = im.shape[:2]
    rough = np.zeros((h, w), np.uint8); cv2.fillPoly(rough, [body], 1)
    gc = np.where(cv2.dilate(rough, np.ones((23, 23))) > 0, cv2.GC_PR_BGD, cv2.GC_BGD).astype(np.uint8)
    gc[rough > 0] = cv2.GC_PR_FGD
    gc[cv2.erode(rough, np.ones((19, 19))) > 0] = cv2.GC_FGD
    cut = cutout(im, gc, 2)
    cut = cv2.morphologyEx(cv2.morphologyEx(cut, cv2.MORPH_OPEN, np.ones((9, 9))), cv2.MORPH_CLOSE, np.ones((9, 9)))
    # keep the hand-measured line along the top, where brass meets brass
    top = np.zeros_like(cut); cv2.fillPoly(top, [poly([(680, 300), (1700, 300), (1700, 420), (700, 640)])], 1)
    cut = np.where(top > 0, rough, cut)
    soft = cv2.GaussianBlur(cut.astype(np.float32), (0, 0), 1.1)

    # keyhole: the dark inside of a hand-measured outline
    hole = np.zeros((h, w), np.uint8)
    cv2.circle(hole, tuple(poly([(1398, 755)])[0].tolist()), round(80 * k), 1, -1)
    cv2.fillPoly(hole, [poly([(1355, 800), (1440, 790), (1512, 1022), (1408, 1036)])], 1)
    gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    hole = cv2.GaussianBlur((hole * (gray < 62)).astype(np.float32), (0, 0), 1.6)

    # grooves: what is darker than its surroundings, inside the body
    near = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))).astype(np.float32)
    groove = np.clip((near - 22) / 70, 0, 1) * cv2.erode(cut, np.ones((9, 9))) * (1 - np.clip(hole * 2, 0, 1))
    save("lock-mask", (np.dstack([hole, groove, soft]) * 255).clip(0, 255).astype(np.uint8), 88)

    # behind the body: the band above its top edge is carried on downwards, so the legs of the shackle go on when the body drops
    back = im.copy()
    wide = cv2.dilate(cut, np.ones((7, 7)))
    dx, dy = 12, 62
    for _ in range(3):
        moved = np.roll(np.roll(back, dy, 0), dx, 1)
        back = np.where(wide[..., None] > 0, moved, back)
    save("lock-back", back, 84); save("lock-body", im, 86)

def key():
    im = read("05cba9da")
    h, w = im.shape[:2]
    k = w / 2576
    M = cv2.getRotationMatrix2D((1310 * k, 730 * k), 30.4, 1)  # upright, the bow above
    im = cv2.warpAffine(im, M, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    x0, x1, y0, y1 = [round(v * k) for v in (1040, 1580, 60, 1400)]
    im = im[max(0, y0):y1, x0:x1]
    h, w = im.shape[:2]
    v = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[..., 2], (0, 0), 1.6)
    # the bit: bright metal on a dark ground; the bow: by its grain. The shaft stands against the glow, so it is outlined by hand
    cut = np.zeros((h, w), np.uint8)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32)
    grain = cv2.GaussianBlur(np.abs(g - cv2.GaussianBlur(g, (0, 0), 5)), (0, 0), 2.5) > 3.2  # the metal has grain, the air has none
    bow = cv2.erode(grain.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    cut[:round(h * .4)] = bow[:round(h * .4)]
    cut[round(h * .765):round(h * .935), round(w * .5):round(w * .83)] = v[round(h * .765):round(h * .935), round(w * .5):round(w * .83)] > 66
    cut = cv2.morphologyEx(cut, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    shaft = [(150, 406), (238, 406), (240, 425), (235, 440), (245, 470), (232, 490), (240, 505), (232, 518), (229, 740), (233, 750), (233, 783), (222, 795), (220, 1000), (214, 1008), (217, 1030), (205, 1047), (185, 1051), (165, 1047), (151, 1030), (153, 1008), (149, 1000), (149, 795), (143, 783), (145, 750), (153, 740), (156, 518), (146, 505), (150, 490), (141, 470), (152, 440), (147, 425)]
    cv2.fillPoly(cut, [(np.array(shaft) * h / 1061).round().astype(np.int32)], 1)
    # the gap between the teeth had the shape of a cross: metal from below closes its inner part
    y0, y1, x0, x1, low = [round(v * h / 990) for v in (796, 858, 205, 249, 60)]
    im[y0:y1, x0:x1] = im[y0 + low:y1 + low, x0:x1]
    cut[y0:y1, x0:x1] = 1
    n, lab, st, _ = cv2.connectedComponentsWithStats(cut)
    cut = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    cut = (cv2.GaussianBlur(cut.astype(np.float32), (0, 0), 2.2) > .5).astype(np.uint8)
    cs, tree = cv2.findContours(cut, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    def line(c):
        c = cv2.approxPolyDP(c, 1.3, True)[:, 0].astype(float)
        return [[round((x - w / 2) / h, 4), round(.5 - y / h, 4)] for x, y in c]
    big = max(range(len(cs)), key=lambda i: cv2.contourArea(cs[i]))
    holes = [line(c) for c, t in zip(cs, tree[0]) if t[3] == big and cv2.contourArea(c) > 260]
    json.dump({"aspect": round(w / h, 5), "outline": line(cs[big]), "holes": holes}, open("src/world/key-shape.json", "w"))
    print("key", len(line(cs[big])), "points,", len(holes), "holes")
    # the metal is spread a little past the outline, so no dark background shows on the edges
    inner = cv2.erode(cut, np.ones((7, 7)))
    spread = lambda a: cv2.GaussianBlur(a, (0, 0), 6)
    fill = spread(im * inner[..., None].astype(np.float32)) / np.maximum(spread(inner.astype(np.float32)), 1e-3)[..., None]
    fill = np.where(inner[..., None] > 0, im, fill).clip(0, 255).astype(np.uint8)
    save("key", fill, 86)

def letters(font):
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = TTFont(font); gs = f.getGlyphSet(); cmap = f.getBestCmap(); up = f["head"].unitsPerEm
    out = {}
    for ch in "האביוצר":
        pen = DecomposingRecordingPen(gs); gs[cmap[ord(ch)]].draw(pen)
        ops = []
        for op, args in pen.value:
            if op == "qCurveTo":  # every curve on its own, with the points on the line between two control points
                for i, c in enumerate(args[:-1]):
                    end = args[-1] if i == len(args) - 2 else ((c[0] + args[i + 1][0]) / 2, (c[1] + args[i + 1][1]) / 2)
                    ops.append(["Q", *c, *end])
            elif op in ("moveTo", "lineTo", "curveTo"): ops.append([op[0].upper(), *[v for p in args for v in p]])
        out[ch] = [[o[0], *[round(v / up, 4) for v in o[1:]]] for o in ops]
    json.dump(out, open("src/world/letter-shapes.json", "w", encoding="utf-8"), ensure_ascii=False)
    print("letters", {k: len(v) for k, v in out.items()})

if __name__ == "__main__":
    want = sys.argv[1:] or ["lock", "key"]
    if "lock" in want: lock()
    if "key" in want: key()
    for font in want:
        if font.endswith(".ttf"): letters(font)
