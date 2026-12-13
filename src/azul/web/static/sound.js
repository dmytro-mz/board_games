// Sound effects, all synthesised with WebAudio (no audio files): clicking ceramic tiles and a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("azul.muted") === "1";
let volume = Number(localStorage.getItem("azul.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("azul.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("azul.volume", String(volume));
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
  if (ctx.state === "suspended") ctx.resume();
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
const bell = (freq, at = 0, gain = 0.045) => {
  tone(freq, 0.7, { type: "sine", gain, at, attack: 0.006 });
  tone(freq * 2.01, 0.4, { type: "sine", gain: gain * 0.35, at, attack: 0.006 });
};

// a ceramic tile: a short bright click with a hollow knock underneath
const clack = (at = 0, freq = 2600, gain = 0.05) => {
  noise(0.025, { gain, freq, q: 4, at });
  tone(freq / 6, 0.07, { type: "triangle", gain: gain * 0.9, at, slide: 0.7 });
};

export const sfx = {
  select: () => tick(0, 3600, 0.03),
  deselect: () => tick(0, 2400, 0.025),
  // tiles picked up from a factory or the centre: a little cascade of clacks
  take: (n = 2) => {
    for (let i = 0; i < Math.min(4, n); i++) clack(i * 0.05, 2300 + Math.random() * 700, 0.05);
    swish(0, 0.12, 0.02, 1800);
  },
  // tiles set down on a pattern line
  place: () => {
    clack(0, 2000, 0.05);
    knock(0.03, 240, 0.05);
  },
  // a tile pressed into the wall: a ceramic knock, higher for more points
  lay: (points = 1) => {
    const f = 280 + Math.min(10, points) * 22;
    knock(0, f, 0.09);
    tone(f * 3.2, 0.12, { type: "sine", gain: 0.03, at: 0.02 });
    if (points >= 5) bell(1040 + points * 14, 0.08, 0.03);
  },
  floor: () => {
    knock(0, 150, 0.07);
    knock(0.06, 120, 0.05);
  },
  refill: () => {
    for (let i = 0; i < 6; i++) clack(i * 0.07, 1800 + Math.random() * 900, 0.03);
    swish(0, 0.5, 0.025, 1200);
  },
  bonus: () => {
    bell(784, 0, 0.045);
    bell(1047, 0.1, 0.045);
    bell(1319, 0.2, 0.045);
  },
  turn: () => {
    bell(880, 0, 0.04);
    bell(1175, 0.14, 0.04);
  },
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
