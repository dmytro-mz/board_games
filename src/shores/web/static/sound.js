// Sound effects, all synthesised with WebAudio (no audio files).

let ctx = null;
let out = null;
let muted = localStorage.getItem("shores.muted") === "1";
let volume = Number(localStorage.getItem("shores.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("shores.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("shores.volume", String(volume));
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

const ready = () => !muted && volume > 0 && ctx && ctx.state === "running";

function tone(freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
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

// Stone on stone: a short bright click plus a low knock.
const clack = (at = 0, freq = 3200, gain = 0.08) => {
  noise(0.035, { gain, freq, q: 3, at });
  tone(freq / 4, 0.05, { type: "triangle", gain: gain * 0.5, at, slide: 0.8 });
};

const roll = (at = 0, dur = 0.28, gain = 0.035) => noise(dur, { gain, freq: 700, q: 0.6, at, type: "lowpass", slide: 0.6 });

const knock = (at = 0, freq = 180, gain = 0.09) => {
  tone(freq, 0.09, { type: "triangle", gain, at, slide: 0.6 });
  noise(0.04, { gain: gain * 0.7, freq: 900, q: 1.5, at, type: "lowpass" });
};
const flick = (at = 0, gain = 0.03) => noise(0.07, { gain, freq: 3800, q: 0.7, at, slide: 0.5 });

export const sfx = {
  select: () => clack(0, 4200, 0.035),
  deselect: () => clack(0, 2600, 0.03),
  // two wooden dice rattling in a cup, then landing
  dice: () => {
    for (let i = 0; i < 9; i++) clack(i * 0.045 + Math.random() * 0.02, 1800 + Math.random() * 1600, 0.04);
    knock(0.5, 240, 0.07);
    knock(0.58, 200, 0.06);
  },
  build: (piece = "settlement") => {
    if (piece === "road") {
      knock(0, 260, 0.06);
      clack(0.02, 2400, 0.03);
    } else {
      knock(0, piece === "city" ? 130 : 170, 0.1);
      knock(0.09, piece === "city" ? 110 : 150, 0.06);
      clack(0.03, 2000, 0.04);
    }
  },
  cards: (n = 1) => {
    for (let i = 0; i < Math.min(6, n); i++) flick(i * 0.07, 0.035);
  },
  coin: () => {
    tone(1568, 0.12, { type: "triangle", gain: 0.035 });
    tone(2093, 0.18, { type: "triangle", gain: 0.03, at: 0.07 });
  },
  robber: () => {
    tone(110, 0.5, { type: "sawtooth", gain: 0.025, slide: 0.7 });
    tone(165, 0.45, { type: "triangle", gain: 0.03, at: 0.05, slide: 0.65 });
    knock(0.42, 120, 0.09);
  },
  steal: () => {
    flick(0, 0.05);
    tone(700, 0.12, { type: "sine", gain: 0.03, at: 0.05, slide: 1.6 });
  },
  dev: () => [523, 659, 880].forEach((f, i) => tone(f, 0.16, { type: "triangle", gain: 0.04, at: i * 0.07 })),
  knight: () => {
    [392, 523, 659].forEach((f, i) => tone(f, 0.2, { type: "square", gain: 0.018, at: i * 0.09 }));
    knock(0.3, 140, 0.07);
  },
  badge: () => [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.2, { type: "triangle", gain: 0.045, at: i * 0.08 })),
  offer: () => [740, 988].forEach((f, i) => tone(f, 0.12, { type: "sine", gain: 0.04, at: i * 0.09 })),
  deal: () => {
    flick(0, 0.04);
    flick(0.08, 0.04);
    tone(988, 0.12, { type: "triangle", gain: 0.035, at: 0.12 });
  },
  shuffle: () => {
    for (let i = 0; i < 10; i++) clack(i * 0.045, 2600 + Math.random() * 1800, 0.03);
  },
  horn: () => {
    tone(220, 0.9, { type: "sawtooth", gain: 0.02 });
    tone(330, 0.8, { type: "triangle", gain: 0.03, at: 0.05 });
    tone(440, 0.6, { type: "sine", gain: 0.02, at: 0.1 });
  },
  turn: () => [587, 784].forEach((f, i) => tone(f, 0.18, { type: "triangle", gain: 0.05, at: i * 0.12 })),
  fanfare: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.26, { type: "triangle", gain: 0.06, at: i * 0.12 })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.32, { type: "triangle", gain: 0.05, at: i * 0.18 })),
  tick: () => tone(1250, 0.03, { type: "square", gain: 0.018 }),
  error: () => tone(170, 0.16, { type: "sawtooth", gain: 0.03 }),
  chat: () => tone(880, 0.07, { gain: 0.03 }),
};
