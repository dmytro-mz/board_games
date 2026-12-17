// Sound effects, all synthesised with WebAudio (no audio files): soft plastic clicks and a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("blokus.muted") === "1";
let volume = Number(localStorage.getItem("blokus.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("blokus.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("blokus.volume", String(volume));
  if (out) out.gain.setTargetAtTime(volume * BOOST, ctx.currentTime, 0.02);
}

// Browsers only start audio after a user gesture.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    out = ctx.createGain();
    out.gain.value = volume * BOOST;
    out.connect(limiter).connect(ctx.destination);
  }
  if (ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {});
}

// Any click, touch or key anywhere on the page unlocks (and, after the browser paused it, wakes) the audio.
for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ctx && ctx.state !== "running") unlockAudio();
});

// Plays `fn` once the audio is running, even if the browser had paused it (a sound must not be lost silently).
function whenRunning(fn) {
  if (!ctx) return;
  if (ctx.state === "running") return fn();
  if (ctx.state === "closed") return;
  ctx.resume().then(() => ctx && ctx.state === "running" && fn(), () => {});
}

// Closing the page frees the audio graph.
window.addEventListener("pagehide", () => {
  if (ctx && ctx.state !== "closed") ctx.close();
  ctx = null;
  out = null;
});

const ready = () => !muted && volume > 0 && ctx && ctx.state === "running";

function tone(freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0, attack = 0.012 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, { gain = 0.06, at = 0, freq = 2500, q = 0.9, slide = 0, type = "bandpass" } = {}) {
  if (!ready()) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (slide) filter.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  filter.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(out);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const tick = (at = 0, freq = 3000, gain = 0.04) => {
  noise(0.03, { gain, freq, q: 3, at });
  tone(freq / 5, 0.05, { type: "triangle", gain: gain * 0.5, at, slide: 0.8 });
};
const knock = (at = 0, freq = 190, gain = 0.09) => {
  tone(freq, 0.1, { type: "triangle", gain, at, slide: 0.6 });
  noise(0.045, { gain: gain * 0.7, freq: 900, q: 1.4, at, type: "lowpass" });
};
const swish = (at = 0, dur = 0.22, gain = 0.035, freq = 1800) => noise(dur, { gain, freq, q: 0.7, at, slide: 2.2 });
const bell = (freq, at = 0, gain = 0.045, ring = 0.7) => {
  tone(freq, ring, { type: "sine", gain, at, attack: 0.006 });
  tone(freq * 2.01, ring * 0.57, { type: "sine", gain: gain * 0.35, at, attack: 0.006 });
};

export const sfx = {
  select: () => tick(0, 3600, 0.03),
  deselect: () => tick(0, 2400, 0.025),
  turnPiece: () => tick(0, 3000 + Math.random() * 400, 0.025),
  // a piece clicks down on the board: a plastic knock and a short rising tone
  place: () => {
    knock(0, 230, 0.09);
    knock(0.045, 310, 0.05);
    tone(640, 0.09, { type: "sine", gain: 0.03, slide: 1.4, at: 0.03 });
    swish(0.01, 0.08, 0.014, 2400);
  },
  undo: () => {
    swish(0, 0.14, 0.025, 2400);
    tick(0.08, 2600, 0.025);
  },
  pass: () => {
    tone(330, 0.22, { type: "triangle", gain: 0.04, slide: 0.7 });
    tone(247, 0.3, { type: "triangle", gain: 0.035, slide: 0.8, at: 0.14 });
  },
  // your turn: two soft rising notes, about a third of a second in all
  turn: () =>
    whenRunning(() => {
      bell(784, 0, 0.05, 0.28);
      bell(1175, 0.11, 0.05, 0.34);
    }),
  chat: () => tone(1400, 0.08, { type: "triangle", gain: 0.03 }),
  error: () => tone(160, 0.2, { type: "sawtooth", gain: 0.04, slide: 0.7 }),
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.13, 0.05));
    knock(0, 150, 0.05);
  },
  end: () => {
    [392, 523, 659].forEach((f, i) => bell(f, i * 0.16, 0.04));
  },
};
