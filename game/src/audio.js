// Sunroot Garden's sounds: small WebAudio syntheses, all of them made in code at the
// moment they play — a seed's pop, the splash of the watering can, the snap of a harvest,
// coins at the market. No audio files, nothing loaded, and nothing sounds until the
// player's first click or keypress has unlocked the browser's audio.

let context = null;

function audioContext() {
  if (context === null) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

/** One soft sine note that swells and fades. */
function note(frequency, at, duration, gainPeak, type = 'sine') {
  const ctx = audioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/** A short burst of filtered noise: splashing water, rustling leaves. */
function noiseBurst(at, duration, fromHz, toHz, gainPeak) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + at;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(fromHz, start);
  filter.frequency.exponentialRampToValueAtTime(toHz, start + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sounds = {
  plant() { note(340, 0, 0.12, 0.16, 'triangle'); note(520, 0.05, 0.1, 0.1, 'triangle'); },
  water() { noiseBurst(0, 0.45, 2400, 700, 0.22); note(190, 0.02, 0.2, 0.05); },
  harvest() { noiseBurst(0, 0.12, 3200, 1800, 0.14); note(660, 0.03, 0.14, 0.14, 'triangle'); note(880, 0.09, 0.16, 0.12, 'triangle'); },
  clear() { noiseBurst(0, 0.16, 500, 240, 0.18); },
  buy() { note(740, 0, 0.09, 0.12, 'square'); note(988, 0.07, 0.12, 0.1, 'square'); },
  sell() { note(880, 0, 0.09, 0.12, 'square'); note(1175, 0.07, 0.1, 0.12, 'square'); note(1568, 0.14, 0.18, 0.1, 'square'); },
  grow() { note(523, 0, 0.16, 0.08, 'sine'); note(784, 0.1, 0.2, 0.07, 'sine'); },
  wither() { note(220, 0, 0.3, 0.1, 'sawtooth'); },
  denied() { note(150, 0, 0.12, 0.12, 'square'); },
  day() { note(392, 0, 0.18, 0.09); note(587, 0.12, 0.24, 0.08); },
  win() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.3, 0.12, 'triangle')); },
};
