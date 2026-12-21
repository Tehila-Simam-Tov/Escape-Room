# Cuts a clip from each song in the project folder sing/ and writes it twice into public/rooms/sing/: forwards and backwards.
# Room 5 plays <name>-back.mp3 first, and <name>-clip.mp3 once the song has been guessed.
# Run: python scripts/make-reversed-songs.py   (needs: pip install miniaudio lameenc numpy)
# Change START / SECONDS below to take a different part of a song, then run again.
import os
import numpy as np
import miniaudio
import lameenc

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "sing")
SING = os.path.join(ROOT, "public", "rooms", "sing")
SONGS = {
    # output name: (file in sing/, start second, length in seconds)
    "shaarei-shamayim": ("01-shaaryshomaim.mp3", 20, 16),
    "ochila": ("11-ochilo.mp3", 15, 16),
    "yedid-nefesh": ("32 ידיד נפש.mp3", 6, 16),
}
RATE = 44100

def encode(samples, path):
    enc = lameenc.Encoder()
    enc.set_bit_rate(160)
    enc.set_in_sample_rate(RATE)
    enc.set_channels(2)
    enc.set_quality(2)
    data = enc.encode(samples.astype("<i2").tobytes()) + enc.flush()
    open(path, "wb").write(data)

os.makedirs(SING, exist_ok=True)
for name, (source, start, seconds) in SONGS.items():
    src = os.path.join(SOURCE, source)
    decoded = miniaudio.decode(open(src, "rb").read(), output_format=miniaudio.SampleFormat.SIGNED16, nchannels=2, sample_rate=RATE)
    pcm = np.frombuffer(decoded.samples, dtype=np.int16).reshape(-1, 2)
    clip = pcm[start * RATE:(start + seconds) * RATE].astype(np.float32)
    fade = int(RATE * 0.6)
    ramp = np.linspace(0, 1, fade)[:, None]
    clip[:fade] *= ramp
    clip[-fade:] *= ramp[::-1]
    clip = clip.astype(np.int16)
    encode(clip, os.path.join(SING, f"{name}-clip.mp3"))
    encode(clip[::-1].copy(), os.path.join(SING, f"{name}-back.mp3"))
    print(f"{name}: {len(pcm) / RATE:.0f}s song, clip {start}-{start + seconds}s")
