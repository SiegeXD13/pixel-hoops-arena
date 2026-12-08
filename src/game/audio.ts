// Tiny synthesized sound effects (no audio files).
let ac: AudioContext | null = null;

export function initAudio() {
  try {
    ac ??= new AudioContext();
    void ac.resume();
  } catch {
    ac = null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.06, slide = 0, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur);
}

function noise(dur: number, vol: number, freq: number, type: BiquadFilterType = "highpass") {
  if (!ac) return;
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(ac.destination);
  src.start();
}

export const sfx = {
  bounce: () => tone(150, 0.07, "sine", 0.14, -70),
  swish: () => noise(0.28, 0.14, 2800),
  rim: () => tone(310, 0.09, "triangle", 0.12, -40),
  pass: () => tone(440, 0.04, "square", 0.03, 120),
  shot: () => tone(520, 0.06, "square", 0.03, 200),
  steal: () => tone(700, 0.07, "square", 0.05, 400),
  block: () => noise(0.12, 0.2, 500, "lowpass"),
  score: () => {
    tone(523, 0.09, "square", 0.05);
    tone(784, 0.16, "square", 0.05, 0, 0.09);
  },
  thunder: () => {
    noise(0.7, 0.3, 900, "lowpass");
    tone(70, 0.5, "sawtooth", 0.12, -40);
  },
  buzzer: () => tone(116, 0.8, "sawtooth", 0.09),
};
