# Records the 10 placeholder "mazal tov" greetings for room 5 (simulation; replace with real recordings later).
# Run: python scripts/make-voices.py   (needs: pip install edge-tts)
import asyncio, json, os, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "rooms", "voices")

VOICES = {
    "אבא": "he-IL-AvriNeural",
    "אמא": "he-IL-HilaNeural",
    "אחות": "he-IL-HilaNeural",
}

LINES = json.load(open(os.path.join(ROOT, "scripts", "voices.json"), encoding="utf-8"))

async def main():
    os.makedirs(OUT, exist_ok=True)
    for i, item in enumerate(LINES, 1):
        path = os.path.join(OUT, f"voice-{i:02d}.mp3")
        tts = edge_tts.Communicate(item["text"], VOICES[item["who"]], rate=item["rate"], pitch=item["pitch"])
        await tts.save(path)
        print(path)

asyncio.run(main())
