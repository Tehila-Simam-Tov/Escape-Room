import recorded from "./narration-manifest.json";
import { cleanNarration, narrationKey } from "../scripts/narration-key.js";

// Cinematic sound engine — all music and effects are synthesized live with the Web Audio API.
// No audio files are required; the score adapts to the current scene ("mood").

const PREFS_KEY = "secret-box-audio-v1";

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Chord progressions (MIDI notes). Minor = mystery, major = revelation.
const MOODS = {
  desert: { chords: [[50, 57, 62, 66], [51, 58, 63, 67], [48, 55, 60, 63], [50, 57, 62, 66]], scale: [62, 63, 66, 67, 69, 70, 72, 74], beat: 0.62, pluck: 0.4, wind: 0.55, birds: true, cutoff: 1500 },
  map: { chords: [[50, 57, 62, 66], [55, 62, 67, 71], [51, 58, 63, 67], [50, 57, 62, 69]], scale: [62, 63, 66, 67, 69, 70, 74], beat: 0.55, pluck: 0.5, wind: 0.35, birds: true, cutoff: 1900 },
  room: { chords: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]], scale: [57, 60, 62, 64, 67, 69, 72], beat: 0.7, pluck: 0.38, wind: 0.22, cutoff: 1100 },
  heart: { chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], scale: [62, 66, 69, 71, 74, 78], beat: 0.8, pluck: 0.3, wind: 0.15, cutoff: 1400, heartbeat: true },
  // the station through the hours: sunset warmer and slower, dusk in minor, night sparse with glassy stars
  mapSunset: { chords: [[50, 57, 62, 66], [47, 54, 59, 62], [55, 62, 67, 71], [52, 59, 64, 67]], scale: [62, 64, 66, 69, 71, 74], beat: 0.62, pluck: 0.42, wind: 0.4, birds: true, cutoff: 1600 },
  mapDusk: { chords: [[47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 60], [42, 49, 54, 57]], scale: [59, 62, 64, 66, 69, 71], beat: 0.72, pluck: 0.32, wind: 0.45, cutoff: 1250 },
  mapNight: { chords: [[45, 52, 57, 61], [42, 49, 54, 57], [43, 50, 55, 59], [45, 52, 57, 64]], scale: [69, 73, 76, 78, 81, 85], beat: 0.85, pluck: 0.22, wind: 0.3, cutoff: 1050, glass: true },
  treasure: { chords: [[50, 57, 62, 66], [45, 52, 57, 61], [47, 54, 59, 62], [43, 50, 55, 59]], scale: [62, 66, 69, 71, 74, 78, 81], beat: 0.45, pluck: 0.6, wind: 0.1, cutoff: 2600 },

  // ---- a tune of its own for each room ----
  // melody: one character per step, "." a rest, a digit an index into the current chord
  //   (0-3 the chord's notes, 4-7 the same an octave up, 8-b two octaves up), so the motif follows the harmony.
  // lead: "pluck" or "bell". bass: semitones above the chord's root per step (null = rest).
  // drum: per step "D" a soft low drum, "T" a light tap. swing: delays every second step by this share of a beat.
  // room 1 - the zoomed-in pictures: curious, glassy
  lab: { chords: [[48, 55, 60, 64], [45, 52, 57, 64], [41, 48, 55, 60], [43, 50, 55, 62]], scale: [72, 74, 76, 79, 81, 84], beat: 0.5, pluck: 0.15, wind: 0.08, cutoff: 2400, glass: true,
    lead: "bell", melody: "4.6.5.7.6.......4.5.6.7.8......." },
  // room 2 - the diary: a gentle music box
  diary: { chords: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]], scale: [62, 66, 69, 71, 74], beat: 0.6, pluck: 0.1, wind: 0.1, cutoff: 1500,
    lead: "bell", melody: "8...6...7.6.5...4...5.6.7......." },
  // room 3 - the suspect's face: a sneaky detective walk with finger snaps
  suspect: { chords: [[45, 52, 57, 60], [45, 52, 57, 60], [41, 48, 53, 57], [40, 47, 52, 56]], scale: [57, 60, 62, 64, 67], beat: 0.3, pluck: 0.04, wind: 0.05, cutoff: 1300, swing: 0.3,
    lead: "pluck", melody: "4.4.6...5.4.3...4.6.7.6.5.......", bass: [0, null, 7, null, 12, null, 7, null], drum: "....T.......T..." },
  // room 4 - the alarm: stormy, fast and bouncy
  alarm: { chords: [[45, 52, 57, 60], [46, 53, 58, 61], [43, 50, 55, 59], [45, 52, 57, 64]], scale: [69, 72, 76, 81], beat: 0.22, pluck: 0.12, wind: 0, cutoff: 2200, pulse: true, drive: true,
    lead: "pluck", melody: "4.4.7.4.6.5.4...4.4.7.4.8.7.6.5." },
  // room 5 - the recordings: a light, happy groove (it falls quiet under the clips)
  studio: { chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]], scale: [60, 62, 64, 67, 69, 72], beat: 0.32, pluck: 0.06, wind: 0, cutoff: 2000,
    lead: "pluck", melody: "4.5.6...6.5.4...5.6.7...6.......", bass: [0, null, null, 12, null, null, 7, null], drum: "D...T...D.D.T..." },
  // room 6 - the library: solemn and slow
  library: { chords: [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61]], scale: [62, 65, 67, 69, 72], beat: 0.85, pluck: 0.14, wind: 0.12, cutoff: 1000,
    lead: "bell", melody: "4...5...6.......5...4...3......." },
  // room 7 - the files of kindness: warm and hopeful, a gentle lilt
  kindness: { chords: [[43, 50, 55, 59], [40, 47, 52, 55], [36, 43, 48, 52], [38, 45, 50, 54]], scale: [62, 64, 67, 69, 71, 74], beat: 0.4, pluck: 0.06, wind: 0.1, birds: true, cutoff: 1800, swing: 0.2,
    lead: "pluck", melody: "4..5..6...5.4...6..7..8...7.6...", bass: [0, null, null, 7, null, null, 12, null] },
  // room 8 - the crossword: playful and bouncy
  puzzle: { chords: [[50, 57, 62, 66], [52, 59, 64, 67], [47, 54, 59, 62], [45, 52, 57, 61]], scale: [62, 64, 66, 69, 71, 74], beat: 0.3, pluck: 0.06, wind: 0.05, cutoff: 2000, glass: true,
    lead: "pluck", melody: "4.6.4.7.6.5.4...5.7.5.8.7.6.5...", bass: [0, null, 12, null], drum: "D...T.T.D...T..." },
  // room 9 - the treasure that needs no more: a desert caravan with a hand drum
  caravan: { chords: [[50, 57, 62, 66], [51, 58, 63, 67], [48, 55, 60, 63], [50, 57, 62, 66]], scale: [62, 63, 66, 67, 69, 70, 72], beat: 0.3, pluck: 0.05, wind: 0.3, cutoff: 1700,
    lead: "pluck", melody: "4.5.6.5.4...7.6.5.6.5.4.........", bass: [0, null, null, null, 7, null, null, null], drum: "DT.TD.T." },
  // room 10 - the person behind the picture: tender and warm
  tender: { chords: [[46, 53, 58, 62], [41, 48, 53, 57], [43, 50, 55, 58], [39, 46, 51, 55]], scale: [58, 62, 65, 67, 70], beat: 0.75, pluck: 0.12, wind: 0.1, cutoff: 1300,
    lead: "bell", melody: "6...5...4.......5...6...7......." },
  // room 11 - the book of rules: a light, stately march
  court: { chords: [[48, 55, 60, 64], [41, 48, 53, 57], [43, 50, 55, 59], [48, 55, 60, 64]], scale: [60, 64, 67, 72], beat: 0.38, pluck: 0.05, wind: 0.05, cutoff: 1800,
    lead: "pluck", melody: "4...4.5.6...4...7...6.5.4.......", bass: [0, null, 7, null], drum: "D.......D...T.T." },
};

// The tune of each room (room 12, the last key, keeps its heartbeat).
export const ROOM_MOODS = { 1: "lab", 2: "diary", 3: "suspect", 4: "alarm", 5: "studio", 6: "library", 7: "kindness", 8: "puzzle", 9: "caravan", 10: "tender", 11: "court", 12: "heart" };

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.mood = null;
    this.prefs = { music: true, sfx: true, voice: true, volume: 0.85 };
    try {
      const saved = JSON.parse(window.localStorage.getItem(PREFS_KEY) || "null");
      if (saved) this.prefs = { ...this.prefs, ...saved };
    } catch { /* ignore */ }
    this.listeners = new Set();
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
  }

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn(this.prefs)); }

  setPref(key, value) {
    this.prefs = { ...this.prefs, [key]: value };
    try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch { /* ignore */ }
    if (this.ctx) {
      if (key === "music") this.musicBus.gain.setTargetAtTime(value ? 0.55 : 0, this.ctx.currentTime, 0.4);
      if (key === "sfx") this.sfxBus.gain.setTargetAtTime(value ? 0.9 : 0, this.ctx.currentTime, 0.05);
    }
    this.emit();
  }

  // Master volume 0..1 (music, effects and narration together).
  setVolume(value) {
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    this.setPref("volume", v);
    if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    if (player) player.volume = v;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    this.master = ctx.createDynamicsCompressor();
    this.master.threshold.value = -14;
    this.master.ratio.value = 4;
    this.out = ctx.createGain();
    this.out.gain.value = this.prefs.volume ?? 0.85;
    this.master.connect(this.out).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(4.2, 2.6);
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.9;
    this.reverb.connect(reverbGain).connect(this.master);

    this.duck = ctx.createGain();
    this.duck.gain.value = 1;
    this.duck.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.prefs.music ? 0.55 : 0;
    // music → hush (dramatic silences) → duck (under narration) and the reverb
    this.hushGain = ctx.createGain();
    this.hushGain.gain.value = 1;
    this.musicBus.connect(this.hushGain);
    this.hushGain.connect(this.duck);
    this.hushGain.connect(this.reverb);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.prefs.sfx ? 0.9 : 0;
    this.sfxBus.connect(this.master);
    this.sfxSend = ctx.createGain();
    this.sfxSend.gain.value = 0.45;
    this.sfxBus.connect(this.sfxSend).connect(this.reverb);

    this.noiseBuffer = this.makeNoise(3);
    this.startWind();
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 90);
    if (this.mood) this.applyMood(this.mood);
  }

  impulse(seconds, decay) {
    const ctx = this.ctx;
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return buffer;
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  startWind() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 420;
    band.Q.value = 0.7;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(band.frequency);
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    // gusts swell on top of the steady wind
    this.gustGain = ctx.createGain();
    this.gustGain.gain.value = 1;
    // the wind wanders slowly from ear to ear (where the browser can place sound in space)
    let tail = this.gustGain;
    if (ctx.createStereoPanner) {
      this.windPan = ctx.createStereoPanner();
      const panLfo = ctx.createOscillator();
      const panDepth = ctx.createGain();
      panLfo.frequency.value = 0.031;
      panDepth.gain.value = 0.55;
      panLfo.connect(panDepth).connect(this.windPan.pan);
      panLfo.start();
      this.gustGain.connect(this.windPan);
      tail = this.windPan;
    }
    src.connect(band).connect(this.windGain).connect(this.gustGain);
    tail.connect(this.musicBus);
    src.start();
    lfo.start();
  }

  setMood(mood) {
    if (!MOODS[mood] || mood === this.mood) return;
    this.mood = mood;
    if (this.ctx) this.applyMood(mood);
  }

  applyMood(mood) {
    const m = MOODS[mood];
    this.step = 0;
    this.windGain.gain.setTargetAtTime(m.wind * 0.18, this.ctx.currentTime, 1.5);
  }

  // ---- music scheduler -------------------------------------------------
  schedule() {
    const ctx = this.ctx;
    const m = MOODS[this.mood || "desert"];
    if (!m) return;
    while (this.nextTime < ctx.currentTime + 0.35) {
      const t = this.nextTime;
      const barLength = 16;
      const chord = m.chords[Math.floor(this.step / barLength) % m.chords.length];
      if (this.step % barLength === 0) this.pad(chord, t, m.beat * barLength, m.cutoff);
      if (this.step % barLength === 0) this.drone(chord[0] - 12, t, m.beat * barLength);
      // a swung beat: every second step comes a little late
      const st = m.swing && this.step % 2 === 1 ? t + m.beat * m.swing : t;
      if (Math.random() < m.pluck) {
        const note = m.scale[Math.floor(Math.random() * m.scale.length)];
        this.pluck(note, st, 0.08 + Math.random() * 0.06);
      }
      if (m.melody) {
        const ch = m.melody[this.step % m.melody.length];
        if (ch !== ".") {
          const i = parseInt(ch, 16);
          const n = chord[i % 4] + 12 * Math.floor(i / 4);
          if (m.lead === "bell") this.bellNote(n, st);
          else this.pluck(n, st, 0.1);
        }
      }
      if (m.bass) {
        const off = m.bass[this.step % m.bass.length];
        if (off != null) this.voice("triangle", NOTE(chord[0] - 12 + off), st, m.beat * 0.9, 0.08, this.musicBus, { attack: 0.006, release: m.beat * 0.6 });
      }
      if (m.drum) {
        const d = m.drum[this.step % m.drum.length];
        if (d === "D") this.kick(st, 0.3, 62);
        if (d === "T") this.tap(st);
      }
      if (m.pulse && this.step % 2 === 0) this.kick(t, 0.5);
      if (m.drive) this.voice("triangle", NOTE(chord[(this.step % 4)] - 12), t, m.beat * 0.9, 0.05, this.musicBus, { attack: 0.005, release: m.beat * 0.6 });
      if (m.glass && this.step % 4 === 2 && Math.random() < 0.5) this.voice("sine", NOTE(m.scale[Math.floor(Math.random() * m.scale.length)] + 12), t, 1.6, 0.022, this.musicBus, { attack: 0.003, release: 1.5 });
      if (m.pulse) this.hat(t);
      if (m.heartbeat && this.step % 8 === 0) { this.kick(t, 0.55, 55); this.kick(t + 0.22, 0.4, 50); }
      if (m.birds && Math.random() < 0.035) this.bird(t);
      if (this.step % 32 === 0 && this.mood !== "alarm" && Math.random() < 0.6) this.chime(m.scale[m.scale.length - 1] + 12, t + 0.2);
      this.nextTime += m.beat;
      this.step += 1;
    }
  }

  voice(type, freq, t, dur, gain, dest, { attack = 0.01, release = 0.3, detune = 0 } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    return { osc, g };
  }

  pad(chord, t, dur, cutoff) {
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff * 0.4, t);
    filter.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.5, t + dur);
    filter.Q.value = 0.8;
    filter.connect(this.musicBus);
    chord.forEach((n) => {
      [-7, 7].forEach((d) => this.voice("sawtooth", NOTE(n), t, dur + 1.5, 0.018, filter, { attack: 2.2, release: 2.5, detune: d }));
      this.voice("triangle", NOTE(n + 12), t, dur + 1.5, 0.012, filter, { attack: 3, release: 2.5 });
    });
  }

  drone(n, t, dur) {
    this.voice("sine", NOTE(n), t, dur + 1, 0.09, this.musicBus, { attack: 1.5, release: 2 });
  }

  pluck(n, t, gain) {
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(4200, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + 1.4);
    filter.connect(this.musicBus);
    this.voice("triangle", NOTE(n), t, 1.8, gain, filter, { attack: 0.005, release: 1.7 });
    this.voice("sine", NOTE(n + 12), t, 1.2, gain * 0.4, filter, { attack: 0.005, release: 1.1 });
  }

  // a soft bell note for the slower tunes
  bellNote(n, t) {
    this.voice("sine", NOTE(n), t, 2.4, 0.05, this.musicBus, { attack: 0.004, release: 2.3 });
    this.voice("sine", NOTE(n + 12), t, 1.2, 0.012, this.musicBus, { attack: 0.004, release: 1.1 });
  }

  // a light tap of the hand drum / a finger snap
  tap(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2600;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(bp).connect(g).connect(this.musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.08);
  }

  chime(n, t) {
    [0, 7, 12].forEach((iv, i) => this.voice("sine", NOTE(n + iv), t + i * 0.09, 3, 0.03, this.musicBus, { attack: 0.005, release: 2.9 }));
  }

  kick(t, gain, base = 60) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(base * 2.2, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.18);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(g).connect(this.musicBus);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  hat(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.06);
  }

  // A short desert-bird call: two quick rising whistles.
  bird(t) {
    const base = 2200 + Math.random() * 900;
    for (let i = 0; i < 2; i += 1) {
      const { osc } = this.voice("sine", base, t + i * 0.16, 0.12, 0.014, this.musicBus, { attack: 0.01, release: 0.09 });
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, t + i * 0.16 + 0.1);
    }
  }


  noiseBurst(t, dur, { type = "bandpass", from = 400, to = 3000, gain = 0.3, q = 1, pan = 0 } = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      src.connect(f).connect(g).connect(p).connect(this.sfxBus);
    } else src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ---- sound effects ---------------------------------------------------
  // A bell for the n-th step of a sequence (rises with n).
  bell(n = 0) {
    if (!this.ctx || !this.prefs.sfx) return;
    const t = this.ctx.currentTime + 0.01;
    const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];
    const note = scale[Math.min(n, scale.length - 1)] + 12;
    this.voice("sine", NOTE(note), t, 1.6, 0.06, this.sfxBus, { attack: 0.002, release: 1.55 });
    this.voice("triangle", NOTE(note + 12), t, 0.8, 0.02, this.sfxBus, { attack: 0.002, release: 0.75 });
  }

  play(name) {
    if (!this.ctx || !this.prefs.sfx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    const s = this.sfxBus;
    switch (name) {
      case "click": // a small bronze click
        this.voice("square", 1800, t, 0.03, 0.025, s, { attack: 0.002, release: 0.02 });
        this.voice("triangle", 620, t, 0.12, 0.05, s, { attack: 0.002, release: 0.1 });
        this.voice("sine", 1240, t + 0.004, 0.18, 0.025, s, { attack: 0.002, release: 0.16 });
        break;
      case "goldBell": // the faint golden bell of the prologue
        [86, 93, 98].forEach((n, i) => this.voice("sine", NOTE(n), t + i * 0.015, 3.2 - i * 0.6, 0.07 / (i + 1), s, { attack: 0.002, release: 3 - i * 0.6 }));
        this.voice("triangle", NOTE(74), t, 2.4, 0.03, s, { attack: 0.002, release: 2.2 });
        break;
      case "parchment": // the rustle of a hint being unrolled
        this.noiseBurst(t, 0.22, { type: "highpass", from: 2200, to: 5200, gain: 0.12, q: 0.6 });
        this.noiseBurst(t + 0.16, 0.18, { type: "highpass", from: 3000, to: 4200, gain: 0.08, q: 0.6 });
        break;
      case "lockChord": // the metallic, festive chord of a lock that opens
        [62, 66, 69, 74, 78].forEach((n, i) => this.voice("triangle", NOTE(n), t + i * 0.03, 2.6, 0.05, s, { attack: 0.004, release: 2.4 }));
        [86, 90].forEach((n, i) => this.voice("sine", NOTE(n), t + 0.12 + i * 0.05, 2, 0.03, s, { attack: 0.002, release: 1.9 }));
        break;
      case "hover":
        this.voice("sine", 1400, t, 0.06, 0.012, s, { attack: 0.005, release: 0.05 });
        break;
      case "whoosh":
        this.noiseBurst(t, 0.9, { from: 300, to: 4000, gain: 0.25, q: 0.8 });
        this.voice("sine", 90, t, 0.9, 0.12, s, { attack: 0.3, release: 0.5 });
        break;
      case "tick":
        this.voice("square", 2400, t, 0.025, 0.05, s, { attack: 0.001, release: 0.02 });
        break;
      case "finalTick":
        this.voice("square", 3200, t, 0.05, 0.08, s, { attack: 0.001, release: 0.04 });
        break;
      case "collect":
        this.voice("triangle", NOTE(88), t, 0.4, 0.08, s, { attack: 0.002, release: 0.35 });
        this.voice("sine", NOTE(95), t + 0.05, 0.5, 0.05, s, { attack: 0.002, release: 0.45 });
        break;
      case "correct":
        [74, 78, 81, 86].forEach((n, i) => this.voice("triangle", NOTE(n), t + i * 0.08, 0.9, 0.09, s, { attack: 0.005, release: 0.8 }));
        break;
      case "wrong":
        this.voice("sine", NOTE(50), t, 0.5, 0.15, s, { attack: 0.01, release: 0.4 });
        this.voice("triangle", NOTE(49), t + 0.12, 0.5, 0.08, s, { attack: 0.01, release: 0.4 });
        break;
      case "unlock":
        this.noiseBurst(t, 0.12, { type: "highpass", from: 3000, to: 5000, gain: 0.3 });
        this.noiseBurst(t + 0.25, 0.1, { type: "highpass", from: 2500, to: 4000, gain: 0.35 });
        this.voice("square", 180, t + 0.25, 0.08, 0.08, s, { attack: 0.002, release: 0.06 });
        [62, 69, 74, 78, 81].forEach((n, i) => this.voice("sine", NOTE(n + 12), t + 0.45 + i * 0.07, 2.2, 0.06, s, { attack: 0.005, release: 2 }));
        this.boom(t + 0.3, 0.35);
        break;
      case "reveal":
        [81, 86, 93].forEach((n, i) => this.voice("sine", NOTE(n), t + i * 0.12, 3.5, 0.06, s, { attack: 0.005, release: 3.4 }));
        this.voice("triangle", NOTE(62), t, 3, 0.08, s, { attack: 0.4, release: 2.4 });
        break;
      case "boom":
        this.boom(t, 0.7);
        break;
      case "rumble":
        this.noiseBurst(t, 2.6, { type: "lowpass", from: 120, to: 60, gain: 0.6 });
        this.boom(t + 0.2, 0.6);
        break;
      case "swell":
        [50, 57, 62, 66, 69].forEach((n) => this.voice("sawtooth", NOTE(n), t, 4, 0.02, s, { attack: 3, release: 0.8 }));
        this.noiseBurst(t, 3.8, { from: 200, to: 6000, gain: 0.12 });
        break;
      case "chest":
        this.noiseBurst(t, 1.4, { type: "bandpass", from: 180, to: 520, gain: 0.35, q: 6 });
        this.boom(t + 1.2, 0.9);
        [50, 57, 62, 66, 69, 74, 78].forEach((n, i) => this.voice("sine", NOTE(n + 12), t + 1.3 + i * 0.1, 5, 0.05, s, { attack: 0.01, release: 4.8 }));
        [50, 57, 62, 66].forEach((n) => this.voice("sawtooth", NOTE(n), t + 1.2, 6, 0.025, s, { attack: 1.2, release: 4 }));
        break;
      case "page":
        this.noiseBurst(t, 0.35, { type: "highpass", from: 1500, to: 6000, gain: 0.12 });
        break;
      case "magic":
        [74, 78, 81, 86, 90, 93].forEach((n, i) => this.voice("sine", NOTE(n), t + i * 0.06, 1.6, 0.05, s, { attack: 0.004, release: 1.5 }));
        this.noiseBurst(t, 1.4, { type: "highpass", from: 5000, to: 9000, gain: 0.08 });
        this.voice("triangle", NOTE(62), t, 1.8, 0.07, s, { attack: 0.3, release: 1.4 });
        break;
      case "sand":
        this.noiseBurst(t, 2.2, { type: "bandpass", from: 900, to: 260, gain: 0.22, q: 0.6 });
        break;
      case "steps":
        // footsteps in soft sand: a few muffled crunches, left and right
        for (let i = 0; i < 5; i += 1) {
          const at = t + i * 0.36 + Math.random() * 0.04;
          this.noiseBurst(at, 0.2, { type: "lowpass", from: 1100, to: 260, gain: 0.16 - i * 0.012, q: 0.7, pan: i % 2 ? 0.22 : -0.22 });
        }
        break;
      case "gust":
        this.noiseBurst(t, 2.6, { type: "bandpass", from: 220, to: 900, gain: 0.3, q: 0.5 });
        break;
      case "glint":
        this.voice("sine", NOTE(96 + Math.floor(Math.random() * 5)), t, 0.6, 0.03, s, { attack: 0.002, release: 0.55 });
        break;
      case "hoverGate":
        this.voice("sine", NOTE(86), t, 0.5, 0.025, s, { attack: 0.01, release: 0.45 });
        this.voice("sine", NOTE(93), t + 0.05, 0.6, 0.018, s, { attack: 0.01, release: 0.55 });
        this.noiseBurst(t, 0.4, { type: "highpass", from: 6000, to: 8000, gain: 0.03 });
        break;
      case "stoneDoor":
        this.noiseBurst(t, 1.1, { type: "lowpass", from: 300, to: 120, gain: 0.45 });
        this.noiseBurst(t + 0.1, 0.8, { type: "bandpass", from: 240, to: 520, gain: 0.18, q: 5 });
        this.boom(t + 0.05, 0.4);
        [62, 69, 74].forEach((n, i) => this.voice("sine", NOTE(n + 12), t + 0.6 + i * 0.1, 1.8, 0.04, s, { attack: 0.01, release: 1.7 }));
        break;
      case "glass":
        [91, 98, 103].forEach((n, i) => this.voice("sine", NOTE(n), t + i * 0.015, 1.2, 0.04 / (i + 1), s, { attack: 0.001, release: 1.15 }));
        break;
      case "discover":
        [69, 74, 78, 81, 86].forEach((n, i) => this.voice("triangle", NOTE(n), t + i * 0.07, 1.4, 0.07, s, { attack: 0.004, release: 1.3 }));
        this.noiseBurst(t, 0.9, { type: "highpass", from: 4000, to: 8000, gain: 0.06 });
        break;
      case "alarm":
        for (let i = 0; i < 3; i += 1) {
          const { osc } = this.voice("sawtooth", 520, t + i * 0.55, 0.5, 0.05, s, { attack: 0.02, release: 0.1 });
          osc.frequency.linearRampToValueAtTime(980, t + i * 0.55 + 0.45);
        }
        break;
      case "spark":
        this.voice("triangle", NOTE(91), t, 0.3, 0.06, s, { attack: 0.002, release: 0.28 });
        this.voice("sine", NOTE(98), t + 0.04, 0.4, 0.04, s, { attack: 0.002, release: 0.38 });
        this.noiseBurst(t, 0.25, { type: "highpass", from: 6000, to: 9000, gain: 0.05 });
        break;
      case "keyFly":
        this.noiseBurst(t, 0.8, { from: 600, to: 6000, gain: 0.14, q: 1.2 });
        [81, 86, 90].forEach((n, i) => this.voice("sine", NOTE(n), t + 0.3 + i * 0.08, 0.9, 0.04, s, { attack: 0.004, release: 0.85 }));
        break;
      case "fanfare":
        [[62, 66, 69], [64, 67, 71], [66, 69, 74]].forEach((chord, i) => chord.forEach((n) => {
          this.voice("sawtooth", NOTE(n), t + i * 0.22, i === 2 ? 1.8 : 0.24, 0.022, s, { attack: 0.01, release: i === 2 ? 1.5 : 0.1 });
          this.voice("triangle", NOTE(n + 12), t + i * 0.22, i === 2 ? 1.8 : 0.24, 0.03, s, { attack: 0.01, release: i === 2 ? 1.5 : 0.1 });
        }));
        this.boom(t + 0.44, 0.35);
        break;
      case "mechanism":
        for (let i = 0; i < 4; i += 1) {
          this.noiseBurst(t + i * 0.11, 0.07, { type: "bandpass", from: 1800, to: 1200, gain: 0.25, q: 4 });
          this.voice("square", 140 - i * 12, t + i * 0.11, 0.06, 0.04, s, { attack: 0.001, release: 0.05 });
        }
        break;
      case "urgent":
        this.voice("square", 1500, t, 0.07, 0.06, s, { attack: 0.001, release: 0.06 });
        this.kick(t, 0.45, 70);
        break;
      case "write":
        this.noiseBurst(t, 0.22, { type: "bandpass", from: 2500, to: 4200, gain: 0.12, q: 2 });
        this.noiseBurst(t + 0.16, 0.18, { type: "bandpass", from: 3000, to: 5000, gain: 0.08, q: 2 });
        break;
      case "typeKey": { // one key of an old typewriter: a dry clack, a little different each time
        const f = 1500 + Math.random() * 500;
        this.noiseBurst(t, 0.04, { type: "bandpass", from: f, to: f * 0.8, gain: 0.09, q: 4, pan: (Math.random() - 0.5) * 0.3 });
        this.voice("triangle", 170 + Math.random() * 30, t, 0.05, 0.03, s, { attack: 0.001, release: 0.04 });
        break;
      }
      case "typeBell": // the small bell of the carriage at the end of a line
        this.voice("sine", NOTE(93), t, 0.6, 0.025, s, { attack: 0.002, release: 0.55 });
        this.noiseBurst(t + 0.05, 0.18, { type: "bandpass", from: 900, to: 500, gain: 0.05, q: 2 });
        break;
      case "stamp": // the rubber stamp pressed onto the page: a soft, heavy thud
        this.noiseBurst(t, 0.16, { type: "lowpass", from: 700, to: 160, gain: 0.35 });
        this.voice("sine", 92, t, 0.28, 0.16, s, { attack: 0.004, release: 0.25 });
        this.noiseBurst(t + 0.02, 0.08, { type: "bandpass", from: 2400, to: 1800, gain: 0.05, q: 2 });
        break;
      case "tap":
        this.voice("sine", 620, t, 0.09, 0.08, s, { attack: 0.001, release: 0.08 });
        this.noiseBurst(t, 0.05, { type: "bandpass", from: 1600, to: 1400, gain: 0.12, q: 3 });
        break;
      case "focus":
        this.noiseBurst(t, 0.7, { type: "bandpass", from: 3000, to: 500, gain: 0.08, q: 2 });
        this.voice("sine", NOTE(79), t + 0.35, 0.8, 0.03, s, { attack: 0.01, release: 0.75 });
        break;
      case "ripple":
        [0, 0.18, 0.4].forEach((d, i) => {
          const { osc } = this.voice("sine", 520 - i * 60, t + d, 0.35, 0.05 / (i + 1), s, { attack: 0.005, release: 0.3 });
          osc.frequency.exponentialRampToValueAtTime(1200 - i * 120, t + d + 0.18);
        });
        this.noiseBurst(t, 0.6, { type: "bandpass", from: 900, to: 400, gain: 0.05, q: 3 });
        break;
      case "static":
        this.noiseBurst(t, 0.45, { type: "highpass", from: 2000, to: 2500, gain: 0.16 });
        this.voice("square", 120, t, 0.3, 0.025, s, { attack: 0.002, release: 0.25 });
        break;
      case "coin":
        [0, 0.07, 0.15].forEach((d, i) => {
          this.voice("triangle", NOTE(95 + i * 2), t + d, 0.4, 0.05, s, { attack: 0.001, release: 0.38 });
          this.voice("sine", NOTE(100 + i), t + d + 0.01, 0.3, 0.03, s, { attack: 0.001, release: 0.28 });
        });
        break;
      case "star":
        [86, 93, 98].forEach((n, i) => this.voice("sine", NOTE(n), t + i * 0.09, 1.6, 0.04, s, { attack: 0.003, release: 1.55 }));
        break;
      default:
        break;
    }
  }

  boom(t, gain) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 1.4);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 1.9);
  }

  // A gust of the desert wind: the wind swells and sweeps from the right ear to the left, the way the sand blows.
  gust(strength = 1) {
    if (!this.ctx || !this.gustGain) return;
    const t = this.ctx.currentTime;
    const g = this.gustGain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 + Math.min(2, strength) * 0.9, t, 0.4);
    g.setTargetAtTime(1, t + 1.3, 0.9);
    if (this.windPan) {
      const p = this.windPan.pan;
      p.cancelScheduledValues(t);
      p.setValueAtTime(p.value, t);
      p.setTargetAtTime(0.35, t, 0.2);
      p.setTargetAtTime(-0.35, t + 0.7, 0.6);
      p.setTargetAtTime(0, t + 2.2, 1.2);
    }
  }

  // A dramatic silence: the music and the wind fall away for a moment, then return slowly.
  hush(seconds = 1) {
    if (!this.ctx) return;
    const g = this.hushGain;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, 0.25);
    g.gain.setTargetAtTime(1, t + seconds, 1.2);
  }

  // Lowers the background music under narration (or almost silences it for a song clip):
  // down quickly before the voice starts, back up slowly after it ends.
  duckMusic(on, level = 0.25) {
    if (!this.ctx) return;
    const g = this.duck.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(on ? level : 1, this.ctx.currentTime, on ? 0.25 : 0.9);
  }
}

export const sound = new SoundEngine();

// ---- narrator ------------------------------------------------------------
// Every line is pre-recorded with a natural Hebrew voice (npm run narration → public/narration/*.mp3).
// The browser's own speech voice is used only for a line that has no recording.

// text key → file name (public/narration/<name>.mp3)
const RECORDED = new Map(Object.entries(Array.isArray(recorded) ? Object.fromEntries(recorded.map((k) => [k, k])) : recorded));
const NARRATION_BASE = `${import.meta.env.BASE_URL}narration/`;

let cachedVoice = null;
function pickVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices().filter((v) => /^he|^iw/i.test(v.lang));
  if (!voices.length) return null;
  const natural = (v) => /natural|online|neural/i.test(v.name);
  cachedVoice = voices.find((v) => natural(v) && /hila/i.test(v.name)) || voices.find(natural) || voices.find((v) => /hila/i.test(v.name)) || voices.find((v) => /avri|asaf/i.test(v.name)) || voices[0];
  return cachedVoice;
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

export function narratorAvailable() {
  return RECORDED.size > 0 || Boolean(cachedVoice || pickVoice());
}

let speakToken = 0;
let player = null;

// ---- captions ------------------------------------------------------------
// The line being narrated, split into sentences, and the sentence being spoken now.
const captionListeners = new Set();
let caption = null;
export function subscribeCaption(fn) { captionListeners.add(fn); fn(caption); return () => captionListeners.delete(fn); }
function setCaption(next) { caption = next; captionListeners.forEach((fn) => fn(caption)); }
const splitSentences = (text) => text.split(/(?<=[.!?…:])\s+/).map((p) => p.trim()).filter(Boolean);
// Which sentence is spoken at a fraction (0..1) of the recording, by the length of each sentence.
function sentenceAt(parts, fraction) {
  const total = parts.reduce((n, p) => n + p.length, 0) || 1;
  let acc = 0;
  for (let i = 0; i < parts.length; i += 1) { acc += parts[i].length; if (fraction * total < acc) return i; }
  return parts.length - 1;
}

export function stopNarration() {
  speakToken += 1;
  if (caption) setCaption(null);
  if (player) { player.onended = null; player.onerror = null; player.pause(); player = null; }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  sound.duckMusic(false);
}

// Plays the recording of a line, fading the music under it. Resolves true when it finished, false if stopped.
function playRecording(key, token) {
  return new Promise((resolve) => {
    const audio = new Audio(`${NARRATION_BASE}${RECORDED.get(key)}.mp3`);
    player = audio;
    audio.volume = sound.prefs.volume ?? 0.85;
    let settled = false;
    let lastTime = -1;
    let stalledFor = 0;
    // Never wait forever: a file that does not start, or stops moving, ends the line (the game goes on).
    const watchdog = window.setInterval(() => {
      if (token !== speakToken) { end(false); return; }
      if (audio.currentTime !== lastTime) { lastTime = audio.currentTime; stalledFor = 0; return; }
      stalledFor += 1;
      if (stalledFor >= 8) { audio.pause(); end(audio.currentTime > 0 ? true : null); }
    }, 1000);
    const end = (ok) => {
      if (settled) return;
      settled = true;
      window.clearInterval(watchdog);
      if (player === audio) player = null;
      if (token === speakToken) sound.duckMusic(false);
      resolve(ok);
    };
    audio.onended = () => end(token === speakToken);
    audio.onerror = () => end(null);
    audio.ontimeupdate = () => {
      if (token !== speakToken || !caption || !audio.duration) return;
      const index = sentenceAt(caption.parts, audio.currentTime / audio.duration);
      if (index !== caption.index) setCaption({ ...caption, index });
    };
    sound.duckMusic(true);
    audio.play().catch(() => end(null));
  });
}

// Fallback: the browser voice, sentence by sentence (avoids long-utterance cut-offs).
function speakWithBrowser(text, token) {
  const voice = cachedVoice || pickVoice();
  if (!voice) return Promise.resolve(false);
  const parts = text.split(/(?<=[.!?…—])\s+/).filter(Boolean);
  sound.duckMusic(true);
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (token !== speakToken) { resolve(false); return; }
      if (i >= parts.length) { sound.duckMusic(false); resolve(true); return; }
      const u = new SpeechSynthesisUtterance(parts[i]);
      if (caption) setCaption({ ...caption, index: sentenceAt(caption.parts, (parts.slice(0, i).join(" ").length + 1) / Math.max(1, text.length)) });
      i += 1;
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.92;
      u.volume = sound.prefs.volume ?? 0.85;
      u.pitch = 1;
      let done = false;
      const finish = () => { if (!done) { done = true; window.setTimeout(next, 320); } };
      u.onend = finish;
      u.onerror = finish;
      window.setTimeout(finish, 1500 + parts[i - 1].length * 130);
      window.speechSynthesis.speak(u);
    };
    next();
  });
}

export async function narrate(text) {
  stopNarration();
  if (!text || !sound.prefs.voice) return false;
  const token = speakToken;
  const clean = cleanNarration(text);
  const key = narrationKey(clean);
  setCaption({ text: clean, parts: splitSentences(clean), index: 0 });
  const done = (ok) => { if (token === speakToken) setCaption(null); return ok; };
  if (RECORDED.has(key)) {
    const ok = await playRecording(key, token);
    if (ok !== null) return done(ok);
    if (token !== speakToken) return false;
  }
  return done(await speakWithBrowser(clean, token));
}
