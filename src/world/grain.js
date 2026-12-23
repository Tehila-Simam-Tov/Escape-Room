// A small tile of sand grain, drawn once on a canvas: fine speckle plus a softer, larger mottling.
// Used as an SVG pattern over the dunes, so the sand reads as sand and not as a flat drawing.
let url = "";
export function grainUrl() {
  if (url || typeof document === "undefined") return url;
  const size = 192;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const img = g.createImageData(size, size);
  let s = 1234567;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // soft mottling: a coarse random grid, smoothly interpolated (wraps, so the tile repeats seamlessly)
  const cells = 12;
  const grid = Array.from({ length: cells * cells }, rand);
  const at = (x, y) => grid[((y + cells) % cells) * cells + ((x + cells) % cells)];
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx = (x / size) * cells; const gy = (y / size) * cells;
      const ix = Math.floor(gx); const iy = Math.floor(gy);
      const fx = smooth(gx - ix); const fy = smooth(gy - iy);
      const m = at(ix, iy) * (1 - fx) * (1 - fy) + at(ix + 1, iy) * fx * (1 - fy) + at(ix, iy + 1) * (1 - fx) * fy + at(ix + 1, iy + 1) * fx * fy;
      const r = rand();
      // most pixels are clear; some are dark grains, a few are bright glints of quartz
      let v = 128; let a = 0;
      if (r < 0.16) { v = 70; a = 70 + rand() * 90; } else if (r < 0.2) { v = 255; a = 60 + rand() * 80; }
      const mott = (m - 0.5) * 60;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v + mott));
      img.data[i + 3] = Math.max(a, Math.abs(mott) * 1.4);
    }
  }
  g.putImageData(img, 0, 0);
  url = c.toDataURL("image/png");
  return url;
}
