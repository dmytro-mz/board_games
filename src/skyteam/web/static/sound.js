// Sound, synthesised with WebAudio (no audio files, so no requests and no licences): a cabin-style chime that tells
// you it is your turn to place a die. A rising four-note flourish of bell tones (each with its inharmonic overtones),
// a warm low layer and a little room reverb, about two seconds long; a limiter lets it be loud without clipping.

let ctx = null;
let chain = null; // the input node of the effects chain for `ctx`
let muted = false;
try { muted = localStorage.getItem("skyteam.muted") === "1"; } catch { /* private mode */ }

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  try { localStorage.setItem("skyteam.muted", value ? "1" : "0"); } catch { /* private mode */ }
}

// Browsers only start audio after a user gesture; any click or key on the page unlocks (and wakes) it.
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {});
}
for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ctx && ctx.state !== "running") unlockAudio();
});
// Closing the page frees the audio graph.
window.addEventListener("pagehide", () => {
  if (ctx && ctx.state !== "closed") ctx.close();
  ctx = null;
  chain = null;
});

/** dry + reverb -> limiter -> speakers. Returns the node to connect voices to. */
export function makeChain(c) {
  const input = c.createGain();
  const dry = c.createGain();
  dry.gain.value = 0.85;
  const wet = c.createGain();
  wet.gain.value = 0.4;
  const verb = c.createConvolver();
  const n = Math.floor(c.sampleRate * 1.6);
  const ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8);
  }
  verb.buffer = ir;
  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  input.connect(dry).connect(limiter);
  input.connect(verb).connect(wet).connect(limiter);
  limiter.connect(c.destination);
  return input;
}

// A struck bell: a fundamental plus inharmonic overtones that die away faster the higher they are.
const PARTIALS = [[1, 1, 1], [2.0, 0.5, 0.6], [2.76, 0.3, 0.42], [4.07, 0.16, 0.26], [5.4, 0.09, 0.18]]; // ratio, gain, decay

function tone(c, out, type, freq, at, gain, ring, attack = 0.006) {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + ring);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + ring + 0.05);
}

function bell(c, out, freq, at, gain, ring) {
  for (const [ratio, g, decay] of PARTIALS) tone(c, out, "sine", freq * ratio, at, gain * g, ring * decay);
  tone(c, out, "triangle", freq / 2, at, gain * 0.55, ring * 0.8, 0.012); // a warm body underneath
}

/** The chime itself: C5 E5 G5 and a long C6 with a shimmer above it. Exported so it can be rendered offline. */
export function chime(c, out) {
  bell(c, out, 523.25, 0, 0.2, 0.55);
  bell(c, out, 659.25, 0.15, 0.2, 0.55);
  bell(c, out, 783.99, 0.3, 0.22, 0.7);
  bell(c, out, 1046.5, 0.46, 0.3, 1.7);
  tone(c, out, "sine", 2093, 0.46, 0.06, 1.3, 0.01);
}

export const sfx = {
  turn() {
    if (muted || !ctx || ctx.state === "closed") return;
    const play = () => {
      chain ||= makeChain(ctx);
      chime(ctx, chain);
    };
    if (ctx.state === "running") play();
    else ctx.resume().then(() => ctx && ctx.state === "running" && play(), () => {});
  },
};
