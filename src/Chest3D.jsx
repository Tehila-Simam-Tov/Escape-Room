// The chest on the research station: a real-time 3D model (three.js).
// Dark walnut with grain, forged iron straps with rivets, worn brass corners and 12 heavy padlocks.
// Hovering a lock brings the camera a little closer and names its investigation; clicking enters it.
// A lock that was opened since the chest was last seen opens physically: the shackle lifts and turns.
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sound } from "./audio.js";
import { onFrame } from "./world/loop.js";

const W = 3.2; // chest width
const H = 1.45; // body height
const D = 1.7; // body depth
const LID_RISE = 0.5; // height of the vaulted lid above the rim
const COLS = [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1];
const ROWS = [0.98, 0.46];
const SEEN_KEY = "secret-box-chest-seen";

// ---------- procedural textures ----------
function noise2(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function woodCanvas() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const g = c.getContext("2d");
  const rnd = noise2(7);
  g.fillStyle = "#241409"; g.fillRect(0, 0, c.width, c.height);
  const planks = 7;
  const pw = c.width / planks;
  for (let p = 0; p < planks; p += 1) {
    const tone = 0.62 + rnd() * 0.3;
    const grad = g.createLinearGradient(p * pw, 0, (p + 1) * pw, 0);
    grad.addColorStop(0, `rgba(${80 * tone},${48 * tone},${26 * tone},1)`);
    grad.addColorStop(0.5, `rgba(${98 * tone},${60 * tone},${33 * tone},1)`);
    grad.addColorStop(1, `rgba(${74 * tone},${44 * tone},${24 * tone},1)`);
    g.fillStyle = grad; g.fillRect(p * pw, 0, pw, c.height);
    // grain: long wavy lines along the plank
    for (let i = 0; i < 70; i += 1) {
      const x0 = p * pw + rnd() * pw;
      const amp = 2 + rnd() * 6;
      const freq = 0.004 + rnd() * 0.01;
      const phase = rnd() * 10;
      g.strokeStyle = rnd() < 0.5 ? `rgba(30,15,6,${0.12 + rnd() * 0.25})` : `rgba(150,100,60,${0.05 + rnd() * 0.12})`;
      g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath();
      for (let y = 0; y <= c.height; y += 8) {
        const x = x0 + Math.sin(y * freq + phase) * amp;
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // a knot now and then
    if (rnd() < 0.6) {
      const kx = p * pw + pw * (0.3 + rnd() * 0.4);
      const ky = rnd() * c.height;
      for (let r = 18; r > 2; r -= 3) {
        g.strokeStyle = `rgba(25,12,4,${0.18 + (18 - r) * 0.02})`;
        g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(kx, ky, r * 0.55, r * 1.3, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    // seam between planks
    g.fillStyle = "rgba(12,6,2,.85)"; g.fillRect((p + 1) * pw - 2, 0, 3, c.height);
    g.fillStyle = "rgba(160,110,70,.12)"; g.fillRect((p + 1) * pw + 1, 0, 1, c.height);
  }
  // cracks that follow the grain
  for (let i = 0; i < 26; i += 1) {
    let x = rnd() * c.width; let y = rnd() * c.height;
    const len = 40 + rnd() * 180;
    g.strokeStyle = `rgba(8,3,1,${0.55 + rnd() * 0.35})`;
    g.lineWidth = 0.8 + rnd() * 1.6;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < len; k += 6) { x += (rnd() - 0.5) * 2.2; y += 6; g.lineTo(x, y); }
    g.stroke();
  }
  // scratches and knocks from centuries of handling
  for (let i = 0; i < 160; i += 1) {
    const x = rnd() * c.width; const y = rnd() * c.height; const a = rnd() * Math.PI; const l = 6 + rnd() * 40;
    g.strokeStyle = rnd() < 0.6 ? `rgba(10,5,2,${0.2 + rnd() * 0.3})` : `rgba(170,120,75,${0.08 + rnd() * 0.12})`;
    g.lineWidth = 0.5 + rnd();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // dark water stains and lighter worn patches
  for (let i = 0; i < 14; i += 1) {
    const x = rnd() * c.width; const y = rnd() * c.height; const r = 30 + rnd() * 110;
    const st = g.createRadialGradient(x, y, 0, x, y, r);
    const light = rnd() < 0.35;
    st.addColorStop(0, light ? "rgba(150,110,70,.16)" : "rgba(10,5,2,.38)");
    st.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = st; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // dust and grime
  for (let i = 0; i < 5000; i += 1) {
    g.fillStyle = rnd() < 0.6 ? `rgba(0,0,0,${rnd() * 0.18})` : `rgba(190,160,120,${rnd() * 0.06})`;
    g.fillRect(rnd() * c.width, rnd() * c.height, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
  }
  // every face is darker toward its edges, where hands and dirt never reached evenly
  const edge = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.25, c.width / 2, c.height / 2, c.width * 0.62);
  edge.addColorStop(0, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(5,2,0,.72)");
  g.fillStyle = edge; g.fillRect(0, 0, c.width, c.height);
  const foot = g.createLinearGradient(0, c.height * 0.7, 0, c.height);
  foot.addColorStop(0, "rgba(0,0,0,0)"); foot.addColorStop(1, "rgba(5,2,0,.45)");
  g.fillStyle = foot; g.fillRect(0, 0, c.width, c.height);
  return c;
}

// Old metal: speckled base, then blooms of rust or green patina gathered in patches.
function agedMetalCanvas(base, spots, blooms, seed = 31, strength = 1) {
  const c = metalCanvas(base, spots, seed);
  const g = c.getContext("2d");
  const rnd = noise2(seed * 3 + 1);
  for (let i = 0; i < Math.round(26 * strength); i += 1) {
    const x = rnd() * 256; const y = rnd() * 256; const r = 8 + rnd() * 38;
    const col = blooms[Math.floor(rnd() * blooms.length)];
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col.replace("A", String((0.45 + rnd() * 0.4) * strength)));
    gr.addColorStop(1, col.replace("A", "0"));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1400 * strength; i += 1) {
    g.fillStyle = blooms[Math.floor(rnd() * blooms.length)].replace("A", String(rnd() * 0.5 * strength));
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  return c;
}

function metalCanvas(base, spots, seed = 31) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  const rnd = noise2(seed);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = spots[Math.floor(rnd() * spots.length)];
    g.globalAlpha = rnd() * 0.35;
    g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

function tex(canvas, repeat = [1, 1], color = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The face of a padlock: keyhole and engraved number, or the stamped letter once it is open.
function lockFace(id, letter) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  if (letter) {
    g.fillStyle = "rgba(60,32,10,.92)";
    g.font = "900 150px 'Frank Ruhl Libre', 'David', serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(letter, 128, 118);
    g.fillStyle = "rgba(255,240,200,.35)";
    g.fillText(letter, 126, 114);
  } else {
    // escutcheon ring and keyhole
    g.fillStyle = "rgba(30,20,10,.6)";
    g.beginPath(); g.arc(128, 100, 46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(190,150,90,.35)"; g.lineWidth = 3;
    g.beginPath(); g.arc(128, 100, 44, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    const tear = g.createLinearGradient(0, 136, 0, 196);
    tear.addColorStop(0, "rgba(90,40,12,.55)"); tear.addColorStop(1, "rgba(90,40,12,0)");
    g.fillStyle = tear; g.fillRect(118, 136, 20, 60);
    g.fillStyle = "#0b0704";
    g.beginPath(); g.arc(128, 90, 18, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(118, 96); g.lineTo(138, 96); g.lineTo(144, 136); g.lineTo(112, 136); g.closePath(); g.fill();
  }
  g.fillStyle = letter ? "rgba(60,32,10,.75)" : "rgba(20,12,4,.75)";
  g.font = "700 40px 'Heebo', Arial, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(String(id).padStart(2, "0"), 128, 212);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function plaqueTexture(text) {
  const c = document.createElement("canvas");
  c.width = 2048; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(0,0,0,0)"; g.fillRect(0, 0, c.width, c.height);
  g.font = "700 70px 'Frank Ruhl Libre', 'David', serif";
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
  g.fillStyle = "rgba(255,236,190,.35)"; g.fillText(text, 1024, 66);
  g.fillStyle = "rgba(40,22,8,.9)"; g.fillText(text, 1024, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A carved panel: a double-grooved frame with a vine of curls and leaves cut into the wood.
// Drawn as dark grooves with a thin lit edge, so it reads as cut, not painted.
function carvingTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 400;
  const g = c.getContext("2d");
  g.lineCap = "round"; g.lineJoin = "round";
  const groove = (draw, w) => {
    g.save(); g.translate(1.5, 1.5); g.strokeStyle = "rgba(210,160,105,.22)"; g.lineWidth = w * 0.6; draw(); g.restore();
    g.strokeStyle = "rgba(12,6,2,.78)"; g.lineWidth = w; draw();
  };
  const frame = (inset, r) => () => {
    g.beginPath();
    g.roundRect(inset, inset, c.width - inset * 2, c.height - inset * 2, r);
    g.stroke();
  };
  groove(frame(18, 26), 7);
  groove(frame(40, 18), 3);
  // the vine: a slow wave with a curl at every crest and a leaf at every trough
  const mid = c.height / 2; const amp = 70; const steps = 5;
  const span = (c.width - 160) / steps;
  groove(() => {
    g.beginPath();
    for (let x = 80; x <= c.width - 80; x += 4) {
      const y = mid + Math.sin(((x - 80) / span) * Math.PI) * amp;
      if (x === 80) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }, 8);
  for (let k = 0; k < steps; k += 1) {
    const x = 80 + span * (k + 0.5);
    const up = k % 2 === 0;
    const y = mid + (up ? amp : -amp);
    // curl
    groove(() => {
      g.beginPath();
      for (let a = 0; a < Math.PI * 3.2; a += 0.12) {
        const r = 42 - a * 3.6;
        const px = x + Math.cos(a) * r; const py = y + (up ? -1 : 1) * (Math.sin(a) * r + 6);
        if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }, 5);
    // leaf
    const lx = 80 + span * (k + 1); const ly = mid + (up ? -18 : 18);
    groove(() => {
      g.beginPath();
      g.moveTo(lx, ly);
      g.quadraticCurveTo(lx + 34, ly + (up ? -40 : 40), lx + 6, ly + (up ? -76 : 76));
      g.quadraticCurveTo(lx - 26, ly + (up ? -36 : 36), lx, ly);
      g.stroke();
      g.beginPath(); g.moveTo(lx + 2, ly + (up ? -8 : 8)); g.lineTo(lx + 6, ly + (up ? -64 : 64)); g.stroke();
    }, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A soft round mote of dust.
function moteTexture() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,230,190,1)"); gr.addColorStop(0.35, "rgba(255,220,170,.45)"); gr.addColorStop(1, "rgba(255,210,150,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function shadowBlob() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, "rgba(0,0,0,.75)"); grad.addColorStop(0.55, "rgba(0,0,0,.35)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// ---------- geometry helpers ----------
// Cross-section of the vaulted lid (in the depth/height plane), extruded along the width.
function lidGeometry(depth, rise, rim, width) {
  const half = depth / 2;
  const r = (half * half + rise * rise) / (2 * rise);
  const cy = rise - r;
  const a = Math.asin(half / r);
  const s = new THREE.Shape();
  s.moveTo(-half, -rim);
  s.lineTo(-half, 0);
  s.absarc(0, cy, r, Math.PI / 2 + a, Math.PI / 2 - a, true);
  s.lineTo(half, -rim);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 48 });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(Math.PI / 2);
  return { geo, r, cy, a };
}

// An iron band that follows the vault of the lid.
function lidBand(depth, rise, rim, thickness, bandWidth) {
  const half = depth / 2 + thickness;
  const r = ((depth / 2) * (depth / 2) + rise * rise) / (2 * rise);
  const cy = rise - r;
  const a = Math.asin((depth / 2) / r) + 0.02;
  const s = new THREE.Shape();
  s.moveTo(-half, -rim);
  s.lineTo(-half, 0);
  s.absarc(0, cy, r + thickness, Math.PI / 2 + a, Math.PI / 2 - a, true);
  s.lineTo(half, -rim);
  s.lineTo(half - thickness, -rim);
  s.absarc(0, cy, r - 0.005, Math.PI / 2 - a, Math.PI / 2 + a, false);
  s.lineTo(-half + thickness, -rim);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: bandWidth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 48 });
  geo.translate(0, 0, -bandWidth / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function heartShape(size) {
  const s = new THREE.Shape();
  const k = size;
  s.moveTo(0, -0.9 * k);
  s.bezierCurveTo(-0.15 * k, -0.7 * k, -1.0 * k, -0.25 * k, -1.0 * k, 0.25 * k);
  s.bezierCurveTo(-1.0 * k, 0.75 * k, -0.35 * k, 0.95 * k, 0, 0.5 * k);
  s.bezierCurveTo(0.35 * k, 0.95 * k, 1.0 * k, 0.75 * k, 1.0 * k, 0.25 * k);
  s.bezierCurveTo(1.0 * k, -0.25 * k, 0.15 * k, -0.7 * k, 0, -0.9 * k);
  return s;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}

// ---------- the component ----------
// light (optional): the desert's hour, { sunX 0..100, sunY 0..100, night 0..1, warm 0..1 } (timeofday.js);
// the key light then comes from the desert's sun, warm at sunset, and turns to cool moonlight at night.
export function Chest3D({ completed, current, names, onLock, fallback, light }) {
  const mountRef = useRef(null);
  const apiRef = useRef(null);
  const [ok] = useState(webglAvailable);
  const [tip, setTip] = useState(null);
  const propsRef = useRef({ completed, current, names, onLock });
  propsRef.current = { completed, current, names, onLock, light };

  useEffect(() => {
    if (!ok) return undefined;
    const mount = mountRef.current;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (error) {
      console.error("The 3D chest could not start; showing the drawn chest instead.", error);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.38;

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    // three-quarter view from the left, a little above: the vault, the side and the front all read
    const lookAt = new THREE.Vector3(0.1, 0.78, 0);
    const home = new THREE.Vector3(-2.4, 2.2, 5.35);
    const camPos = reduced ? home.clone() : new THREE.Vector3(-4.2, 3.4, 9.2);
    camera.position.copy(camPos);

    // ---- materials
    const woodTex = tex(woodCanvas(), [1, 1]);
    const woodBump = tex(woodCanvas(), [1, 1], false);
    const wood = new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodBump, bumpScale: 1.4, roughness: 0.86, metalness: 0, color: 0xd8c2a4 });
    const woodSide = wood.clone(); woodSide.map = woodTex.clone(); woodSide.map.repeat.set(0.55, 1); woodSide.map.needsUpdate = true;
    const RUST = ["rgba(120,52,18,A)", "rgba(88,38,14,A)", "rgba(150,80,30,A)", "rgba(40,22,12,A)"];
    const VERDIGRIS = ["rgba(70,104,84,A)", "rgba(30,20,10,A)", "rgba(40,28,14,A)", "rgba(20,14,8,A)"];
    const ironCanvas = agedMetalCanvas("#2c2824", ["#141210", "#4a3e32", "#5e3e22", "#1c1814"], RUST, 31);
    const ironTex = tex(ironCanvas, [2, 2]);
    const ironRough = tex(ironCanvas, [2, 2], false);
    const iron = new THREE.MeshStandardMaterial({ color: 0x8a7a6a, map: ironTex, bumpMap: ironRough, bumpScale: 0.8, metalness: 0.55, roughness: 0.82 });
    const brassCanvas = agedMetalCanvas("#8a6a3e", ["#4e3a20", "#b8955a", "#3a2a14", "#6e5230"], VERDIGRIS, 57, 0.45);
    const brassTex = tex(brassCanvas, [2, 2]);
    const brassOld = new THREE.MeshStandardMaterial({ color: 0xb89a70, map: brassTex, bumpMap: tex(brassCanvas, [2, 2], false), bumpScale: 0.5, metalness: 0.8, roughness: 0.6 });
    // lock bodies use shape-unit UVs (about a quarter of a unit), so their textures repeat more
    const lockCanvas = agedMetalCanvas("#6e5534", ["#3a2a16", "#8e7044", "#2a1e10"], VERDIGRIS, 83, 0.35);
    const lockTex = tex(lockCanvas, [5, 5]);
    const lockBump = tex(lockCanvas, [5, 5], false);
    const shinyCanvas = metalCanvas("#c8a060", ["#8a6a3a", "#e6c88a", "#6e5230"], 91);
    const shinyTex = tex(shinyCanvas, [5, 5]);
    const steel = new THREE.MeshStandardMaterial({ color: 0x6e665c, map: ironTex, metalness: 0.75, roughness: 0.6 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8a84a, metalness: 1, roughness: 0.2, emissive: 0x2a1404, emissiveIntensity: 0.2 });
    const disposables = [woodTex, woodBump, ironTex, ironRough, brassTex, brassOld.bumpMap, lockTex, lockBump, shinyTex, wood, woodSide, iron, brassOld, steel, gold];

    const chest = new THREE.Group();
    scene.add(chest);

    // ---- body
    const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 5, 0.06), [woodSide, woodSide, wood, wood, wood, wood]);
    body.position.y = H / 2;
    body.castShadow = true; body.receiveShadow = true;
    chest.add(body);

    // ---- lid, hinged at the back edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, H, -D / 2);
    chest.add(lidPivot);
    const lid = new THREE.Group();
    lid.position.set(0, 0.12, D / 2);
    lidPivot.add(lid);
    const { geo: lidGeo } = lidGeometry(D + 0.02, LID_RISE, 0.12, W + 0.02);
    const lidMesh = new THREE.Mesh(lidGeo, wood);
    lidMesh.castShadow = true; lidMesh.receiveShadow = true;
    lid.add(lidMesh);

    // ---- iron straps: around the body and over the vault
    const strapX = [-W / 2 + 0.26, W / 2 - 0.26];
    strapX.forEach((x) => {
      const front = new THREE.Mesh(new RoundedBoxGeometry(0.17, H + 0.02, 0.035, 2, 0.01), iron);
      front.position.set(x, H / 2, D / 2 + 0.015); front.castShadow = true; chest.add(front);
      const back = front.clone(); back.position.z = -D / 2 - 0.015; chest.add(back);
      const band = new THREE.Mesh(lidBand(D + 0.02, LID_RISE, 0.12, 0.03, 0.17), iron);
      band.position.x = x; band.castShadow = true; lid.add(band);
    });
    // horizontal bands at the base and under the rim
    [0.06, H - 0.05].forEach((y) => {
      const b = new THREE.Mesh(new RoundedBoxGeometry(W + 0.05, 0.1, D + 0.05, 2, 0.012), iron);
      b.position.y = y; b.castShadow = true; chest.add(b);
    });
    const lidRimBand = new THREE.Mesh(new RoundedBoxGeometry(W + 0.05, 0.09, D + 0.05, 2, 0.012), iron);
    lidRimBand.position.set(0, -0.06, 0); lid.add(lidRimBand);

    // rivets along every strap (instanced)
    const rivetGeo = new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const rivetPos = [];
    strapX.forEach((x) => { for (let y = 0.18; y < H - 0.1; y += 0.2) { rivetPos.push([x, y, D / 2 + 0.035]); rivetPos.push([x, y, -D / 2 - 0.035]); } });
    for (let x = -W / 2 + 0.1; x <= W / 2 - 0.05; x += 0.24) { rivetPos.push([x, 0.06, D / 2 + 0.03]); rivetPos.push([x, H - 0.05, D / 2 + 0.03]); }
    const rivets = new THREE.InstancedMesh(rivetGeo, iron, rivetPos.length);
    const m4 = new THREE.Matrix4();
    const rq = new THREE.Quaternion();
    rivetPos.forEach((p, i) => {
      rq.setFromAxisAngle(new THREE.Vector3(1, 0, 0), p[2] > 0 ? Math.PI / 2 : -Math.PI / 2);
      m4.compose(new THREE.Vector3(p[0], p[1], p[2] - Math.sign(p[2]) * 0.01), rq, new THREE.Vector3(1, 1, 1));
      rivets.setMatrixAt(i, m4);
    });
    rivets.castShadow = true;
    chest.add(rivets);

    // brass corner brackets
    const cornerGeo = new RoundedBoxGeometry(0.2, 0.26, 0.2, 3, 0.03);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
      [0.13, H - 0.13].forEach((y) => {
        const c = new THREE.Mesh(cornerGeo, brassOld);
        c.position.set(sx * (W / 2 - 0.07), y, sz * (D / 2 - 0.07));
        c.castShadow = true; chest.add(c);
      });
    });
    // brass handles on the sides
    [-1, 1].forEach((sx) => {
      const plate = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.22, 0.5, 2, 0.01), brassOld);
      plate.position.set(sx * (W / 2 + 0.01), H * 0.68, 0); chest.add(plate);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 12, 32, Math.PI), brassOld);
      ring.rotation.set(0, sx * Math.PI / 2, Math.PI);
      ring.position.set(sx * (W / 2 + 0.05), H * 0.66, 0); ring.castShadow = true; chest.add(ring);
    });

    // carved panels on both ends of the body, under the handles
    const carveTex = carvingTexture();
    const carveMat = new THREE.MeshStandardMaterial({ map: carveTex, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    disposables.push(carveTex, carveMat);
    [-1, 1].forEach((sx) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.38, (D - 0.38) * 0.39), carveMat);
      panel.rotation.y = sx * Math.PI / 2;
      panel.position.set(sx * (W / 2 + 0.003), 0.44, 0);
      chest.add(panel);
    });
    // and a carved band along the front, under the locks
    const frontBand = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.75, 0.16), carveMat);
    frontBand.position.set(0, 0.2, D / 2 + 0.003);
    chest.add(frontBand);

    // the heart escutcheon on the front of the lid, and the inscription plaque
    const heartPlate = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(0.5, 0.42, 0.08), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), brassOld);
    heartPlate.position.set(0, 0.07, D / 2 + 0.03);
    lid.add(heartPlate);
    const heartMat = gold.clone();
    disposables.push(heartMat);
    const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.13), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 4 }), heartMat);
    heart.position.set(0, 0.08, D / 2 + 0.075);
    heart.castShadow = true;
    lid.add(heart);
    const plaqueTex = plaqueTexture("לבת שתגיע ביום שבו תיכנס לעול מצוות");
    disposables.push(plaqueTex);
    const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, transparent: true, metalness: 0.2, roughness: 0.6 });
    disposables.push(plaqueMat);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.12), plaqueMat);
    plaque.position.set(0, -0.06, D / 2 + 0.06);
    lid.add(plaque);

    // ---- the 12 padlocks
    const lockBodyGeo = new THREE.ExtrudeGeometry(roundedRect(0.26, 0.24, 0.05), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 4 });
    const shackleArc = new THREE.TorusGeometry(0.075, 0.02, 14, 32, Math.PI);
    const shackleLeg = new THREE.CylinderGeometry(0.02, 0.02, 0.09, 12);
    const stapleGeo = new THREE.TorusGeometry(0.05, 0.014, 10, 20, Math.PI);
    const stapleBase = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.06, 0.025, 2, 0.008), iron);
    const faceGeo = new THREE.PlaneGeometry(0.22, 0.22);
    const hitGeo = new THREE.BoxGeometry(0.36, 0.46, 0.2);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const locks = [];
    for (let i = 0; i < 12; i += 1) {
      const id = i + 1;
      const g = new THREE.Group();
      g.position.set(COLS[i % 6], ROWS[Math.floor(i / 6)], D / 2 + 0.035);
      chest.add(g);
      // the iron staple driven into the wood, the lock hangs from it
      const base = stapleBase.clone(); base.position.set(0, 0.2, -0.005); g.add(base);
      const staple = new THREE.Mesh(stapleGeo, iron);
      staple.rotation.set(Math.PI / 2, 0, 0); staple.position.set(0, 0.2, 0.01); g.add(staple);
      // shackle: pivots on its right leg
      const shackle = new THREE.Group();
      shackle.position.set(0.075, 0.07, 0.05);
      const arc = new THREE.Mesh(shackleArc, steel); arc.position.set(-0.075, 0.09, 0); shackle.add(arc);
      const legR = new THREE.Mesh(shackleLeg, steel); legR.position.set(0, 0.045, 0); shackle.add(legR);
      const legL = new THREE.Mesh(shackleLeg, steel); legL.position.set(-0.15, 0.045, 0); shackle.add(legL);
      [arc, legR, legL].forEach((m) => { m.castShadow = true; });
      g.add(shackle);
      // lock body
      const closedMat = new THREE.MeshStandardMaterial({ map: lockTex, bumpMap: lockBump, bumpScale: 0.6, metalness: 0.75, roughness: 0.62 });
      closedMat.color.setHSL(0.09 + (Math.sin(id * 12.9) * 0.012), 0.32 + (Math.sin(id * 7.3) * 0.08), 0.62 + Math.sin(id * 3.1) * 0.06);
      const openMat = new THREE.MeshStandardMaterial({ color: 0xe8c888, map: shinyTex, bumpMap: lockBump, bumpScale: 0.25, metalness: 1, roughness: 0.3, emissive: 0x3a2408, emissiveIntensity: 0.3 });
      disposables.push(closedMat, openMat);
      const lockBody = new THREE.Mesh(lockBodyGeo, closedMat);
      lockBody.position.set(0, -0.06, 0);
      lockBody.castShadow = true;
      g.add(lockBody);
      const faceMat = new THREE.MeshStandardMaterial({ map: lockFace(id, null), transparent: true, metalness: 0.3, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.set(0, -0.06, 0.118);
      g.add(face);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(0, 0.02, 0.05);
      hit.userData.id = id;
      g.add(hit);
      // each lock hangs a little crooked on its staple
      const tilt = Math.sin(id * 5.7) * 0.05;
      g.rotation.z = tilt;
      locks.push({ id, group: g, shackle, lockBody, faceMat, openMat, hit, tilt, open: 0, target: 0, letter: null, hover: 0 });
      disposables.push(faceMat);
    }
    disposables.push(lockBodyGeo, shackleArc, shackleLeg, stapleGeo, faceGeo, hitGeo, hitMat, rivetGeo, cornerGeo);

    // ---- ground: a soft contact shadow that sits on the photo of the station
    const blobTex = shadowBlob();
    disposables.push(blobTex);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.45, D * 1.7), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002;
    scene.add(blob);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.28 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    scene.add(ground);

    // ---- dust drifting through the lantern light: slow, few, and only where the light falls
    const MOTES = reduced ? 0 : 160;
    const motePos = new Float32Array(MOTES * 3);
    const moteSeed = [];
    for (let i = 0; i < MOTES; i += 1) {
      const x = 0.4 + Math.random() * 2.8; const y = Math.random() * 2.6; const z = -0.6 + Math.random() * 3.2;
      motePos.set([x, y, z], i * 3);
      moteSeed.push({ s: 0.03 + Math.random() * 0.06, p: Math.random() * 6.28 });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    const moteTex = moteTexture();
    const moteMat = new THREE.PointsMaterial({ map: moteTex, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd39a });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);
    disposables.push(moteTex, moteMat);

    // ---- light: a warm key from the high window, a lantern on the right, a cool rim from behind
    scene.add(new THREE.HemisphereLight(0xffd9a8, 0x1a0f08, 0.45));
    const key = new THREE.DirectionalLight(0xffdcaa, 2.8);
    key.position.set(-2.2, 7.5, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    scene.add(key);
    const lantern = new THREE.PointLight(0xff9a40, 10, 9, 2);
    lantern.position.set(2.6, 1.2, 2.4);
    scene.add(lantern);
    const rim = new THREE.DirectionalLight(0xc8dcff, 1.6);
    rim.position.set(3.5, 3.5, -4);
    scene.add(rim);
    // the warm light that comes out of the heart when the twelfth lock opens
    const heartLight = new THREE.PointLight(0xffc870, 0, 3, 2);
    heartLight.position.set(0, H + 0.3, D / 2 + 0.4);
    scene.add(heartLight);

    // ---- size
    const resize = () => {
      const w = mount.clientWidth; const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole chest in frame on narrow screens
      camera.fov = w / h < 1.1 ? 40 : 28;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // ---- state from props
    let seen = [];
    try { seen = JSON.parse(window.sessionStorage.getItem(SEEN_KEY) || "[]"); } catch { seen = []; }
    const pending = [];
    const sync = (first) => {
      const { completed: done } = propsRef.current;
      locks.forEach((lk) => {
        const letter = done[lk.id] || null;
        if (letter && !lk.letter) {
          lk.letter = letter;
          const fresh = first && !seen.includes(lk.id) && seen.length > 0;
          if (fresh) pending.push(lk);
          else { lk.target = 1; lk.open = reduced ? 1 : (first ? 1 : lk.open); applyOpen(lk); }
        }
      });
      try { window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(done).map(Number))); } catch { /* private mode */ }
    };
    function applyOpen(lk) {
      lk.faceMat.map.dispose();
      lk.faceMat.map = lockFace(lk.id, lk.letter);
      lk.faceMat.needsUpdate = true;
      lk.lockBody.material = lk.openMat;
    }
    sync(true);
    if (!seen.length) { try { window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(propsRef.current.completed).map(Number))); } catch { /* ignore */ } }
    // a lock opened since the chest was last seen opens now, in front of everyone
    const timers = [];
    pending.forEach((lk, n) => timers.push(window.setTimeout(() => {
      applyOpen(lk); lk.target = 1;
      sound.play("mechanism"); window.setTimeout(() => sound.play("unlock"), 350);
    }, 1800 + n * 900)));
    document.fonts?.ready.then(() => locks.forEach((lk) => {
      lk.faceMat.map.dispose(); lk.faceMat.map = lockFace(lk.id, lk.letter); lk.faceMat.needsUpdate = true;
    }));
    apiRef.current = { sync: () => sync(false) };

    // ---- pointer: hover a lock, click to enter
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2(9, 9);
    let pointer = { x: 0, y: 0 };
    let hovered = null;
    const onMove = (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      pointer = { x: ndc.x, y: ndc.y };
    };
    const onLeave = () => { ndc.set(9, 9); pointer = { x: 0, y: 0 }; };
    const clickable = (id) => {
      const { completed: done, current: cur } = propsRef.current;
      return Boolean(done[id]) || cur === id;
    };
    const onClick = () => {
      if (hovered && clickable(hovered.id)) propsRef.current.onLock?.(hovered.id);
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerleave", onLeave);
    renderer.domElement.addEventListener("click", onClick);

    // ---- loop
    // one shared animation loop for the whole world (it stops while the tab is hidden)
    let stopFrames = () => {};
    let elapsed = 0;
    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(mount);
    const v = new THREE.Vector3();
    const desired = new THREE.Vector3();
    const focus = lookAt.clone();
    // the light follows the desert's hour, gently
    const sunCol = new THREE.Color(); const dayCol = new THREE.Color(0xffdcaa); const duskCol = new THREE.Color(0xff9a5a); const moonCol = new THREE.Color(0x9fb6ff);
    const hemi = scene.children.find((o) => o.isHemisphereLight);
    const lightNow = { x: -2.2, y: 7.5, i: 2.8, night: 0, warm: 0, ready: false };
    const followLight = (k) => {
      const L = propsRef.current.light;
      if (!L) return;
      // sun at the right of the sky → the light comes from the right; low sun → low light
      const tx = (L.sunX - 50) / 50 * 5.5;
      const ty = 1.2 + (1 - Math.min(1, L.sunY / 80)) * 7;
      const ti = 2.8 * (1 - L.night * 0.72);
      if (!lightNow.ready) { Object.assign(lightNow, { x: tx, y: ty, i: ti, night: L.night, warm: L.warm, ready: true }); k = 1; }
      lightNow.x += (tx - lightNow.x) * k; lightNow.y += (ty - lightNow.y) * k; lightNow.i += (ti - lightNow.i) * k;
      lightNow.night += (L.night - lightNow.night) * k; lightNow.warm += (L.warm - lightNow.warm) * k;
      key.position.set(lightNow.x, lightNow.y, 2.6);
      key.intensity = lightNow.i;
      sunCol.copy(dayCol).lerp(duskCol, Math.min(1, lightNow.warm)).lerp(moonCol, lightNow.night);
      key.color.copy(sunCol);
      rim.position.set(-lightNow.x * 0.6, 3.5, -4);
      if (hemi) hemi.intensity = 0.45 * (1 - lightNow.night * 0.5);
    };
    const tick = (step = 1 / 60) => {
      if (!visible) return;
      const dt = Math.min(step, 0.05);
      elapsed += dt;
      const t = elapsed;
      followLight(Math.min(1, dt * 1.2));

      // hover
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(locks.map((l) => l.hit), false)[0];
      const now = hit ? locks.find((l) => l.id === hit.object.userData.id) : null;
      if (now !== hovered) {
        hovered = now;
        renderer.domElement.style.cursor = now && clickable(now.id) ? "pointer" : "default";
        if (now) sound.play("hover");
      }
      if (hovered) {
        v.copy(hovered.group.position).add(new THREE.Vector3(0, 0.3, 0.1));
        chest.localToWorld(v);
        const p = v.clone().project(camera);
        const r = renderer.domElement.getBoundingClientRect();
        setTip((old) => {
          const next = { id: hovered.id, x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height };
          return old && old.id === next.id && Math.abs(old.x - next.x) < 1 && Math.abs(old.y - next.y) < 1 ? old : next;
        });
      } else setTip((old) => (old ? null : old));

      // camera: a slow dolly in on arrival, a gentle drift, and a step toward a hovered lock
      desired.copy(home);
      if (!reduced) { desired.x += Math.sin(t * 0.12) * 0.25 + pointer.x * 0.35; desired.y += pointer.y * 0.18; }
      const target = hovered ? hovered.group.position.clone().setZ(0) : lookAt;
      if (hovered) desired.lerp(new THREE.Vector3(hovered.group.position.x * 0.6 - 1.4, 1.7, 4.3), 0.35);
      camera.position.lerp(desired, reduced ? 1 : 1 - Math.exp(-dt * (hovered ? 2.2 : 1.1)));
      focus.lerp(target.clone().lerp(lookAt, 0.55), 1 - Math.exp(-dt * 2.5));
      camera.lookAt(focus);

      // locks: the shackle lifts and swings open; a hovered lock leans out a little
      locks.forEach((lk) => {
        lk.open += (lk.target - lk.open) * (reduced ? 1 : 1 - Math.exp(-dt * 3));
        lk.hover += ((hovered === lk ? 1 : 0) - lk.hover) * (1 - Math.exp(-dt * 8));
        lk.shackle.position.y = 0.07 + lk.open * 0.07;
        lk.shackle.rotation.y = lk.open * 1.1;
        lk.group.rotation.x = -lk.hover * 0.12;
        lk.group.position.z = D / 2 + 0.035 + lk.hover * 0.03;
        const cur = propsRef.current.current === lk.id && !lk.letter;
        const tiltNow = lk.letter ? lk.tilt * (1 - lk.open) : lk.tilt;
        if (cur) lk.group.rotation.z = tiltNow + Math.sin(t * 1.4) * 0.03;
        else lk.group.rotation.z += (tiltNow - lk.group.rotation.z) * 0.1;
      });

      // the heart wakes when all twelve are open
      const all = locks.every((l) => l.letter && l.open > 0.9);
      heartLight.intensity += ((all ? 3.5 : 0) - heartLight.intensity) * 0.04;
      heartMat.emissiveIntensity = 0.2 + heartLight.intensity * 0.25;

      // dust rises and sways very slowly, and wraps around
      for (let i = 0; i < MOTES; i += 1) {
        const m = moteSeed[i];
        let y = motePos[i * 3 + 1] + m.s * dt;
        if (y > 2.6) y = 0;
        motePos[i * 3 + 1] = y;
        motePos[i * 3] += Math.sin(t * 0.3 + m.p) * 0.0009;
      }
      if (MOTES) moteGeo.attributes.position.needsUpdate = true;

      // the lantern breathes, it does not flicker
      lantern.intensity = (10 + Math.sin(t * 1.7) * 0.6 + Math.sin(t * 3.1) * 0.3) * (propsRef.current.light ? 0.25 + lightNow.night * 0.75 : 1);

      renderer.render(scene, camera);
    };
    tick();
    stopFrames = onFrame((dt) => tick(dt));

    return () => {
      stopFrames();
      timers.forEach(window.clearTimeout);
      ro.disconnect(); io.disconnect();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerleave", onLeave);
      renderer.domElement.removeEventListener("click", onClick);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      locks.forEach((lk) => lk.faceMat.map?.dispose());
      disposables.forEach((d) => d.dispose?.());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [ok]);

  // a letter found while the chest is on screen
  useEffect(() => { apiRef.current?.sync(); }, [completed]);

  if (!ok) return fallback;
  const tipLock = tip && names?.[tip.id];
  const tipDone = tip && completed[tip.id];
  const tipOpen = tip && (tipDone || current === tip.id);
  return (
    <div className="chest3d" ref={mountRef}>
      {tip && tipLock && (
        <div className="chest3d-tip" style={{ left: tip.x, top: tip.y }}>
          <strong>{tipLock}</strong>
          <span>{tipDone ? "נפתח · חזרה לחדר" : tipOpen ? "כניסה לחקירה ←" : "נעול"}</span>
        </div>
      )}
      <div className="sr-only" role="group" aria-label="12 המנעולים של התיבה">
        {Object.keys(names || {}).map((key) => {
          const id = Number(key);
          const open = completed[id] || current === id;
          return <button key={id} type="button" disabled={!open} onClick={() => onLock(id)}>{names[id]}{completed[id] ? `, נפתח: ${completed[id]}` : open ? ", זמין" : ", נעול"}</button>;
        })}
      </div>
    </div>
  );
}
