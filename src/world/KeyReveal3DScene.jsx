import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// The lock opening in real 3D: the room's photo far behind (soft, out of focus, breathing slowly),
// a forged iron lock face with a deep keyhole, a heavy bronze key that slides in and turns a quarter,
// then the lock sinks into the dark and a thick bronze plate rises with its letter engraved into it,
// the engraving filling with light from inside. One render(ms) call per frame draws any moment of the timeline.

export const KT = { keyIn: 1400, keyAligned: 2250, seat: 2650, turn: 2700, turnEnd: 3250, release: 3400, plateUp: 3500, plateSet: 4900, fill: 4200, fillEnd: 5400, trail: 5400, anchor: 6400, end: 7500 };

export const KEY_COLORS = {
  void: "#060403", room: "#120D0A", iron: "#2A231E", bronze: "#5A3E24", patina: "#9E732B",
  cast: "#DFAF4B", flare: "#FFF0B8", torch: "#FF9A24", emerald: "#2A8C6E", ivory: "#FBF1D8", muted: "#CBB794",
};

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const range = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
// a slow, smooth flicker of fire light (sum of sines, never a sharp jump)
const flicker = (ms, seed = 0) => 0.86 + 0.06 * Math.sin(ms * 0.0021 + seed) + 0.05 * Math.sin(ms * 0.0047 + seed * 2.1) + 0.03 * Math.sin(ms * 0.0113 + seed * 3.7);

function makeCanvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

function texture(canvas, { color = false, repeat } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

// height (white = surface, black = cut) to a tangent-space normal map
function normalsFromHeight(heightCanvas, strength) {
  const { width: w, height: h } = heightCanvas;
  const src = heightCanvas.getContext("2d").getImageData(0, 0, w, h).data;
  return makeCanvas(w, h, (g) => {
    const out = g.createImageData(w, h);
    const H = (x, y) => src[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
        const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        out.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
        out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
        out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
  });
}

// hammered metal: soft low-frequency dents plus fine grain and a few scratches
function forgedCanvas(size, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return makeCanvas(size, size, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * size, y = rnd() * size, r = 6 + rnd() * 26;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const v = rnd() > 0.5 ? 255 : 0;
      grad.addColorStop(0, `rgba(${v},${v},${v},${0.08 + rnd() * 0.08})`);
      grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const img = g.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * 26;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = "rgba(200,200,200,.25)";
    g.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const x = rnd() * size, y = rnd() * size, a = rnd() * Math.PI, l = 10 + rnd() * 50;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  });
}

const softDot = (inner, outer) => makeCanvas(128, 128, (g, w) => {
  const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, w);
});

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// planar UVs over the front face, so the engraved maps line up with the plate
function planarUV(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = (pos.getY(i) - min.y) / (max.y - min.y);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

// ---------- the letter plate ----------
const PLATE = { w: 1.18, h: 1.4, depth: 0.12, bevel: 0.045 };

function plateMaps(letter) {
  const W = 512, H = Math.round(512 * (PLATE.h / PLATE.w));
  const font = (px) => `900 ${px}px "Frank Ruhl Libre", "David Libre", "David", serif`;
  const drawLetter = (g, color, blur, px = H * 0.6) => {
    g.filter = blur ? `blur(${blur}px)` : "none";
    g.fillStyle = color;
    g.font = font(px);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(letter, W / 2, H * 0.53);
    g.filter = "none";
  };
  const frame = (g, color, width, blur, inset) => {
    g.filter = blur ? `blur(${blur}px)` : "none";
    g.strokeStyle = color;
    g.lineWidth = width;
    const x = W * inset, y = W * inset, r = W * 0.06;
    g.beginPath();
    g.roundRect(x, y, W - 2 * x, H - 2 * y, r);
    g.stroke();
    g.filter = "none";
  };
  // depth: the letter is cut deep with sloped walls, a fine engraved frame runs around the edge
  const height = makeCanvas(W, H, (g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    frame(g, "#7a7a7a", W * 0.012, 1.2, 0.085);
    frame(g, "#9a9a9a", W * 0.005, 0.8, 0.115);
    drawLetter(g, "#5a5a5a", 9);
    drawLetter(g, "#000", 2.2);
  });
  const normal = normalsFromHeight(height, 3.2);
  // colour: polished bronze surface, darker oxidised metal down in the cut
  const color = makeCanvas(W, H, (g) => {
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#9c7440"); grad.addColorStop(0.5, "#7d5a2c"); grad.addColorStop(1, "#5A3E24");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    frame(g, "rgba(60,36,14,.85)", W * 0.012, 1, 0.085);
    drawLetter(g, "rgba(42,24,10,.9)", 3);
  });
  const rough = makeCanvas(W, H, (g) => {
    g.fillStyle = "#5c5c5c"; g.fillRect(0, 0, W, H);
    drawLetter(g, "#c8c8c8", 2);
  });
  // the light that rises inside the cut: brightest at the bottom of the groove
  const glow = makeCanvas(W, H, (g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    drawLetter(g, "rgba(255,154,36,.55)", 10);
    drawLetter(g, "#ffd27a", 2.5, H * 0.585);
    drawLetter(g, "#fff3c8", 0, H * 0.56);
  });
  return { normal: texture(normal), map: texture(color, { color: true }), roughness: texture(rough), emissive: texture(glow, { color: true }) };
}

function buildPlate(letter, env) {
  const maps = plateMaps(letter);
  const geometry = new THREE.ExtrudeGeometry(roundedRect(PLATE.w, PLATE.h, 0.09), { depth: PLATE.depth, bevelEnabled: true, bevelThickness: PLATE.bevel, bevelSize: PLATE.bevel, bevelSegments: 6, curveSegments: 18 });
  geometry.translate(0, 0, -PLATE.depth / 2);
  planarUV(geometry);
  const face = new THREE.MeshPhysicalMaterial({
    map: maps.map, normalMap: maps.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: maps.roughness, roughness: 1,
    metalness: 1, emissive: new THREE.Color(KEY_COLORS.flare), emissiveMap: maps.emissive, emissiveIntensity: 0,
    clearcoat: 0.2, clearcoatRoughness: 0.45, envMap: env, envMapIntensity: 0.3,
  });
  const edge = new THREE.MeshPhysicalMaterial({ color: "#7a5428", metalness: 1, roughness: 0.34, envMap: env, envMapIntensity: 0.45 });
  const mesh = new THREE.Mesh(geometry, [face, edge]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  group.scale.setScalar(0.74);
  return { group, face, maps };
}

// ---------- the lock face and the key ----------
function keyholePath(cy) {
  const p = new THREE.Path();
  const r = 0.13, half = 0.045;
  const a0 = Math.atan2(-Math.sqrt(r * r - half * half), half);
  const a1 = Math.atan2(-Math.sqrt(r * r - half * half), -half) + Math.PI * 2;
  p.moveTo(-0.085, cy - 0.46);
  p.lineTo(0.085, cy - 0.46);
  p.lineTo(half, cy - Math.sqrt(r * r - half * half));
  p.absarc(0, cy, r, a0, a1, false);
  p.lineTo(-0.085, cy - 0.46);
  return p;
}

function buildLock(env) {
  const group = new THREE.Group();
  const forged = forgedCanvas(256, 7);
  const bump = texture(forged, { repeat: 2 });
  const iron = new THREE.MeshPhysicalMaterial({ color: KEY_COLORS.iron, metalness: 0.85, roughness: 0.58, bumpMap: bump, bumpScale: 2.2, envMap: env, envMapIntensity: 0.5 });
  const brass = new THREE.MeshPhysicalMaterial({ color: "#a9793a", metalness: 1, roughness: 0.34, bumpMap: bump, bumpScale: 0.6, envMap: env, envMapIntensity: 0.7 });
  const cy = 0.12;
  const face = new THREE.Shape();
  face.absarc(0, 0, 0.95, 0, Math.PI * 2, false);
  face.holes.push(keyholePath(cy));
  const faceGeo = new THREE.ExtrudeGeometry(face, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 5, curveSegments: 72 });
  faceGeo.translate(0, 0, -0.07);
  planarUV(faceGeo);
  const plate = new THREE.Mesh(faceGeo, iron);
  plate.receiveShadow = true;
  plate.castShadow = true;
  group.add(plate);
  // the bezel ring and the rivets
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.055, 24, 120), brass);
  bezel.position.z = 0.06;
  group.add(bezel);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.105);
    rivet.castShadow = true;
    group.add(rivet);
  }
  // the rosette around the keyhole, which turns with the key
  const rosette = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 18, 64), brass);
  rosette.position.set(0, cy - 0.08, 0.11);
  group.add(rosette);
  // the dark well behind the keyhole
  const well = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), new THREE.MeshBasicMaterial({ color: "#020101" }));
  well.position.set(0, cy - 0.1, -0.16);
  group.add(well);
  group.scale.setScalar(0.78);
  return { group, rosette, well, keyAxis: new THREE.Vector3(0, cy * 0.78, 0), textures: [bump] };
}

function buildKey(env) {
  const key = new THREE.Group();
  const bronze = new THREE.MeshPhysicalMaterial({ color: "#9b6d36", metalness: 1, roughness: 0.28, clearcoat: 0.3, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.85 });
  const gold = new THREE.MeshPhysicalMaterial({ color: "#d4a24a", metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 0.9 });
  const add = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; key.add(mesh); return mesh; };
  // the shaft runs along +z from the tip (z = 0)
  const shaft = add(new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.5, 28), bronze));
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.75;
  const tip = add(new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 12), bronze));
  tip.position.z = 0;
  // the bit with its teeth, hanging down from the shaft
  const s = new THREE.Shape();
  s.moveTo(0.03, 0.02); s.lineTo(0.34, 0.02); s.lineTo(0.34, -0.24); s.lineTo(0.29, -0.24); s.lineTo(0.29, -0.17);
  s.lineTo(0.23, -0.17); s.lineTo(0.23, -0.27); s.lineTo(0.16, -0.27); s.lineTo(0.16, -0.19); s.lineTo(0.1, -0.19);
  s.lineTo(0.1, -0.24); s.lineTo(0.03, -0.24); s.lineTo(0.03, 0.02);
  const bitGeo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  bitGeo.rotateY(-Math.PI / 2);
  bitGeo.translate(0.025, 0, 0);
  add(new THREE.Mesh(bitGeo, bronze));
  // collars
  [1.02, 1.1, 1.42].forEach((z, i) => {
    const c = add(new THREE.Mesh(new THREE.TorusGeometry(0.058, i === 2 ? 0.03 : 0.022, 14, 40), gold));
    c.position.z = z;
  });
  // the bow: a ring with an inner ring and a cross
  const bowZ = 1.5 + 0.25;
  const bow = add(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.058, 22, 80), bronze));
  bow.rotation.y = Math.PI / 2;
  bow.position.z = bowZ;
  const inner = add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 16, 48), gold));
  inner.rotation.y = Math.PI / 2;
  inner.position.z = bowZ;
  [0, Math.PI / 2].forEach((a) => {
    const bar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 12), bronze));
    bar.rotation.x = a;
    bar.position.z = bowZ;
  });
  key.scale.setScalar(0.72);
  return key;
}

// ---------- the background: the room, out of focus ----------
function loadPhoto(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function photoTexture(img) {
  const w = 1280, h = Math.round(1280 * (img ? img.naturalHeight / img.naturalWidth : 9 / 16));
  const c = makeCanvas(w, h, (g) => {
    g.fillStyle = KEY_COLORS.room;
    g.fillRect(0, 0, w, h);
    if (img) {
      // depth of field: the room stays behind the action, soft and darker
      g.filter = "blur(7px) brightness(.62) saturate(.9)";
      g.drawImage(img, -16, -16, w + 32, h + 32);
      g.filter = "none";
    }
  });
  return { map: texture(c, { color: true }), aspect: w / h };
}

export async function createKeyRevealScene(canvas, { letter, photoUrl, still }) {
  const [img] = await Promise.all([
    loadPhoto(photoUrl),
    document.fonts?.load ? Promise.race([document.fonts.load('900 200px "Frank Ruhl Libre"', letter), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve(),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(KEY_COLORS.void, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(KEY_COLORS.void, 5.2, 10);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const env = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose?.();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  // the room photo far behind, sized to cover the frame with room for the slow Ken Burns drift
  const photo = photoTexture(img);
  const photoMat = new THREE.MeshBasicMaterial({ map: photo.map, fog: false, toneMapped: false, color: new THREE.Color(1, 1, 1) });
  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), photoMat);
  photoPlane.position.z = -9;
  scene.add(photoPlane);

  // light: fire from the upper left, a warm key from the front, a gold rim from behind
  const torch = new THREE.PointLight(KEY_COLORS.torch, 26, 12, 1.6);
  torch.position.set(-2.6, 1.9, 2.4);
  scene.add(torch);
  const torch2 = new THREE.PointLight(KEY_COLORS.torch, 10, 10, 1.6);
  torch2.position.set(2.8, 1.4, 1.2);
  scene.add(torch2);
  const keyLight = new THREE.DirectionalLight("#ffe1b0", 1.15);
  keyLight.position.set(1.6, 2.6, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -2; keyLight.shadow.camera.right = 2; keyLight.shadow.camera.top = 2; keyLight.shadow.camera.bottom = -2;
  keyLight.shadow.radius = 6;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);
  const rim = new THREE.PointLight(KEY_COLORS.flare, 6, 6, 1.8);
  rim.position.set(1.4, 1.2, -1.4);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight("#5a3e24", "#060403", 0.35));
  // a light that passes over the plate once, so the edges catch it
  const sweep = new THREE.PointLight(KEY_COLORS.flare, 0, 3, 2);
  scene.add(sweep);
  // the light of the engraving itself, on the plate's surroundings
  const plateGlow = new THREE.PointLight(KEY_COLORS.torch, 0, 2.6, 2);
  scene.add(plateGlow);

  const lock = buildLock(env);
  scene.add(lock.group);
  const key = buildKey(env);
  scene.add(key);
  const plate = buildPlate(letter, env);
  scene.add(plate.group);

  // the shock ring when the lock lets go
  const ringMat = new THREE.MeshBasicMaterial({ color: KEY_COLORS.cast, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), ringMat);
  scene.add(ring);

  // sparks: one points cloud, born at the keyhole, falling slowly under gravity
  const SPARKS = still ? 0 : 110;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkVel = [];
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < SPARKS; i++) {
    const a = rnd() * Math.PI * 2, up = rnd() * 0.8 + 0.2, sp = 0.6 + rnd() * 1.4;
    sparkVel.push([Math.cos(a) * sp, Math.sin(a) * sp * up + 0.4, 0.3 + rnd() * 0.9, 0.5 + rnd() * 0.7]);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ map: texture(softDot("rgba(255,248,220,1)", "rgba(255,180,80,.55)")), size: 0.05, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, color: KEY_COLORS.flare });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.visible = SPARKS > 0;
  scene.add(sparks);

  // dust in the air at many depths: the near motes are large and soft (bokeh), the far ones small
  const dustTex = texture(softDot("rgba(255,214,150,.9)", "rgba(255,154,36,.25)"));
  const dust = [];
  for (let i = 0; i < (still ? 0 : 46); i++) {
    const z = -5 + rnd() * 8.5;
    const m = new THREE.SpriteMaterial({ map: dustTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(m);
    const near = z > 2;
    sp.scale.setScalar(near ? 0.1 + rnd() * 0.14 : 0.02 + rnd() * 0.04);
    sp.position.set((rnd() - 0.5) * 9, (rnd() - 0.5) * 5, z);
    dust.push({ sp, base: sp.position.clone(), phase: rnd() * 6.28, alpha: near ? 0.12 + rnd() * 0.1 : 0.25 + rnd() * 0.35 });
    scene.add(sp);
  }

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.3, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    // on a tall (portrait) screen the camera steps back so the plate still fits the width
    camera.fov = camera.aspect < 1 ? 30 / Math.max(0.55, camera.aspect) : 30;
    camera.updateProjectionMatrix();
    const dist = 9 + 5;
    const ph = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist * 1.25;
    const pw = ph * Math.max(camera.aspect, photo.aspect) * 1.25;
    photoPlane.scale.set(Math.max(pw, ph * photo.aspect), Math.max(pw, ph * photo.aspect) / photo.aspect, 1);
  };
  resize();

  // camera path: a three-quarter view of the lock, a slow dolly in on the key, then square on the plate
  const camA = new THREE.Vector3(2.9, 0.9, 7.4), camB = new THREE.Vector3(1.7, 0.6, 5.4), camC = new THREE.Vector3(0.05, 0.1, 4.6);
  const lookA = new THREE.Vector3(0.1, 0.05, 0.3), lookB = new THREE.Vector3(0, 0.08, 0.2), lookC = new THREE.Vector3(0, -0.2, 0);
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const sparkOrigin = new THREE.Vector3();

  function render(ms) {
    const t = ms;
    // --- camera
    const c1 = ease(range(t, 0, KT.release)), c2 = ease(range(t, KT.release, KT.fillEnd + 400));
    camPos.copy(camA).lerp(camB, c1).lerp(camC, c2);
    look.copy(lookA).lerp(lookB, c1).lerp(lookC, c2);
    // a breath of handheld drift
    camPos.x += Math.sin(t * 0.00031) * 0.03;
    camPos.y += Math.sin(t * 0.00023 + 1) * 0.02;
    camera.position.copy(camPos);
    camera.lookAt(look);

    // --- the room behind: Ken Burns, and the fire's flicker on it
    const kb = t / 1000;
    photoPlane.position.x = -0.35 + Math.sin(kb * 0.05) * 0.4 + kb * 0.012;
    photoPlane.position.y = 0.1 + kb * 0.006;
    // the slow zoom: the photo drifts toward the camera
    photoPlane.position.z = -9 + Math.min(kb, 40) * 0.035;
    const f = flicker(t, 0.4);
    photoMat.color.setRGB(0.55 + 0.45 * f * 1.02, 0.5 + 0.42 * f, 0.46 + 0.38 * f);
    torch.intensity = 26 * flicker(t, 1.3);
    torch2.intensity = 10 * flicker(t, 4.1);

    // --- the key: glides in, aligns with the keyhole, slides home, turns a quarter
    const lockOut = ease(range(t, KT.release, KT.release + 1300));
    lock.group.position.set(0, lerp(0, -3.4, lockOut), lerp(0, -2.4, lockOut));
    lock.group.visible = t < KT.release + 1500;
    lock.well.visible = t < KT.release + 450;
    lock.group.rotation.x = lerp(0, -0.55, lockOut);
    const a = ease(range(t, KT.keyIn, KT.keyAligned));
    const b = ease(range(t, KT.keyAligned, KT.seat));
    const turn = ease(range(t, KT.turn, KT.turnEnd));
    const keyFrom = new THREE.Vector3(1.7, 1.2, 3.6);
    const keyMid = new THREE.Vector3(0, lock.keyAxis.y, 1.15);
    const keyHome = new THREE.Vector3(0, lock.keyAxis.y, -0.22);
    tmp.copy(keyFrom).lerp(keyMid, a).lerp(keyHome, b);
    // after the release the key goes with the lock
    tmp.y += lock.group.position.y;
    tmp.z += lock.group.position.z;
    key.position.copy(tmp);
    key.rotation.set(lerp(0.5, 0, a) + lock.group.rotation.x, lerp(-0.7, 0, a), lerp(0.9, 0, a) - turn * Math.PI / 2);
    key.visible = t >= KT.keyIn - 50 && t < KT.release + 1500;
    // the rosette turns with the key, and the lock settles a hair when it lets go
    lock.rosette.rotation.z = -turn * Math.PI / 2;
    const kick = Math.sin(range(t, KT.turnEnd, KT.turnEnd + 300) * Math.PI) * 0.012;
    lock.group.position.z += kick;

    // --- release: a soft ring of light and sparks from the keyhole
    sparkOrigin.set(0, lock.keyAxis.y, 0.25);
    const r = range(t, KT.release, KT.release + 1200);
    ring.position.copy(sparkOrigin);
    ring.lookAt(camera.position);
    ring.scale.setScalar(0.1 + easeOut(r) * 0.6);
    ringMat.opacity = r > 0 && r < 1 ? Math.sin(r * Math.PI) * 0.16 * (1 - r) : 0;
    if (SPARKS) {
      const st = (t - KT.release) / 1000;
      sparkMat.opacity = st > 0 && st < 1.6 ? 0.95 * (1 - st / 1.6) : 0;
      if (st > 0 && st < 1.6) {
        for (let i = 0; i < SPARKS; i++) {
          const v = sparkVel[i];
          const life = Math.min(st, v[3] * 1.6);
          sparkPos[i * 3] = sparkOrigin.x + v[0] * life * 0.8;
          sparkPos[i * 3 + 1] = sparkOrigin.y + v[1] * life * 0.8 - 1.1 * life * life;
          sparkPos[i * 3 + 2] = sparkOrigin.z + v[2] * life * 0.6;
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }
    }

    // --- the plate rises out of the dark and the engraving fills with light
    const up = ease(range(t, KT.plateUp, KT.plateSet));
    const float = range(t, KT.plateSet, KT.plateSet + 800);
    plate.group.position.set(0, lerp(-1.9, 0, up) + Math.sin(t * 0.0011) * 0.025 * float, lerp(-0.9, -0.2, up));
    plate.group.rotation.set(lerp(0.75, 0, up) + Math.sin(t * 0.0007) * 0.03 * float, lerp(-0.35, 0, up) + Math.sin(t * 0.0005 + 2) * 0.05 * float, 0);
    plate.group.visible = t >= KT.plateUp - 50;
    const fill = ease(range(t, KT.fill, KT.fillEnd));
    plate.face.emissiveIntensity = fill * (0.62 + 0.06 * Math.sin(t * 0.0017));
    plateGlow.position.set(0, plate.group.position.y, plate.group.position.z + 0.7);
    plateGlow.intensity = fill * 0.6;
    const sw = range(t, KT.fill + 200, KT.fillEnd + 400);
    sweep.position.set(lerp(-1.6, 1.6, ease(sw)), 0.75, plate.group.position.z + 0.9);
    sweep.intensity = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) * 2.4 : 0;
    bloom.strength = 0.26 + fill * 0.12;

    // --- dust
    for (const d of dust) {
      d.sp.position.set(d.base.x + Math.sin(t * 0.00018 + d.phase) * 0.25, d.base.y + ((t * 0.00004 + d.phase) % 1) * 0.6, d.base.z);
      d.sp.material.opacity = d.alpha * clamp01(t / 1400) * (0.7 + 0.3 * Math.sin(t * 0.0009 + d.phase));
    }

    composer.render();
  }

  // where the plate is on the page, in CSS pixels (for the trail of light up to its cell)
  function platePoint() {
    tmp.setFromMatrixPosition(plate.group.matrixWorld).project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (tmp.x * 0.5 + 0.5) * rect.width, y: rect.top + (-tmp.y * 0.5 + 0.5) * rect.height };
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        ["map", "normalMap", "roughnessMap", "emissiveMap", "bumpMap"].forEach((slot) => m[slot]?.dispose?.());
        m.dispose();
      });
    });
    lock.textures.forEach((tx) => tx.dispose());
    env.dispose();
    pmrem.dispose();
    composer.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss?.();
  }

  return { render, resize, platePoint, dispose };
}
