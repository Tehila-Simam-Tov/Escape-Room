# Background photographs for the desert scene

Until a file is placed here, the desert is drawn in SVG (src/world/DesertWorld.jsx).
Adding a file is enough. Vite finds it at build time, and the GitHub Pages deploy picks it up on the next push.

## Option A: one whole photograph
`desert.webp` replaces the sky, mountains, dunes and near sand.

## Option B: separate layers (recommended, for parallax)
Transparent WebP or PNG, 16:9, all the same size, aligned to the bottom edge:
- `sky.webp`: sky and sun only (not transparent)
- `mountains.webp`: far mountains, transparent above the ridge
- `dunes.webp`: middle dunes, transparent above them
- `foreground.webp`: near sand and stones at the bottom, transparent above

## Requirements for the picture
- At least 2560 px wide, WebP (quality 80–85).
- Wild, ancient desert in the late afternoon: golden dunes with wind ripples, rocky mountains far away.
- A low sun on the upper right, long shadows falling to the left.
- No human mark at all: no roads, buildings, greenhouses, fences, tracks, palm groves, people or animals.
- The chest stands at the center, at about 70% of the height (the `--ground-y` value in the code).
  Leave a fairly flat stretch of sand there.
