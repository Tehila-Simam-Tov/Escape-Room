import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { C, TIMES, buildWorld, clamp01, createComposer, createRenderer, easeInOut, easeOut, frameCamera, preloadWorld, radialTex, smooth, webglAvailable, canvasTexture } from "./world.js";

// The finale in the desert world: night turning to dawn, the twelve forged padlocks open one by one, the lid
// cracks open, waits a breath, then rises on its hinge; dawn pours out of the slit and a sculpted heart of light
// rises out of the empty chest and beats slowly.

export { webglAvailable };
export const preloadFinale = preloadWorld;
export const T = { open: 2200, locks: 2200, lockStep: 160, hush: 5000, lid: 5200, crack: 5900, lidRise: 6300, lidEnd: 8800, heart: 6700, heartEnd: 10000, words: 10000, idle: 13000 };
const BEAT = 60000 / 68;
const beat = (ms) => { const p = (ms % BEAT) / BEAT; return Math.exp(-((p - 0.12) ** 2) / 0.006) + Math.exp(-((p - 0.34) ** 2) / 0.01) * 0.55; };

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(5, 5);
  s.bezierCurveTo(5, 5, 4, 0, 0, 0);
  s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0);
  s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 3.6, bevelSize: 2.8, bevelSegments: 14, curveSegments: 64 });
  g.center();
  g.rotateZ(Math.PI);
  g.computeBoundingBox();
  const w = g.boundingBox.max.x - g.boundingBox.min.x;
  g.scale(1 / w, 1 / w, 1 / w);
  g.computeVertexNormals();
  return { geometry: g, outline: s.getPoints(80).map((p) => new THREE.Vector3(-(p.x - 5) / 22, -(p.y - 9.5) / 22, 0)) };
}

// a glow that lives on the rim of a shape (fresnel), so the heart's edges are graded light, not a burnt blob
function rimMaterial(color, power, strength) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) }, power: { value: power }, strength: { value: strength } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 color; uniform float power; uniform float strength; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), power); gl_FragColor = vec4(color * f * strength, f * strength); }",
  });
}

// a measured ray of light: narrow at the slit, fading upward, soft at the sides
const rayTex = () => canvasTexture(256, (g, s) => {
  const v = g.createLinearGradient(0, s, 0, 0);
  v.addColorStop(0, "rgba(255,230,156,1)"); v.addColorStop(0.4, "rgba(255,230,156,.35)"); v.addColorStop(1, "rgba(255,230,156,0)");
  g.fillStyle = v;
  g.beginPath(); g.moveTo(s * 0.45, s); g.lineTo(s * 0.55, s); g.lineTo(s * 0.9, 0); g.lineTo(s * 0.1, 0); g.closePath(); g.fill();
  const h = g.createLinearGradient(0, 0, s, 0);
  h.addColorStop(0, "rgba(0,0,0,1)"); h.addColorStop(0.35, "rgba(0,0,0,0)"); h.addColorStop(0.65, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = h; g.fillRect(0, 0, s, s);
});

export function createFinaleScene(canvas, assets, { letters, onCue }) {
  const renderer = createRenderer(canvas);
  const W = buildWorld(renderer, assets, { letters });
  const { scene, chest, holder, lid, locks, setLock, setTime, lerpTime } = W;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 120);
  const target = new THREE.Vector3(0, 0.42, 0);
  const { composer, bloom } = createComposer(renderer, scene, camera);

  // light inside the chest, and the glow of the slit
  const inner = new THREE.PointLight(C.core, 0, 2.2, 1.8);
  inner.position.set(0, 0.3, 0.02);
  chest.add(inner);
  const slitGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.48), new THREE.MeshBasicMaterial({ map: radialTex([[0, "rgba(255,245,220,1)"], [0.35, "rgba(255,184,77,.6)"], [1, "rgba(224,106,59,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  slitGlow.rotation.x = -Math.PI / 2;
  slitGlow.position.set(0, 0.39, 0);
  chest.add(slitGlow);

  // flares on the padlocks as they open, with a trail of light up to the lid
  const flareTex = radialTex([[0, "rgba(255,245,220,1)"], [0.25, "rgba(255,230,156,.55)"], [1, "rgba(232,184,82,0)"]]);
  const lockFx = locks.map((L, i) => {
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    flare.scale.setScalar(0.14);
    const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.scale.setScalar(0.045);
    L.g.add(flare, trail);
    return { flare, trail, at: T.locks + i * T.lockStep, fired: false };
  });

  // rays of dawn out of the slit: few, measured, fading before they reach the sky
  const rays = new THREE.Group();
  rays.position.set(0, 0.39, 0);
  rays.rotation.y = -W.holder.rotation.y;
  chest.add(rays);
  const rayMat = new THREE.MeshBasicMaterial({ map: rayTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const rayList = [];
  for (let i = 0; i < 5; i += 1) {
    const k = i / 4 - 0.5;
    const len = 1.25 + (i % 2) * 0.45;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26 + (i % 3) * 0.08, len), rayMat.clone());
    m.geometry.translate(0, len / 2, 0);
    m.position.x = k * 0.55;
    m.rotation.z = -k * 0.6;
    rays.add(m);
    rayList.push({ m, k, base: 0.07 + (i % 3) * 0.025 });
  }

  // the heart: a sculpted body of warm amber, a graded rim of dawn light, a soft core and a two-stage halo
  const { geometry: heartGeo, outline } = heartGeometry();
  const heart = new THREE.Group();
  heart.position.set(0, 0.18, 0.02);
  chest.add(heart);
  const body = new THREE.Mesh(heartGeo, new THREE.MeshPhysicalMaterial({
    color: C.core, emissive: C.amber, emissiveIntensity: 0, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12,
    sheen: 1, sheenColor: C.dawn, sheenRoughness: 0.4, transparent: true, opacity: 0,
  }));
  body.castShadow = false;
  const rim = new THREE.Mesh(heartGeo, rimMaterial("#FFF5DC", 2.6, 0));
  rim.scale.setScalar(1.025);
  const rimOuter = new THREE.Mesh(heartGeo, rimMaterial("#FFB84D", 1.6, 0));
  rimOuter.scale.setScalar(1.16);
  // light points on a wider heart, turning slowly
  const netPts = [];
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(heartGeo)).build();
  const v = new THREE.Vector3();
  for (let i = 0; i < 520; i += 1) { sampler.sample(v); netPts.push(v.x * 1.28, v.y * 1.28, v.z * 1.28); }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute("position", new THREE.Float32BufferAttribute(netPts, 3));
  const net = new THREE.Points(netGeo, new THREE.PointsMaterial({ map: flareTex, color: C.spark, size: 0.03, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const halo1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, "rgba(255,245,220,.55)"], [0.3, "rgba(255,184,77,.32)"], [1, "rgba(255,184,77,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo1.scale.setScalar(1.7);
  const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, "rgba(255,184,77,.22)"], [0.45, "rgba(255,184,77,.08)"], [1, "rgba(255,184,77,0)"]]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo2.scale.setScalar(4.2);
  const heartLight = new THREE.PointLight(C.core, 0, 2.4, 1.8);
  heart.add(halo2, halo1, body, rim, rimOuter, net, heartLight);
  heart.scale.setScalar(0.28);
  const ringGeo = new THREE.BufferGeometry().setFromPoints(outline);
  const rings = Array.from({ length: 3 }, () => {
    const line = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({ color: C.spark, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    heart.add(line);
    return line;
  });

  // dust of light rising gently out of the chest
  const N = 320;
  const motePos = new Float32Array(N * 3);
  const mote = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 0.8, z: (Math.random() - 0.5) * 0.4, life: Math.random(), speed: 0.045 + Math.random() * 0.07, sway: Math.random() * 6.28 }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: flareTex, color: C.spark, size: 0.018, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  chest.add(motes);

  // framing: the band of the screen the chest must stay inside (set by the page, from the strip and the words)
  let width = 1; let height = 1;
  const band = { now: [0.16, 0.86], early: [0.16, 0.86], late: [0.16, 0.66] };
  const local = (x, y, z) => holder.localToWorld(new THREE.Vector3(x, y, z));
  const topPts = [local(0, 0.92, -0.55), local(0.45, 0.9, -0.55), local(-0.45, 0.9, -0.55), local(0, 0.82, 0)];
  const botPts = [local(0.5, -0.02, 0.3), local(-0.5, -0.02, 0.3)];
  const resize = () => {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.setSize(width, height);
  };
  resize();
  const setBand = (early, late) => { band.early = early; band.late = late; };
  const frame = { lidTop: 0, chestBottom: 1 };

  function render(ms) {
    const crack = easeInOut(T.lid, T.crack, ms);
    const lift = easeInOut(T.lidRise, T.lidEnd, ms);
    const lidT = crack * 0.1 + lift * 0.9;
    const dawn = smooth(T.lid - 400, T.heartEnd, ms);
    const rise = easeOut(T.heart, T.heartEnd, ms);
    const wake = smooth(T.heart, T.heart + 1800, ms);
    const b = beat(ms) * wake;

    // night to dawn
    setTime(lerpTime(TIMES.night, TIMES.dawn, dawn));

    // camera: the opening ease from 1.06 to 1, a slow dolly and a breath of orbit, always inside the band
    const words = smooth(T.words - 600, T.words + 2600, ms);
    const bandNow = [band.early[0] + (band.late[0] - band.early[0]) * words, band.early[1] + (band.late[1] - band.early[1]) * words];
    const orbit = Math.sin(ms / 9000) * 0.08 + (1 - easeOut(0, T.idle, ms)) * 0.12;
    target.set(0, 0.42, 0);
    frameCamera(camera, width, height, target, topPts, botPts, bandNow, { yaw: orbit, height: 0.74 + smooth(T.lid, T.idle, ms) * 0.06 });
    camera.zoom = 1.06 - 0.06 * easeOut(0, T.open, ms) + smooth(T.lid, T.idle, ms) * 0.03;
    camera.updateProjectionMatrix();

    // the padlocks
    locks.forEach((L, i) => {
      const fx = lockFx[i];
      setLock(L, smooth(fx.at, fx.at + 520, ms));
      if (!fx.fired && ms >= fx.at) { fx.fired = true; onCue?.(i === 11 ? "lastLock" : "lock"); }
      const f = ms - fx.at;
      fx.flare.material.opacity = f > 0 ? Math.max(0, 1 - f / 900) * 0.7 : 0;
      const tr = clamp01(f / 1000);
      fx.trail.material.opacity = f > 0 && tr < 1 ? Math.sin(tr * Math.PI) * 0.7 : 0;
      fx.trail.position.set(-L.g.position.x * tr * 0.5, (0.42 - L.g.position.y) * tr, 0.012);
    });

    // the lid: a crack, a breath, then the rise, and a soft settle
    if (lid) lid.rotation.x = -1.92 * lidT + Math.sin(clamp01((ms - T.lidEnd) / 1000) * Math.PI) * 0.02;
    inner.intensity = crack * 0.6 + lift * 1.6 + b * 0.4;
    slitGlow.material.opacity = crack * 0.35 + lift * 0.45;
    rayList.forEach(({ m, k, base }, i) => {
      m.material.opacity = dawn * (base + Math.sin(ms / 2600 + i * 1.7) * 0.02);
      m.rotation.z = -k * 0.6 + Math.sin(ms / 6000 + i) * 0.025;
    });

    // the heart
    heart.position.y = 0.18 + rise * 0.42;
    heart.rotation.y = Math.sin(ms / 4200) * 0.4;
    heart.scale.setScalar(0.28 * (1 + b * 0.03));
    body.material.opacity = wake;
    body.material.emissiveIntensity = wake * (0.28 + b * 0.18);
    rim.material.uniforms.strength.value = wake * (1.1 + b * 0.4);
    rimOuter.material.uniforms.strength.value = wake * (0.35 + b * 0.15);
    net.material.opacity = smooth(T.heart + 1600, T.heartEnd + 900, ms) * 0.7;
    net.rotation.y = -ms / 7000;
    halo1.material.opacity = wake * (0.55 + b * 0.15);
    halo2.material.opacity = wake * 0.5;
    heartLight.intensity = wake * (0.9 + b * 0.5);
    const ringEvery = BEAT * 2;
    const born = Math.floor((ms - T.heart - 1400) / ringEvery);
    rings.forEach((ring, k) => {
      const idx = born - k;
      if (ms < T.heart + 1400 || idx < 0) { ring.material.opacity = 0; return; }
      const p = (ms - T.heart - 1400 - idx * ringEvery) / (ringEvery * 3);
      ring.scale.setScalar(1.2 + p * 2);
      ring.material.opacity = (1 - p) * 0.45 * wake;
    });

    // dust of light
    motes.material.opacity = lift * 0.75;
    const dt = 1 / 60;
    mote.forEach((m, i) => {
      m.life += m.speed * dt;
      if (m.life > 1) { m.life = 0; m.x = (Math.random() - 0.5) * 0.8; m.z = (Math.random() - 0.5) * 0.4; }
      motePos[i * 3] = m.x * (1 + m.life * 0.7) + Math.sin(ms / 1700 + m.sway) * 0.03 * m.life;
      motePos[i * 3 + 1] = 0.36 + m.life * 1.2;
      motePos[i * 3 + 2] = m.z;
    });
    moteGeo.attributes.position.needsUpdate = true;

    ["hush", "lid", "heart", "words"].forEach((name) => {
      const at = { hush: T.hush, lid: T.lid, heart: T.heart, words: T.words }[name];
      if (ms >= at && !fired.has(name)) { fired.add(name); onCue?.(name); }
    });
    if (ms >= T.lid + 300 && !fired.has("narrate")) { fired.add("narrate"); onCue?.("narrate"); }

    composer.render();

    // where the lid and the chest ended up on screen (read by the checks)
    const proj = (p) => (1 - (p.clone().project(camera).y + 1) / 2);
    frame.lidTop = Math.min(...topPts.map(proj));
    frame.chestBottom = Math.max(...botPts.map(proj));
    window.__finaleFrame = { ...frame };
  }
  const fired = new Set();

  function dispose() { composer.dispose(); W.dispose(); renderer.dispose(); }
  return { render, resize, dispose, setBand };
}
