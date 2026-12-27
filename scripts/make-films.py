"""Cuts the films of the game out of the source clips in videos/ (not in git) into img/films/ (no sound, small files),
and prepares the still pictures that go with them. Only the parts that belong to the story are used:
no night, no papers or books in the air, no bursts of light, and never a chest that loses one of its twelve locks.

    python scripts/make-films.py            (needs: pip install imageio-ffmpeg pillow)
"""
import glob, io, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg
from PIL import Image

FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = "img/films"
os.makedirs(OUT, exist_ok=True)
os.makedirs("img/rooms", exist_ok=True)
src = lambda key: sorted(glob.glob(f"videos/*{key}*"), key=len)[0]

# name: (clip, [(from, to), ...] joined by a soft dissolve, how many times slower)
FILMS = {
    "opening-desert": ("546120f1", [(0, 4.0)], 2.2),     # the gorge at sunrise, footprints in the sand
    "opening-rocks": ("546120f1", [(4.0, 7.95)], 2.2),   # among the rocks: a light that should not be there
    "chest-found": ("438fb989", [(0, 2.3)], 2.4),        # the chest in the sand, wind around it
    "chest-locks": ("6e781ccc", [(0, 5.2)], 1.4),        # a ray of sun passes over the twelve locks
    "chest-plate": ("6e781ccc", [(6.4, 7.95)], 2.6),     # the plate on the lid
    "chest-wakes": ("438fb989", [(2.3, 6.7)], 2.2),      # the locks light up
    "room-01": ("6d946807", [(0, 4.6), (5.9, 7.95)], 1.6),
    "room-03": ("438fb989", [(5.5, 7.95)], 3),           # close to the front of the chest, no landscape
    "room-04": ("47b4d616", [(0, 1.75)], 3.4),
    "room-05": ("d9d42b2e", [(0, 7.95)], 1),
    "room-07": ("496f0391", [(0, 1.8)], 3.2),
    "room-08": ("b5f2b53b", [(3.0, 6.1)], 2.4),
    "open-03": ("454bd285", [(0, 3.8)], 1.7),
    "open-06": ("a3bd55e4", [(0, 7.95)], 1),
    "open-07": ("496f0391", [(6.2, 7.95)], 2.6),
    "open-08": ("6d404f23", [(5.1, 7.95)], 2),
    # the films that move on with the answers behind each room (rooms 3-5, 7, 8, 12 use the ones above)
    "world-01": ("b2446614", [(0, 2.9)], 2.6),           # the magnifying glass lights up the lock
    "world-02": ("655731ae", [(3.15, 3.8)], 7),          # the diary on the chest, a thread of light to the locks
    "world-06": ("dd7fbf8a", [(0, 1.5)], 4),             # the great book in the old library, the desert in the windows
    "world-10": ("b54fa567", [(3.1, 7.95)], 1.5),        # one frame after another gets its own light
    "room-11": ("0afbc9d4", [(1.0, 2.5)], 4.5),          # the book of rules in the old library, the padlock still on its chain
    "world-11": ("0afbc9d4", [(5.5, 7.95)], 2.8),        # the book lies open and the sun fills the library (the flying book before it is left out)
    "log-open": ("2ba3fa47", [(0.35, 1.95)], 2.1),       # the investigation log: the leather cover opens (before any letters light up)
    "open-01": ("b2446614", [(3.5, 4.45)], 4.5),            # the lock opens
    "open-04": ("2fbd787f", [(0, 1.5)], 3.4),            # the hourglass and the gears
    "open-05": ("d9d42b2e", [(4.3, 7.95)], 1.6),         # the noise becomes one calm wave
    "open-11": ("0afbc9d4", [(5.4, 7.95)], 2.4),         # close to the book as it opens in the light
}
# The scenes indoors came out too dark: gamma
BRIGHT = {"opening-desert": 1.25, "room-01": 1.5, "room-03": 1.12, "room-04": 1.4, "room-05": 1.5, "room-07": 1.5, "room-08": 1.5, "open-07": 1.4, "world-10": 1.5, "room-11": 1.5, "world-11": 1.2, "log-open": 1.4, "open-11": 1.15, "open-04": 1.45, "open-05": 1.45,
          "chest-found": 1.12, "chest-locks": 1.12, "chest-wakes": 1.15, "chest-plate": 1.12, "opening-rocks": 1.15, "world-02": 1.12}
# Part of the frame that is used (width:height:x:y), here without the lamp on the lid
CROP = {"room-03": "1056:594:150:126", "log-open": "704:396:380:262", "open-11": "896:504:300:216"}

def film(name):
    key, parts, slow = FILMS[name]
    chain, labels, length = [], [], 0
    for i, (a, b) in enumerate(parts):
        chain.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=24[p{i}]")
    last = "p0"
    length = parts[0][1] - parts[0][0]
    for i in range(1, len(parts)):
        chain.append(f"[{last}][p{i}]xfade=transition=fade:duration=0.6:offset={length - 0.65:.2f}[x{i}]")
        length += parts[i][1] - parts[i][0] - 0.65
        last = f"x{i}"
    tail = f"setpts={slow}*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1," if slow > 1 else ""
    if name in CROP: tail += f"crop={CROP[name]},scale=1280:720:flags=lanczos,"
    if name in BRIGHT: tail += f"eq=gamma={BRIGHT[name]}:saturation=1.08,"
    chain.append(f"[{last}]{tail}format=yuv420p[v]")
    out = f"{OUT}/{name}.mp4"
    subprocess.run([FF, "-v", "error", "-y", "-i", src(key), "-filter_complex", ";".join(chain), "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-movflags", "+faststart", "-threads", "2", out], check=True)
    subprocess.run([FF, "-v", "error", "-y", "-i", out, "-frames:v", "1", "-quality", "80", f"{OUT}/{name}.webp"], check=True)
    print(name, os.path.getsize(out) // 1024, "KB", flush=True)

# name: (picture or clip, part of it that is used: left, top, right, bottom in %, gamma[, second in the clip])
ALL = (0, 0, 100, 100)
STILLS = {
    "films/still-desert": ("Breathtaking_epic", ALL, 1),
    "films/still-chest": ("Hero_shot_of_the_exact_b3982a70", ALL, 1.1),
    "films/still-coins": ("5ed3ca4e", (10, 28, 82, 100), 1.05),  # the chest and the coins in the sand, without the lamp
    "films/still-ending": ("4918710c", ALL, 1),
    # one clear picture of each room: its gate, the investigation log, the key
    "rooms/room-01": ("c44939c7", ALL, 1.05),
    "rooms/room-02": ("655731ae", ALL, 1.1, 3.4),
    "rooms/room-03": ("454bd285", ALL, 1.05, 3.6),
    "rooms/room-04": ("71eff51a", ALL, 1.4),
    "rooms/room-05": ("4cea6426", ALL, 1.45),
    "rooms/room-06": ("dd7fbf8a", ALL, 1.05, 0.2),
    "rooms/room-07": ("52d9a375", ALL, 1.45),
    "rooms/room-08": ("5c5b7a4c", ALL, 1.45),
    "rooms/room-09": ("5ed3ca4e", (10, 28, 82, 100), 1.05),
    "rooms/room-10": ("beb88354", ALL, 1.35),
    "rooms/room-11": ("0afbc9d4", ALL, 1.45, 1.8),               # the library, the book and its padlock
    "rooms/room-12": ("Hero_shot_of_the_exact_2f488844", ALL, 1.1),
    "rooms/door": ("c44939c7", (44, 87, 66, 99), 1.15),           # old boards of the chest
    "rooms/station": ("c4448d18", ALL, 1.5),
}

def still(name):
    key, (l, t, r, b), gamma, *at = STILLS[name]
    if at:
        raw = subprocess.run([FF, "-v", "error", "-ss", str(at[0]), "-i", src(key), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], check=True, capture_output=True).stdout
        im = Image.open(io.BytesIO(raw)).convert("RGB")
    else:
        im = Image.open(src(key)).convert("RGB")
    w, h = im.size
    im = im.crop((int(w * l / 100), int(h * t / 100), int(w * r / 100), int(h * b / 100)))
    im.thumbnail((1920, 1920), Image.LANCZOS)
    im = im.point([round(255 * (i / 255) ** (1 / gamma)) for i in range(256)] * 3)
    im.save(f"img/{name}.webp", quality=82)

if __name__ == "__main__":
    want = sys.argv[1:]
    for n in STILLS:
        if not want or n in want: still(n)
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 4) // 3)) as pool:
        list(pool.map(film, [n for n in FILMS if not want or n in want]))
