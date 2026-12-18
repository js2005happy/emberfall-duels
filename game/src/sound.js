// sound.js — tiny WebAudio synth: card snaps, hits, heals, the win flourish.
// No audio files; every sound is a few oscillators shaped by an envelope.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  pick()   { tone(660, 0.07, "triangle", 0.06); },
  play()   { noise(0.12, 0.1); tone(220, 0.16, "triangle", 0.1, 330); },
  summon() { tone(196, 0.22, "sawtooth", 0.05, 392); noise(0.18, 0.05); },
  attack() { noise(0.16, 0.12); tone(140, 0.18, "square", 0.07, 70); },
  hurt()   { tone(110, 0.2, "sawtooth", 0.09, 55); },
  heal()   { tone(523, 0.18, "sine", 0.08); tone(784, 0.24, "sine", 0.08, null, 0.09); },
  draw()   { noise(0.07, 0.05); tone(880, 0.06, "triangle", 0.04); },
  death()  { tone(320, 0.35, "triangle", 0.09, 60); noise(0.25, 0.06); },
  turn()   { tone(392, 0.12, "triangle", 0.07); tone(587, 0.16, "triangle", 0.07, null, 0.1); },
  win()    { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, "triangle", 0.11, null, i * 0.14)); },
  loss()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "sine", 0.1, null, i * 0.17)); },
};
