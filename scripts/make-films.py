"""Cuts the films of the game out of the source clips in videos/ (not in git) into img/films/ (no sound, small files),
and prepares the still pictures that go with them. Only the parts that belong to the story are used:
no night, no papers or books in the air, no bursts of light, and never a chest that loses one of its twelve locks.

    python scripts/make-films.py            (needs: pip install imageio-ffmpeg pillow)
"""
import glob, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg
from PIL import Image

FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = "img/films"
os.makedirs(OUT, exist_ok=True)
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
    "room-04": ("47b4d616", [(0, 1.75)], 3.4),
    "room-05": ("d9d42b2e", [(0, 7.95)], 1),
    "room-07": ("496f0391", [(0, 1.8)], 3.2),
    "room-08": ("b5f2b53b", [(3.0, 6.1)], 2.4),
    "open-03": ("454bd285", [(0, 3.8)], 1.7),
    "open-06": ("a3bd55e4", [(0, 7.95)], 1),
    "open-07": ("496f0391", [(6.2, 7.95)], 2.6),
    "open-08": ("6d404f23", [(5.1, 7.95)], 2),
}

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
    chain.append(f"[{last}]{tail}format=yuv420p[v]")
    out = f"{OUT}/{name}.mp4"
    subprocess.run([FF, "-v", "error", "-y", "-i", src(key), "-filter_complex", ";".join(chain), "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-movflags", "+faststart", "-threads", "2", out], check=True)
    subprocess.run([FF, "-v", "error", "-y", "-i", out, "-frames:v", "1", "-quality", "80", f"{OUT}/{name}.webp"], check=True)
    print(name, os.path.getsize(out) // 1024, "KB", flush=True)

# name: (picture, part of it that is used: left, top, right, bottom in %)
STILLS = {
    "films/still-desert": ("Breathtaking_epic", (0, 0, 100, 100)),
    "films/still-chest": ("Hero_shot_of_the_exact_b3982a70", (0, 0, 100, 100)),
    "films/still-library": ("393b2844", (0, 0, 100, 100)),
    "films/still-lawbook": ("1fba8de9", (33, 46, 73, 86)),      # only the locked book, without the hall
    "films/still-heartmap": ("22ffd816", (0, 0, 100, 100)),
    "films/still-coins": ("5ed3ca4e", (10, 28, 82, 100)),       # the chest and the coins in the sand, without the lamp
    "films/still-ending": ("4918710c", (0, 0, 100, 100)),
    "rooms-art/room-01-activity": ("c4448d18", (0, 0, 100, 100)),
    "rooms-art/room-04-activity": ("71eff51a", (0, 0, 100, 100)),
    "rooms-art/room-05-activity": ("4cea6426", (0, 0, 100, 100)),
    "rooms-art/room-07-activity": ("52d9a375", (0, 0, 100, 100)),
    "rooms-art/room-08-activity": ("5c5b7a4c", (0, 0, 100, 100)),
}

def still(name):
    key, (l, t, r, b) = STILLS[name]
    im = Image.open(src(key)).convert("RGB")
    w, h = im.size
    im = im.crop((int(w * l / 100), int(h * t / 100), int(w * r / 100), int(h * b / 100)))
    im.thumbnail((1920, 1920), Image.LANCZOS)
    im.save(f"img/{name}.webp", quality=82)

if __name__ == "__main__":
    want = sys.argv[1:]
    for n in STILLS:
        if not want or n in want: still(n)
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 4) // 3)) as pool:
        list(pool.map(film, [n for n in FILMS if not want or n in want]))
