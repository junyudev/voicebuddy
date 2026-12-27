// Every sound on the page except the voices (public/voice) and the finger
// snaps (public/snaps.js) is synthesized here. Nothing plays before a gesture.
import { store } from "./dom.ts";

export interface Line { id: string; src: string; dur: number; words: { t: string; start: number; end: number }[] }

declare global { interface Window { VB_SNAPS?: string[] } }

let context: AudioContext | undefined;
let master: GainNode;
let voices: GainNode;
let meter: AnalyserNode;
let noise: AudioBuffer;
let muted = store.get("vb-muted") === "1";
const buffers = new Map<string, Promise<AudioBuffer>>();
let snaps: Promise<AudioBuffer[]> | undefined;
let snapped = 0;
let woken = -1e9;

/** Call from a gesture. */
const start = () => {
  if (context?.state !== "running") woken = performance.now();
  if (context) {
    if (context.state !== "running" && !document.hidden) void context.resume();
    return context;
  }
  context = new AudioContext();
  const squeeze = context.createDynamicsCompressor();
  squeeze.threshold.value = -14;
  squeeze.ratio.value = 5;
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.9;
  voices = context.createGain();
  meter = context.createAnalyser();
  meter.fftSize = 512;
  voices.connect(meter);
  voices.connect(squeeze);
  squeeze.connect(master).connect(context.destination);
  output = squeeze;
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return context;
};
let output: AudioNode;
// On a stopped clock every sound would wait and then go off at once: in a hidden tab,
// or under a finger, which only unlocks audio when it lifts. Waking up takes a moment.
const awake = () => context !== undefined && (context.state === "running" || performance.now() - woken < 200);

const envelope = (at: number, peak: number, attack: number, length: number, into = output) => {
  const gain = context!.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(into);
  return gain;
};
const tone = (from: number, to: number, length: number, peak: number, { type = "sine" as OscillatorType, after = 0, attack = 0.006, into = output } = {}) => {
  if (!context || !awake()) return;
  const at = context.currentTime + after;
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), at + length);
  osc.connect(envelope(at, peak, attack, length, into));
  osc.start(at);
  osc.stop(at + length + 0.02);
};
const hiss = (from: number, to: number, length: number, peak: number, { q = 1, after = 0, attack = 0.004, type = "bandpass" as BiquadFilterType, into = output } = {}) => {
  if (!context || !awake()) return;
  const at = context.currentTime + after;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(at, peak, attack, length, into));
  source.start(at, Math.random());
  source.stop(at + length + 0.02);
};

/** Two continuous beds, faded by the show: rage under the rant, wind over it. */
let beds: { rumble: GainNode; wind: GainNode; tone: BiquadFilterNode } | undefined;
const makeBeds = () => {
  if (beds || !context) return;
  const loop = (type: BiquadFilterType, frequency: number, q: number) => {
    const source = context!.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context!.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    source.start();
    return { filter, gain };
  };
  const low = loop("lowpass", 90, 6);
  const high = loop("bandpass", 700, 0.7);
  beds = { rumble: low.gain, wind: high.gain, tone: high.filter };
};

/* Lift music for the calm after: two bars of bossa, forever. */
let lounge: { gain: GainNode; timer: number } | undefined;
const CHORDS = [[261.6, 329.6, 392, 493.9], [220, 277.2, 329.6, 392], [293.7, 349.2, 440, 523.3], [196, 246.9, 349.2, 440]];
const TUNE = [[784, 0], [659, 0.75], [698, 1.25], [784, 1.75], [880, 2.5], [784, 3.25], [659, 4], [587, 4.75], [523, 5.25], [587, 5.75], [659, 6.5]];
const BEAT = 0.42;
const twoBars = (into: AudioNode) => {
  CHORDS.forEach((chord, i) => {
    [0, 0.75, 1.5].forEach((off) => chord.forEach((f) => tone(f, f, 0.22, 0.012, { type: "triangle", after: (i * 2 + off) * BEAT, into })));
    [0, 1.5].forEach((off) => tone(chord[0] / 2, chord[0] / 2, 0.4, 0.05, { after: (i * 2 + off) * BEAT, into }));
    [0, 0.5, 1, 1.5].forEach((off) => hiss(7000, 7000, 0.04, 0.012, { after: (i * 2 + off) * BEAT, into }));
  });
  TUNE.forEach(([f, off]) => tone(f, f, 0.36, 0.03, { after: off * BEAT, attack: 0.02, into }));
};

/** The bytes of each voice line, fetched once. */
const files = new Map<string, Promise<ArrayBuffer>>();

export const sound = {
  start,
  get muted() { return muted; },
  set muted(value: boolean) {
    muted = value;
    store.set("vb-muted", value ? "1" : "0");
    if (context) master.gain.setTargetAtTime(value ? 0 : 0.9, context.currentTime, 0.02);
  },

  key() { hiss(3200, 1800, 0.05, 0.16, { q: 1.4 }); tone(170, 90, 0.09, 0.13, { type: "triangle" }); },
  lift() { hiss(4200, 2600, 0.04, 0.09, { q: 1.6 }); tone(240, 190, 0.05, 0.05, { type: "triangle" }); },
  tick(high = false) { tone(high ? 1760 : 1174, high ? 1740 : 1160, 0.06, 0.05, { type: "triangle" }); },
  /** A character landing; louder and lower as the rage grows. */
  pop(force: number) { tone(420 - force * 260, 60, 0.07 + force * 0.08, 0.03 + force * 0.09, { type: "triangle" }); },
  slam(force: number) {
    tone(150 - force * 60, 32, 0.28 + force * 0.4, 0.22 + force * 0.4);
    hiss(900 + force * 1200, 120, 0.2 + force * 0.4, 0.1 + force * 0.3, { q: 0.6 });
  },
  squeak() { tone(520 + Math.random() * 160, 1180, 0.09, 0.09, { type: "triangle" }); tone(1100, 640, 0.08, 0.05, { type: "triangle", after: 0.08 }); },
  suck(seconds: number) {
    hiss(180, 5200, seconds, 0.34, { q: 1.1, attack: seconds * 0.8 });
    tone(70, 640, seconds, 0.1, { type: "sawtooth", attack: seconds * 0.85 });
  },
  chew() { hiss(900 + Math.random() * 500, 300, 0.09, 0.2, { q: 0.9 }); tone(130, 70, 0.08, 0.1, { type: "triangle" }); },
  gulp() { tone(300, 90, 0.14, 0.22); tone(110, 420, 0.13, 0.18, { after: 0.13 }); },
  burp() {
    if (!context || !awake()) return;
    const at = context.currentTime;
    const osc = context.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(92, at);
    osc.frequency.linearRampToValueAtTime(128, at + 0.12);
    osc.frequency.linearRampToValueAtTime(64, at + 0.5);
    const flap = context.createOscillator();
    flap.frequency.value = 27;
    const depth = context.createGain();
    depth.gain.value = 24;
    flap.connect(depth).connect(osc.frequency);
    const throat = context.createBiquadFilter();
    throat.type = "bandpass";
    throat.Q.value = 2.4;
    throat.frequency.setValueAtTime(360, at);
    throat.frequency.linearRampToValueAtTime(760, at + 0.18);
    throat.frequency.linearRampToValueAtTime(300, at + 0.5);
    osc.connect(throat).connect(envelope(at, 0.7, 0.03, 0.52));
    osc.start(at);
    flap.start(at);
    osc.stop(at + 0.55);
    flap.stop(at + 0.55);
  },
  /** Bear talk: one chirp per character. */
  babble(character: string) {
    const code = character.codePointAt(0) ?? 0;
    const base = 330 * 2 ** (((code * 7) % 12) / 12);
    tone(base, base * (code % 2 ? 1.18 : 0.88), 0.075, 0.055, { type: "triangle" });
    tone(base * 2.01, base * 2.1, 0.05, 0.018);
  },
  name() { tone(1318, 1318, 0.14, 0.05, { type: "triangle" }); tone(1760, 1760, 0.2, 0.045, { type: "triangle", after: 0.07 }); },
  done() { [659, 880, 1318].forEach((f, i) => tone(f, f, 0.4, 0.045, { after: i * 0.075 })); },
  save() { tone(523, 523, 0.15, 0.06); tone(784, 784, 0.32, 0.06, { after: 0.08 }); },
  /** Rage and wind, 0–1 each; the show calls it every frame. */
  weather(rage: number, wind: number) {
    if (!context) return;
    makeBeds();
    const at = context.currentTime;
    beds!.rumble.gain.setTargetAtTime(rage * 1.5, at, 0.12);
    beds!.wind.gain.setTargetAtTime(wind * wind * 0.22, at, 0.06);
    beds!.tone.frequency.setTargetAtTime(420 + wind * 1500, at, 0.08);
  },
  muzak(on: boolean) {
    if (lounge && context) {
      clearInterval(lounge.timer);
      lounge.gain.gain.setTargetAtTime(0, context.currentTime, 0.08);
      setTimeout((old: GainNode) => old.disconnect(), 600, lounge.gain);
      lounge = undefined;
    }
    if (!on || !context) return;
    const gain = context.createGain();
    gain.connect(output);
    twoBars(gain);
    lounge = { gain, timer: window.setInterval(twoBars, BEAT * 8 * 1000, gain) };
  },
  /** A real finger snap, a different one each time; a click until they decode. */
  snap() {
    if (!context || !awake()) return;
    snaps ??= Promise.all((window.VB_SNAPS ?? []).map((uri) => fetch(uri).then((r) => r.arrayBuffer()).then((data) => context!.decodeAudioData(data))));
    const at = context.currentTime;
    void snaps.then((list) => {
      if (!context || !list.length || context.currentTime - at > 0.08) return hiss(2800, 2400, 0.06, 0.5, { q: 1.2 });
      const source = context.createBufferSource();
      source.buffer = list[snapped++ % list.length];
      source.playbackRate.value = 0.97 + Math.random() * 0.06;
      source.connect(output);
      source.start();
    });
  },

  /** Fetches a voice line ahead of time, before there has been a gesture. */
  fetch(src: string) {
    if (!files.has(src)) files.set(src, fetch(src).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${src}`)))));
    return files.get(src)!;
  },
  /** Fetches and decodes a voice line. */
  load(src: string) {
    const audio = start();
    if (!buffers.has(src)) buffers.set(src, this.fetch(src).then((data) => audio.decodeAudioData(data)));
    return buffers.get(src)!;
  },
  /** Starts a line and hands back what stops it. A line that isn't ready in time stays silent rather than late. */
  async say(src: string) {
    const patience = new Promise<undefined>((resolve) => setTimeout(resolve, 250));
    const buffer = await Promise.race([this.load(src).catch(() => undefined), patience]);
    if (!buffer || !context || !awake()) return undefined;
    const audio = context;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(voices);
    source.start();
    return () => {
      gain.gain.setTargetAtTime(0, audio.currentTime, 0.025);
      source.stop(audio.currentTime + 0.12);
    };
  },
  /** Loudness of the voice playing right now, 0–1, muted or not. */
  get level() {
    if (!context) return 0;
    const data = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return Math.min(1, Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) * 3.4);
  },
  /** The visitor's own voice, measured in the page and never recorded or sent. */
  async microphone() {
    const audio = start();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const input = audio.createMediaStreamSource(stream);
    const ear = audio.createAnalyser();
    ear.fftSize = 1024;
    input.connect(ear);
    const data = new Float32Array(ear.fftSize);
    return {
      /** Decibels below full scale. */
      level() {
        ear.getFloatTimeDomainData(data);
        return 20 * Math.log10(Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) + 1e-6);
      },
      close() {
        input.disconnect();
        stream.getTracks().forEach((track) => track.stop());
      },
    };
  },
};

// A hidden tab goes quiet.
document.addEventListener("visibilitychange", () => {
  if (!context) return;
  void (document.hidden ? context.suspend() : context.resume());
});
