"""Records the narration MP3 files with a natural (neural) Hebrew voice, shaped for each moment of the story.

Usage: python scripts/tts.py <texts.json> <output dir>
texts.json is a list of {"key", "name", "mood", "text"} (written by scripts/build-narration.mjs).
Needs: pip install edge-tts imageio-ffmpeg

How a line is made:
  1. each sentence is its own take, with the pace and pitch of the line's mood (MOODS);
  2. the takes are trimmed of their own silence and joined with set pauses (a little longer after a question
     or an exclamation, longer in the emotional moments), so the flow is natural and never sluggish;
  3. the whole line is brought to one loudness (-16 LUFS, two passes) with a short clean edge at both ends,
     so no line is louder or softer than the one before it.
A line is kept as long as it was made with the same settings (noted in scripts/narration-voices.json);
takes are cached in scripts/.tts-cache, so a run that the voice service cut short goes on where it stopped.
"""
import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys

import edge_tts
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "he-IL-HilaNeural"  # a mature, warm, clear female storyteller voice: the same voice for the whole game

# rate / pitch of the voice, and the pause between sentences (ms), for each kind of moment
MOODS = {
    "opening":   {"rate": "-5%", "pitch": "-1Hz", "gap": 380},  # the opening: calm, curious, inviting
    "discovery": {"rate": "-4%", "pitch": "-1Hz", "gap": 420},  # the chest is found: gentle excitement
    "mystery":   {"rate": "-4%", "pitch": "-2Hz", "gap": 400},  # the twelve locks, the voice from the chest: clear, weighty
    "invite":    {"rate": "-2%", "pitch": "+0Hz", "gap": 320},  # calling the girls to join Tamar: warm, alive
    "room":      {"rate": "-3%", "pitch": "+0Hz", "gap": 330},  # entering a room, an activity: interesting, even
    "alarm":     {"rate": "+5%", "pitch": "+1Hz", "gap": 220},  # the alarm, the mechanism: tense and quick, not frightening
    "success":   {"rate": "-1%", "pitch": "+1Hz", "gap": 300},  # a lock opens: glad and encouraging
    "ending":    {"rate": "-7%", "pitch": "-2Hz", "gap": 520},  # the ending: warm, moving, room for the message
}
LOUDNESS = "I=-16:TP=-1.5:LRA=7"
EDGE_MS = 120   # silence before the voice
TAIL_MS = 250   # silence after it

# Words the voice may read wrongly without vowels. Only the recording gets the vowels:
# the text on screen (and the file name) stays exactly as written.
PRONOUNCE = {
    "בני,": "בָּנַי,",
}

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, ".tts-cache")
SIGNATURES = os.path.join(ROOT, "narration-voices.json")
TRIM = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"


def signature(mood):
    return hashlib.sha1(json.dumps([VOICE, MOODS[mood], LOUDNESS, EDGE_MS, TAIL_MS, PRONOUNCE, 2], ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def spoken(text):
    for word, said in PRONOUNCE.items():
        text = text.replace(word, said)
    return text


def sentences(text):
    return [p.strip() for p in re.split(r"(?<=[.!?…])\s+", text) if p.strip()]


def ff(*args, capture=False):
    r = subprocess.run([FF, "-hide_banner", "-nostats", "-y", *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(r.stderr[-400:])
    return r.stderr if capture else None


async def take(sentence, mood):
    """One sentence, recorded once and kept in the cache (as trimmed WAV)."""
    cfg = MOODS[mood]
    h = hashlib.sha1(json.dumps([VOICE, cfg["rate"], cfg["pitch"], spoken(sentence)], ensure_ascii=False).encode("utf-8")).hexdigest()[:16]
    wav = os.path.join(CACHE, h + ".wav")
    if os.path.exists(wav) and os.path.getsize(wav) > 1000:
        return wav
    mp3 = os.path.join(CACHE, h + ".mp3")
    for attempt in range(6):
        try:
            await edge_tts.Communicate(spoken(sentence), VOICE, rate=cfg["rate"], pitch=cfg["pitch"]).save(mp3)
            if os.path.getsize(mp3) < 1000:
                raise RuntimeError("empty audio")
            break
        except Exception as error:  # the service sometimes drops the connection: wait and try again
            if attempt == 5:
                raise RuntimeError(f"voice service: {error}")
            await asyncio.sleep(3 + attempt * 4)
    ff("-i", mp3, "-af", TRIM, "-ar", "48000", "-ac", "1", wav)
    os.remove(mp3)
    return wav


def silence(ms):
    path = os.path.join(CACHE, f"gap-{ms}.wav")
    if not os.path.exists(path):
        ff("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{ms / 1000:.3f}", path)
    return path


def build(item, wavs, parts, out_path):
    gap = MOODS[item["mood"]]["gap"]
    listing = os.path.join(CACHE, item["key"] + ".txt")
    with open(listing, "w", encoding="utf-8") as f:
        for i, wav in enumerate(wavs):
            f.write(f"file '{wav.replace(os.sep, '/')}'\n")
            if i < len(wavs) - 1:
                longer = parts[i].endswith(("?", "!"))
                f.write(f"file '{silence(round(gap * (1.2 if longer else 1)))}'\n".replace(os.sep, "/"))
    joined = os.path.join(CACHE, item["key"] + "-joined.wav")
    ff("-f", "concat", "-safe", "0", "-i", listing, "-c", "copy", joined)
    pad = f"adelay={EDGE_MS},apad=pad_dur={TAIL_MS / 1000}"
    # loudness, pass 1: measure; pass 2: apply evenly (linear), so the voice keeps its own dynamics
    report = ff("-i", joined, "-af", f"{pad},loudnorm={LOUDNESS}:print_format=json", "-f", "null", "-", capture=True)
    m = json.loads(report[report.rindex("{"):report.rindex("}") + 1])
    norm = (f"loudnorm={LOUDNESS}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    tmp = out_path + ".part.mp3"
    ff("-i", joined, "-af", f"{pad},{norm}", "-ar", "48000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "112k", tmp)
    os.replace(tmp, out_path)
    os.remove(listing)
    os.remove(joined)


async def make(item, out_dir, sem, done):
    out_path = os.path.join(out_dir, item["name"] + ".mp3")
    sig = signature(item["mood"])
    if done.get(item["name"]) == [item["key"], sig] and os.path.exists(out_path):
        return "kept"
    parts = sentences(item["text"])
    try:
        wavs = []
        for part in parts:
            async with sem:
                wavs.append(await take(part, item["mood"]))
        await asyncio.to_thread(build, item, wavs, parts, out_path)
    except Exception as error:
        print("failed:", item["name"], error)
        return "failed"
    done[item["name"]] = [item["key"], sig]
    print("made:", item["name"])
    return "made"


async def main():
    texts_path, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)
    with open(texts_path, encoding="utf-8") as f:
        items = json.load(f)
    done = json.load(open(SIGNATURES, encoding="utf-8")) if os.path.exists(SIGNATURES) else {}
    sem = asyncio.Semaphore(2)
    results = await asyncio.gather(*(make(i, out_dir, sem, done) for i in items))
    print({r: results.count(r) for r in set(results)})
    names = {i["name"] for i in items}
    with open(SIGNATURES, "w", encoding="utf-8") as f:
        json.dump({k: v for k, v in sorted(done.items()) if k in names}, f, indent=1)


asyncio.run(main())
