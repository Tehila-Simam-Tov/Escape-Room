# Room 7: draws the 19 deed illustrations as SVG into img/deeds/<key>.svg
# One warm, cinematic style; the subject sits in the upper part, the lower third stays calm for the caption.
# A real photo with the same name (.webp/.png/.jpg) takes precedence in the room.
# Run: python scripts/make-deed-art.py
import math
import os
import random

OUT = os.path.join(os.path.dirname(__file__), "..", "img", "deeds")
W, H = 800, 600


class Scene:
    def __init__(self):
        self.defs, self.body, self.n = [], [], 0

    def _id(self):
        self.n += 1
        return f"g{self.n}"

    @staticmethod
    def _stops(stops):
        out = []
        for st in stops:
            off, col = st[0], st[1]
            op = st[2] if len(st) > 2 else 1
            out.append(f'<stop offset="{off}" stop-color="{col}" stop-opacity="{op}"/>')
        return "".join(out)

    def lin(self, stops, x1=0, y1=0, x2=0, y2=1):
        i = self._id()
        self.defs.append(f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{self._stops(stops)}</linearGradient>')
        return f"url(#{i})"

    def rad(self, stops, cx=.5, cy=.5, r=.5):
        i = self._id()
        self.defs.append(f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}">{self._stops(stops)}</radialGradient>')
        return f"url(#{i})"

    def add(self, *parts):
        self.body.extend(parts)

    def glow(self, cx, cy, r, color, op=.6):
        f = self.rad([(0, color, op), (.45, color, op * .35), (1, color, 0)])
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{f}"/>')

    def svg(self):
        vig = self.rad([(0, "#000", 0), (.62, "#000", 0), (1, "#000", .55)], cy=.42, r=.75)
        blur = '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>'
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="1600" height="1200">'
                f'<defs>{blur}{"".join(self.defs)}</defs>{"".join(self.body)}'
                f'<rect width="{W}" height="{H}" fill="{vig}"/></svg>')


# ---------- shared pieces ----------
def full(s, fill):
    s.add(f'<rect width="{W}" height="{H}" fill="{fill}"/>')


def sky(s, stops):
    full(s, s.lin(stops))


def ground(s, y, top, bottom):
    s.add(f'<rect x="0" y="{y}" width="{W}" height="{H - y}" fill="{s.lin([(0, top), (1, bottom)])}"/>')


def interior(s, wall=("#4a2e1c", "#24150c"), light=(400, 200), lc="#f2b866", lop=.35, floor_y=430):
    sky(s, [(0, wall[0]), (1, wall[1])])
    s.glow(light[0], light[1], 420, lc, lop)
    ground(s, floor_y, "#2a180d", "#0e0805")
    s.add(f'<rect x="0" y="{floor_y}" width="{W}" height="2" fill="#000" opacity=".35"/>')


def stars(s, n, seed, ymax=260, xmin=0, xmax=W):
    r = random.Random(seed)
    for _ in range(n):
        x, y = r.uniform(xmin, xmax), r.uniform(8, ymax)
        s.add(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(.6, 1.7):.1f}" fill="#fff6dc" opacity="{r.uniform(.35, .9):.2f}"/>')


def sun(s, cx, cy, r, core="#fff1c4", halo="#ffbe6a"):
    s.glow(cx, cy, r * 5, halo, .55)
    s.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{s.rad([(0, core), (1, halo)])}"/>')


def moon(s, cx, cy, r):
    s.glow(cx, cy, r * 4, "#d9e2ff", .35)
    s.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#f4eed8"/>',
          f'<circle cx="{cx - r * .3}" cy="{cy - r * .2}" r="{r * .18}" fill="#ddd4b8" opacity=".6"/>',
          f'<circle cx="{cx + r * .35}" cy="{cy + r * .3}" r="{r * .12}" fill="#ddd4b8" opacity=".6"/>')


def hills(s, y, amp, color, seed, step=80, op=1):
    r = random.Random(seed)
    pts = [f"0,{H}", f"0,{y}"]
    x = 0
    while x <= W:
        pts.append(f"{x},{y - r.uniform(0, amp):.0f}")
        x += step
    pts += [f"{W},{y}", f"{W},{H}"]
    s.add(f'<polygon points="{" ".join(pts)}" fill="{color}" opacity="{op}"/>')


def dunes(s, y, color, phase=0, amp=18, op=1):
    d = f"M0,{H} L0,{y}"
    for x in range(0, W + 1, 20):
        d += f" L{x},{y - amp * math.sin(x / 130 + phase) - amp * .5 * math.sin(x / 57 + phase * 2):.1f}"
    d += f" L{W},{H} Z"
    s.add(f'<path d="{d}" fill="{color}" opacity="{op}"/>')


def candle(s, x, yb, h=70, w=16):
    s.glow(x, yb - h - 14, 170, "#ffb85a", .55)
    s.add(f'<rect x="{x - w / 2}" y="{yb - h}" width="{w}" height="{h}" rx="3" fill="{s.lin([(0, "#fbecc8"), (1, "#c9a878")], 0, 0, 1, 0)}"/>',
          f'<path d="M{x},{yb - h - 34} C{x + 9},{yb - h - 18} {x + 7},{yb - h - 4} {x},{yb - h - 2} C{x - 7},{yb - h - 4} {x - 9},{yb - h - 18} {x},{yb - h - 34} Z" fill="#ffd27a"/>',
          f'<path d="M{x},{yb - h - 22} C{x + 4},{yb - h - 12} {x + 3},{yb - h - 5} {x},{yb - h - 4} C{x - 3},{yb - h - 5} {x - 4},{yb - h - 12} {x},{yb - h - 22} Z" fill="#fff6dc"/>',
          f'<rect x="{x - w / 2 - 10}" y="{yb - 4}" width="{w + 20}" height="8" rx="4" fill="#8a6230"/>')


def oil_lamp(s, x, y, sc=1.0):
    """Clay oil lamp; (x, y) = bottom centre."""
    s.glow(x - 34 * sc, y - 40 * sc, 190 * sc, "#ffb24f", .6)
    s.add(f'<g transform="translate({x},{y}) scale({sc})">'
          f'<path d="M-40,-14 C-46,-22 -40,-30 -30,-28 C-20,-36 20,-38 34,-24 C44,-16 40,-2 26,0 L-22,0 C-30,-2 -34,-8 -40,-14 Z" fill="{s.lin([(0, "#c4874a"), (1, "#6e4220")])}"/>'
          f'<ellipse cx="2" cy="-27" rx="11" ry="4" fill="#3a2010"/>'
          f'<path d="M-36,-32 C-28,-48 -30,-60 -36,-70 C-44,-58 -46,-46 -36,-32 Z" fill="#ffcf73"/>'
          f'<path d="M-36,-36 C-32,-44 -33,-52 -36,-58 C-40,-50 -40,-43 -36,-36 Z" fill="#fff4d6"/>'
          f'</g>')


def bundle(s, cx, cy, sc=1.0, wrap=("#8fb4e0", "#4f78ad"), rot=0):
    """A swaddled newborn seen from above; (cx, cy) = centre of the bundle."""
    s.add(f'<g transform="translate({cx},{cy}) rotate({rot}) scale({sc})">'
          f'<ellipse cx="0" cy="18" rx="44" ry="74" fill="{s.lin([(0, wrap[0]), (1, wrap[1])], 0, 0, 1, 1)}"/>'
          f'<path d="M-42,-10 C-20,10 20,10 42,-10" stroke="{wrap[1]}" stroke-width="3" fill="none" opacity=".6"/>'
          f'<path d="M-38,30 C-10,46 18,40 40,22" stroke="{wrap[1]}" stroke-width="3" fill="none" opacity=".55"/>'
          f'<path d="M-30,62 C-6,74 14,72 32,58" stroke="{wrap[1]}" stroke-width="3" fill="none" opacity=".5"/>'
          f'<ellipse cx="0" cy="-42" rx="34" ry="30" fill="{wrap[0]}"/>'
          f'<circle cx="0" cy="-38" r="22" fill="{s.rad([(0, "#f7d3b5"), (1, "#dda283")], .45, .4, .6)}"/>'
          f'<path d="M-11,-38 q4,3 8,0 M3,-38 q4,3 8,0" stroke="#7a4a35" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
          f'<circle cx="-12" cy="-31" r="4" fill="#ef9f8f" opacity=".35"/><circle cx="12" cy="-31" r="4" fill="#ef9f8f" opacity=".35"/>'
          f'<path d="M-3,-28 q3,2 6,0" stroke="#a0624c" stroke-width="1.3" fill="none"/>'
          f'</g>')


def jar(s, cx, base, w, h, c1, c2, rim="#5a3418"):
    d = (f"M{cx - w * .22},{base - h} L{cx + w * .22},{base - h} L{cx + w * .2},{base - h * .86} "
         f"C{cx + w * .62},{base - h * .74} {cx + w * .62},{base - h * .12} {cx + w * .3},{base} "
         f"L{cx - w * .3},{base} C{cx - w * .62},{base - h * .12} {cx - w * .62},{base - h * .74} {cx - w * .2},{base - h * .86} Z")
    s.add(f'<path d="{d}" fill="{s.lin([(0, c1), (1, c2)], 0, 0, 1, 0)}"/>',
          f'<ellipse cx="{cx}" cy="{base - h}" rx="{w * .25}" ry="{w * .06}" fill="{rim}"/>',
          f'<path d="M{cx - w * .36},{base - h * .65} C{cx - w * .44},{base - h * .45} {cx - w * .42},{base - h * .25} {cx - w * .3},{base - h * .1}" stroke="#fff3d6" stroke-width="{max(2, w * .04):.1f}" fill="none" opacity=".35" stroke-linecap="round"/>')


def jug(s, cx, base, w, h, c1, c2):
    jar(s, cx, base, w, h, c1, c2)
    s.add(f'<path d="M{cx + w * .2},{base - h * .92} C{cx + w * .65},{base - h * .95} {cx + w * .7},{base - h * .55} {cx + w * .42},{base - h * .45}" stroke="{c2}" stroke-width="{w * .08:.1f}" fill="none"/>')


def table(s, y, x0=140, x1=660, depth=26, front=60):
    s.add(f'<polygon points="{x0 + 30},{y} {x1 - 30},{y} {x1},{y + depth} {x0},{y + depth}" fill="{s.lin([(0, "#8a5a32"), (1, "#a8703e")])}"/>',
          f'<rect x="{x0}" y="{y + depth}" width="{x1 - x0}" height="{front}" fill="{s.lin([(0, "#5c3a1e"), (1, "#2c1a0c")])}"/>')
    r = random.Random(y)
    for _ in range(6):
        yy = y + r.uniform(4, depth - 3)
        s.add(f'<path d="M{x0 + 40 + r.uniform(0, 80):.0f},{yy:.0f} q120,{r.uniform(-3, 3):.1f} 300,0" stroke="#5a3519" stroke-width="1" fill="none" opacity=".35"/>')


def reeds(s, x0, x1, base, top, seed, color="#3e4a22", head="#6d6a2c", n=40):
    r = random.Random(seed)
    for _ in range(n):
        x = r.uniform(x0, x1)
        t = r.uniform(top, top + 120)
        lean = r.uniform(-30, 30)
        s.add(f'<path d="M{x:.0f},{base} Q{x + lean * .3:.0f},{(base + t) / 2:.0f} {x + lean:.0f},{t:.0f}" stroke="{color}" stroke-width="{r.uniform(2, 4):.1f}" fill="none"/>')
        if r.random() < .55:  # papyrus head: a small fan
            hx, hy = x + lean, t
            fan = " ".join(f"M{hx:.0f},{hy:.0f} l{14 * math.cos(a):.1f},{-14 * math.sin(a):.1f}" for a in [math.radians(d) for d in range(30, 160, 18)])
            s.add(f'<path d="{fan}" stroke="{head}" stroke-width="1.6" fill="none"/>')


def wheat_ear(s, x, base, tip_x, tip_y, color="#e8b558", dark="#9a6a28", size=1.0):
    s.add(f'<path d="M{x},{base} Q{(x + tip_x) / 2 + 10},{(base + tip_y) / 2} {tip_x},{tip_y}" stroke="{dark}" stroke-width="{2.4 * size:.1f}" fill="none"/>')
    ang = math.atan2(tip_y - base, tip_x - x)
    ux, uy = math.cos(ang), math.sin(ang)
    px, py = -uy, ux
    for k in range(9):
        t = k * 9 * size
        cx, cy = tip_x - ux * t, tip_y - uy * t
        for side in (-1, 1):
            gx, gy = cx + px * side * 5 * size, cy + py * side * 5 * size
            rot = math.degrees(ang) + 90 + side * 28
            s.add(f'<ellipse cx="{gx:.1f}" cy="{gy:.1f}" rx="{3.6 * size:.1f}" ry="{7.5 * size:.1f}" transform="rotate({rot:.0f} {gx:.1f} {gy:.1f})" fill="{color}" stroke="{dark}" stroke-width=".6"/>')
            s.add(f'<path d="M{gx:.1f},{gy:.1f} l{(ux * 26 + px * side * 8) * size:.1f},{(uy * 26 + py * side * 8) * size:.1f}" stroke="{color}" stroke-width=".8" opacity=".8"/>')


def stone_wall(s, x0, y0, x1, y1, row=34, base="#6b5640", seed=1, lit=None):
    s.add(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="{base}"/>')
    r = random.Random(seed)
    y, odd = y0, 0
    while y < y1:
        x = x0 - (r.uniform(10, 50) if odd else 0)
        while x < x1:
            w = r.uniform(50, 95)
            shade = r.uniform(-.12, .12)
            col = "#fff" if shade > 0 else "#000"
            s.add(f'<rect x="{x + 2:.0f}" y="{y + 2:.0f}" width="{w - 4:.0f}" height="{row - 4}" rx="4" fill="{col}" opacity="{abs(shade):.2f}"/>',
                  f'<path d="M{x + 3:.0f},{y + row - 2} h{w - 6:.0f}" stroke="#000" stroke-width="2" opacity=".18"/>')
            x += w
        y += row
        odd ^= 1


def bird(s, x, y, sc, flip=False, op=1, color="#140c10"):
    sy = -sc if flip else sc
    s.add(f'<path transform="translate({x},{y}) scale({sc},{sy})" d="M-30,-4 Q-16,-15 -4,-3 L0,-5 L4,-3 Q16,-15 30,-4 Q16,-6 6,2 Q2,9 0,9 Q-2,9 -6,2 Q-16,-6 -30,-4 Z" fill="{color}" opacity="{op}"/>')


CAMEL_STAND = ("M40,0 L40,-70 C28,-85 18,-105 12,-122 L-18,-126 C-26,-128 -26,-138 -18,-140 L2,-143 C14,-140 20,-130 24,-118 "
               "C30,-102 38,-96 50,-104 C62,-130 78,-152 98,-152 C120,-152 140,-128 160,-112 C176,-104 180,-90 172,-74 "
               "L170,0 L161,0 L158,-58 L150,0 L141,0 L140,-62 L72,-62 L69,0 L60,0 L57,-60 L50,0 Z")
CAMEL_KNEEL = ("M0,0 L185,0 C190,-25 175,-50 155,-58 C135,-95 100,-100 80,-85 C70,-78 62,-70 55,-62 C50,-80 46,-100 38,-112 "
               "C34,-120 28,-124 20,-124 L0,-122 C-8,-121 -9,-111 -1,-110 L20,-108 C25,-95 28,-70 22,-40 C18,-20 8,-10 0,0 Z")


def sheep(s, x, y, sc=1.0, flip=False):
    fx = -sc if flip else sc
    wool = "".join(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="#efe3c8"/>' for cx, cy, rr in
                   [(-22, -30, 16), (-6, -36, 17), (12, -34, 16), (24, -26, 14), (-26, -18, 13), (0, -20, 18), (20, -16, 14)])
    s.add(f'<g transform="translate({x},{y}) scale({fx},{sc})">'
          f'<path d="M-18,-10 v12 M-8,-8 v12 M12,-8 v12 M20,-10 v12" stroke="#2a1d14" stroke-width="4" stroke-linecap="round"/>'
          f'{wool}<ellipse cx="-38" cy="-30" rx="10" ry="13" fill="#3a2a1e" transform="rotate(-25 -38 -30)"/>'
          f'<ellipse cx="-31" cy="-40" rx="7" ry="4" fill="#3a2a1e" transform="rotate(-30 -31 -40)"/>'
          f'<circle cx="-4" cy="-34" r="20" fill="#fff8e6" opacity=".25"/></g>')


# ---------- the 19 scenes ----------
def crown():
    s = Scene()
    interior(s, wall=("#3b1f3a", "#140a14"), light=(400, 230), lc="#f0b04e", lop=.4, floor_y=470)
    for x in (110, 690):
        candle(s, x, 360, 110, 18)
    s.add(f'<path d="M200,360 C200,320 260,300 400,300 C540,300 600,320 600,360 C600,400 540,420 400,420 C260,420 200,400 200,360 Z" fill="{s.lin([(0, "#7a3a84"), (1, "#2e1035")])}"/>',
          f'<path d="M220,350 C260,322 540,322 580,350" stroke="#b07ac0" stroke-width="2" fill="none" opacity=".45"/>')
    for x, y in ((205, 362), (595, 362)):
        s.add(f'<path d="M{x},{y} l-6,34 l12,0 Z" fill="#d9a441"/>')
    gold = s.lin([(0, "#fff0b5"), (.35, "#e7b44a"), (.7, "#a8701e"), (1, "#f2cd74")], 0, 0, 1, 1)
    s.add(f'<polygon points="290,330 290,180 318,250 345,140 372,236 400,110 428,236 455,140 482,250 510,180 510,330" fill="{gold}" stroke="#7d5113" stroke-width="2"/>',
          f'<rect x="282" y="290" width="236" height="46" rx="8" fill="{gold}" stroke="#7d5113" stroke-width="2"/>')
    for x, y in ((290, 172), (345, 132), (400, 100), (455, 132), (510, 172)):
        s.add(f'<circle cx="{x}" cy="{y}" r="10" fill="{s.rad([(0, "#ffffff"), (1, "#d8cfc0")], .35, .35, .7)}"/>')
    for i, x in enumerate(range(310, 500, 32)):
        col = ("#c4213a", "#1f8a5b")[i % 2]
        s.add(f'<ellipse cx="{x}" cy="313" rx="9" ry="11" fill="{col}" stroke="#7d5113" stroke-width="1.5"/>',
              f'<circle cx="{x - 3}" cy="309" r="2.5" fill="#fff" opacity=".7"/>')
    for x in range(292, 512, 11):
        s.add(f'<circle cx="{x}" cy="296" r="2.6" fill="#fdf8ee"/><circle cx="{x}" cy="331" r="2.6" fill="#fdf8ee"/>')
    s.add('<ellipse cx="400" cy="200" rx="15" ry="20" fill="#c4213a" stroke="#7d5113" stroke-width="2"/>',
          '<ellipse cx="345" cy="222" rx="9" ry="12" fill="#2a63b8" stroke="#7d5113" stroke-width="1.5"/>',
          '<ellipse cx="455" cy="222" rx="9" ry="12" fill="#2a63b8" stroke="#7d5113" stroke-width="1.5"/>',
          '<circle cx="395" cy="193" r="4" fill="#fff" opacity=".8"/>')
    for x, y, r in ((372, 150, 9), (470, 300, 7), (318, 268, 6)):
        s.add(f'<path d="M{x},{y - r} L{x + r * .25},{y - r * .25} L{x + r},{y} L{x + r * .25},{y + r * .25} L{x},{y + r} L{x - r * .25},{y + r * .25} L{x - r},{y} L{x - r * .25},{y - r * .25} Z" fill="#fff" opacity=".85"/>')
    return s


def remedies():
    s = Scene()
    interior(s, light=(560, 160), lc="#ffd18a", lop=.4, floor_y=470)
    s.add('<polygon points="560,0 700,0 560,380 330,380" fill="#ffe2a8" opacity=".12"/>',
          '<rect x="600" y="40" width="120" height="150" rx="60" fill="#ffe6b0" opacity=".25"/>',
          '<path d="M660,40 v150 M600,115 h120" stroke="#3b2414" stroke-width="5" opacity=".5"/>')
    table(s, 360, front=70)
    jar(s, 230, 372, 110, 150, "#b9763d", "#5e3518")
    s.add('<rect x="205" y="214" width="50" height="10" rx="3" fill="#d9c49a"/>')
    jar(s, 325, 372, 54, 92, "#8fc7a0", "#2f6b4d", rim="#c9a87a")
    jar(s, 385, 372, 46, 120, "#e8b65a", "#8a5a12", rim="#c9a87a")
    s.add('<rect x="374" y="244" width="22" height="12" rx="3" fill="#7a4a24"/>',
          '<rect x="315" y="272" width="20" height="10" rx="3" fill="#7a4a24"/>')
    mortar = s.lin([(0, "#cfc2a8"), (1, "#7d7262")], 0, 0, 1, 0)
    s.add(f'<path d="M440,318 L560,318 C556,352 534,372 500,374 C466,372 444,352 440,318 Z" fill="{mortar}"/>',
          '<ellipse cx="500" cy="318" rx="60" ry="10" fill="#4e463a"/>',
          '<ellipse cx="500" cy="318" rx="50" ry="6" fill="#6f8a3a" opacity=".8"/>',
          '<rect x="512" y="250" width="16" height="84" rx="8" fill="#d8cbb0" transform="rotate(28 520 292)"/>')
    for i in range(7):  # herb bundle
        a = -60 + i * 9
        s.add(f'<path d="M610,372 q{8 + i * 2},-60 {30 * math.sin(math.radians(a)) + 20:.0f},-120" stroke="#5d6b2c" stroke-width="2.4" fill="none"/>')
        for k in range(4):
            lx, ly = 612 + (30 * math.sin(math.radians(a)) + 20) * (k + 1) / 5, 372 - 120 * (k + 1) / 5
            s.add(f'<ellipse cx="{lx:.0f}" cy="{ly:.0f}" rx="9" ry="4" fill="#87953e" transform="rotate({a - 30 + k * 25} {lx:.0f} {ly:.0f})"/>')
    s.add('<rect x="600" y="340" width="26" height="8" rx="3" fill="#b0874a"/>')
    for x, a in ((470, 20), (520, -40), (290, 60), (575, 10)):
        s.add(f'<ellipse cx="{x}" cy="380" rx="8" ry="3.5" fill="#8a8f3e" transform="rotate({a} {x} 380)"/>')
    return s


def ravens():
    s = Scene()
    sky(s, [(0, "#1d1424"), (.45, "#4b2a3a"), (.75, "#a5503a"), (1, "#e08a4c")])
    sun(s, 560, 330, 26, "#ffd9a0", "#e0743a")
    r = random.Random(3)
    for _ in range(9):
        x, y = r.uniform(-50, 850), r.uniform(30, 200)
        s.add(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r.uniform(120, 220):.0f}" ry="{r.uniform(22, 40):.0f}" fill="#1a1018" opacity="{r.uniform(.35, .6):.2f}"/>')
    hills(s, 350, 70, "#3b2028", 5, 70)
    hills(s, 400, 60, "#24131a", 7, 55)
    hills(s, 450, 40, "#120a0d", 9, 45)
    for x, y, sc, fl in ((300, 150, 1.6, False), (380, 110, 1.2, True), (450, 170, 1.9, False), (520, 120, 1.1, False),
                         (240, 210, 1.0, True), (600, 190, 1.4, True), (350, 240, 1.3, False), (680, 140, .9, False),
                         (180, 130, .8, False), (470, 250, 1.0, True), (560, 80, .8, True), (410, 300, .9, False)):
        bird(s, x, y, sc, fl)
    return s


def window_rope():
    s = Scene()
    sky(s, [(0, "#070b1f"), (1, "#26305a")])
    stars(s, 70, 4, 520, 0, 230)
    moon(s, 110, 110, 34)
    stone_wall(s, 230, 0, 800, 600, 36, "#4a4a5e", seed=4)
    s.add(f'<rect x="230" y="0" width="570" height="600" fill="{s.lin([(0, "#0a0d24", .2), (1, "#05060f", .65)])}"/>',
          '<rect x="230" y="0" width="14" height="600" fill="#000" opacity=".35"/>')
    s.glow(500, 190, 230, "#ffb556", .5)
    s.add(f'<path d="M430,290 L430,160 A70,70 0 0 1 570,160 L570,290 Z" fill="#1f140c" stroke="#8a7a66" stroke-width="10"/>',
          f'<path d="M444,286 L444,164 A56,56 0 0 1 556,164 L556,286 Z" fill="{s.lin([(0, "#ffd08a"), (1, "#c7782e")])}"/>',
          '<rect x="420" y="288" width="160" height="14" rx="3" fill="#9b8b74"/>')
    rope = s.lin([(0, "#c9a066"), (1, "#7a5a32")], 0, 0, 1, 0)
    s.add(f'<path d="M520,292 C540,330 505,380 528,430 C548,480 515,530 532,600" stroke="{rope}" stroke-width="8" fill="none" stroke-linecap="round"/>',
          '<path d="M520,292 C540,330 505,380 528,430 C548,480 515,530 532,600" stroke="#5a3e1c" stroke-width="8" fill="none" stroke-dasharray="3 7" opacity=".6"/>',
          '<path d="M505,288 q15,-18 30,0 q-6,16 -15,10 q-9,6 -15,-10 Z" fill="#a07a46"/>',
          '<rect x="520" y="170" width="6" height="120" fill="#a07a46"/>')
    return s


def bed():
    s = Scene()
    interior(s, wall=("#4a301e", "#1c1009"), light=(620, 260), lc="#ffb655", lop=.45, floor_y=440)
    wood = s.lin([(0, "#8a5a30"), (1, "#4a2c14")])
    s.add(f'<path d="M170,330 L170,190 C170,150 210,130 250,140 C300,100 500,100 550,140 C590,130 630,150 630,190 L630,330 Z" fill="{wood}" stroke="#2e1a0b" stroke-width="3"/>',
          '<path d="M215,300 L215,200 C260,160 540,160 585,200 L585,300" stroke="#c58f52" stroke-width="3" fill="none" opacity=".55"/>',
          '<circle cx="400" cy="170" r="16" fill="none" stroke="#c58f52" stroke-width="3" opacity=".6"/>',
          '<path d="M380,170 h40 M400,150 v40" stroke="#c58f52" stroke-width="2" opacity=".45"/>')
    for x in (170, 630):
        s.add(f'<rect x="{x - 14}" y="150" width="28" height="270" rx="6" fill="{wood}" stroke="#2e1a0b" stroke-width="2"/>',
              f'<circle cx="{x}" cy="146" r="16" fill="#9a6838" stroke="#2e1a0b" stroke-width="2"/>')
    linen = s.lin([(0, "#f6ecd6"), (1, "#c9b48e")])
    s.add(f'<path d="M190,300 L610,300 L640,400 L160,400 Z" fill="{linen}"/>',
          '<rect x="160" y="398" width="480" height="30" rx="4" fill="#5e3a1c"/>',
          f'<ellipse cx="300" cy="300" rx="86" ry="26" fill="#fdf6e6"/><ellipse cx="500" cy="300" rx="86" ry="26" fill="#fdf6e6"/>',
          '<path d="M210,340 C330,325 470,355 600,338 M200,370 C340,360 460,385 620,368" stroke="#b39c74" stroke-width="2" fill="none" opacity=".6"/>')
    s.add('<rect x="680" y="330" width="70" height="90" rx="4" fill="#4a2c14"/>')
    oil_lamp(s, 720, 330, 1.0)
    return s


def newborns():
    s = Scene()
    interior(s, wall=("#5a3b26", "#22140b"), light=(400, 200), lc="#ffd9a0", lop=.4, floor_y=420)
    s.add(f'<path d="M110,170 L690,170 L730,420 L70,420 Z" fill="{s.lin([(0, "#c9a46a"), (1, "#8e6a3a")])}"/>')
    for y in range(180, 420, 14):
        s.add(f'<path d="M{110 - (y - 170) * .16:.0f},{y} H{690 + (y - 170) * .16:.0f}" stroke="#6e4e26" stroke-width="1.5" opacity=".35"/>')
    for i, (x, rot) in enumerate(((190, -6), (310, 3), (430, -3), (550, 5), (650, -4))):
        wraps = (("#9cc0ea", "#4f78ad"), ("#87addb", "#3f6a9f"))[i % 2]
        bundle(s, x, 285, .95, wraps, rot)
    return s


def ark():
    s = Scene()
    sky(s, [(0, "#d9c9a8"), (.5, "#f3d08e"), (1, "#f6b56a")])
    sun(s, 560, 200, 30, "#fff6dc", "#ffcf80")
    s.add(f'<rect x="0" y="300" width="800" height="300" fill="{s.lin([(0, "#8f8a6a"), (.3, "#4e5a4a"), (1, "#141a16")])}"/>')
    s.add('<rect x="0" y="295" width="800" height="30" fill="#fff4dc" opacity=".35" filter="url(#soft)"/>')
    for i in range(10):
        y = 330 + i * 14
        s.add(f'<path d="M{(i * 97) % 600},{y} h{80 + i * 10}" stroke="#ffe7b0" stroke-width="1.5" opacity="{.35 - i * .025:.2f}"/>')
    reeds(s, -20, 260, 420, 110, 11, n=55)
    reeds(s, 560, 830, 420, 120, 12, n=55)
    s.add('<ellipse cx="400" cy="372" rx="140" ry="16" fill="#000" opacity=".25"/>')
    basket = s.lin([(0, "#c08a44"), (1, "#5c3a17")])
    s.add(f'<path d="M280,320 C285,365 515,365 520,320 Z" fill="{basket}" stroke="#3e260e" stroke-width="2"/>',
          '<ellipse cx="400" cy="320" rx="120" ry="24" fill="#3a2410"/>')
    for k in range(1, 4):
        s.add(f'<path d="M{282 + k * 2},{320 + k * 10} C{300},{338 + k * 9} {500},{338 + k * 9} {518 - k * 2},{320 + k * 10}" stroke="#3e260e" stroke-width="1.6" fill="none" opacity=".6"/>')
    for x in range(300, 510, 20):
        s.add(f'<path d="M{x},{326} l-3,24" stroke="#e0b06a" stroke-width="1.2" opacity=".5"/>')
    s.add('<ellipse cx="400" cy="318" rx="96" ry="17" fill="#efe1c2"/>',
          f'<circle cx="440" cy="311" r="18" fill="{s.rad([(0, "#f7d3b5"), (1, "#dda283")], .45, .4, .6)}"/>',
          '<path d="M431,311 q4,3 7,0 M442,311 q4,3 7,0" stroke="#7a4a35" stroke-width="1.6" fill="none"/>',
          '<path d="M300,320 C360,300 400,330 460,318" stroke="#d2c19c" stroke-width="3" fill="none"/>',
          '<ellipse cx="400" cy="320" rx="130" ry="10" fill="none" stroke="#ffe7b0" stroke-width="1.5" opacity=".35"/>')
    return s


def baby():
    s = Scene()
    interior(s, wall=("#2e1d14", "#0e0806"), light=(260, 230), lc="#ffb04a", lop=.5, floor_y=430)
    stone_wall(s, 0, 0, 800, 430, 40, "#3a2a1e", seed=8)
    s.add(f'<rect width="800" height="430" fill="{s.rad([(0, "#000", 0), (1, "#000", .7)], .35, .45, .7)}"/>')
    s.glow(250, 230, 300, "#ffb04a", .45)
    s.add(f'<path d="M240,330 C260,300 560,300 580,330 L600,400 L220,400 Z" fill="{s.lin([(0, "#8a2c2a"), (1, "#4a1412")])}"/>',
          '<path d="M260,345 C350,330 470,330 570,345" stroke="#c9645a" stroke-width="2" fill="none" opacity=".5"/>')
    bundle(s, 420, 300, 1.15, ("#f4ead2", "#c8b48c"), 78)
    candle(s, 190, 390, 90, 18)
    return s


def wheat():
    s = Scene()
    sky(s, [(0, "#2c1f3e"), (.4, "#8a3f43"), (.7, "#e48a4a"), (1, "#f7c56e")])
    sun(s, 420, 300, 40)
    hills(s, 330, 18, "#7a4a2a", 21, 60, .8)
    s.add(f'<rect x="0" y="330" width="800" height="270" fill="{s.lin([(0, "#b9792e"), (.4, "#6b3d16"), (1, "#140b05")])}"/>')
    r = random.Random(9)
    for _ in range(140):
        x = r.uniform(0, 800)
        y = r.uniform(335, 400)
        s.add(f'<path d="M{x:.0f},{y + 30:.0f} l{r.uniform(-4, 4):.1f},-30" stroke="#e2a24c" stroke-width="1.4" opacity=".55"/>')
    for x, tx, ty, sz in ((90, 120, 160, 1.4), (190, 200, 110, 1.6), (290, 270, 180, 1.3), (520, 540, 130, 1.5),
                          (620, 600, 190, 1.3), (720, 700, 140, 1.6), (360, 350, 230, 1.1), (450, 470, 210, 1.2)):
        wheat_ear(s, x, 600, tx, ty, "#f0c060", "#8a5a1e", sz)
    return s


def provisions():
    s = Scene()
    sky(s, [(0, "#e9b56a"), (.6, "#f3d08c"), (1, "#f7dca0")])
    sun(s, 640, 140, 32)
    s.add('<path d="M0,330 C200,250 500,260 800,300 L800,600 L0,600 Z" fill="#9a7a3a"/>',
          f'<path d="M0,380 C250,330 550,340 800,370 L800,600 L0,600 Z" fill="{s.lin([(0, "#7a5a26"), (1, "#1c1207")])}"/>')
    for x, y, sc, fl in ((600, 300, 1.0, True), (680, 312, .9, False), (540, 318, .85, True)):
        sheep(s, x, y, sc, fl)
    s.add(f'<path d="M110,360 L520,350 L560,420 L80,430 Z" fill="{s.lin([(0, "#e9dcc0"), (1, "#b8a27a")])}"/>')
    for x, y, rx in ((170, 365, 46), (255, 360, 42), (215, 340, 40)):
        s.add(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{rx * .55:.0f}" fill="{s.rad([(0, "#e3a85a"), (1, "#8a521e")], .4, .35, .7)}"/>',
              f'<path d="M{x - rx * .5:.0f},{y - 6} q{rx * .5:.0f},-8 {rx:.0f},0" stroke="#f2cf92" stroke-width="2" fill="none" opacity=".7"/>')
    jug(s, 340, 380, 70, 110, "#a85a34", "#4e2412")
    jug(s, 410, 385, 56, 84, "#b8683a", "#5a2a14")
    s.add('<path d="M480,270 q20,10 18,40" stroke="#6b4a1e" stroke-width="3" fill="none"/>')
    r = random.Random(10)
    for _ in range(26):
        x, y = 478 + r.uniform(-14, 34), 310 + r.uniform(0, 60)
        s.add(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="6" ry="9" fill="#6e3414" stroke="#3a1a08" stroke-width="1"/>')
    s.add('<path d="M470,330 q30,30 60,40" stroke="#f0d8a8" stroke-width="1.5" fill="none" opacity=".3"/>')
    return s


def gleanings():
    s = Scene()
    sky(s, [(0, "#3a2440"), (.45, "#a24e3e"), (.8, "#f09a50"), (1, "#f8cc78")])
    sun(s, 600, 270, 34)
    hills(s, 290, 30, "#6a3a3a", 31, 70, .9)
    s.add(f'<rect x="0" y="290" width="800" height="310" fill="{s.lin([(0, "#c08436"), (.45, "#6a3e16"), (1, "#140b05")])}"/>')
    r = random.Random(12)
    for _ in range(900):  # stubble, scattered, growing toward the front
        t = r.random() ** 1.6
        y = 300 + t * 150
        x = r.uniform(0, 800)
        h = 3 + t * 10
        s.add(f'<path d="M{x:.0f},{y:.0f} l{r.uniform(-1.5, 1.5):.1f},-{h:.1f}" stroke="#e7b660" stroke-width="{.9 + t * 1.2:.1f}" opacity="{.35 + t * .3:.2f}"/>')
    s.add('<polygon points="0,250 220,262 160,420 0,430" fill="#8a5a1e" opacity=".55"/>')
    for _ in range(90):  # the corner left uncut
        x = r.uniform(0, 200)
        top = 255 + x * .06 + r.uniform(0, 30)
        s.add(f'<path d="M{x:.0f},{min(430, top + 140):.0f} q4,-60 {r.uniform(-6, 6):.1f},-{140:.0f}" stroke="#d99c44" stroke-width="1.6" fill="none" opacity=".85"/>',
              f'<ellipse cx="{x:.0f}" cy="{top:.0f}" rx="3" ry="9" fill="#f2c264"/>')
    for _ in range(14):  # fallen stalks
        x, y, a = r.uniform(260, 700), r.uniform(360, 420), r.uniform(-40, 40)
        s.add(f'<g transform="rotate({a:.0f} {x:.0f} {y:.0f})"><path d="M{x - 30:.0f},{y:.0f} h52" stroke="#e2ae58" stroke-width="2"/><ellipse cx="{x + 28:.0f}" cy="{y:.0f}" rx="9" ry="3" fill="#f2c264"/></g>')
    sx, sy = 520, 330  # forgotten sheaf
    for k in range(-9, 10):
        s.add(f'<path d="M{sx + k * 3},{sy + 60} L{sx + k * 6},{sy - 60}" stroke="#e0a64e" stroke-width="2.4"/>',
              f'<ellipse cx="{sx + k * 6}" cy="{sy - 66}" rx="3.5" ry="10" fill="#f4c76a" transform="rotate({k * 3} {sx + k * 6} {sy - 66})"/>')
    s.add(f'<path d="M{sx - 26},{sy + 4} q26,10 52,0" stroke="#8a5a22" stroke-width="7" fill="none"/>',
          f'<ellipse cx="{sx}" cy="{sy + 64}" rx="46" ry="8" fill="#000" opacity=".3"/>')
    return s


def guest_house():
    s = Scene()
    sky(s, [(0, "#1b1838"), (.5, "#5a3a5a"), (.85, "#d0805a"), (1, "#f2b070")])
    stars(s, 30, 6, 140)
    s.add(f'<rect x="0" y="400" width="800" height="200" fill="{s.lin([(0, "#5a4030"), (1, "#120b06")])}"/>')
    s.add('<path d="M40,400 q20,-160 10,-230 M50,170 c-40,-10 -70,10 -80,30 M50,170 c40,-20 70,-10 85,10 M50,170 c-20,-30 -60,-40 -80,-30 M50,170 c30,-35 60,-40 80,-30 M50,170 c0,-30 10,-50 20,-55" stroke="#1d140e" stroke-width="7" fill="none" stroke-linecap="round"/>')
    stone_wall(s, 200, 150, 640, 410, 32, "#9a7a5a", seed=12)
    s.add(f'<rect x="200" y="150" width="440" height="260" fill="{s.lin([(0, "#2a1830", .35), (1, "#000", .35)], 0, 0, 1, 0)}"/>',
          '<rect x="190" y="138" width="460" height="16" rx="3" fill="#6e5038"/>',
          '<rect x="590" y="110" width="50" height="40" fill="#8a6a4a"/>')
    s.glow(420, 330, 220, "#ffb050", .55)
    s.add('<path d="M370,410 L370,290 A50,50 0 0 1 470,290 L470,410 Z" fill="#2a1508"/>',
          f'<path d="M380,410 L380,292 A40,40 0 0 1 460,292 L460,410 Z" fill="{s.lin([(0, "#ffe0a0"), (1, "#e08a38")])}"/>',
          '<polygon points="380,262 330,280 330,420 380,410" fill="#6b3f1c" stroke="#3a200c" stroke-width="2"/>',
          '<path d="M340,300 v100 M355,295 v110" stroke="#4a2a10" stroke-width="2" opacity=".6"/>',
          '<rect x="230" y="210" width="50" height="60" rx="25" fill="#ffc46e" opacity=".85"/>',
          '<rect x="560" y="210" width="50" height="60" rx="25" fill="#ffc46e" opacity=".85"/>')
    for x in (310, 530):
        s.add(f'<rect x="{x - 3}" y="300" width="6" height="22" fill="#3a2410"/>')
        oil_lamp(s, x + 18, 300, .55)
    s.add(f'<polygon points="380,410 460,410 560,600 290,600" fill="#ffc46e" opacity=".14"/>')
    return s


def tent():
    s = Scene()
    sky(s, [(0, "#2a1c3c"), (.45, "#9a4840"), (.8, "#f0984c"), (1, "#f9d07a")])
    sun(s, 640, 300, 36)
    dunes(s, 340, "#b87440", 0, 16)
    dunes(s, 390, "#7a4422", 2, 12)
    s.add(f'<rect x="0" y="410" width="800" height="190" fill="{s.lin([(0, "#5e341a"), (1, "#110905")])}"/>')
    s.add('<path d="M120,412 L128,300 M128,300 C70,300 40,280 50,262 C80,240 200,240 230,262 C240,282 190,300 128,300 Z" stroke="#1a0f0a" stroke-width="10" fill="#1f130c"/>',
          '<path d="M128,330 l-30,-28 M128,316 l34,-16" stroke="#1a0f0a" stroke-width="6"/>')
    goat = s.lin([(0, "#3a2a20"), (1, "#1a120c")])
    s.add(f'<path d="M260,420 L300,250 L420,220 L540,250 L600,420 Z" fill="{goat}"/>',
          '<path d="M300,250 L420,220 L540,250 L560,262 L420,236 L285,262 Z" fill="#4a3628"/>')
    for k in range(6):
        s.add(f'<path d="M{276 + k * 2},{360 - k * 22} L{586 - k * 4},{360 - k * 22}" stroke="#6a5038" stroke-width="3" opacity=".45"/>')
    s.add('<path d="M240,420 L272,330 L300,420 Z" fill="#2a1d14"/><path d="M620,420 L588,330 L560,420 Z" fill="#2a1d14"/>')
    s.glow(430, 360, 200, "#ffb050", .55)
    lit = s.lin([(0, "#ffe2a0"), (1, "#e48a38")])
    s.add(f'<path d="M390,420 L405,300 L455,300 L470,420 Z" fill="{lit}"/>',
          f'<path d="M268,420 L284,350 L300,420 Z" fill="{lit}" opacity=".9"/>',
          f'<path d="M590,420 L576,350 L560,420 Z" fill="{lit}" opacity=".9"/>',
          '<path d="M385,420 L400,300 L380,310 L362,420 Z" fill="#4a3628"/>',
          '<path d="M475,420 L460,300 L480,310 L498,420 Z" fill="#4a3628"/>',
          f'<polygon points="390,420 470,420 540,600 330,600" fill="#ffc46e" opacity=".12"/>')
    return s


def long_arm():
    s = Scene()
    sky(s, [(0, "#e2c48e"), (.6, "#f2c47a"), (1, "#f6b062")])
    sun(s, 220, 170, 28, "#fff6dc", "#ffcc78")
    s.add(f'<rect x="0" y="290" width="800" height="310" fill="{s.lin([(0, "#a08a5a"), (.3, "#56603e"), (1, "#121812")])}"/>')
    for i in range(9):
        s.add(f'<path d="M{(i * 131) % 650},{320 + i * 15} h{90 + i * 8}" stroke="#ffe7b0" stroke-width="1.5" opacity="{.35 - i * .03:.2f}"/>')
    reeds(s, -20, 200, 410, 100, 21, n=45)
    reeds(s, 640, 830, 410, 120, 22, n=35)
    bx, by = 290, 345
    s.add(f'<path d="M{bx - 85},{by - 20} C{bx - 80},{by + 18} {bx + 80},{by + 18} {bx + 85},{by - 20} Z" fill="{s.lin([(0, "#c08a44"), (1, "#5c3a17")])}" stroke="#3e260e" stroke-width="2"/>',
          f'<ellipse cx="{bx}" cy="{by - 20}" rx="85" ry="17" fill="#e8d8b4"/>',
          f'<path d="M{bx - 80},{by - 4} C{bx - 40},{by + 10} {bx + 40},{by + 10} {bx + 80},{by - 4}" stroke="#3e260e" stroke-width="1.5" fill="none" opacity=".6"/>',
          f'<ellipse cx="{bx}" cy="{by + 14}" rx="100" ry="8" fill="#ffe7b0" opacity=".2"/>')
    sleeve = s.lin([(0, "#f4ead6"), (1, "#b9a682")], 0, 0, 0, 1)
    s.add(f'<path d="M820,210 C700,230 560,262 430,300 L436,330 C570,300 710,292 820,300 Z" fill="{sleeve}"/>',
          '<path d="M800,250 C700,262 600,280 480,306" stroke="#a8946e" stroke-width="2" fill="none" opacity=".6"/>',
          '<path d="M430,300 C420,302 410,310 408,318 L436,330 Z" fill="#e6d9be"/>')
    skin = s.lin([(0, "#e8b896"), (1, "#c48a68")])
    s.add(f'<path d="M412,306 C396,304 378,306 366,312 C356,316 352,322 358,326 L388,326 C398,334 414,334 426,326 Z" fill="{skin}"/>',
          '<path d="M366,312 C360,306 352,306 350,310" stroke="#c48a68" stroke-width="7" fill="none" stroke-linecap="round"/>',
          '<path d="M372,318 h18 M370,322 h20" stroke="#a87050" stroke-width="1" opacity=".5"/>')
    s.glow(330, 320, 90, "#fff2c8", .35)
    return s


def flour_oil():
    s = Scene()
    interior(s, wall=("#4e3322", "#1c1009"), light=(170, 150), lc="#ffd590", lop=.45, floor_y=470)
    s.add('<rect x="80" y="50" width="130" height="150" rx="6" fill="#ffe8b8" opacity=".3"/>',
          '<path d="M145,50 v150 M80,125 h130" stroke="#3b2414" stroke-width="6" opacity=".6"/>',
          '<polygon points="80,50 210,50 520,380 250,380" fill="#ffe2a8" opacity=".1"/>')
    table(s, 360, 120, 680, 26, 80)
    jar(s, 330, 372, 150, 190, "#b8744a", "#5a3018")
    s.add('<ellipse cx="330" cy="182" rx="36" ry="9" fill="#f6f0e2"/>',
          '<path d="M300,182 C310,170 350,168 362,182 Z" fill="#fbf7ee"/>',
          '<path d="M270,240 C300,250 360,250 392,240" stroke="#e0b07a" stroke-width="3" fill="none" opacity=".5"/>',
          '<path d="M268,262 C300,272 360,272 394,262" stroke="#3a1c0c" stroke-width="2" fill="none" opacity=".5"/>')
    jug(s, 490, 372, 70, 100, "#a65e38", "#4a2410")
    s.add('<ellipse cx="490" cy="276" rx="9" ry="3" fill="#d4b448" opacity=".9"/>',
          '<path d="M490,278 q2,10 0,16" stroke="#e2c660" stroke-width="2" opacity=".7"/>')
    s.add('<path d="M380,384 C400,376 440,378 456,386 C470,392 430,398 400,394 C384,392 372,390 380,384 Z" fill="#f6f0e2" opacity=".95"/>')
    r = random.Random(15)
    for _ in range(26):
        s.add(f'<circle cx="{r.uniform(360, 480):.0f}" cy="{r.uniform(378, 396):.0f}" r="{r.uniform(.8, 2):.1f}" fill="#f6f0e2" opacity=".8"/>')
    for _ in range(30):
        s.add(f'<circle cx="{r.uniform(150, 450):.0f}" cy="{r.uniform(90, 360):.0f}" r="{r.uniform(.6, 1.6):.1f}" fill="#fff4d6" opacity="{r.uniform(.2, .6):.2f}"/>')
    return s


def upper_room():
    s = Scene()
    interior(s, wall=("#5a3a24", "#22140a"), light=(470, 250), lc="#ffb655", lop=.5, floor_y=420)
    for x in range(0, 801, 100):
        s.add(f'<rect x="{x - 8}" y="0" width="16" height="30" fill="#3a2212"/>')
    s.add('<rect x="0" y="28" width="800" height="8" fill="#2a180c"/>')
    s.add('<rect x="600" y="90" width="110" height="110" rx="55" fill="#141a38"/>')
    stars(s, 14, 16, 190, 612, 698)
    s.add('<path d="M655,90 v110 M600,145 h110" stroke="#3a2414" stroke-width="5"/>',
          '<rect x="600" y="90" width="110" height="110" rx="55" fill="none" stroke="#7a5a3a" stroke-width="6"/>')
    linen = s.lin([(0, "#f2e6cc"), (1, "#c2ab84")])
    s.add('<rect x="60" y="250" width="16" height="170" fill="#5a361a"/><rect x="290" y="300" width="14" height="120" fill="#5a361a"/>',
          f'<path d="M66,300 L296,320 L300,380 L66,372 Z" fill="{linen}"/>',
          '<rect x="60" y="370" width="246" height="20" fill="#6b4220"/>',
          '<ellipse cx="110" cy="300" rx="40" ry="16" fill="#fbf4e4"/>')
    s.add(f'<path d="M390,320 L560,320 L572,334 L378,334 Z" fill="{s.lin([(0, "#9a6438"), (1, "#7a4a24")])}"/>',
          '<rect x="390" y="334" width="10" height="86" fill="#4a2c14"/><rect x="550" y="334" width="10" height="86" fill="#4a2c14"/>')
    oil_lamp(s, 485, 320, .9)
    s.add('<path d="M620,420 L620,330 L690,330 L690,420 M620,360 L690,360 M690,330 L695,250 M626,330 L630,250 M630,250 L695,250 M630,280 L694,280" stroke="#5a361a" stroke-width="9" fill="none" stroke-linecap="round"/>')
    return s


def bridal_gown():
    s = Scene()
    interior(s, wall=("#5a4232", "#20150d"), light=(560, 200), lc="#ffe0a8", lop=.45, floor_y=460)
    s.add('<rect x="560" y="40" width="160" height="300" rx="80" fill="#ffefc8" opacity=".35"/>',
          '<path d="M640,40 v300 M560,180 h160" stroke="#3b2414" stroke-width="6" opacity=".55"/>',
          '<polygon points="560,40 720,40 520,470 260,470" fill="#fff0c8" opacity=".09"/>',
          '<path d="M545,30 C520,140 530,260 548,350 L530,350 C510,250 505,120 530,30 Z" fill="#b28a66" opacity=".7"/>')
    s.add('<rect x="345" y="70" width="10" height="40" fill="#5a3a20"/><ellipse cx="350" cy="68" rx="16" ry="10" fill="#7a5232"/>')
    gown = s.lin([(0, "#fffaf0"), (.6, "#efe4cf"), (1, "#c9b896")], 0, 0, 1, 0)
    s.add(f'<path d="M318,110 C330,100 370,100 382,110 L410,124 C420,160 424,210 426,240 L410,244 C404,212 400,182 394,160 '
          f'L392,220 C420,300 470,380 500,450 C420,468 280,468 200,450 C230,380 280,300 308,220 L306,160 C300,182 296,212 290,244 L274,240 '
          f'C276,210 280,160 290,124 Z" fill="{gown}" stroke="#bfae8c" stroke-width="1.5"/>',
          '<path d="M326,104 C338,96 362,96 374,104 L372,94 C360,88 340,88 328,94 Z" fill="#f6eedf"/>',
          '<path d="M308,220 C330,230 370,230 392,220" stroke="#d6c7a8" stroke-width="3" fill="none"/>',
          '<path d="M300,260 C290,330 270,400 240,452 M350,240 L350,462 M400,260 C410,330 430,400 460,452" stroke="#d8caae" stroke-width="2" fill="none" opacity=".7"/>')
    r = random.Random(17)
    for _ in range(60):
        y = r.uniform(130, 440)
        half = 20 + (y - 130) * .42
        x = 350 + r.uniform(-half, half) * .8
        s.add(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(1, 2.2):.1f}" fill="#fff" opacity=".7"/>')
    s.add('<ellipse cx="350" cy="462" rx="160" ry="10" fill="#000" opacity=".3"/>')
    return s


def red_cord():
    s = Scene()
    sky(s, [(0, "#1f1a3c"), (.5, "#6a3a5a"), (.85, "#d77a52"), (1, "#f2b06c")])
    stars(s, 25, 18, 110)
    stone_wall(s, 0, 150, 800, 600, 40, "#a07c56", seed=18)
    s.add(f'<rect x="0" y="150" width="800" height="450" fill="{s.lin([(0, "#3a1c2c", .25), (1, "#0c0606", .75)])}"/>')
    for x in range(0, 800, 80):
        s.add(f'<rect x="{x}" y="118" width="48" height="36" fill="#93704c"/>')
    s.add('<rect x="0" y="150" width="800" height="8" fill="#000" opacity=".25"/>')
    s.glow(420, 250, 160, "#ffb050", .5)
    s.add('<rect x="370" y="200" width="100" height="100" fill="#2a160a" stroke="#6e5034" stroke-width="8"/>',
          f'<rect x="380" y="210" width="80" height="84" fill="{s.lin([(0, "#ffd590"), (1, "#c9742e")])}"/>',
          '<rect x="362" y="298" width="116" height="12" fill="#8a6a46"/>')
    cord = s.lin([(0, "#e0303a"), (1, "#8a0f18")], 0, 0, 1, 0)
    s.add(f'<path d="M430,300 C440,360 418,420 434,480 C446,530 428,570 436,600" stroke="{cord}" stroke-width="7" fill="none" stroke-linecap="round"/>',
          '<path d="M430,300 C440,360 418,420 434,480 C446,530 428,570 436,600" stroke="#ff8a8a" stroke-width="2" fill="none" opacity=".35"/>',
          '<path d="M418,296 q12,-14 24,0 q-12,12 -24,0 Z" fill="#c0202a"/>')
    s.glow(432, 380, 70, "#ff4a4a", .18)
    return s


def camels():
    s = Scene()
    sky(s, [(0, "#2a1c3c"), (.45, "#a04c3c"), (.8, "#f29a4c"), (1, "#fbd27a")])
    sun(s, 560, 290, 40)
    dunes(s, 330, "#c07a42", 1, 14)
    dunes(s, 380, "#7c4524", 3, 10)
    s.add(f'<rect x="0" y="400" width="800" height="200" fill="{s.lin([(0, "#5e331a"), (1, "#100804")])}"/>')
    sil = "#1c110b"
    s.add(f'<path transform="translate(372,402) scale(1.05)" d="{CAMEL_STAND}" fill="{sil}"/>',
          f'<path transform="translate(600,410) scale(.78)" d="{CAMEL_KNEEL}" fill="#24160d"/>')
    well = s.lin([(0, "#8a6a4a"), (1, "#3a2818")], 0, 0, 1, 0)
    s.add(f'<path d="M150,330 L150,410 C150,425 290,425 290,410 L290,330 Z" fill="{well}"/>',
          '<ellipse cx="220" cy="330" rx="70" ry="16" fill="#5a422c"/><ellipse cx="220" cy="330" rx="56" ry="11" fill="#1a1008"/>',
          '<path d="M162,350 h116 M156,372 h128 M154,394 h132" stroke="#2a1a0e" stroke-width="2" opacity=".5"/>',
          '<path d="M165,330 L175,230 M275,330 L265,230 M165,232 H275" stroke="#3a2414" stroke-width="7" stroke-linecap="round"/>',
          '<path d="M220,232 v50" stroke="#a88a60" stroke-width="2"/>',
          '<path d="M208,282 h24 l-3,22 h-18 Z" fill="#6b4a28"/>')
    s.add(f'<path d="M300,400 h130 l-8,22 h-114 Z" fill="{well}"/><path d="M306,402 h118" stroke="#8ac0d8" stroke-width="3" opacity=".7"/>')
    s.glow(360, 402, 60, "#ffd590", .25)
    return s


SCENES = {
    "crown": crown, "remedies": remedies, "ravens": ravens, "window-rope": window_rope, "bed": bed,
    "newborns": newborns, "ark": ark, "baby": baby, "wheat": wheat, "provisions": provisions,
    "gleanings": gleanings, "guest-house": guest_house, "tent": tent, "long-arm": long_arm, "flour-oil": flour_oil,
    "upper-room": upper_room, "bridal-gown": bridal_gown, "red-cord": red_cord, "camels": camels,
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for key, fn in SCENES.items():
        with open(os.path.join(OUT, f"{key}.svg"), "w", encoding="utf-8") as f:
            f.write(fn().svg())
    print(f"wrote {len(SCENES)} illustrations to {os.path.abspath(OUT)}")
