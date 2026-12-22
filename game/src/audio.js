// DRIFTBANK GP — synthesized WebAudio: engine hum, item jingles, drift
// squeal, countdown beeps and a little four-bar menu/race music loop.
// No audio files, no network. M toggles mute.

let ctx = null, master = null, engineOsc = null, engineGain = null;
let muted = false, musicTimer = null, bar = 0;

export function audioInit() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth";
    const filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 900;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  } catch (e) { ctx = null; }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

export function engine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(60 + speedRatio * 220, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.03 : 0, t, 0.1);
}

function tone(freq, dur, type = "square", vol = 0.12, when = 0, slide = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sfx = {
  beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, "square", 0.14); },
  pickup() { tone(660, 0.09, "square", 0.1); tone(990, 0.12, "square", 0.1, 0.07); },
  useItem() { tone(520, 0.16, "triangle", 0.14, 0, 500); },
  boost() { tone(220, 0.45, "sawtooth", 0.1, 0, 700); },
  driftBank() { tone(740, 0.1, "square", 0.09); tone(1108, 0.16, "square", 0.09, 0.08); },
  hit() { tone(160, 0.3, "sawtooth", 0.16, 0, -100); },
  spin() { tone(600, 0.5, "triangle", 0.13, 0, -480); },
  lap() { tone(784, 0.12, "square", 0.11); tone(1046, 0.2, "square", 0.11, 0.1); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, "square", 0.12, i * 0.14)); },
  click() { tone(880, 0.05, "square", 0.06); },
  storm() { tone(196, 0.6, "triangle", 0.16, 0, -60); tone(147, 0.6, "triangle", 0.12, 0.12, -40); },
};

// Cheerful I–V–vi–IV loop in C, bass + arp, quiet under the engine.
const CHORDS = [[262, 330, 392], [196, 247, 294], [220, 262, 330], [175, 220, 262]];
export function musicStart() {
  if (!ctx || musicTimer) return;
  const step = () => {
    const chord = CHORDS[bar % 4];
    tone(chord[0] / 2, 0.42, "triangle", 0.07);
    chord.forEach((f, i) => tone(f * 2, 0.16, "square", 0.028, i * 0.14));
    tone(chord[1] * 2, 0.16, "square", 0.028, 0.42);
    bar++;
  };
  step();
  musicTimer = setInterval(step, 560);
}
export function musicStop() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
