"""Cuts the film of the finale (img/finale/finale.mp4) out of the source clips in videos/ (not in git).

One film, no sound (the game plays the sound and the narration by the film's clock, see src/world/finale-grand):
the flight into the gorge - the twelve rooms, one after another - the doors open to the sun - the ray over the chest -
the twelve locks light up - they open and the lid rises - the light goes up to the sky -
the scroll rises out of the open chest and the heart above it fills with light.

    python scripts/make-finale.py [shot ...]     (needs: pip install imageio-ffmpeg; no names: only what is missing)

The times of the shots are written to src/world/finale-grand/film-times.json.
"""
import glob, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
WORK = os.path.join(tempfile.gettempdir(), "bat-misva-finale")
OUT = "img/finale"
FPS = 24
src = lambda key: sorted(glob.glob(f"videos/*{key}*"), key=len)[0]

# name, source, from, to (seconds in the clip), how many times slower, gamma, dissolve into it (seconds)
# A picture (jpg) gets a slow camera move of its own; from/to are then its length.
SHOTS = [
    ("gorge",  "546120f1", 0.0, 4.0, 1.5, 1.05, 0),
    ("key-01", "b2446614", 0.6, 1.9, 1.15, 1.0, .5),   # the light in the lock, under the glass
    ("key-02", "655731ae", 2.3, 3.7, 1.0, 1.05, .3),   # the thread of light
    ("key-03", "454bd285", 0.6, 2.0, 1.0, 1.0, .3),    # the wave of sun
    ("key-04", "47b4d616", 0.0, 1.4, 1.0, 1.2, .3),    # the clockwork
    ("key-05", "d9d42b2e", 1.6, 3.0, 1.0, 1.2, .3),    # the sound
    ("key-06", "dd7fbf8a", 0.0, 1.4, 1.0, 1.05, .3),   # the book
    ("key-07", "496f0391", 0.0, 1.4, 1.0, 1.2, .3),    # the archive
    ("key-08", "b5f2b53b", 3.6, 5.0, 1.0, 1.2, .3),   # the board fills with light
    ("key-09", "5ed3ca4e", 0.0, 1.4, 1.0, 1.0, .3),    # the coins in the sand
    ("key-10", "beb88354", 0.0, 1.4, 1.0, 1.2, .3),   # the gallery
    ("key-11", "2ba3fa47", 1.2, 2.6, 1.0, 1.2, .3),    # the book opens
    ("key-12", "438fb989", 0.0, 1.4, 1.0, 1.1, .3),    # the chest
    ("doors",  "2ba3fa47", 5.5, 7.95, 1.6, 1.2, .5),   # the doors open to the sun
    ("ray",    "6e781ccc", 0.0, 5.2, 1.3, 1.08, .9),   # a ray of sun passes over the chest
    ("wake",   "438fb989", 3.6, 7.0, 1.8, 1.1, .8),    # the locks light up
    ("open",   "b3e48b3d", 0.7, 2.9, 2.6, 1.05, .8),   # the locks open, the lid rises
    ("light",  "b3e48b3d", 2.9, 4.7, 2.6, 1.0, 0),     # the light goes up
    ("scroll", "b2a531c0", 0.0, 7.9, 1.6, 1.22, 1.3),  # out of the light: the scroll rises from the chest, and the heart above it fills with light
]
length = lambda s: (s[3] - s[2]) * s[4]

def cut(s):
    name, key, a, b, slow, gamma, _ = s
    path, out = src(key), f"{WORK}/{name}.mp4"
    grade = f"eq=gamma={gamma}:contrast=1.06:saturation=1.08,format=yuv420p"
    if name == "scroll": grade = "colorbalance=rm=.05:bm=-.06," + grade  # the warm light of the desert before it
    if path.endswith(".jpg"):
        # without the lamp on the lid (coins) the lower part of the picture is used
        crop = "crop=iw*0.72:ih*0.72:iw*0.1:ih*0.28," if name == "key-09" else ""
        n = round(length(s) * FPS)
        inp = ["-i", path]
        vf = f"{crop}scale=2560:1440,zoompan=z='1.02+0.09*on/{n}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d={n}:s=1280x720:fps={FPS},{grade}"
    else:
        inp = ["-ss", str(a), "-t", str(b - a), "-i", path]
        slower = f",setpts={slow}*PTS,minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:vsbmc=1" if slow > 1 else ""
        vf = f"setpts=PTS-STARTPTS{slower},fps={FPS},scale=1280:720,tpad=stop_mode=clone:stop_duration=1,{grade}"
    subprocess.run([FF, "-v", "error", "-y", *inp, "-vf", vf, "-t", f"{length(s):.3f}", "-an", "-r", str(FPS), "-c:v", "libx264", "-preset", "veryfast",
                    "-crf", "14", "-threads", "2", out + ".tmp.mp4"], check=True)
    os.replace(out + ".tmp.mp4", out)
    print("cut", name, flush=True)

def join():
    inputs, chain, times, last, at = [], [], {}, "0:v", 0
    for i, s in enumerate(SHOTS):
        inputs += ["-i", f"{WORK}/{s[0]}.mp4"]
        if i == 0: at = length(s); times[s[0]] = 0; continue
        d = s[6] or 1 / FPS
        start = at - d
        times[s[0]] = round(start, 2)
        chain.append(f"[{last}][{i}:v]xfade=transition=fade:duration={d:.4f}:offset={start:.4f}[x{i}]")
        last, at = f"x{i}", start + length(s)
    times["end"] = round(at, 2)
    chain.append(f"[{last}]fade=in:st=0:d=1.6,format=yuv420p[v]")
    os.makedirs(OUT, exist_ok=True)
    subprocess.run([FF, "-v", "error", "-y", *inputs, "-filter_complex", ";".join(chain), "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "medium",
                    "-crf", "26", "-g", "48", "-movflags", "+faststart", "-threads", "4", f"{OUT}/finale.mp4"], check=True)
    os.makedirs("src/world/finale-grand", exist_ok=True)
    json.dump(times, open("src/world/finale-grand/film-times.json", "w"), indent=1)
    print(times, os.path.getsize(f"{OUT}/finale.mp4") // 1024, "KB")

if __name__ == "__main__":
    os.makedirs(WORK, exist_ok=True)
    todo = [s for s in SHOTS if s[0] in sys.argv[1:] or not os.path.exists(f"{WORK}/{s[0]}.mp4")]
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(cut, sorted(todo, key=length, reverse=True)))
    join()
