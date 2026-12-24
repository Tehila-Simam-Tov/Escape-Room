import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// One desert world for the opening and for the finale: the same dunes, the same far mountains in haze,
// the same weathered wooden chest (Poly Haven, CC0) with twelve forged padlocks and an engraved 12 on the lid.

const BASE = `${import.meta.env.BASE_URL}models/treasure-chest/`;
export const C = {
  abyss: new THREE.Color("#070504"),
  duneShadow: new THREE.Color("#1A110B"),
  sandMid: new THREE.Color("#8C6239"),
  sandLit: new THREE.Color("#D9A760"),
  bronze: new THREE.Color("#5B3E22"),
  gold: new THREE.Color("#E8B852"),
  spark: new THREE.Color("#FFE69C"),
  core: new THREE.Color("#FFB84D"),
  amber: new THREE.Color("#FF9F2E"),
  warm: new THREE.Color("#E06A3B"),
  dawn: new THREE.Color("#FFF5DC"),
};
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (a, b, x) => 1 - (1 - clamp01((x - a) / (b - a))) ** 3;
export const easeInOut = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };

// ---------- assets, fetched once and shared ----------
let assetsPromise = null;
export function preloadWorld() {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      new GLTFLoader().loadAsync(`${BASE}treasure_chest.gltf`),
      new HDRLoader().loadAsync(`${BASE}dawn_1k.hdr`),
    ]).catch((error) => { assetsPromise = null; throw error; });
  }
  return assetsPromise;
}
export function webglAvailable() {
  try { return Boolean(window.WebGL2RenderingContext && document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

// ---------- small textures drawn on a canvas ----------
export function canvasTexture(size, draw, srgb = true, h = size) {
  const c = document.createElement("canvas");
  c.width = size; c.height = h;
  draw(c.getContext("2d"), size, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export const radialTex = (stops) => canvasTexture(256, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  stops.forEach(([o, c]) => r.addColorStop(o, c));
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
function heightToNormal(h, s, strength) {
  return canvasTexture(s, (g) => {
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
      const dx = h[y * s + ((x + 1) % s)] - h[y * s + ((x - 1 + s) % s)];
      const dy = h[((y + 1) % s) * s + x] - h[((y - 1 + s) % s) * s + x];
      const n = new THREE.Vector3(-dx * strength, -dy * strength, 1).normalize();
      const i = (y * s + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
}
// wind ripples in the sand
function rippleNormal() {
  const s = 512; const h = new Float32Array(s * s);
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    const u = x / s; const v = y / s;
    h[y * s + x] = Math.sin((v * 22 + Math.sin(u * Math.PI * 4) * 0.35 + Math.sin(u * Math.PI * 10 + v * 6) * 0.08) * Math.PI * 2) * 0.6
      + Math.sin((u * 9 + v * 3) * Math.PI * 2) * 0.12 + (Math.random() - 0.5) * 0.35;
  }
  return heightToNormal(h, s, 1.2);
}
// hammered metal for the forged padlocks
function hammeredNormal() {
  const s = 256; const h = new Float32Array(s * s);
  const dents = Array.from({ length: 90 }, () => [Math.random() * s, Math.random() * s, 6 + Math.random() * 14]);
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    let v = (Math.random() - 0.5) * 0.25;
    dents.forEach(([cx, cy, r]) => {
      const dx = Math.min(Math.abs(x - cx), s - Math.abs(x - cx)); const dy = Math.min(Math.abs(y - cy), s - Math.abs(y - cy));
      const d = Math.hypot(dx, dy) / r;
      if (d < 1) v -= (1 - d * d) * 0.9;
    });
    h[y * s + x] = v;
  }
  return heightToNormal(h, s, 0.9);
}
// an engraving: dark text cut into a plate, bright edge on one side
export const engraveTex = (text, { size = 256, font = "Frank Ruhl Libre", weight = 700, scale = 0.6, color = "rgba(30,16,6,.9)", glow = null } = {}) => canvasTexture(size, (g, s) => {
  g.clearRect(0, 0, s, s);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `${weight} ${s * scale}px "${font}", "David Libre", serif`;
  if (glow) { g.shadowColor = glow; g.shadowBlur = s * 0.08; }
  g.fillStyle = "rgba(255,236,190,.35)";
  g.fillText(text, s / 2 + s * 0.012, s / 2 + s * 0.05);
  g.fillStyle = color;
  g.fillText(text, s / 2, s / 2 + s * 0.035);
});

// ---------- the desert ground ----------
// The chest stands at the origin, turned by CHEST_YAW. Sand is piled against its sides and a shallow bowl
// was blown around it; dunes rise behind and beside it, and stay low toward the camera.
export const CHEST_YAW = -0.32;
const HALF = { x: 0.5, z: 0.29 };
export function groundHeight(x, z) {
  const d = Math.hypot(x, z);
  // distance from the chest's footprint
  const cs = Math.cos(-CHEST_YAW); const sn = Math.sin(-CHEST_YAW);
  const lx = x * cs - z * sn; const lz = x * sn + z * cs;
  const qx = Math.max(Math.abs(lx) - HALF.x, 0); const qz = Math.max(Math.abs(lz) - HALF.z, 0);
  const rd = Math.hypot(qx, qz);
  const drift = 0.05 * Math.exp(-((rd / 0.15) ** 2)) + 0.018 * Math.exp(-((rd / 0.45) ** 2));
  const bowl = -0.06 * Math.exp(-((d / 1.1) ** 2)) + 0.04 * Math.exp(-(((d - 1.25) / 0.35) ** 2));
  const far = smooth(2.5, 9, d);
  const dunes = (Math.sin(x * 0.33 + Math.sin(z * 0.21) * 1.6) * 0.9 + Math.sin(z * 0.27 + x * 0.12) * 0.7 + Math.sin(x * 0.9 + z * 0.6) * 0.18) * far * (0.25 + far * 0.75);
  return drift + bowl + dunes * (1 - smooth(0.5, 5, z) * 0.95);
}

// ---------- the renderer, with bloom tuned so only real light glows ----------
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}
export function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.55, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, bloom };
}

// ---------- a forged padlock: iron body with a bronze face plate, rivets, keyhole, thick shackle ----------
function padlockParts() {
  const body = new THREE.Shape();
  const w = 0.03; const top = 0.022; const bot = -0.026; const r = 0.008;
  body.moveTo(-w + r, top); body.lineTo(w - r, top); body.quadraticCurveTo(w, top, w, top - r);
  body.lineTo(w, bot + 0.012); body.quadraticCurveTo(w, bot, w - 0.014, bot);
  body.lineTo(-w + 0.014, bot); body.quadraticCurveTo(-w, bot, -w, bot + 0.012);
  body.lineTo(-w, top - r); body.quadraticCurveTo(-w, top, -w + r, top);
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 3, curveSegments: 12 });
  bodyGeo.translate(0, 0, -0.006);
  const plate = new THREE.Shape();
  const pw = 0.021; const pt = 0.015; const pb = -0.018;
  plate.moveTo(-pw, pt); plate.lineTo(pw, pt); plate.lineTo(pw, pb + 0.006); plate.quadraticCurveTo(pw, pb, pw - 0.006, pb);
  plate.lineTo(-pw + 0.006, pb); plate.quadraticCurveTo(-pw, pb, -pw, pb + 0.006); plate.lineTo(-pw, pt);
  const plateGeo = new THREE.ExtrudeGeometry(plate, { depth: 0.0015, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2 });
  plateGeo.translate(0, 0, 0.0075);
  const hole = new THREE.Shape();
  hole.absarc(0, 0.003, 0.0034, 0, Math.PI * 2, false);
  const slot = new THREE.Shape();
  slot.moveTo(-0.0018, 0.002); slot.lineTo(0.0018, 0.002); slot.lineTo(0.0026, -0.008); slot.lineTo(-0.0026, -0.008); slot.closePath();
  const keyGeo = new THREE.ShapeGeometry([hole, slot]);
  keyGeo.translate(0, -0.002, 0.0102);
  const shackleGeo = new THREE.TorusGeometry(0.0185, 0.0042, 12, 32, Math.PI);
  const legGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 12);
  const rivetGeo = new THREE.SphereGeometry(0.0017, 10, 8);
  return { bodyGeo, plateGeo, keyGeo, shackleGeo, legGeo, rivetGeo };
}

// ---------- the chest in its world ----------
export function buildWorld(renderer, assets, { letters = [] } = {}) {
  const [gltf, hdr] = assets;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const envMap = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.2;
  scene.fog = new THREE.FogExp2(C.duneShadow.clone(), 0.04);

  // sky: colours set from outside (top, horizon, glow toward the sun)
  const skyU = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; varying vec3 vP;
      void main(){
        float h = clamp(vP.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(smoothstep(0.0, 0.7, h), 0.8));
        float s = max(dot(normalize(vP), normalize(sunDir)), 0.0);
        col += glow * (pow(s, 6.0) * 0.6 + pow(s, 64.0) * 1.2) * (1.0 - h * 0.6);
        col += glow * exp(-h * 9.0) * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  scene.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 1100; i += 1) {
    const th = Math.random() * Math.PI * 2; const ph = Math.acos(1 - Math.random() * 0.85);
    sp.push(70 * Math.sin(ph) * Math.cos(th), 70 * Math.cos(ph), 70 * Math.sin(ph) * Math.sin(th));
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff3dc, size: 0.15, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);

  // ground
  const groundGeo = new THREE.PlaneGeometry(90, 90, 360, 360);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i += 1) gp.setY(i, groundHeight(gp.getX(i), gp.getZ(i)));
  groundGeo.computeVertexNormals();
  const ripples = rippleNormal();
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.repeat.set(70, 70);
  const sandMat = new THREE.MeshStandardMaterial({ color: C.sandMid.clone().lerp(C.sandLit, 0.3), roughness: 0.97, metalness: 0, normalMap: ripples, normalScale: new THREE.Vector2(0.5, 0.5) });
  const ground = new THREE.Mesh(groundGeo, sandMat);
  ground.receiveShadow = true;
  scene.add(ground);
  // far mountains, softened by the haze
  const ridgeMat = new THREE.MeshBasicMaterial({ color: C.duneShadow.clone(), fog: true });
  [[-38, 24, 1.0, 0], [-30, 30, 1.3, 0], [-30, 22, 0.9, 1]].forEach(([z, w, k, side], idx) => {
    const g = new THREE.PlaneGeometry(150, w, 180, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) > 0 ? w * 0.12 * k * (1.1 + Math.sin(x * 0.05 + idx) * 0.8 + Math.sin(x * 0.13 + idx * 3) * 0.3 + Math.abs(Math.sin(x * 0.021 + idx)) * 1.3) : -2);
    }
    const m = new THREE.Mesh(g, ridgeMat);
    m.position.set(side ? 30 : 0, 0, z);
    if (side) m.rotation.y = -Math.PI / 2.4;
    scene.add(m);
  });

  // the chest
  const chest = gltf.scene.clone(true);
  const lid = chest.getObjectByName("treasure_chest_lid");
  const hasp = chest.getObjectByName("treasure_chest_lock");
  if (lid && hasp) lid.attach(hasp);
  chest.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); } });
  const holder = new THREE.Group();
  holder.rotation.y = CHEST_YAW;
  holder.add(chest);
  scene.add(holder);
  chest.position.y = -0.05; // sunk a little into the sand

  // engraved 12 on the lid's front
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ map: engraveTex("12", { scale: 0.62, color: "rgba(40,22,8,.92)" }), transparent: true, roughness: 0.6, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mark.position.set(0.26, 0.11, 0.512);
  mark.rotation.x = -0.35;
  lid?.add(mark);

  // contact shadow where the chest meets the sand
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.0), new THREE.MeshBasicMaterial({ map: radialTex([[0, "rgba(7,5,4,1)"], [0.42, "rgba(7,5,4,.85)"], [0.7, "rgba(7,5,4,.35)"], [1, "rgba(7,5,4,0)"]]), transparent: true, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2;
  ao.position.set(0, 0.07, 0);
  ao.renderOrder = 1;
  holder.add(ao);

  // twelve forged padlocks, two rows of six on the front; 01 at the top right
  const parts = padlockParts();
  const hammer = hammeredNormal();
  const iron = new THREE.MeshStandardMaterial({ color: new THREE.Color("#2e2925"), metalness: 0.9, roughness: 0.55, normalMap: hammer, normalScale: new THREE.Vector2(0.6, 0.6) });
  const darkIron = new THREE.MeshStandardMaterial({ color: new THREE.Color("#120e0b"), metalness: 0.6, roughness: 0.8, side: THREE.DoubleSide });
  const locks = [];
  for (let i = 0; i < 12; i += 1) {
    const row = i < 6 ? 0 : 1;
    const col = i % 6;
    const g = new THREE.Group();
    g.position.set([0.36, 0.22, 0.08, -0.08, -0.22, -0.36][col], row === 0 ? 0.245 : 0.14, 0.274);
    const bronze = new THREE.MeshStandardMaterial({ color: new THREE.Color("#5B3E22"), metalness: 0.95, roughness: 0.5, normalMap: hammer, normalScale: new THREE.Vector2(0.35, 0.35), emissive: new THREE.Color(0), emissiveIntensity: 1 });
    const body = new THREE.Mesh(parts.bodyGeo, iron);
    const plate = new THREE.Mesh(parts.plateGeo, bronze);
    const key = new THREE.Mesh(parts.keyGeo, darkIron);
    const shackle = new THREE.Group();
    const arc = new THREE.Mesh(parts.shackleGeo, iron);
    const legL = new THREE.Mesh(parts.legGeo, iron); legL.position.set(-0.0185, -0.006, 0);
    const legR = new THREE.Mesh(parts.legGeo, iron); legR.position.set(0.0185, -0.006, 0);
    shackle.add(arc, legL, legR);
    shackle.position.y = 0.024;
    [[-0.024, 0.016], [0.024, 0.016], [-0.024, -0.019], [0.024, -0.019]].forEach(([x, y]) => { const rv = new THREE.Mesh(parts.rivetGeo, bronze); rv.position.set(x, y, 0.0105); g.add(rv); });
    // the letter, engraved in the plate, appears with a warm glow when the lock opens
    const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.032), new THREE.MeshBasicMaterial({ map: engraveTex(letters[i] || "", { color: "rgba(255,230,156,1)", glow: "rgba(255,184,77,.9)", scale: 0.7 }), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    letter.position.set(0, -0.001, 0.0106);
    const number = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.01), new THREE.MeshBasicMaterial({ map: canvasTexture(128, (c, w, h) => { c.font = "700 46px Heebo, Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(255,220,160,.55)"; c.fillText(String(i + 1).padStart(2, "0"), w / 2, h / 2); }, true, 64), transparent: true, depthWrite: false }));
    number.position.set(0, 0.0105, 0.0106);
    [body, plate, arc, legL, legR].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    g.add(body, plate, key, shackle, letter, number);
    chest.add(g);
    locks.push({ g, bronze, shackle, key, letter, number });
  }
  // set how open a padlock is (0 locked, 1 open): the shackle lifts and swings, the bronze warms, the letter shows
  const setLock = (L, p) => {
    // locked: dark iron and a dull bronze plate, shackle shut; open: the shackle lifts out and swings aside,
    // the plate turns to polished warm bronze and the letter glows in it
    L.shackle.position.y = 0.024 + p * 0.017;
    L.shackle.position.x = p * 0.0185;
    L.shackle.rotation.y = p * 1.15;
    L.bronze.color.set("#4a3219").lerp(new THREE.Color("#C99545"), p);
    L.bronze.roughness = 0.55 - p * 0.28;
    L.bronze.emissive.copy(C.core).multiplyScalar(p * 0.12);
    L.letter.material.opacity = p;
    L.key.visible = p < 0.5;
    L.number.material.opacity = 1 - p;
  };
  locks.forEach((L) => setLock(L, 0));

  // lights
  const hemi = new THREE.HemisphereLight(0x9fb0d8, 0x2a1a0e, 0.3);
  const sun = new THREE.DirectionalLight(0xffc27a, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 30 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xb9c6ff, 0.3);
  fill.position.set(2.4, 4, 2.2);
  const key = new THREE.SpotLight(0xffe0b0, 0.9, 9, 0.5, 0.7, 1.2);
  key.position.set(1.6, 2.6, 2.6);
  key.target.position.set(0, 0.25, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0003;
  scene.add(hemi, sun, sun.target, fill, key, key.target);

  // the light of a time of day
  const setTime = ({ top, horizon, glow, sunPos, sunColor, sunIntensity, fog, fogDensity = 0.04, env, hemiIntensity, fillIntensity, keyIntensity, starOpacity, exposure }) => {
    skyU.top.value.set(top); skyU.horizon.value.set(horizon); skyU.glow.value.set(glow);
    sun.position.copy(sunPos); skyU.sunDir.value.copy(sunPos).normalize();
    sun.color.set(sunColor); sun.intensity = sunIntensity;
    scene.fog.color.set(fog); scene.fog.density = fogDensity;
    ridgeMat.color.set(fog).multiplyScalar(0.8);
    scene.environmentIntensity = env;
    hemi.intensity = hemiIntensity; fill.intensity = fillIntensity; key.intensity = keyIntensity;
    stars.material.opacity = starOpacity;
    renderer.toneMappingExposure = exposure;
  };
  const lerpTime = (a, b, t) => {
    const mix = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t);
    return {
      top: mix(a.top, b.top), horizon: mix(a.horizon, b.horizon), glow: mix(a.glow, b.glow), sunColor: mix(a.sunColor, b.sunColor), fog: mix(a.fog, b.fog),
      sunPos: a.sunPos.clone().lerp(b.sunPos, t),
      ...Object.fromEntries(["sunIntensity", "fogDensity", "env", "hemiIntensity", "fillIntensity", "keyIntensity", "starOpacity", "exposure"].map((k) => [k, a[k] + (b[k] - a[k]) * t])),
    };
  };

  function dispose() {
    pmrem.dispose(); envMap.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => { Object.values(m).forEach((v) => v && v.isTexture && v !== hdr && v.dispose()); m.dispose(); });
    });
  }
  return { scene, holder, chest, lid, locks, setLock, setTime, lerpTime, sun, key, ground, dispose };
}

// times of day
export const TIMES = {
  afternoon: { top: "#5d86b0", horizon: "#e9c590", glow: "#fff0c8", sunPos: new THREE.Vector3(4, 5.5, 2.5), sunColor: "#fff1d6", sunIntensity: 3.2, fog: "#d8b688", fogDensity: 0.03, env: 0.55, hemiIntensity: 0.55, fillIntensity: 0.25, keyIntensity: 0.25, starOpacity: 0, exposure: 0.95 },
  golden: { top: "#4a5a80", horizon: "#f0b070", glow: "#ffd9a0", sunPos: new THREE.Vector3(4.5, 2.2, 1.5), sunColor: "#ffc98a", sunIntensity: 3.0, fog: "#c9925e", fogDensity: 0.035, env: 0.45, hemiIntensity: 0.45, fillIntensity: 0.2, keyIntensity: 0.3, starOpacity: 0, exposure: 0.95 },
  night: { top: "#03040b", horizon: "#17100c", glow: "#3a2818", sunPos: new THREE.Vector3(-3.2, -0.4, -4.2), sunColor: "#ffc27a", sunIntensity: 0, fog: "#1A110B", fogDensity: 0.045, env: 0.08, hemiIntensity: 0.28, fillIntensity: 0.5, keyIntensity: 0.9, starOpacity: 0.9, exposure: 0.95 },
  dawn: { top: "#2b2238", horizon: "#e3a066", glow: "#FFE69C", sunPos: new THREE.Vector3(-3.2, 1.2, -4.2), sunColor: "#ffc27a", sunIntensity: 2.2, fog: "#5e3d26", fogDensity: 0.04, env: 0.32, hemiIntensity: 0.32, fillIntensity: 0.18, keyIntensity: 1.1, starOpacity: 0.12, exposure: 1.0 },
};

// ---------- framing: keep a span of the world between two lines of the screen ----------
// band: [topFraction, bottomFraction] of the screen that the points must stay inside.
const tmp = new THREE.Vector3();
export function frameCamera(camera, width, height, target, pointsTop, pointsBottom, band, { minDist = 2.6, halfWidth = 0.62, yaw = 0, height: camY = 0.7 } = {}) {
  camera.aspect = width / height;
  const place = (d) => { camera.position.set(Math.sin(yaw) * d, camY, Math.cos(yaw) * d); camera.lookAt(target); camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const ndcY = (p) => tmp.copy(p).project(camera).y;
  const ndcX = (p) => Math.abs(tmp.copy(p).project(camera).x);
  const want = Math.max(0.05, band[1] - band[0]) * 0.94; // as a fraction of the height
  let lo = minDist; let hi = 40;
  for (let i = 0; i < 26; i += 1) {
    const d = (lo + hi) / 2;
    place(d);
    const span = (Math.max(...pointsTop.map(ndcY)) - Math.min(...pointsBottom.map(ndcY))) / 2;
    const wide = Math.max(ndcX(new THREE.Vector3(halfWidth, 0.4, 0)), ndcX(new THREE.Vector3(-halfWidth, 0.4, 0)));
    if (span > want || wide > 0.9) lo = d; else hi = d;
  }
  place(hi);
  const topNdc = Math.max(...pointsTop.map(ndcY));
  const botNdc = Math.min(...pointsBottom.map(ndcY));
  // where the span sits now and where it should sit, as fractions from the top of the screen
  const midNow = 1 - ((topNdc + botNdc) / 2 + 1) / 2;
  const midWant = (band[0] + band[1]) / 2;
  camera.setViewOffset(width, height, 0, (midNow - midWant) * height, width, height);
  camera.updateProjectionMatrix();
  return hi;
}
