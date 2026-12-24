import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

// The finale in real 3D: a weathered treasure chest (Poly Haven, CC0) half sunk in a bowl of sand in the open
// desert, night turning to dawn. Twelve brass padlocks on its front light one by one, the lid rises on its hinge,
// dawn pours out of the slit and a glass heart with a core of light rises out of the empty chest.

const BASE = `${import.meta.env.BASE_URL}models/treasure-chest/`;
export const T = { open: 2200, locks: 2200, lockStep: 160, hush: 5000, lid: 5200, lidEnd: 8200, heart: 6200, heartEnd: 9500, words: 9500, idle: 12500 };

const C = {
  abyss: new THREE.Color("#060403"),
  duneShadow: new THREE.Color("#1A110B"),
  sandMid: new THREE.Color("#8C6239"),
  sandLit: new THREE.Color("#D9A760"),
  bronze: new THREE.Color("#5B3E22"),
  gold: new THREE.Color("#E8B852"),
  flare: new THREE.Color("#FFF0B8"),
  amber: new THREE.Color("#FF9F2E"),
  warm: new THREE.Color("#E06A3B"),
  dawn: new THREE.Color("#FFF6DF"),
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (a, b, x) => 1 - (1 - clamp01((x - a) / (b - a))) ** 3;
const BEAT = 60000 / 68;
const beat = (ms) => { const p = (ms % BEAT) / BEAT; return Math.exp(-((p - 0.12) ** 2) / 0.006) + Math.exp(-((p - 0.34) ** 2) / 0.01) * 0.55; };

// ---------- assets, fetched once and shared (the password screen starts this early) ----------
let assetsPromise = null;
export function preloadFinale() {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      new GLTFLoader().loadAsync(`${BASE}treasure_chest.gltf`),
      new HDRLoader().loadAsync(`${BASE}dawn_1k.hdr`),
    ]).catch((error) => { assetsPromise = null; throw error; });
  }
  return assetsPromise;
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch { return false; }
}

// ---------- small textures drawn on a canvas ----------
function canvasTexture(size, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  draw(c.getContext("2d"), size);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const radialTex = (stops) => canvasTexture(256, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  stops.forEach(([o, c]) => r.addColorStop(o, c));
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// a ray of light: narrow at the bottom, wide and fading at the top
const rayTex = () => canvasTexture(256, (g, s) => {
  const v = g.createLinearGradient(0, s, 0, 0);
  v.addColorStop(0, "rgba(255,246,223,1)"); v.addColorStop(0.35, "rgba(255,226,160,.45)"); v.addColorStop(1, "rgba(232,184,82,0)");
  g.fillStyle = v;
  g.beginPath(); g.moveTo(s * 0.46, s); g.lineTo(s * 0.54, s); g.lineTo(s, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  // soften the sides
  const h = g.createLinearGradient(0, 0, s, 0);
  h.addColorStop(0, "rgba(0,0,0,1)"); h.addColorStop(0.3, "rgba(0,0,0,0)"); h.addColorStop(0.7, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = h; g.fillRect(0, 0, s, s);
});
// wind ripples for the sand, as a height pattern turned into a normal map
function rippleNormal() {
  const s = 512;
  const h = new Float32Array(s * s);
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    const u = x / s; const v = y / s;
    h[y * s + x] = Math.sin((v * 22 + Math.sin(u * Math.PI * 4) * 0.35 + Math.sin(u * Math.PI * 10 + v * 6) * 0.08) * Math.PI * 2) * 0.6
      + Math.sin((u * 9 + v * 3) * Math.PI * 2) * 0.12 + (Math.random() - 0.5) * 0.35;
  }
  return canvasTexture(s, (g) => {
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
      const dx = h[y * s + ((x + 1) % s)] - h[y * s + ((x - 1 + s) % s)];
      const dy = h[((y + 1) % s) * s + x] - h[((y - 1 + s) % s) * s + x];
      const n = new THREE.Vector3(-dx * 1.2, -dy * 1.2, 1).normalize();
      const i = (y * s + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
}
// the face of a padlock: its number while locked, its letter once open
const faceTex = (text, open) => canvasTexture(128, (g, s) => {
  g.clearRect(0, 0, s, s);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = open ? `700 ${s * 0.62}px "Frank Ruhl Libre", "David Libre", serif` : `700 ${s * 0.36}px Heebo, Arial, sans-serif`;
  g.fillStyle = open ? "rgba(58,30,8,.92)" : "rgba(255,226,170,.55)";
  g.fillText(text, s / 2, s / 2 + (open ? s * 0.04 : 0));
});

// ---------- the heart ----------
function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(5, 5);
  s.bezierCurveTo(5, 5, 4, 0, 0, 0);
  s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0);
  s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelThickness: 3.2, bevelSize: 2.6, bevelSegments: 10, curveSegments: 48 });
  g.center();
  g.rotateZ(Math.PI);
  g.computeBoundingBox();
  const w = g.boundingBox.max.x - g.boundingBox.min.x;
  g.scale(1 / w, 1 / w, 1 / w);
  g.computeVertexNormals();
  return { geometry: g, outline: s.getPoints(64).map((p) => new THREE.Vector3(-(p.x - 5) / 22, -(p.y - 9.5) / 22, 0)) };
}

// ---------- the desert ground: a bowl of sand around the chest, dunes beyond ----------
function groundHeight(x, z) {
  const d = Math.hypot(x, z);
  const bowl = -0.07 * Math.exp(-((d / 0.95) ** 2)) + 0.045 * Math.exp(-(((d - 1.05) / 0.32) ** 2));
  const far = smooth(2.5, 9, d);
  const dunes = (Math.sin(x * 0.33 + Math.sin(z * 0.21) * 1.6) * 0.9 + Math.sin(z * 0.27 + x * 0.12) * 0.7 + Math.sin(x * 0.9 + z * 0.6) * 0.18) * far * (0.25 + far * 0.75);
  // the dunes stay behind and beside the chest; toward the camera the sand stays low
  return bowl + dunes * (1 - smooth(0.5, 5, z) * 0.95);
}

export function createFinaleScene(canvas, assets, { letters, onCue }) {
  const [gltf, hdr] = assets;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const envMap = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.12;
  scene.fog = new THREE.FogExp2(C.duneShadow.clone(), 0.045);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 120);
  const target = new THREE.Vector3(0, 0.42, 0);

  // ---- sky: a dome whose horizon warms from night into dawn, and stars that fade ----
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(80, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { dawn: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform float dawn; varying vec3 vP;
        void main(){
          float h = vP.y;
          vec3 night = mix(vec3(0.035,0.025,0.02), vec3(0.012,0.012,0.03), smoothstep(0.0,0.6,h));
          vec3 dawnTop = mix(vec3(0.95,0.62,0.30), vec3(0.16,0.12,0.16), smoothstep(0.0,0.55,h));
          float glow = exp(-pow(max(h,0.0)*6.0,1.2)) * smoothstep(-0.3,0.6,-vP.z);
          vec3 col = mix(night, dawnTop, dawn*0.85) + vec3(1.0,0.72,0.38) * glow * dawn * 0.9;
          gl_FragColor = vec4(col,1.0);
        }`,
    }),
  );
  scene.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 900; i += 1) {
    const th = Math.random() * Math.PI * 2; const ph = Math.acos(1 - Math.random() * 0.85);
    starPos.push(70 * Math.sin(ph) * Math.cos(th), 70 * Math.cos(ph), 70 * Math.sin(ph) * Math.sin(th));
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff3dc, size: 0.16, sizeAttenuation: true, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  scene.add(stars);

  // ---- ground ----
  const groundGeo = new THREE.PlaneGeometry(90, 90, 320, 320);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i += 1) gp.setY(i, groundHeight(gp.getX(i), gp.getZ(i)));
  groundGeo.computeVertexNormals();
  const ripples = rippleNormal();
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.repeat.set(70, 70);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: C.sandMid.clone().lerp(C.sandLit, 0.25), roughness: 0.96, metalness: 0, normalMap: ripples, normalScale: new THREE.Vector2(0.55, 0.55) }));
  ground.receiveShadow = true;
  scene.add(ground);

  // far mountains in warm haze
  const ridgeMat = new THREE.MeshBasicMaterial({ color: C.duneShadow, fog: true });
  [[-38, 26, 1.0], [-30, 34, 1.4], [-34, -6, 0.8]].forEach(([z, w, k], idx) => {
    const g = new THREE.PlaneGeometry(140, w, 160, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      if (p.getY(i) > 0) {
        const x = p.getX(i);
        p.setY(i, w * 0.12 * k * (1.2 + Math.sin(x * 0.05 + idx) * 0.8 + Math.sin(x * 0.13 + idx * 3) * 0.35 + Math.abs(Math.sin(x * 0.021 + idx)) * 1.4));
      } else p.setY(i, -2);
    }
    const m = new THREE.Mesh(g, ridgeMat);
    m.position.set(idx === 2 ? 30 : 0, 0, z);
    if (idx === 2) m.rotation.y = -Math.PI / 2.4;
    scene.add(m);
  });

  // ---- the chest ----
  const chest = gltf.scene.clone(true);
  const lid = chest.getObjectByName("treasure_chest_lid");
  const hasp = chest.getObjectByName("treasure_chest_lock");
  if (lid && hasp) { lid.attach(hasp); }
  chest.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      o.material = o.material.clone();
      o.material.envMapIntensity = 1;
    }
  });
  chest.position.y = -0.035; // sunk a little into the sand
  chest.rotation.y = -0.32;
  scene.add(chest);

  // contact shadow (ambient occlusion where the chest meets the sand)
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.3),
    new THREE.MeshBasicMaterial({ map: radialTex([[0, "rgba(0,0,0,.95)"], [0.45, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false }),
  );
  ao.rotation.x = -Math.PI / 2;
  chest.add(ao);
  ao.position.set(0, 0.04, 0);

  // light inside the chest, spilling out when the lid rises
  const inner = new THREE.PointLight(C.amber, 0, 3.2, 1.6);
  inner.position.set(0, 0.32, 0.02);
  chest.add(inner);
  const slitGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.5),
    new THREE.MeshBasicMaterial({ map: radialTex([[0, "rgba(255,246,223,1)"], [0.35, "rgba(255,159,46,.75)"], [1, "rgba(224,106,59,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  slitGlow.rotation.x = -Math.PI / 2;
  slitGlow.position.set(0, 0.405, 0);
  chest.add(slitGlow);

  // ---- the twelve padlocks, two rows of six on the front, 01 top right ----
  const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color("#8a5a33"), metalness: 1, roughness: 0.42 });
  const bodyGeo = new RoundedBoxGeometry(0.058, 0.05, 0.02, 3, 0.007);
  const shackleGeo = new THREE.TorusGeometry(0.0165, 0.0036, 10, 28, Math.PI);
  const faceGeo = new THREE.PlaneGeometry(0.046, 0.046);
  const flareTex = radialTex([[0, "rgba(255,246,223,1)"], [0.25, "rgba(255,226,150,.6)"], [1, "rgba(232,184,82,0)"]]);
  const locks = [];
  for (let i = 0; i < 12; i += 1) {
    const row = i < 6 ? 0 : 1;
    const col = i % 6;
    const g = new THREE.Group();
    g.position.set(0.35 - col * 0.14, row === 0 ? 0.215 : 0.095, 0.272);
    const mat = brass.clone();
    const body = new THREE.Mesh(bodyGeo, mat);
    body.castShadow = true;
    const shackle = new THREE.Mesh(shackleGeo, mat);
    shackle.position.y = 0.024;
    shackle.castShadow = true;
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: faceTex(String(i + 1).padStart(2, "0"), false), transparent: true, depthWrite: false, toneMapped: false }));
    face.position.z = 0.0105;
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    flare.scale.setScalar(0.22);
    const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.scale.setScalar(0.07);
    g.add(body, shackle, face, flare, trail);
    chest.add(g);
    locks.push({ g, mat, shackle, face, flare, trail, openTex: faceTex(letters[i] || "", true), opened: false, at: T.locks + i * T.lockStep });
  }

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0x9fb0d8, 0x2a1a0e, 0.35);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xb9c6ff, 0.55);
  moon.position.set(2.4, 4, 2.2);
  scene.add(moon);
  const sun = new THREE.DirectionalLight(0xffc27a, 0);
  sun.position.set(-3.2, 1.6, -4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -2; sun.shadow.camera.right = 2; sun.shadow.camera.top = 2; sun.shadow.camera.bottom = -2;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const key = new THREE.SpotLight(0xffe0b0, 1.2, 9, 0.5, 0.7, 1.2);
  key.position.set(1.6, 2.6, 2.6);
  key.target.position.set(0, 0.25, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  scene.add(key, key.target);

  // ---- dawn rays out of the slit ----
  const rays = new THREE.Group();
  rays.position.set(0, 0.4, 0);
  chest.add(rays);
  const rayMat = new THREE.MeshBasicMaterial({ map: rayTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const rayList = [];
  rays.rotation.y = 0.32; // face the camera
  for (let i = 0; i < 7; i += 1) {
    const k = i / 6 - 0.5;
    const len = 2.6 + (i % 2) * 0.9;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34 + (i % 3) * 0.12, len), rayMat.clone());
    m.geometry.translate(0, len / 2, 0);
    m.position.x = k * 0.62;
    m.rotation.z = -k * 0.75;
    rays.add(m);
    rayList.push({ m, k, base: 0.08 + (i % 3) * 0.03 });
  }

  // ---- the heart ----
  const { geometry: heartGeo, outline } = heartGeometry();
  const heart = new THREE.Group();
  heart.position.set(0, 0.2, 0.02);
  chest.add(heart);
  const glass = new THREE.Mesh(heartGeo, new THREE.MeshPhysicalMaterial({
    color: C.gold, emissive: C.amber, emissiveIntensity: 0.0, roughness: 0.1, metalness: 0, transmission: 0.45, thickness: 0.35, ior: 1.5,
    clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: C.warm, attenuationDistance: 0.4, transparent: true, opacity: 0,
  }));
  const core = new THREE.Mesh(heartGeo, new THREE.MeshBasicMaterial({ color: C.flare, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.scale.setScalar(0.55);
  // the net of light: points on a larger heart, turning slowly against the heart itself
  const netPts = [];
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(heartGeo)).build();
  const sp = new THREE.Vector3();
  for (let i = 0; i < 700; i += 1) { sampler.sample(sp); netPts.push(sp.x * 1.2, sp.y * 1.2, sp.z * 1.2); }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute("position", new THREE.Float32BufferAttribute(netPts, 3));
  const net = new THREE.Points(netGeo, new THREE.PointsMaterial({ map: radialTex([[0, "rgba(255,240,184,1)"], [1, "rgba(232,184,82,0)"]]), color: C.gold, size: 0.012, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const halo1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, "rgba(255,240,184,.9)"], [0.3, "rgba(255,159,46,.45)"], [1, "rgba(224,106,59,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo1.scale.setScalar(0.62);
  const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, "rgba(255,220,150,.35)"], [0.4, "rgba(232,184,82,.12)"], [1, "rgba(232,184,82,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo2.scale.setScalar(1.9);
  const heartLight = new THREE.PointLight(C.amber, 0, 3, 1.5);
  heart.add(halo2, halo1, glass, core, net, heartLight);
  heart.scale.setScalar(0.24);
  // rings of light: the heart's outline, sent out with every second beat
  const ringGeo = new THREE.BufferGeometry().setFromPoints(outline);
  const rings = Array.from({ length: 3 }, () => {
    const line = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({ color: C.gold, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    heart.add(line);
    return line;
  });

  // ---- dust of light rising out of the chest; a little sand lifting at the rim of the bowl ----
  const N = 420;
  const motePos = new Float32Array(N * 3);
  const mote = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 0.8, z: (Math.random() - 0.5) * 0.4, life: Math.random(), speed: 0.06 + Math.random() * 0.1, sway: Math.random() * 6.28 }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: flareTex, color: C.flare, size: 0.022, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  chest.add(motes);
  const D = 160;
  const dustPos = new Float32Array(D * 3);
  const dust = Array.from({ length: D }, () => ({ a: Math.random() * 6.28, r: 1.0 + Math.random() * 0.35, life: Math.random(), speed: 0.05 + Math.random() * 0.06 }));
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: flareTex, color: C.sandLit, size: 0.03, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(dustPts);

  // ---- post: bloom for the light ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.6, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let width = 1; let height = 1; let dist = 2.4;
  const resize = () => {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.setSize(width, height);
    camera.aspect = width / height;
    // keep about 1.7 units of width in view on any screen, and lift the image above the words at the bottom
    const vfov = (camera.fov * Math.PI) / 180;
    dist = Math.max(3.1, (camera.aspect < 1 ? 1.55 : 2.2) / (2 * Math.tan(vfov / 2) * camera.aspect));
    camera.updateProjectionMatrix();
  };
  resize();

  let last = 0;
  const fired = new Set();
  const cue = (name, at, ms) => { if (ms >= at && !fired.has(name)) { fired.add(name); onCue?.(name); } };

  function render(ms) {
    const dt = last ? Math.min(0.05, Math.max(0, (ms - last) / 1000)) : 0;
    last = ms;
    const lidT = smooth(T.lid, T.lidEnd, ms);
    const dawn = smooth(T.lid - 400, T.heartEnd, ms);
    const rise = easeOut(T.heart, T.heartEnd, ms);
    const wake = smooth(T.heart, T.heart + 1600, ms);

    // camera: opening ease from 1.06 to 1, then a slow dolly in and a breath of orbit
    camera.zoom = 1.06 - 0.06 * easeOut(0, T.open, ms);
    // when the words come, the camera tilts down a little so the chest and the heart rise above them
    const tilt = smooth(T.words - 600, T.words + 2600, ms);
    camera.setViewOffset(width, height, 0, height * (0.12 + tilt * 0.15), width, height);
    const dolly = smooth(T.lid, T.idle, ms);
    const orbit = Math.sin(ms / 9000) * 0.09;
    const d = dist * (1 - dolly * 0.05 + tilt * 0.1);
    camera.position.set(Math.sin(orbit) * d, 0.72 + dolly * 0.06, Math.cos(orbit) * d);
    target.set(0, 0.5 + dolly * 0.12, 0);
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    // night to dawn
    sky.material.uniforms.dawn.value = dawn;
    stars.material.opacity = 0.9 * (1 - dawn * 0.85);
    scene.environmentIntensity = 0.08 + dawn * 0.3;
    scene.fog.color.copy(C.duneShadow).lerp(new THREE.Color("#6b4428"), dawn * 0.75);
    sun.intensity = dawn * 2.4;
    moon.intensity = 0.55 * (1 - dawn * 0.7);
    key.intensity = 0.9 + dawn * 0.3;
    renderer.toneMappingExposure = 0.95 + dawn * 0.2;

    // the locks
    locks.forEach((L, i) => {
      const p = smooth(L.at, L.at + 450, ms);
      if (!L.opened && ms >= L.at) { L.opened = true; L.face.material.map = L.openTex; L.face.material.needsUpdate = true; onCue?.(i === 11 ? "lastLock" : "lock"); }
      L.mat.color.set("#8a5a33").lerp(C.gold, p);
      L.mat.emissive.copy(C.amber).multiplyScalar(p * 0.22);
      L.mat.roughness = 0.42 - p * 0.18;
      L.shackle.position.y = 0.024 + p * 0.011;
      L.shackle.rotation.y = p * 0.7;
      const f = ms - L.at;
      L.flare.material.opacity = f > 0 ? Math.max(0, 1 - f / 700) * 0.85 : 0;
      const tr = clamp01(f / 900);
      L.trail.material.opacity = f > 0 && tr < 1 ? Math.sin(tr * Math.PI) * 0.8 : 0;
      L.trail.position.set(-L.g.position.x * tr * 0.6, (0.42 - L.g.position.y) * tr, 0.01);
    });

    // the lid on its hinge, with a soft settle at the end
    if (lid) lid.rotation.x = -1.92 * lidT + Math.sin(clamp01((ms - T.lidEnd) / 900) * Math.PI) * 0.025;
    inner.intensity = lidT * 3.2 + wake * beat(ms) * 0.8;
    slitGlow.material.opacity = lidT * 0.95;
    rayList.forEach(({ m, k, base }, i) => {
      m.material.opacity = dawn * (1 - smooth(T.heartEnd, T.idle, ms) * 0.35) * (base + Math.sin(ms / 2600 + i * 1.7) * 0.03);
      m.rotation.z = -k * 0.9 + Math.sin(ms / 6000 + i) * 0.03;
    });

    // the heart
    heart.position.y = 0.2 + rise * 0.44;
    heart.rotation.y = Math.sin(ms / 3800) * 0.35 + (ms > T.heart ? (ms - T.heart) / 9000 : 0);
    const pulse = 1 + beat(ms) * 0.035 * wake;
    heart.scale.setScalar(0.3 * pulse);
    glass.material.opacity = wake;
    glass.material.emissiveIntensity = wake * (0.75 + beat(ms) * 0.4);
    core.material.opacity = wake * (0.45 + beat(ms) * 0.25);
    net.material.opacity = smooth(T.heart + 1500, T.heartEnd + 800, ms) * 0.85;
    net.rotation.y = -ms / 7000;
    halo1.material.opacity = wake * (0.7 + beat(ms) * 0.2);
    halo2.material.opacity = wake * 0.55;
    heartLight.intensity = wake * (1.6 + beat(ms) * 0.8);
    const ringEvery = BEAT * 2;
    const born = Math.floor((ms - T.heart - 1200) / ringEvery);
    rings.forEach((ring, k) => {
      const idx = born - k;
      if (ms < T.heart + 1200 || idx < 0) { ring.material.opacity = 0; return; }
      const p = (ms - T.heart - 1200 - idx * ringEvery) / (ringEvery * 3);
      ring.scale.setScalar(1.15 + p * 2.2);
      ring.material.opacity = (1 - p) * 0.6 * wake;
    });

    // the dust of light rises; the sand lifts only at the rim
    motes.material.opacity = lidT * 0.9;
    mote.forEach((m, i) => {
      m.life += m.speed * dt;
      if (m.life > 1) { m.life = 0; m.x = (Math.random() - 0.5) * 0.8; m.z = (Math.random() - 0.5) * 0.4; }
      motePos[i * 3] = m.x * (1 + m.life * 0.8) + Math.sin(ms / 1600 + m.sway) * 0.03 * m.life;
      motePos[i * 3 + 1] = 0.36 + m.life * 1.5;
      motePos[i * 3 + 2] = m.z;
    });
    moteGeo.attributes.position.needsUpdate = true;
    dust.forEach((p, i) => {
      p.life += p.speed * dt;
      if (p.life > 1) { p.life = 0; p.a = Math.random() * 6.28; }
      const r = p.r + p.life * 0.5;
      dustPos[i * 3] = Math.cos(p.a + p.life * 0.6) * r;
      dustPos[i * 3 + 1] = groundHeight(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r) + 0.02 + Math.sin(p.life * Math.PI) * 0.12;
      dustPos[i * 3 + 2] = Math.sin(p.a + p.life * 0.6) * r;
    });
    dustGeo.attributes.position.needsUpdate = true;

    cue("hush", T.hush, ms);
    cue("lid", T.lid, ms);
    cue("narrate", T.lid + 300, ms);
    cue("heart", T.heart, ms);
    cue("words", T.words, ms);

    composer.render();
  }

  function dispose() {
    composer.dispose();
    renderer.dispose();
    pmrem.dispose();
    envMap.dispose();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => { Object.values(m).forEach((v) => v && v.isTexture && v !== hdr && v.dispose()); m.dispose(); });
    });
  }

  return { render, resize, dispose, reset: () => { fired.clear(); last = 0; locks.forEach((L, i) => { L.opened = false; L.face.material.map = faceTex(String(i + 1).padStart(2, "0"), false); L.face.material.needsUpdate = true; }); } };
}
