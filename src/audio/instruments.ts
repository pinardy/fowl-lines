import type { Hit } from "./arrange";
import { arrange, lengthOf } from "./arrange";
import type { Tune } from "./tunes";

// The band. Plucked strings, the music box and the drums are worked out sample by sample, once,
// and kept; the bowed and blown ones are oscillators with a wave of their own.

/** The frequency of a MIDI note. */
const hertz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Repeatable noise, from -1 to 1. */
function noiseFrom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}

interface Pluck {
  secs: number;
  /** Seconds it takes to die away. */
  ring: number;
  /** How quickly the overtones fall off, and how much the string softens as it rings. */
  tilt: number;
  damp: number;
}

const PLUCKS: Record<string, Pluck> = {
  banjo: { secs: 0.5, ring: 0.7, tilt: 1.15, damp: 0.3 },
  guitar: { secs: 0.9, ring: 1.6, tilt: 1.5, damp: 0.4 },
  bass: { secs: 0.6, ring: 1.1, tilt: 1.5, damp: 0.5 },
  chick: { secs: 0.2, ring: 0.3, tilt: 1.3, damp: 0.4 },
  strum: { secs: 0.8, ring: 1.4, tilt: 1.55, damp: 0.45 },
};

/** Adds one plucked string to a buffer: a loop of samples that softens a little each time round. */
function pluck(out: Float32Array, rate: number, hz: number, p: Pluck, from: number = 0) {
  const size = Math.floor(rate / hz - p.damp);
  const loop = new Float32Array(size);
  const overtones = Math.min(24, Math.floor(7000 / hz));
  for (let k = 1; k <= overtones; k++) {
    const amp = Math.sin(Math.PI * k * 0.21) / Math.pow(k, p.tilt);
    for (let i = 0; i < size; i++) loop[i] += amp * Math.sin((2 * Math.PI * k * i) / size);
  }
  const keep = Math.pow(10, -3 / (hz * p.ring));
  let at = 0;
  let last = loop[size - 1];
  const next = () => {
    const now = loop[at];
    loop[at] = keep * ((1 - p.damp) * now + p.damp * last);
    last = now;
    at = at + 1 === size ? 0 : at + 1;
    return now;
  };
  const pace = (hz * (size + p.damp)) / rate;
  let part = 0;
  let a = next();
  let b = next();
  for (let i = from; i < out.length; i++) {
    out[i] += a + (b - a) * part;
    part += pace;
    if (part >= 1) {
      part -= 1;
      a = b;
      b = next();
    }
  }
}

interface Drum {
  secs: number;
  /** A sample at `t` seconds. `noise` is a fresh random number, and `mem` is kept from sample to sample. */
  make(t: number, noise: number, mem: number[]): number;
}

const DRUMS: Record<string, Drum> = {
  kick: { secs: 0.2, make: (t) => Math.sin(2 * Math.PI * (52 * t + 2.6 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 17) },
  snare: {
    secs: 0.16,
    make: (t, noise, mem) => (band(noise, mem, 0.42, 0.12) * 1.1 + Math.sin(2 * Math.PI * 190 * t) * 0.35 * Math.exp(-t * 30)) * Math.exp(-t * 26),
  },
  brush: { secs: 0.24, make: (t, noise, mem) => band(noise, mem, 0.36, 0.1) * Math.min(1, t * 60) * Math.exp(-t * 17) },
  hat: { secs: 0.05, make: (t, noise, mem) => band(noise, mem, 0.9, 0.6) * Math.exp(-t * 95) },
  shaker: { secs: 0.09, make: (t, noise, mem) => band(noise, mem, 0.75, 0.45) * Math.min(1, t * 90) * Math.exp(-t * 48) },
  block: { secs: 0.09, make: (t) => (Math.sin(2 * Math.PI * 740 * t) + 0.4 * Math.sin(2 * Math.PI * 1870 * t) * Math.exp(-t * 60)) * Math.exp(-t * 52) },
  bok: {
    secs: 0.11,
    make: (t, _noise, mem) => {
      const hz = 430 + 330 * Math.sin(Math.PI * Math.min(1, t / 0.085));
      mem[0] = (mem[0] ?? 0) + hz * mem[9];
      const turn = 2 * Math.PI * mem[0];
      return (Math.sin(turn) * 0.6 + Math.sin(2 * turn) * 0.45 + Math.sin(3 * turn) * 0.22) * Math.min(1, t * 200) * Math.exp(-t * 32);
    },
  },
};

/** Noise with the top and the bottom taken off it. */
function band(noise: number, mem: number[], high: number, low: number): number {
  mem[1] = (mem[1] ?? 0) + high * (noise - (mem[1] ?? 0));
  mem[2] = (mem[2] ?? 0) + low * (mem[1] - (mem[2] ?? 0));
  return mem[1] - mem[2];
}

interface Sample {
  buffer: AudioBuffer;
  /** The pitch it was made at. */
  hz: number;
}

let samples = new Map<string, Sample>();
let sampleRate = 0;
/** Counts everything worked out so far, so that `warm` can stop after one. */
let made = 0;

/** The sample to play a hit from. Pitched ones are made every third note, and sped up or slowed down for those between. */
function sampleFor(c: AudioContext, hit: Hit): Sample {
  if (sampleRate !== c.sampleRate) {
    samples = new Map();
    sampleRate = c.sampleRate;
  }
  const near = Math.round(hit.midi / 3) * 3;
  const pitched = !(hit.voice in DRUMS);
  const key = `${hit.voice}:${hit.notes ? hit.notes.join() : pitched ? near : ""}`;
  const had = samples.get(key);
  if (had) return had;
  made++;
  const rate = c.sampleRate;
  let hz = hertz(60);
  let secs: number;
  let data: Float32Array;
  if (hit.voice in DRUMS) {
    const drum = DRUMS[hit.voice];
    secs = drum.secs;
    data = new Float32Array(Math.ceil(secs * rate));
    const noise = noiseFrom(7);
    const mem: number[] = [];
    mem[9] = 1 / rate;
    for (let i = 0; i < data.length; i++) data[i] = drum.make(i / rate, noise(), mem);
  } else if (hit.voice === "box") {
    hz = hertz(near);
    secs = 1.1;
    data = new Float32Array(Math.ceil(secs * rate));
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const turn = 2 * Math.PI * hz * t;
      data[i] =
        Math.min(1, t * 500) *
        (Math.sin(turn) * Math.exp(-t * 4.5) + 0.3 * Math.sin(2 * turn) * Math.exp(-t * 6) + 0.16 * Math.sin(5.4 * turn) * Math.exp(-t * 22));
    }
  } else {
    const p = PLUCKS[hit.voice];
    secs = p.secs;
    data = new Float32Array(Math.ceil(secs * rate));
    if (hit.notes) {
      hit.notes.forEach((midi, i) => pluck(data, rate, hertz(midi), p, Math.floor(i * 0.009 * rate)));
      hz = hertz(hit.midi);
    } else {
      hz = hertz(near);
      pluck(data, rate, hz, p);
    }
  }
  let peak = 0;
  for (const x of data) peak = Math.max(peak, Math.abs(x));
  const fade = Math.floor(rate * 0.02);
  for (let i = 0; i < data.length; i++) data[i] *= Math.min(1, (data.length - 1 - i) / fade, (i + 1) / 40) / peak;
  const buffer = c.createBuffer(1, data.length, rate);
  buffer.getChannelData(0).set(data);
  const sample = { buffer, hz };
  samples.set(key, sample);
  return sample;
}

interface Bow {
  overtones: number[];
  /** Seconds to come up, and how much of that it holds. */
  attack: number;
  settle: number;
}

const BOWED: Record<string, Bow> = {
  fiddle: { overtones: [1, 0.62, 0.42, 0.3, 0.16, 0.1, 0.07, 0.04], attack: 0.035, settle: 0.75 },
  clarinet: { overtones: [1, 0.06, 0.42, 0.05, 0.2, 0.04, 0.08, 0.02], attack: 0.025, settle: 0.7 },
  flute: { overtones: [1, 0.24, 0.09, 0.03], attack: 0.045, settle: 0.8 },
  accordion: { overtones: [1, 0.55, 0.22, 0.32, 0.1, 0.12, 0.04, 0.07], attack: 0.03, settle: 0.85 },
};

/** How loud each one is, and where it stands. */
const PLACES: Record<Hit["voice"], [level: number, side: "left" | "middle" | "right"]> = {
  fiddle: [0.31, "left"],
  clarinet: [0.29, "right"],
  flute: [0.3, "left"],
  accordion: [0.26, "right"],
  banjo: [0.62, "right"],
  guitar: [0.46, "left"],
  box: [0.36, "right"],
  bass: [0.42, "middle"],
  chick: [0.55, "left"],
  strum: [0.42, "left"],
  kick: [0.38, "middle"],
  snare: [0.5, "middle"],
  brush: [0.42, "middle"],
  hat: [0.25, "right"],
  shaker: [0.3, "right"],
  block: [0.28, "right"],
  bok: [0.22, "right"],
};

let waves = new Map<string, PeriodicWave>();
let wavesFor: AudioContext | null = null;

function waveFor(c: AudioContext, voice: string): PeriodicWave {
  if (wavesFor !== c) {
    waves = new Map();
    wavesFor = c;
  }
  let wave = waves.get(voice);
  if (!wave) {
    made++;
    const parts = new Float32Array([0, ...BOWED[voice].overtones]);
    waves.set(voice, (wave = c.createPeriodicWave(new Float32Array(parts.length), parts)));
  }
  return wave;
}

/** A band on a stage: left, right and middle, with a short echo on the sides. One is made for each tune, and retired when the next starts. */
export class Deck {
  readonly out: GainNode;
  private c: AudioContext;
  private tune: Tune;
  private warmed: number;
  private live: Set<OscillatorNode | AudioBufferSourceNode>;
  private wobble: OscillatorNode;
  private sway: GainNode;
  private sides: Record<"left" | "middle" | "right", AudioNode>;
  private fixed: AudioNode[];

  constructor(c: AudioContext, to: AudioNode, tune: Tune) {
    this.c = c;
    this.tune = tune;
    this.warmed = 0;
    this.live = new Set();
    this.out = c.createGain();
    this.out.connect(to);
    const left = c.createStereoPanner();
    left.pan.value = -0.3;
    const right = c.createStereoPanner();
    right.pan.value = 0.3;
    const echo = c.createDelay(0.5);
    echo.delayTime.value = 0.13;
    const soft = c.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 1800;
    const back = c.createGain();
    back.gain.value = 0.2;
    left.connect(this.out);
    right.connect(this.out);
    left.connect(echo);
    right.connect(echo);
    echo.connect(soft).connect(back).connect(this.out);
    this.wobble = c.createOscillator();
    this.wobble.frequency.value = 5.3;
    this.sway = c.createGain();
    this.sway.gain.value = 11;
    this.wobble.connect(this.sway);
    this.wobble.start();
    this.sides = { left, right, middle: this.out };
    this.fixed = [left, right, echo, soft, back, this.sway, this.wobble, this.out];
  }
  // Works out a few steps' worth of instruments ahead of time, so that nothing has to be made on the beat.
  warm() {
    const before = made;
    const steps = lengthOf(this.tune) * 2;
    for (let i = 0; i < 32 && this.warmed < steps && made === before; i++) {
      const energy = this.warmed < steps / 2 ? 1 : 0;
      for (const hit of arrange(this.tune, this.warmed % (steps / 2), energy)) {
        if (hit.voice in BOWED) waveFor(this.c, hit.voice);
        else sampleFor(this.c, hit);
      }
      this.warmed++;
    }
  }
  // Plays one hit. `when` is the start of its eighth, and `step` how long an eighth is.
  play(hit: Hit, when: number, step: number, energy: number) {
    const c = this.c;
    const at = when + hit.at * step;
    const [level, side] = PLACES[hit.voice];
    const vel = hit.vel * level * this.tune.trim * (energy ? 1 : this.tune.calmTrim);
    const g = c.createGain();
    let src: OscillatorNode | AudioBufferSourceNode;
    if (hit.voice in BOWED) {
      const bow = BOWED[hit.voice];
      const osc = c.createOscillator();
      osc.setPeriodicWave(waveFor(c, hit.voice));
      const hz = hertz(hit.midi);
      osc.frequency.value = hz;
      if (hit.voice === "fiddle" && hit.len > 1) {
        osc.frequency.setValueAtTime(hz * 0.985, at);
        osc.frequency.linearRampToValueAtTime(hz, at + 0.05);
      }
      if (hit.len > 2) this.sway.connect(osc.detune);
      const end = at + Math.max(hit.len * step * 0.92 - 0.02, bow.attack + 0.03);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vel, at + bow.attack);
      g.gain.linearRampToValueAtTime(vel * bow.settle, end - 0.02);
      g.gain.linearRampToValueAtTime(0, end + 0.05);
      osc.start(at);
      osc.stop(end + 0.06);
      src = osc;
    } else {
      const sample = sampleFor(c, hit);
      const node = c.createBufferSource();
      node.buffer = sample.buffer;
      node.playbackRate.value = hertz(hit.midi) / sample.hz;
      g.gain.value = vel;
      node.start(at);
      const len = Math.max(hit.len * step, 0.14);
      if (!(hit.voice in DRUMS) && sample.buffer.duration / node.playbackRate.value > len + 0.05) {
        const fall = hit.voice === "box" ? 0.1 : 0.05;
        g.gain.setValueAtTime(vel, at);
        g.gain.setTargetAtTime(0, at + len, fall);
        node.stop(at + len + fall * 6);
      }
      src = node;
    }
    src.connect(g).connect(this.sides[side]);
    this.live.add(src);
    src.onended = () => {
      if (hit.len > 2 && src instanceof OscillatorNode) this.sway.disconnect(src.detune);
      src.disconnect();
      g.disconnect();
      this.live.delete(src);
    };
  }
  // Fades out and takes itself apart.
  retire(secs: number) {
    const now = this.c.currentTime;
    const gain = this.out.gain;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(0, now + secs);
    for (const src of this.live) src.stop(now + secs + 0.02);
    this.wobble.stop(now + secs + 0.02);
    this.wobble.onended = () => this.fixed.forEach((node) => node.disconnect());
  }
}
