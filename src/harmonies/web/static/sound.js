// Sound effects, all synthesised with WebAudio (no audio files): soft woods, clay, a little bell.

let ctx = null;
let out = null;
let muted = localStorage.getItem("harmonies.muted") === "1";
let volume = Number(localStorage.getItem("harmonies.volume") ?? 0.8);
let noiseBuffer = null;
const BOOST = 5;

export const isMuted = () => muted;
export const getVolume = () => volume;

export function setMuted(value) {
  muted = value;
  localStorage.setItem("harmonies.muted", value ? "1" : "0");
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  localStorage.setItem("harmonies.volume", String(volume));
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
  // three tokens leave a pile of the central board
  take: () => {
    for (let i = 0; i < 3; i++) {
      swish(i * 0.07, 0.12, 0.025, 1500 + i * 250);
      knock(i * 0.07 + 0.05, 230 - i * 20, 0.05);
    }
  },
  // a token lands on the board; higher stacks sound a little higher
  place: (level = 0) => {
    knock(0, 200 + level * 35, 0.09);
    tone(520 + level * 70, 0.1, { type: "sine", gain: 0.035, slide: 1.5, at: 0.02 });
    swish(0.01, 0.09, 0.015, 2200);
  },
  undo: () => {
    swish(0, 0.14, 0.025, 2400);
    tick(0.08, 2600, 0.025);
  },
  card: () => {
    swish(0, 0.2, 0.035, 1700);
    tick(0.12, 3000, 0.03);
  },
  // an animal settles: a soft thud and two bell notes
  cube: () => {
    knock(0, 150, 0.08);
    bell(784, 0.06, 0.04);
    bell(1047, 0.17, 0.035);
  },
  complete: () => {
    [659, 784, 988, 1319].forEach((f, i) => bell(f, i * 0.09, 0.04));
    swish(0.05, 0.3, 0.025, 2600);
  },
  spirit: () => {
    [523, 784, 1047].forEach((f, i) => bell(f, i * 0.12, 0.035));
  },
  refill: () => {
    for (let i = 0; i < 3; i++) knock(i * 0.08, 210 + i * 25, 0.035);
    swish(0, 0.2, 0.025, 1300);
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
    for (let i = 0; i < 5; i++) {
      swish(i * 0.1, 0.13, 0.028, 1500);
      knock(i * 0.1 + 0.07, 210, 0.04);
    }
  },
  chat: () => tone(1400, 0.08, { type: "triangle", gain: 0.03 }),
  error: () => tone(160, 0.2, { type: "sawtooth", gain: 0.04, slide: 0.7 }),
  final: () => {
    bell(523, 0, 0.04);
    bell(392, 0.18, 0.04);
  },
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.13, 0.05));
    knock(0, 150, 0.05);
  },
  end: () => {
    [392, 523, 659].forEach((f, i) => bell(f, i * 0.16, 0.04));
  },
};
