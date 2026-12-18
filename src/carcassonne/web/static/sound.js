// Sound effects, all synthesised with WebAudio (no audio files): soft woods, wooden followers, a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("carcassonne.muted") === "1";
let volume = Number(localStorage.getItem("carcassonne.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("carcassonne.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("carcassonne.volume", String(volume));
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

export const sfx = {
  select: () => tick(0, 3600, 0.03),
  deselect: () => tick(0, 2400, 0.025),
  rotate: () => {
    tick(0, 2800, 0.03);
    swish(0.01, 0.1, 0.012, 2600);
  },
  pick: () => {
    swish(0, 0.18, 0.04, 1500);
    tick(0.1, 3200, 0.035);
  },
  tile: () => {
    knock(0, 170, 0.1);
    knock(0.07, 140, 0.05);
    swish(0.02, 0.12, 0.02, 1200);
  },
  token: () => {
    tone(520, 0.12, { type: "sine", gain: 0.07, slide: 1.9 });
    tick(0.02, 3800, 0.035);
  },
  meeple: () => {
    knock(0, 330, 0.07);
    tone(740, 0.08, { type: "triangle", gain: 0.04, slide: 1.3, at: 0.03 });
  },
  score: (n = 1) => {
    const steps = n >= 10 ? 4 : n >= 5 ? 3 : 2;
    for (let i = 0; i < steps; i++) bell(880 * 1.2 ** i * (i === steps - 1 ? 1.25 : 1), i * 0.09, 0.04);
  },
  keystone: () => {
    bell(1175, 0.05, 0.04);
    bell(1568, 0.16, 0.035);
  },
  nature: () => {
    bell(988, 0, 0.04);
    bell(1319, 0.12, 0.04);
    bell(1760, 0.26, 0.035);
  },
  spend: () => {
    bell(1319, 0, 0.035);
    bell(988, 0.1, 0.03);
  },
  refill: () => {
    swish(0, 0.16, 0.03, 1300);
    knock(0.12, 210, 0.04);
  },
  wipe: () => {
    for (let i = 0; i < 7; i++) tick(i * 0.05, 1800 + Math.random() * 2200, 0.035);
    swish(0.05, 0.3, 0.04, 900);
  },
  discard: () => {
    swish(0, 0.2, 0.03, 1100);
    tone(260, 0.2, { type: "triangle", gain: 0.03, slide: 0.6, at: 0.05 });
  },
  turn: () => {
    bell(880, 0, 0.04);
    bell(1175, 0.14, 0.04);
  },
  deal: () => {
    for (let i = 0; i < 4; i++) {
      swish(i * 0.12, 0.14, 0.03, 1500);
      knock(i * 0.12 + 0.08, 200, 0.04);
    }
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
