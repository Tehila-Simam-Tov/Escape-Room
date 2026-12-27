import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import KEY from "./key-shape.json";
import LETTERS from "./letter-shapes.json";
import lockBackUrl from "../../img/key/lock-back.webp";
import lockBodyUrl from "../../img/key/lock-body.webp";
import lockMaskUrl from "../../img/key/lock-mask.webp";
import keyUrl from "../../img/key/key.webp";

// The opening of a lock, as one film. The pictures are prepared by scripts/make-key-art.py.
//   1 the macro of the brass padlock; the golden key (a solid body cut out of its picture) glides in and is seen in full
//   2 it goes into the keyhole and turns; light runs through the engraving, the lock lets go, the camera dives into the keyhole
//   3 out of the light: the letter, white-hot metal that cools into gold, with rays, a ring and a fountain of sparks
//   4 the key comes down beside the letter – it now belongs to the team – and flies to its place in the bar
// One render(ms) call draws any moment of the timeline.
export const KT = { keyIn: 900, show: 2900, showEnd: 3900, keyAligned: 5100, seat: 5750, turn: 5950, turnEnd: 6700, release: 6800, dive: 7100, burst: 8300, letterSet: 9900, award: 10100, awardSet: 11700, trail: 12900, anchor: 14000, end: 15000 };
export const KEY_ART = { lock: lockBodyUrl, key: keyUrl };

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}

const loadPhoto = (url) => new Promise((resolve) => {
  if (!url) { resolve(null); return; }
  const img = new Image();
  img.decoding = "async";
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = url;
});
export const preloadKeyFilm = () => [lockBackUrl, lockBodyUrl, lockMaskUrl, keyUrl].forEach(loadPhoto);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const range = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const soft = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- the lock: two layers of its picture ----------
const PH = 4; // height of the picture in the scene
const PW = PH * 16 / 9;
const at = (x, y, z = 0) => V((x - 0.5) * PW, (0.5 - y) * PH, z);
const HOLE = at(0.5427, 0.521); // the round part of the keyhole
const DOWN = V(0.235, -0.972, 0); // the lock hangs at a slant: this is its "down"

const LOCK_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const LOCK_FRAG = `
  uniform sampler2D map, mask; uniform float cut, fill, time, light, seep, open, sweep; uniform vec2 hole;
  varying vec2 vUv;
  float blob(vec2 p, vec2 c, float r){ vec2 d = (p - c) * vec2(1.778, 1.); return exp(-dot(d, d) / (r * r)); }
  void main(){
    vec3 m = texture2D(mask, vUv).rgb;
    float a = mix(1., smoothstep(.35, .65, m.r), cut);
    if (a < .02) discard;
    vec3 c = pow(texture2D(map, vUv).rgb, vec3(.86)) * .92; // the shadows stay readable
    // a slow band of sunlight, and the light that comes out of the keyhole
    float d = length((vUv - hole) * vec2(1.778, 1.));
    float ray = exp(-pow((vUv.x + vUv.y * .35 - sweep) * 3.2, 2.));
    c *= light * (.74 + .5 * ray + .3 * blob(vUv, vec2(.5, .62), .55)) + open * vec3(.5, .3, .1) * exp(-d * 3.6);
    c += c * vec3(1., .6, .2) * open * .9 * exp(-d * 3.4);
    // the grooves of the ornament fill with light from the keyhole outwards
    float front = smoothstep(seep * .95, seep * .95 - .22, d) * step(.001, seep) * cut;
    float run = .75 + .25 * sin(d * 26. - time * 3.2);
    c += m.g * front * run * vec3(2.6, 1.05, .2);
    c += m.b * cut * (open * open * 3.) * vec3(1.5, 1.08, .52);
    // on a tall screen the picture melts into the dark above and below
    float edge = mix(1., smoothstep(0., .12, vUv.y) * smoothstep(1., .88, vUv.y), fill) * smoothstep(1., .8, vUv.x) * smoothstep(0., .05, vUv.x);
    c = mix(vec3(.004, .002, .001), c, edge);
    gl_FragColor = vec4(c, a);
  }`;

function buildLock(tex) {
  const group = new THREE.Group();
  const shared = { mask: { value: tex.mask }, time: { value: 0 }, light: { value: 1 }, seep: { value: 0 }, open: { value: 0 }, sweep: { value: 0 }, fill: { value: 0 }, hole: { value: new THREE.Vector2(0.5427, 0.479) } };
  const layer = (map, cut) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.ShaderMaterial({ uniforms: { ...shared, map: { value: map }, cut: { value: cut } }, vertexShader: LOCK_VERT, fragmentShader: LOCK_FRAG, transparent: cut > 0, depthWrite: true }));
    group.add(mesh);
    return mesh;
  };
  const back = layer(tex.back, 0);
  back.position.z = -0.012;
  const body = layer(tex.body, 1);
  // the dark goes on past the edges of the picture
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShaderMaterial({ vertexShader: LOCK_VERT, fragmentShader: "varying vec2 vUv; void main(){ gl_FragColor = vec4(.004, .002, .001, 1.); }" }));
  dark.position.z = -0.4;
  group.add(dark);
  return { group, body, u: shared };
}

// ---------- the key: a solid body cut out of its picture ----------
function buildKey(map, env) {
  const line = (pts, Kind) => { const s = new Kind(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const shape = line(KEY.outline, THREE.Shape);
  KEY.holes.forEach((h) => shape.holes.push(line(h, THREE.Path)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.005, bevelOffset: -0.004, bevelSegments: 4, curveSegments: 4 });
  geo.translate(0, 0, -0.013);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / KEY.aspect + 0.5, p.getY(i) + 0.5);
  const metal = new THREE.MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: 2.4, color: new THREE.Color(1.5, 1.22, 0.86), metalness: 0.72, roughness: 0.34, envMap: env, envMapIntensity: 0.7, emissive: "#ff9a2e", emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(geo, metal);
  const group = new THREE.Group();
  group.add(mesh);
  return { group, metal };
}

// ---------- the letter ----------
function buildLetter(letter, env) {
  const path = new THREE.ShapePath();
  (LETTERS[letter] || LETTERS["א"]).forEach(([op, ...v]) => {
    if (op === "M") path.moveTo(...v); else if (op === "L") path.lineTo(...v); else if (op === "Q") path.quadraticCurveTo(...v); else path.bezierCurveTo(...v);
  });
  const geo = new THREE.ExtrudeGeometry(path.toShapes(), { depth: 0.13, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.016, bevelSegments: 7, curveSegments: 14 });
  geo.center();
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(V(0, 0, 0));
  // hammered gold: soft dents
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i += 1) {
    const x = rnd() * 256, y = rnd() * 256, r = 7 + rnd() * 20, v = rnd() > 0.5 ? 255 : 0;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},.13)`); grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const dents = new THREE.CanvasTexture(c);
  dents.wrapS = dents.wrapT = THREE.RepeatWrapping; dents.repeat.set(1.5, 1.5);
  const face = new THREE.MeshPhysicalMaterial({ color: "#d98d22", metalness: 1, roughness: 0.27, bumpMap: dents, bumpScale: 4, clearcoat: 0.5, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.75, emissive: "#ff9a2e", emissiveIntensity: 0 });
  const side = new THREE.MeshPhysicalMaterial({ color: "#c07f2a", metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 0.6, emissive: "#ff7a18", emissiveIntensity: 0 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, [face, side]));
  // small letters (yod) are enlarged, all of them stand at nearly the same height
  return { group, face, side, scale: Math.min(1.9 / size.y, 2 / size.x, 3.6) };
}

const glowTexture = (stops) => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([at2, color]) => grad.addColorStop(at2, color));
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const RAYS_FRAG = `
  uniform float time, power; varying vec2 vUv;
  float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
  float n(float x, float w){ float i = floor(x), f = smoothstep(0., 1., fract(x)); return mix(h(mod(i, w)), h(mod(i + 1., w)), f); }
  void main(){
    vec2 p = vUv * 2. - 1.; float r = length(p); float a = atan(p.y, p.x) / 6.28318 + .5;
    float k = n(a * 22. + time * .16, 22.) * n(a * 36. - time * .22 + 7., 36.);
    float core = exp(-r * 5.);
    float v = (pow(k, 1.6) * 1.7 * exp(-r * 1.9) * smoothstep(0., .16, r) + core * .35) * smoothstep(1., .35, r) * power;
    gl_FragColor = vec4(mix(vec3(1., .5, .12), vec3(1., .76, .36), core + k * .5) * v, 1.);
  }`;

const SPARK_VERT = `
  attribute vec4 v; attribute vec2 s; uniform float time, px; varying float a;
  void main(){
    float t = max(0., time - s.y * .5); float life = v.w; float k = t / life;
    float drag = (1. - exp(-t * 1.5)) / 1.5;
    vec3 p = v.xyz * drag + vec3(sin(t * 1.7 + s.y * 40.) * .1 * t, -.34 * t * t, 0.);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    a = (t > 0. && k < 1.) ? pow(1. - k, 1.4) * (.7 + .3 * sin(t * 7. + s.y * 60.)) : 0.;
    gl_PointSize = s.x * px * (.5 + .5 * (1. - k)) / -mv.z; gl_Position = projectionMatrix * mv;
  }`;
const SPARK_FRAG = "varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float c = exp(-d * d * 7.); float o = smoothstep(1., 0., d) * .35; gl_FragColor = vec4((vec3(1., .95, .8) * c + vec3(1., .58, .16) * o) * a, 1.); }";

export async function createKeyRevealScene(canvas, { letter, photoUrl, still }) {
  const [room, ...art] = await Promise.all([photoUrl, lockBackUrl, lockBodyUrl, lockMaskUrl, keyUrl].map(loadPhoto));
  if (art.some((i) => !i)) throw new Error("a picture of the lock film is missing");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearColor(new THREE.Color(0.004, 0.002, 0.001), 1);

  const textures = [];
  const texture = (img, color = true) => {
    const t = new THREE.Texture(img);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8; t.needsUpdate = true; textures.push(t);
    return t;
  };
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const env = pmrem.fromScene(roomEnv, 0.03).texture;
  roomEnv.dispose?.();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 60);
  scene.add(camera);

  const lock = buildLock({ back: texture(art[0]), body: texture(art[1]), mask: texture(art[2], false) });
  const key = buildKey(texture(art[3]), env);
  const sign = buildLetter(letter, env);
  scene.add(lock.group, key.group, sign.group);

  // light on the metal
  const sun = new THREE.DirectionalLight("#ffdca0", 1.5); sun.position.set(-3, 3.4, 5);
  const rim = new THREE.PointLight("#ff9a38", 22, 14, 1.7); rim.position.set(3.2, 1.6, -1.2);
  const pass = new THREE.PointLight("#fff2cf", 0, 9, 1.6);
  scene.add(sun, rim, pass, new THREE.HemisphereLight("#ffdca6", "#3a1e08", 0.25));

  // the room of this lock, bright and soft, behind the letter
  const view = document.createElement("canvas"); view.width = 960; view.height = 540;
  const vg = view.getContext("2d");
  vg.fillStyle = "#6b4826"; vg.fillRect(0, 0, 960, 540);
  if (room) {
    const k = Math.max(960 / room.naturalWidth, 540 / room.naturalHeight) * 1.04;
    vg.filter = "blur(3px) brightness(1.02) saturate(1.1)";
    vg.drawImage(room, 480 - room.naturalWidth * k / 2, 270 - room.naturalHeight * k / 2, room.naturalWidth * k, room.naturalHeight * k);
    vg.filter = "none";
  }
  const viewTex = new THREE.CanvasTexture(view); viewTex.colorSpace = THREE.SRGBColorSpace; textures.push(viewTex);
  const backMat = new THREE.MeshBasicMaterial({ map: viewTex, toneMapped: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16 / 9, 1), backMat);
  back.position.z = -7;
  scene.add(back);

  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const raysU = { time: { value: 0 }, power: { value: 0 } };
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.ShaderMaterial({ uniforms: raysU, vertexShader: LOCK_VERT, fragmentShader: RAYS_FRAG, ...add }));
  rays.position.z = -1.6;
  scene.add(rays);

  const glowTex = glowTexture([[0, "rgba(255,248,224,1)"], [0.16, "rgba(255,214,130,.75)"], [0.45, "rgba(255,150,46,.2)"], [1, "rgba(255,120,20,0)"]]);
  textures.push(glowTex);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, ...add, depthTest: false }));
  scene.add(flare);
  const ringTex = glowTexture([[0, "rgba(0,0,0,0)"], [0.74, "rgba(0,0,0,0)"], [0.9, "rgba(255,214,130,.8)"], [0.94, "rgba(255,246,214,1)"], [1, "rgba(0,0,0,0)"]]);
  textures.push(ringTex);
  const rings = [0, 240, 620].map((late, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, ...add, side: THREE.DoubleSide }));
    m.rotation.set([-0.12, -1.18, -1.05][i], [0, 0.2, -0.45][i], 0);
    scene.add(m);
    return { m, late };
  });

  // the light the camera flies into
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: "#ffe9bf", transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
  wash.position.z = -0.05; wash.renderOrder = 10;
  camera.add(wash);

  // sparks: at the turn of the key (few), and the fountain around the letter
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sparks = (count, speed, size, life, depth) => {
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array(count * 4), s = new Float32Array(count * 2);
    for (let i = 0; i < count; i += 1) {
      const a = rnd() * Math.PI * 2, e = speed * (0.25 + rnd() * rnd() * 1.6);
      v.set([Math.cos(a) * e * 1.25, Math.sin(a) * e + speed * 0.3, (rnd() - 0.35) * e * depth, life * (0.45 + rnd() * 0.75)], i * 4);
      s.set([size * (0.35 + rnd() * rnd() * 1.7), rnd()], i * 2);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("v", new THREE.BufferAttribute(v, 4));
    geo.setAttribute("s", new THREE.BufferAttribute(s, 2));
    const u = { time: { value: -1 }, px: { value: 1 } };
    const p = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, ...add }));
    p.frustumCulled = false;
    if (!still) scene.add(p);
    return { p, u };
  };
  const small = sparks(160, 1.5, 0.07, 1.5, 1.2);
  const fountain = sparks(2200, 4.2, 0.12, 4.4, 1);
  const second = sparks(700, 2.6, 0.17, 5.5, 1.5); // slower and larger, right after
  const crown = sparks(260, 1.7, 0.09, 2.6, 0.6); // when the key takes its place beside the letter
  const dust = [];
  for (let i = 0; i < (still ? 0 : 54); i += 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, ...add, opacity: 0 }));
    const near = i % 5 === 0;
    sp.scale.setScalar(near ? 0.1 + rnd() * 0.16 : 0.025 + rnd() * 0.05);
    dust.push({ sp, x: (rnd() - 0.5) * 8, y: (rnd() - 0.5) * 5, z: near ? 1.6 + rnd() * 1.6 : 0.2 + rnd() * 1.6, p: rnd() * 6.3, a: near ? 0.13 : 0.5 });
    scene.add(sp);
  }

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1);
  const bloomSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomSize(w / 2, h / 2); // the glow is soft anyway: half the size is enough
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let far = 6; let tall = false; let farB = 7.6; let gap = 1.05; let raise = 0.1;
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    tall = camera.aspect < 1;
    const half = Math.tan(THREE.MathUtils.degToRad(15));
    far = (tall ? 2.7 / camera.aspect : Math.min(PH, PW / camera.aspect) * 0.95) / 2 / half; // the picture of the lock covers the screen
    lock.u.fill.value = tall ? 1 : 0;
    // room for the letter and the key side by side, between the bar of locks and the words
    farB = Math.max(8.6, 3.9 / camera.aspect / 2 / half);
    gap = tall ? 0.78 : 1.15;
    raise = tall ? 0.35 : 0.22;
    const bh = 2 * half * (farB + 9) * 1.12;
    const bs = Math.max(bh, (bh * camera.aspect) / (16 / 9));
    back.scale.set(bs, bs, 1);
    wash.scale.set(0.2 * camera.aspect, 0.2, 1);
    [small, fountain, second, crown].forEach((s) => { s.u.px.value = (h * dpr) / 2 / half * 0.5; });
  };
  resize();

  // a slow computer gets a slightly softer picture instead of a jumpy one
  let last = 0; let slow = 0; let counted = 0;
  const pace = () => {
    const now = performance.now(); const dt = now - last; last = now;
    if (dt > 400) return;
    counted += 1; slow += dt;
    if (counted < 18) return;
    if (slow / counted > 24 && dpr > 0.55) {
      dpr = Math.max(0.55, dpr * 0.75);
      renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); resize();
    }
    counted = 0; slow = 0;
  };

  // the key's attitudes
  const facing = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
  const X = DOWN.clone().normalize(), Y = V(0, 0, 1), Z = X.clone().cross(Y);
  const qIn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const qTurn = new THREE.Quaternion(), q = new THREE.Quaternion();
  const KH = 2.1; // the key's length in the first part
  const TIP = 0.52; // how deep it goes
  const camPos = V(0, 0, 0), look = V(0, 0, 0), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0);
  const cooled = new THREE.Color("#ff9a2e"), hot = new THREE.Color("#ffb04a");
  let target = null; // where the key flies to, in page pixels

  function render(t) {
    const sec = t / 1000;
    const first = t < KT.burst;
    lock.group.visible = first;
    back.visible = rays.visible = sign.group.visible = !first;
    small.p.visible = first; fountain.p.visible = second.p.visible = crown.p.visible = !first;

    const turn = ease(range(t, KT.turn, KT.turnEnd));
    const free = range(t, KT.release, KT.release + 420);
    const drop = easeOut(free) * 0.17 + Math.sin(free * Math.PI * 2) * 0.012 * (1 - free);
    const dive = range(t, KT.dive, KT.burst);

    if (first) {
      // --- camera: a slow push, round to the side for the key, then straight into the keyhole
      const a = soft(range(t, 0, KT.show)), b = soft(range(t, KT.showEnd - 300, KT.seat)), c = easeIn(dive);
      const side = tall ? 0.6 : 1;
      camPos.set(lerp(tall ? 0.1 : 0.5, tall ? 0.15 : 0.62, a), 0.05, far * lerp(1, 0.94, a));
      look.set(camPos.x, 0, 0);
      tmp.set(HOLE.x - 2.5 * side, HOLE.y + 1.1, far * 0.8);
      tmp2.set(HOLE.x + (tall ? 0 : 0.35), HOLE.y + 0.1, 0.35);
      camPos.lerp(tmp, b); look.lerp(tmp2, b);
      tmp.copy(HOLE).addScaledVector(DOWN, drop + 0.12);
      look.lerp(tmp, soft(range(t, KT.release, KT.dive + 500)));
      tmp.z = 0.12;
      camPos.lerp(tmp, c);
      camPos.x += Math.sin(sec * 0.6) * 0.02; camPos.y += Math.sin(sec * 0.47 + 1) * 0.015;
      const shake = Math.sin(range(t, KT.release, KT.release + 500) * Math.PI) * (1 - free) * 0.03;
      camPos.y += Math.sin(sec * 60) * shake;

      // --- the lock
      lock.body.position.copy(DOWN).multiplyScalar(drop);
      lock.body.rotation.z = -0.014 * easeOut(free);
      lock.u.time.value = sec;
      lock.u.light.value = lerp(0.05, 1.15, soft(range(t, 0, 1500)));
      lock.u.sweep.value = lerp(0.1, 1.5, soft(range(t, 200, 5200)));
      lock.u.seep.value = soft(range(t, KT.seat, KT.dive + 300));
      lock.u.open.value = soft(range(t, KT.turnEnd - 200, KT.dive + 500));

      // --- the key
      const into = soft(range(t, KT.keyIn, KT.show)), hold = range(t, KT.show - 500, KT.showEnd + 200);
      const go = ease(range(t, KT.showEnd, KT.keyAligned)), seat = ease(range(t, KT.keyAligned, KT.seat));
      tmp.set(tall ? 1.6 : 4.2, 2.2, 3.4); // from close to the lens
      tmp2.set(tall ? 0.5 : 2.5, 0.02, 0.35); // seen in full, over the dark side of the picture
      tmp.lerp(tmp2, into);
      const home = -TIP + KH / 2;
      tmp2.set(HOLE.x, HOLE.y, home + 0.8);
      tmp.lerp(tmp2, go);
      tmp.z = lerp(tmp.z, home, seat);
      tmp.addScaledVector(DOWN, drop);
      tmp.z -= easeIn(range(t, KT.release + 100, KT.dive + 550)) * 3.2; // the light takes it in
      key.group.position.copy(tmp);
      q.copy(facing(0.12 * (1 - into), lerp(-3.6, 0.42, easeOut(range(t, KT.keyIn, KT.show))) - hold * 0.75, lerp(-1.1, -0.2, into)));
      q.slerp(qIn, go);
      qTurn.setFromAxisAngle(Y, turn * Math.PI / 2);
      q.premultiply(qTurn);
      key.group.quaternion.copy(q);
      key.group.scale.setScalar(KH);
      key.group.visible = t > KT.keyIn - 60;
      key.metal.emissiveIntensity = 0.5 * soft(range(t, KT.seat, KT.dive));

      pass.position.set(lerp(-3, 4.5, range(t, KT.keyIn, KT.showEnd)), 1.2, 3.4);
      pass.intensity = 9 * Math.sin(range(t, KT.keyIn, KT.showEnd + 500) * Math.PI);
      flare.position.copy(HOLE).addScaledVector(DOWN, drop + 0.1); flare.position.z = 0.1;
      const o = lock.u.open.value;
      flare.scale.setScalar(0.3 + o * 1.5 + easeIn(dive) * 1.6);
      flare.material.opacity = o * 0.7;
      small.p.position.copy(HOLE); small.p.position.z = 0.15;
      small.u.time.value = (t - KT.turnEnd) / 1000;
      wash.material.opacity = easeIn(range(t, KT.dive + 350, KT.burst - 40));
      bloom.strength = 0.16 + o * 0.3;
      camera.up.set(0, 1, 0);
    } else {
      // --- out of the light
      const b = t - KT.burst;
      const born = easeOut(range(b, 0, 1700)), cool = easeOut(range(b, 500, 3600));
      camPos.set(Math.sin(sec * 0.22 - 1.7) * 0.6 * born, 0.1 + Math.sin(sec * 0.3) * 0.06, farB * lerp(0.62, 1, easeOut(range(b, 0, 3000))));
      look.set(0, -raise, 0);
      const blow = still ? 0 : Math.pow(1 - range(b, 0, 900), 2) * 0.05;
      camPos.x += Math.sin(sec * 43) * blow; camPos.y += Math.sin(sec * 57) * blow;
      wash.material.opacity = Math.pow(1 - range(b, 0, 750), 2);

      const arrive = range(t, KT.award, KT.awardSet), beside = ease(range(t, KT.award - 100, KT.award + 1200)), leave = ease(range(t, KT.trail, KT.anchor));
      const pair = beside * (1 - leave);
      sign.group.position.set(-gap * 0.82 * pair, Math.sin(sec * 0.9) * 0.03 + leave * (tall ? 0.1 : 0.34), // up, to leave room for the words
         lerp(-2.2, 0, born));
      sign.group.scale.setScalar(sign.scale * lerp(0.35, 1, born) * lerp(1, tall ? 0.72 : 0.9, pair) * lerp(1, tall ? 1 : 0.8, leave));
      sign.group.rotation.set(lerp(0.5, 0, born), lerp(-1.5, 0, born) + Math.sin(sec * 0.55) * 0.16, 0);
      sign.face.emissive.copy(hot).lerp(cooled, cool);
      sign.face.emissiveIntensity = lerp(1.7, 0.03, cool);
      sign.side.emissiveIntensity = lerp(1.3, 0.12, cool);

      raysU.time.value = sec;
      raysU.power.value = lerp(1.0, 0.5, soft(range(b, 0, 3000))) + 0.25 * Math.sin(range(t, KT.award + 900, KT.award + 2900) * Math.PI);
      rays.position.set(0, leave * (tall ? 0.1 : 0.34), -1.6);
      back.position.x = Math.sin(sec * 0.1) * 0.2;
      backMat.color.setScalar(lerp(0.6, 0.4, soft(range(b, 0, 2200))));
      rings.forEach(({ m, late }) => {
        const r = range(b, late, late + 2100);
        m.scale.setScalar(0.5 + easeOut(r) * 11);
        m.material.opacity = r > 0 && r < 1 ? 0.8 * Math.pow(1 - r, 1.3) : 0;
      });
      fountain.u.time.value = b / 1000;
      second.u.time.value = (b - 450) / 1000;
      flare.position.set(0, 0, -0.7);
      flare.scale.setScalar(lerp(7, 4.4, cool));
      flare.material.opacity = lerp(0.3, 0.14, cool);

      // --- the key is given: down through the light, turning, to its place beside the letter; then up to its cell
      const fall = easeOut(arrive);
      tmp.set(lerp(gap * 0.4, gap, fall), lerp(4.4, 0, fall) + Math.sin(sec * 1.1 + 1) * 0.03, lerp(2.4, 0.35, fall));
      let size = tall ? 1.75 : 2.2;
      if (target && leave > 0) {
        const rect = canvas.getBoundingClientRect();
        camera.position.copy(camPos); camera.lookAt(look); camera.updateMatrixWorld();
        tmp2.set(((target.x - rect.left) / rect.width) * 2 - 1, 1 - ((target.y - rect.top) / rect.height) * 2, 0.5).unproject(camera).sub(camPos).normalize();
        tmp2.multiplyScalar((camPos.z - 0.35) / -tmp2.z).add(camPos);
        tmp.lerp(tmp2, leave);
        tmp.y += Math.sin(leave * Math.PI) * 0.25;
      }
      size *= lerp(1, 0.1, leave);
      key.group.position.copy(tmp);
      key.group.quaternion.copy(facing(0, lerp(-9.6, -0.25, fall) + Math.sin(sec * 0.8) * 0.22 + leave * 6.28, lerp(0.5, -0.16, fall) * (1 - leave)));
      key.group.scale.setScalar(size);
      key.group.visible = t > KT.award && t < KT.anchor;
      key.metal.emissiveIntensity = lerp(0.9, 0, soft(range(t, KT.award, KT.awardSet))) + leave * 0.5;
      crown.p.position.set(gap, 0, 0.2);
      crown.u.time.value = (t - KT.award - 900) / 1000;
      const sw = range((t + 1200) % 5200, 0, 2600);
      pass.position.set(lerp(-3.4, 3.4, sw), 0.9, 2.2);
      pass.intensity = Math.sin(sw * Math.PI) * 9;
      bloom.strength = lerp(0.34, 0.18, cool);
    }
    if (first) rings.forEach(({ m }) => { m.material.opacity = 0; });
    camera.position.copy(camPos);
    camera.lookAt(look);
    dust.forEach((d) => {
      d.sp.position.set(d.x + Math.sin(sec * 0.2 + d.p) * 0.3, d.y + ((sec * 0.05 + d.p) % 1) * 0.7, d.z);
      d.sp.material.opacity = d.a * range(t, 0, 1400) * (0.65 + 0.35 * Math.sin(sec * 0.9 + d.p)) * (1 - dive * (first ? 1 : 0));
    });
    composer.render();
    pace();
  }

  // where the key is on the page, in CSS pixels (the trail of light starts there)
  function platePoint() {
    tmp.setFromMatrixPosition(key.group.matrixWorld).project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (tmp.x * 0.5 + 0.5) * rect.width, y: rect.top + (-tmp.y * 0.5 + 0.5) * rect.height };
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      [].concat(o.material || []).forEach((m) => { m.bumpMap?.dispose?.(); m.dispose(); });
    });
    textures.forEach((x) => x.dispose());
    env.dispose(); pmrem.dispose(); composer.dispose?.(); renderer.dispose(); renderer.forceContextLoss?.();
  }

  renderer.compile(scene, camera);
  return { render, resize, platePoint, setTarget: (p) => { target = p; }, dispose };
}
