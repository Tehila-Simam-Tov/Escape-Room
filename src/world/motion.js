// Where the viewer is looking: the pointer on a desktop, the tilt of the device on a phone or tablet.
// Both give a target in -1..1; the world eases toward it (see DesertWorld), so nothing ever jumps.
import { reducedMotion } from "./loop.js";

export const look = { x: 0, y: 0, source: "none" };

let started = false;
let tiltBase = null;
function onPointer(event) {
  if (look.source === "tilt") return;
  look.source = "pointer";
  look.x = (event.clientX / window.innerWidth - 0.5) * 2;
  look.y = (event.clientY / window.innerHeight - 0.5) * 2;
}
function onTilt(event) {
  if (event.gamma == null || event.beta == null) return;
  const landscape = Math.abs(window.orientation || screen.orientation?.angle || 0) === 90;
  const a = landscape ? event.beta : event.gamma;
  const b = landscape ? event.gamma : event.beta;
  if (!tiltBase) tiltBase = { a, b };
  look.source = "tilt";
  look.x = Math.max(-1, Math.min(1, (a - tiltBase.a) / 18));
  look.y = Math.max(-1, Math.min(1, (b - tiltBase.b) / 18));
}

export function startLooking() {
  if (started || typeof window === "undefined" || reducedMotion()) return;
  started = true;
  window.addEventListener("pointermove", onPointer, { passive: true });
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function") {
    window.addEventListener("deviceorientation", onTilt, { passive: true });
  }
}

// iPhone and iPad ask for permission to read the tilt, and only inside a tap.
// Called from the entrance buttons; if refused (or unsupported) the world simply stays with the pointer.
let asked = false;
export function requestTilt() {
  if (asked || typeof DeviceOrientationEvent === "undefined" || typeof DeviceOrientationEvent.requestPermission !== "function") return;
  asked = true;
  DeviceOrientationEvent.requestPermission()
    .then((state) => { if (state === "granted") window.addEventListener("deviceorientation", onTilt, { passive: true }); })
    .catch(() => {});
}
