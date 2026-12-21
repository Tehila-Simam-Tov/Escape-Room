"""Generates the narration MP3 files with a natural (neural) Hebrew voice.

Usage: python scripts/tts.py <texts.json> <output dir>
texts.json is a list of {"key": ..., "text": ...}. Existing files are kept.
"""
import asyncio
import json
import os
import sys

import edge_tts

VOICE = "he-IL-HilaNeural"  # warm female storyteller voice
RATE = "-10%"                # a little slower: calm, story-like pacing
PITCH = "-2Hz"


async def make(item, out_dir, sem):
    path = os.path.join(out_dir, item["key"] + ".mp3")
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return "kept"
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(item["text"], VOICE, rate=RATE, pitch=PITCH).save(path)
                return "made"
            except Exception as error:  # network hiccup: retry
                if attempt == 2:
                    print("failed:", item["key"], error)
                    return "failed"
                await asyncio.sleep(2)


async def main():
    texts_path, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    with open(texts_path, encoding="utf-8") as f:
        items = json.load(f)
    sem = asyncio.Semaphore(4)
    results = await asyncio.gather(*(make(i, out_dir, sem) for i in items))
    print({r: results.count(r) for r in set(results)})


asyncio.run(main())
