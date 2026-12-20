// Ruthless Reversi: synthesised instruments and drums.
//
// Every voice is built from a few Web Audio nodes: periodic-wave oscillators
// for acoustic timbres (piano, harpsichord, guitars, reeds, organ), FM for
// Rhodes and bells, detuned saws through envelope filters for strings, brass
// and synths, and filtered noise for breath, bows and drums.
//
// Pitched signature: INSTRUMENTS[name](dest, time, midi, velocity, durSec)
// Drum signature:    DRUMS[name](dest, time, stroke, velocity, tune)
//
// Drums are rendered once per sample rate into a small sample kit (an
// OfflineAudioContext pass), so a drum hit in the music then costs one buffer
// source instead of four or five live nodes.

import { voice, noiseBuffer, periodicWave, driveCurve } from './core.js';

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let jitterSeed = 12345;
/** Cheap deterministic jitter (-0.5..0.5) so offline renders are repeatable. */
export function jitter() {
  jitterSeed = (jitterSeed * 1103515245 + 12345) & 0x7fffffff;
  return jitterSeed / 0x7fffffff - 0.5;
}

// ---------------------------------------------------------------------------
// Envelope and node helpers
// ---------------------------------------------------------------------------

/** Attack to peak then exponential decay (time constant tau). */
export function pluckEnv(param, t, peak, attack, tau) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(0, t + attack, tau);
}

/** ADSR with exponential segments. Returns when the voice is silent. */
export function adsr(param, t, peak, attack, decayTau, sustain, dur, release) {
  const hold = Math.max(dur, attack + 0.005);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(peak * sustain, t + attack, decayTau);
  param.setTargetAtTime(0, t + hold, release);
  return t + hold + release * 6;
}

/** Finite exponential sweep so a filter turns static (cheap) afterwards. */
export function sweepTo(param, t, from, to, sec) {
  param.setValueAtTime(from, t);
  param.exponentialRampToValueAtTime(Math.max(1, to), t + sec);
}

export function osc(v, type, freq, detune = 0) {
  const o = v.ctx.createOscillator();
  if (typeof type === 'string') o.type = type;
  else o.setPeriodicWave(type);
  o.frequency.value = freq;
  o.detune.value = detune;
  return o;
}

export function filter(v, type, freq, q = 0.7, gainDb = 0) {
  const f = v.node(v.ctx.createBiquadFilter());
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  if (gainDb) f.gain.value = gainDb;
  return f;
}

export function gainNode(v, value) {
  const g = v.node(v.ctx.createGain());
  g.gain.value = value;
  return g;
}

export function noiseSrc(v) {
  const s = v.ctx.createBufferSource();
  s.buffer = noiseBuffer(v.ctx);
  return s;
}

const noiseOffset = () => 0.8 + jitter() * 1.5;

/** Delayed vibrato on oscillators (cents). */
export function vibrato(v, oscs, t, end, rate, cents, delay, rise = 0.3) {
  const lfo = osc(v, 'sine', rate * (1 + jitter() * 0.08));
  const amt = gainNode(v, 0);
  amt.gain.setValueAtTime(0, t + delay);
  amt.gain.linearRampToValueAtTime(cents, t + delay + rise);
  lfo.connect(amt);
  oscs.forEach((o) => amt.connect(o.detune));
  v.src(lfo, t, end);
}

// Harmonic tables (index 1 = fundamental)
const harm = (n, f) => Array.from({ length: n + 1 }, (_, i) => (i ? f(i) : 0));
const pulseHarm = (duty, n = 40) => harm(n, (k) => (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
const WAVES = {
  pianoBody: harm(12, (n) => Math.pow(n, -2.1) * (n === 2 ? 1.3 : 1)),
  pianoBright: harm(20, (n) => (n < 2 ? 0 : Math.pow(n, -1.15) * (n % 7 === 0 ? 0.25 : 1))),
  nylon: harm(16, (n) => Math.abs(Math.sin(n * Math.PI * 0.18)) / Math.pow(n, 1.1)),
  steel: harm(24, (n) => Math.abs(Math.sin(n * Math.PI * 0.11)) / Math.pow(n, 0.9)),
  harpsi: harm(30, (n) => (0.25 + Math.abs(Math.sin(n * Math.PI * 0.085))) / Math.pow(n, 0.75)),
  reed: harm(18, (n) => (n % 2 ? 1 : 0.6) / Math.pow(n, 0.95)),
  bandoneon: harm(14, (n) => (n % 2 ? 1 : 0.75) / Math.pow(n, 1.25)),
  clarinet: harm(15, (n) => (n % 2 ? 1 / n : 0.04 / n)),
  oboe: harm(16, (n) => [0, 0.55, 1, 0.85, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08, 0.05, 0.04, 0.03, 0.02, 0.015, 0.01, 0.008][n]),
  organ: harm(16, (n) => ({ 1: 1, 2: 0.85, 3: 0.55, 4: 0.5, 6: 0.25, 8: 0.22, 10: 0.06, 12: 0.05, 16: 0.04 }[n] || 0)),
  bass: harm(10, (n) => [0, 1, 0.6, 0.32, 0.18, 0.1, 0.06, 0.04, 0.02, 0.012, 0.008][n]),
  pulse25: pulseHarm(0.25),
  pulse12: pulseHarm(0.125),
  pulse50: pulseHarm(0.5),
};
const wave = (ctx, name) => periodicWave(ctx, name, WAVES[name]);

// ---------------------------------------------------------------------------
// Low-level percussive voices
// ---------------------------------------------------------------------------

/** Pitched membrane/wood hit with a downward pitch glide. */
export function tone(dest, t, f0, f1, tau, vel, type = 'sine', glide = 0.03) {
  const v = voice(dest);
  const o = osc(v, type, f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + glide);
  o.connect(v.out);
  pluckEnv(v.out.gain, t, vel, 0.002, tau);
  v.src(o, t, t + 0.002 + tau * 7);
  v.done();
}

/** Filtered noise burst. */
export function hiss(dest, t, type, freq, q, tau, vel, attack = 0.001) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, type, freq, q)).connect(v.out);
  pluckEnv(v.out.gain, t, vel, attack, tau);
  v.src(s, t, t + attack + tau * 7, noiseOffset());
  v.done();
}

/** Noise with a held body then a quick cut (gated snare, swish). */
function noiseShape(dest, t, type, freq, q, attack, hold, release, vel) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, type, freq, q)).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + attack);
  g.setTargetAtTime(vel * 0.6, t + attack, hold * 0.6);
  g.setTargetAtTime(0, t + attack + hold, release);
  v.src(s, t, t + attack + hold + release * 6, noiseOffset());
  v.done();
}

/** Metallic bell/cymbal partials: square pair through band-pass (808 style). */
export function metal(dest, t, f, vel, tau, ratio = 1.48, bp = 2.1) {
  const v = voice(dest);
  const b = filter(v, 'bandpass', f * bp, 1.1);
  const hp = filter(v, 'highpass', 400);
  const oscs = [osc(v, 'square', f), osc(v, 'square', f * ratio)];
  oscs.forEach((o) => o.connect(b));
  b.connect(hp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + 0.001);
  g.setTargetAtTime(vel * 0.3, t + 0.001, 0.012);
  g.setTargetAtTime(0, t + 0.02, tau);
  const end = t + 0.03 + tau * 7;
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

/** Sum of decaying sine partials (bells, ride, triangle). */
export function partials(dest, t, list, vel, attack = 0.001) {
  const v = voice(dest, 1);
  let end = t;
  const nyq = v.ctx.sampleRate * 0.45;
  for (const [f, amp, tau] of list) {
    if (f >= nyq) continue; // would alias
    const o = osc(v, 'sine', f);
    const g = gainNode(v, 0);
    pluckEnv(g.gain, t, amp * vel, attack, tau);
    o.connect(g).connect(v.out);
    const e = t + attack + tau * 5.5;
    v.src(o, t, e);
    end = Math.max(end, e);
  }
  v.done();
  return end;
}

// ---------------------------------------------------------------------------
// Drums. stroke: lower-case pattern char. tune: { pitch } (multiplier)
// ---------------------------------------------------------------------------

export const DRUMS = {
  kick(d, t, c, vel) {
    tone(d, t, 140, 46, 0.11, vel * 0.6, 'sine', 0.06);
    tone(d, t, 260, 120, 0.012, vel * 0.16, 'triangle', 0.01);
    hiss(d, t, 'lowpass', 2600, 0.7, 0.004, vel * 0.18);
  },
  /** Felt orchestral bass drum / dusty lo-fi kick. */
  kickSoft(d, t, c, vel) {
    tone(d, t, 95, 44, 0.16, vel * 0.7, 'sine', 0.07);
    hiss(d, t, 'lowpass', 600, 0.7, 0.02, vel * 0.18);
  },
  kick808(d, t, c, vel) {
    const v = voice(d);
    const o = osc(v, 'sine', 130);
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(49, t + 0.09);
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = driveCurve(1.8);
    o.connect(ws).connect(v.out);
    pluckEnv(v.out.gain, t, vel * 0.45, 0.002, 0.28);
    v.src(o, t, t + 1.9);
    v.done();
    hiss(d, t, 'bandpass', 3000, 1, 0.003, vel * 0.18);
  },
  kickChip(d, t, c, vel) {
    tone(d, t, 220, 38, 0.06, vel * 0.6, 'triangle', 0.05);
  },
  snare(d, t, c, vel) {
    const ghost = c === 'g';
    const v = ghost ? vel * 0.35 : vel;
    hiss(d, t, 'bandpass', 2100, 0.65, ghost ? 0.03 : 0.07, v * 0.75);
    hiss(d, t, 'highpass', 5200, 0.7, ghost ? 0.02 : 0.05, v * 0.3);
    tone(d, t, 230, 175, 0.04, v * 0.45, 'triangle', 0.02);
  },
  /** Big gated 80s snare. */
  snareGated(d, t, c, vel) {
    noiseShape(d, t, 'bandpass', 1700, 0.5, 0.002, 0.14, 0.012, vel * 0.85);
    noiseShape(d, t, 'highpass', 5000, 0.7, 0.002, 0.12, 0.01, vel * 0.3);
    tone(d, t, 210, 160, 0.06, vel * 0.55, 'triangle', 0.03);
  },
  clap(d, t, c, vel) {
    const v = voice(d);
    const s = noiseSrc(v);
    s.connect(filter(v, 'bandpass', 1250, 0.9)).connect(v.out);
    const g = v.out.gain;
    g.setValueAtTime(0, t);
    for (let k = 0; k < 3; k++) {
      const tk = t + k * 0.0095;
      g.setValueAtTime(vel * 2.2, tk + 0.001);
      g.setTargetAtTime(vel * 0.25, tk + 0.001, 0.003);
    }
    g.setTargetAtTime(0, t + 0.03, 0.06);
    v.src(s, t, t + 0.45, noiseOffset());
    v.done();
  },
  /** Cross-stick / rim click. */
  rim(d, t, c, vel) {
    tone(d, t, 1700, 1650, 0.014, vel * 0.85, 'triangle', 0.01);
    tone(d, t, 480, 450, 0.02, vel * 0.4, 'sine', 0.01);
    hiss(d, t, 'bandpass', 3000, 1.4, 0.009, vel * 0.6);
  },
  hat(d, t, c, vel) {
    if (c === 'o') {
      metal(d, t, 410, vel * 0.45, 0.12, 1.47, 18);
      hiss(d, t, 'highpass', 7800, 0.7, 0.12, vel * 0.6, 0.002);
    } else if (c === 'p') { // pedal "chick"
      hiss(d, t, 'bandpass', 6500, 1.2, 0.018, vel * 0.5, 0.004);
    } else {
      metal(d, t, 410, vel * 0.35, 0.016, 1.47, 18);
      hiss(d, t, 'highpass', 8000, 0.7, 0.016, vel * 0.6, 0.001);
    }
  },
  /** Jazz ride: stick ping on a dense cloud of partials; 'b' = bell. */
  ride(d, t, c, vel) {
    const bell = c === 'b';
    partials(d, t, [
      [bell ? 2420 : 3150, bell ? 0.5 : 0.2, bell ? 0.6 : 0.4],
      [bell ? 3630 : 4870, bell ? 0.3 : 0.14, 0.35],
      [5340, 0.1, 0.3],
      [6810, 0.08, 0.25],
    ], vel * 0.7);
    hiss(d, t, 'highpass', 6200, 0.8, bell ? 0.12 : 0.32, vel * 0.13, 0.002);
    hiss(d, t, 'bandpass', 9500, 1.5, 0.01, vel * 0.18);
  },
  crash(d, t, c, vel) {
    hiss(d, t, 'highpass', 4200, 0.6, 0.5, vel * 0.25, 0.003);
    hiss(d, t, 'bandpass', 8000, 1.2, 0.3, vel * 0.17, 0.003);
    metal(d, t, 330, vel * 0.08, 0.3, 1.41, 9);
  },
  /** Brushes: 't' tap, 's' short swish, 'l' long sweep. */
  brush(d, t, c, vel) {
    if (c === 't') {
      hiss(d, t, 'bandpass', 3200, 0.8, 0.035, vel * 0.8, 0.003);
      tone(d, t, 210, 180, 0.03, vel * 0.22, 'triangle', 0.02);
    } else {
      const long = c === 'l';
      noiseShape(d, t, 'bandpass', long ? 2600 : 3000, 0.7, long ? 0.09 : 0.03, long ? 0.18 : 0.05, long ? 0.08 : 0.04, vel * 0.6);
    }
  },
  shaker(d, t, c, vel) {
    noiseShape(d, t, 'bandpass', 6800, 1.1, 0.012, 0.02, 0.018, vel * 0.8);
  },
  tamb(d, t, c, vel) {
    metal(d, t, 2900, vel * 0.25, 0.06, 1.33, 2.4);
    hiss(d, t, 'highpass', 7000, 0.9, 0.06, vel * 0.55, 0.002);
  },
  snap(d, t, c, vel) {
    hiss(d, t, 'bandpass', 2300, 3, 0.012, vel * 0.7, 0.0015);
    tone(d, t, 1250, 1100, 0.012, vel * 0.25, 'sine', 0.008);
  },
  tom(d, t, c, vel) {
    const f = c === 'h' ? 200 : c === 'm' ? 150 : 110;
    tone(d, t, f * 1.25, f, 0.18, vel * 0.85, 'sine', 0.06);
    hiss(d, t, 'lowpass', 1800, 0.7, 0.03, vel * 0.25);
  },
  /** Timpani on F2 (re-tuned with playbackRate from the kit). */
  timpani(d, t, c, vel) {
    const f = mtof(41);
    partials(d, t, [[f, 0.75, 0.5], [f * 1.5, 0.22, 0.32], [f * 1.99, 0.14, 0.22], [f * 2.44, 0.06, 0.15]], vel);
    hiss(d, t, 'lowpass', 900, 0.7, 0.025, vel * 0.3);
  },
  /** Cinematic boom: sub drop + low noise bloom. */
  boom(d, t, c, vel) {
    tone(d, t, 70, 28, 0.6, vel * 1.1, 'sine', 0.35);
    tone(d, t, 140, 60, 0.12, vel * 0.4, 'triangle', 0.08);
    noiseShape(d, t, 'lowpass', 420, 0.8, 0.01, 0.25, 0.35, vel * 0.55);
  },
  castanet(d, t, c, vel) {
    [0, 0.012].forEach((dt, i) => {
      tone(d, t + dt, 2350 + i * 140, 2250, 0.008, vel * 0.8, 'sine', 0.004);
      hiss(d, t + dt, 'bandpass', 3800, 2, 0.006, vel * 0.6);
    });
  },
  chipNoise(d, t, c, vel) {
    if (c === 's') hiss(d, t, 'bandpass', 1800, 0.5, 0.06, vel * 1.1, 0.001);
    else if (c === 'o') hiss(d, t, 'highpass', 7000, 0.6, 0.07, vel * 0.8);
    else hiss(d, t, 'highpass', 9000, 0.6, 0.012, vel * 0.8);
  },
  triangle(d, t, c, vel) {
    partials(d, t, [[4100, 0.3, 0.6], [6150, 0.16, 0.45], [9230, 0.08, 0.3]], vel * 0.6);
  },
  woodblock(d, t, c, vel) {
    tone(d, t, c === 'h' ? 1150 : 860, c === 'h' ? 1100 : 820, 0.03, vel * 0.5, 'sine', 0.01);
  },
};

// Strokes rendered into the kit (one buffer each, two variants for short ones).
export const KIT_STROKES = {
  kick: 'k', kickSoft: 'k', kick808: 'k', kickChip: 'k', snare: 'sg', snareGated: 's', clap: 'x', rim: 'x',
  hat: 'cop', ride: 'rb', crash: 'x', brush: 'tsl', shaker: 'x', tamb: 'x', snap: 'x', tom: 'hml',
  timpani: 't', boom: 'x', castanet: 'x', chipNoise: 'hso', triangle: 'x', woodblock: 'hl',
};
const KIT_LONG = { crash: 2.6, timpani: 3.2, boom: 3.2, ride: 2.2, kick808: 1.8, triangle: 2.6 };
const kits = new Map(); // sampleRate -> { buffers, promise }

/** Render the drum kit for ctx's sample rate (once). Resolves when ready. */
export function ensureKit(ctx) {
  const rate = ctx.sampleRate;
  let kit = kits.get(rate);
  if (kit) return kit.promise;
  kit = { buffers: null, promise: null };
  kits.set(rate, kit);
  const OAC = globalThis.OfflineAudioContext;
  if (!OAC) {
    kit.promise = Promise.resolve();
    return kit.promise;
  }
  const slots = [];
  let at = 0.005;
  for (const [inst, strokes] of Object.entries(KIT_STROKES)) {
    for (const c of strokes) {
      const len = KIT_LONG[inst] || 0.6;
      const variants = KIT_LONG[inst] ? 1 : 2;
      for (let k = 0; k < variants; k++) {
        slots.push({ inst, c, at, len });
        at += len;
      }
    }
  }
  const off = new OAC(1, Math.ceil(at * rate), rate);
  const dest = off.createGain();
  dest.connect(off.destination);
  for (const sl of slots) DRUMS[sl.inst](dest, sl.at, sl.c, 1);
  kit.promise = off.startRendering().then((rendered) => {
    const data = rendered.getChannelData(0);
    const map = new Map();
    for (const sl of slots) {
      const i0 = Math.floor(sl.at * rate);
      const n = Math.floor(sl.len * rate) - 8;
      const b = new AudioBuffer({ length: n, sampleRate: rate, numberOfChannels: 1 });
      const dd = b.getChannelData(0);
      dd.set(data.subarray(i0, i0 + n));
      const fade = Math.min(n, 1024);
      for (let i = 0; i < fade; i++) dd[n - 1 - i] *= i / fade;
      const key = `${sl.inst}:${sl.c}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(b);
    }
    kit.buffers = map;
  }, () => {});
  return kit.promise;
}

/**
 * Play a drum stroke: from the kit when it is ready (one node pair), else
 * synthesised live. rate re-tunes (timpani, toms).
 */
export function drum(dest, t, inst, c, vel, rate = 1) {
  const kit = kits.get(dest.context.sampleRate);
  const variants = kit && kit.buffers && kit.buffers.get(`${inst}:${c}`);
  if (!variants) {
    if (DRUMS[inst]) DRUMS[inst](dest, t, c, vel);
    return;
  }
  const ctx = dest.context;
  const src = ctx.createBufferSource();
  src.buffer = variants[variants.length > 1 && jitter() > 0 ? 1 : 0];
  src.playbackRate.value = rate * (1 + jitter() * 0.016);
  const g = ctx.createGain();
  g.gain.value = vel;
  src.connect(g).connect(dest);
  src.onended = () => {
    src.disconnect();
    g.disconnect();
  };
  src.start(Math.max(t, ctx.currentTime));
}

// ---------------------------------------------------------------------------
// Pitched instruments: (dest, t, midi, vel, dur)
// ---------------------------------------------------------------------------

function pianoVoice(d, t, m, vel, dur, bright = 1, damp = 0.08) {
  const v = voice(d);
  const f = mtof(m);
  const body = osc(v, wave(v.ctx, 'pianoBody'), f, -2);
  const hi = osc(v, wave(v.ctx, 'pianoBright'), f, 2.5);
  const hg = gainNode(v, 0);
  pluckEnv(hg.gain, t, (0.45 + 0.7 * vel) * bright, 0.002, 0.06 + 0.2 * vel);
  body.connect(v.out);
  hi.connect(hg).connect(v.out);
  const tau = clamp(1.7 - (m - 40) * 0.026, 0.3, 1.7);
  const g = v.out.gain;
  pluckEnv(g, t, vel * 0.24, 0.003, tau);
  g.setTargetAtTime(0, t + dur, damp);
  const end = t + Math.min(dur + damp * 7, 0.003 + tau * 6);
  v.src(body, t, end);
  v.src(hi, t, end);
  v.done();
}

/** Bowed string: two detuned saws, bow-pressure filter, delayed vibrato. */
function bowed(d, t, m, vel, dur, { attack = 0.07, cutoff = 3000, level = 0.12, vib = 12, rel = 0.2, noise = 0.02 } = {}) {
  const v = voice(d);
  const f = mtof(m);
  const lp = filter(v, 'lowpass', cutoff * 0.6, 0.6);
  lp.frequency.setValueAtTime(cutoff * 0.45, t);
  lp.frequency.linearRampToValueAtTime(cutoff * (0.7 + 0.4 * vel), t + attack + 0.05);
  const body = filter(v, 'peaking', 2800, 1.2, 4); // violin body resonance
  const a = osc(v, 'sawtooth', f, -5);
  const b = osc(v, 'sawtooth', f, 6);
  a.connect(lp);
  b.connect(lp);
  lp.connect(body).connect(v.out);
  const end = adsr(v.out.gain, t, vel * level, attack, 0.4, 0.85, dur, rel);
  if (dur > 0.25 && vib) vibrato(v, [a, b], t, end, 5.4, vib, Math.min(0.25, dur * 0.4));
  v.src(a, t, end);
  v.src(b, t, end);
  if (noise) { // bow hair
    const n = noiseSrc(v);
    const bp = filter(v, 'bandpass', Math.min(9000, f * 6), 1.2);
    const ng = gainNode(v, 0);
    pluckEnv(ng.gain, t, noise * vel, attack * 0.5, 0.08);
    n.connect(bp).connect(ng).connect(v.out);
    v.src(n, t, Math.min(end, t + 0.6), noiseOffset());
  }
  v.done();
}

/** Brass: saw(s) with a lip scoop and a "bwah" filter envelope. */
function brassVoice(d, t, m, vel, dur, bright, level = 0.2) {
  const v = voice(d);
  const f = mtof(m);
  const long = dur > 0.3;
  const peak = (900 + 3000 * vel) * bright;
  const lp = filter(v, 'lowpass', peak * 0.7, 1.1);
  if (long) {
    const fp = lp.frequency;
    fp.setValueAtTime(320, t);
    fp.linearRampToValueAtTime(peak, t + 0.04);
    fp.exponentialRampToValueAtTime(peak * 0.6, t + 0.3);
    fp.setValueAtTime(peak * 0.6, t + dur);
    fp.exponentialRampToValueAtTime(320, t + dur + 0.12);
  }
  const oscs = long ? [osc(v, 'sawtooth', f, -6), osc(v, 'sawtooth', f, 6)] : [osc(v, 'sawtooth', f)];
  oscs.forEach((o) => {
    const base = o.detune.value;
    o.detune.setValueAtTime(base - 40, t);
    o.detune.linearRampToValueAtTime(base, t + 0.045);
    o.connect(lp);
  });
  lp.connect(v.out);
  const end = adsr(v.out.gain, t, vel * (long ? level : level * 1.4), 0.02, 0.22, 0.75, dur, 0.07);
  if (dur > 0.45) vibrato(v, oscs, t, end, 5.5, 12, 0.25);
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

/** Simple pitched tuned-percussion (glockenspiel, celesta, music box). */
function bellVoice(d, t, m, vel, ratio2, ratio3, tau, level) {
  const f = mtof(m);
  partials(d, t, [[f, level, tau], [f * ratio2, level * 0.35, tau * 0.35], [f * ratio3, level * 0.12, tau * 0.15]], vel);
}

export const INSTRUMENTS = {
  piano(d, t, m, vel, dur) {
    pianoVoice(d, t, m, vel, dur);
  },
  /** Felt / lo-fi piano: darker, softer hammer. */
  feltPiano(d, t, m, vel, dur) {
    pianoVoice(d, t, m, vel * 1.6, dur, 0.3, 0.12);
  },
  rhodes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const car = osc(v, 'sine', f);
    const mod = osc(v, 'sine', f);
    const idx = gainNode(v, 0);
    pluckEnv(idx.gain, t, f * (0.9 + vel * 1.7), 0.002, 0.2);
    mod.connect(idx).connect(car.frequency);
    const tine = osc(v, 'sine', f * 7.1); // metallic tine attack
    const tg = gainNode(v, 0);
    pluckEnv(tg.gain, t, 0.07 * vel, 0.001, 0.03);
    tine.connect(tg).connect(v.out);
    car.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.34, 0.004, 0.9, 0.38, dur, 0.14);
    v.src(car, t, end);
    v.src(mod, t, end);
    v.src(tine, t, t + 0.25);
    v.done();
  },
  harpsichord(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 9000, 0.8);
    sweepTo(lp.frequency, t, Math.min(12000, f * 24), Math.max(1800, f * 5), 0.5);
    const a = osc(v, wave(v.ctx, 'harpsi'), f, -3);
    const b = osc(v, wave(v.ctx, 'harpsi'), f * 2, 4); // 4' choir
    const bg = gainNode(v, 0.32);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.34, 0.001, clamp(1.4 - (m - 48) * 0.02, 0.5, 1.4));
    g.setTargetAtTime(0, t + dur + 0.05, 0.05); // jack falls back
    const end = t + Math.min(dur + 0.45, 3);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
    hiss(d, t, 'highpass', 4000, 0.7, 0.006, vel * 0.05); // quill pluck
  },
  nylon(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 6000, 0.6);
    sweepTo(lp.frequency, t, Math.min(9000, f * 14), Math.max(700, f * 3), 0.35);
    const o = osc(v, wave(v.ctx, 'nylon'), f, jitter() * 6);
    o.connect(lp).connect(v.out);
    const tau = clamp(1.1 - (m - 45) * 0.012, 0.35, 1.1);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.32, 0.002, tau);
    g.setTargetAtTime(0, t + dur, 0.09);
    v.src(o, t, t + Math.min(dur + 0.6, tau * 6));
    v.done();
  },
  /** Twangy electric guitar (bridge pickup, slight drive, optional bend-in). */
  twang(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 4200, 1.4);
    sweepTo(lp.frequency, t, 5200, 2200, 0.4);
    const hp = filter(v, 'highpass', 180, 0.7);
    const o = osc(v, wave(v.ctx, 'steel'), f);
    if (dur > 0.3 && jitter() > 0.15) { // a little bend into long notes
      o.detune.setValueAtTime(-100, t);
      o.detune.linearRampToValueAtTime(0, t + 0.07);
    }
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = driveCurve(1.6);
    const pre = gainNode(v, 1.4);
    o.connect(pre).connect(ws).connect(lp).connect(hp).connect(v.out);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.34, 0.002, 0.6);
    g.setTargetAtTime(0, t + dur, 0.06);
    const end = t + Math.min(dur + 0.4, 3);
    if (dur > 0.45) vibrato(v, [o], t, end, 5.8, 18, 0.2);
    v.src(o, t, end);
    v.done();
  },
  harp(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'triangle', f);
    const b = osc(v, 'sine', f * 2);
    const bg = gainNode(v, 0);
    pluckEnv(bg.gain, t, 0.3, 0.001, 0.15);
    const lp = filter(v, 'lowpass', Math.min(8000, f * 10), 0.5);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const tau = clamp(1.3 - (m - 48) * 0.02, 0.4, 1.3);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.22, 0.003, tau);
    const ring = Math.max(dur, 0.25) + 0.9; // a harpist damps the strings eventually
    g.setTargetAtTime(0, t + ring, 0.2);
    const end = t + Math.min(tau * 5, ring + 1.2);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  pizz(d, t, m, vel) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sawtooth', f, -4);
    const lp = filter(v, 'lowpass', Math.min(5000, f * 6), 1);
    sweepTo(lp.frequency, t, Math.min(5000, f * 6), Math.max(300, f * 1.5), 0.2);
    a.connect(lp).connect(v.out);
    const tau = clamp(0.3 - (m - 48) * 0.004, 0.1, 0.3);
    pluckEnv(v.out.gain, t, vel * 0.32, 0.003, tau);
    v.src(a, t, t + tau * 7);
    v.done();
  },
  flute(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'triangle', f);
    const bg = gainNode(v, 0.18);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.26, 0.045, 0.3, 0.85, dur, 0.08);
    vibrato(v, [a, b], t, end, 5, 10, 0.18);
    v.src(a, t, end);
    v.src(b, t, end);
    const n = noiseSrc(v); // breath
    const bp = filter(v, 'bandpass', Math.min(9000, f * 2), 2.5);
    const ng = gainNode(v, 0);
    pluckEnv(ng.gain, t, 0.05 * vel, 0.025, 0.1);
    n.connect(bp).connect(ng).connect(v.out);
    v.src(n, t, Math.min(end, t + 0.7), noiseOffset());
    v.done();
  },
  /** Recorder / tin whistle: brighter, little vibrato. */
  whistle(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'triangle', f);
    const s = osc(v, 'sine', f * 2);
    const sg = gainNode(v, 0.08);
    a.connect(v.out);
    s.connect(sg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.02, 0.2, 0.8, dur, 0.05);
    if (dur > 0.3) vibrato(v, [a, s], t, end, 5.8, 7, 0.2);
    v.src(a, t, end);
    v.src(s, t, end);
    v.done();
    hiss(d, t, 'bandpass', Math.min(9000, f * 3), 2, 0.03, vel * 0.04, 0.01);
  },
  clarinet(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1400 + 1600 * vel, 0.7);
    const a = osc(v, wave(v.ctx, 'clarinet'), f);
    a.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.34, 0.035, 0.3, 0.85, dur, 0.07);
    if (dur > 0.4) vibrato(v, [a], t, end, 4.8, 6, 0.3);
    v.src(a, t, end);
    v.done();
  },
  oboe(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3800, 0.7);
    const a = osc(v, wave(v.ctx, 'oboe'), f);
    a.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.36, 0.03, 0.3, 0.85, dur, 0.06);
    if (dur > 0.3) vibrato(v, [a], t, end, 5.4, 11, 0.2);
    v.src(a, t, end);
    v.done();
  },
  accordion(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3400, 0.6);
    const a = osc(v, wave(v.ctx, 'reed'), f, -1);
    const b = osc(v, wave(v.ctx, 'reed'), f, 14); // musette tremolo tuning
    a.connect(lp);
    b.connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.22, 0.025, 0.4, 0.82, dur, 0.06);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Bandoneon: darker, dry-tuned reeds with a bellows swell. */
  bandoneon(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 2000 + 1200 * vel, 0.7);
    const a = osc(v, wave(v.ctx, 'bandoneon'), f, -3);
    const b = osc(v, wave(v.ctx, 'bandoneon'), f * 2, 3);
    const bg = gainNode(v, 0.3);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    const end = adsr(g, t, vel * 0.25, 0.02, 0.15, 0.7, dur, 0.06);
    if (dur > 0.5) { // bellows push on long notes
      g.setTargetAtTime(vel * 0.28, t + 0.2, dur * 0.4);
      g.setTargetAtTime(0, t + dur, 0.06);
    }
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Drawbar organ with key click and a Leslie-ish tremolo. */
  organ(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, wave(v.ctx, 'organ'), f);
    const trem = gainNode(v, 0.85);
    const lfo = osc(v, 'sine', 6.4);
    const la = gainNode(v, 0.15);
    lfo.connect(la).connect(trem.gain);
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = driveCurve(1.3);
    const lp = filter(v, 'lowpass', 5200, 0.6);
    a.connect(ws).connect(lp).connect(trem).connect(v.out);
    const g = v.out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(vel * 0.14, t + 0.006);
    g.setValueAtTime(vel * 0.14, t + Math.max(dur, 0.02));
    g.setTargetAtTime(0, t + Math.max(dur, 0.02), 0.03);
    const end = t + Math.max(dur, 0.02) + 0.2;
    vibrato(v, [a], t, end, 6.4, 5, 0);
    v.src(a, t, end);
    v.src(lfo, t, end);
    v.done();
    tone(d, t, f * 3, f * 3, 0.05, vel * 0.04, 'sine', 0.01); // percussion
  },
  sax(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 700, 1.4);
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(1000 + 1700 * vel, t + 0.06);
    const form = filter(v, 'peaking', 1300, 1.6, 5);
    const a = osc(v, 'sawtooth', f, -4);
    const b = osc(v, 'square', f, 5);
    const bg = gainNode(v, 0.35);
    [a, b].forEach((o) => {
      o.detune.setValueAtTime(o.detune.value - 30, t);
      o.detune.linearRampToValueAtTime(o.detune.value, t + 0.06);
    });
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(form).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.28, 0.03, 0.3, 0.8, dur, 0.07);
    if (dur > 0.35) vibrato(v, [a, b], t, end, 5.2, 16, 0.2);
    v.src(a, t, end);
    v.src(b, t, end);
    const n = noiseSrc(v); // breath
    const ng = gainNode(v, 0);
    pluckEnv(ng.gain, t, 0.035 * vel, 0.02, 0.15);
    n.connect(filter(v, 'bandpass', 2200, 1.5)).connect(ng).connect(v.out);
    v.src(n, t, Math.min(end, t + 0.8), noiseOffset());
    v.done();
  },
  /** Harmon-muted trumpet (smoky lounge). */
  muted(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const bp = filter(v, 'bandpass', 1500, 2.2);
    const hp = filter(v, 'highpass', 450, 0.7);
    const a = osc(v, 'sawtooth', f);
    a.detune.setValueAtTime(-35, t);
    a.detune.linearRampToValueAtTime(0, t + 0.05);
    a.connect(bp).connect(hp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.95, 0.02, 0.25, 0.75, dur, 0.06);
    if (dur > 0.4) vibrato(v, [a], t, end, 5.3, 14, 0.3);
    v.src(a, t, end);
    v.done();
  },
  trumpet(d, t, m, vel, dur) {
    brassVoice(d, t, m, vel, dur, 1);
  },
  trombone(d, t, m, vel, dur) {
    brassVoice(d, t, m, vel, dur, 0.55);
  },
  horn(d, t, m, vel, dur) {
    brassVoice(d, t, m, vel, dur, 0.45, 0.34);
  },
  violin(d, t, m, vel, dur) {
    bowed(d, t, m, vel, dur, { attack: 0.06, cutoff: 3600, level: 0.2, vib: 13 });
  },
  viola(d, t, m, vel, dur) {
    bowed(d, t, m, vel, dur, { attack: 0.08, cutoff: 2600, level: 0.17, vib: 10 });
  },
  /** Baroque continuo cello: firm bow, quick attack, little vibrato. */
  continuo(d, t, m, vel, dur) {
    bowed(d, t, m, vel, dur, { attack: 0.02, cutoff: 1700, level: 0.17, vib: dur > 0.5 ? 6 : 0, rel: 0.06, noise: 0.025 });
  },
  cello(d, t, m, vel, dur) {
    bowed(d, t, m, vel, dur, { attack: 0.07, cutoff: 1900, level: 0.28, vib: 9, noise: 0.015 });
  },
  /** Short bowed note (spiccato / ostinato). */
  spiccato(d, t, m, vel, dur) {
    bowed(d, t, m, vel, Math.min(dur, 0.12), { attack: 0.012, cutoff: 3000, level: 0.2, vib: 0, rel: 0.05, noise: 0 });
  },
  /** String-section pad (slow attack, no bow noise). */
  strings(d, t, m, vel, dur) {
    bowed(d, t, m, vel, dur, { attack: 0.35, cutoff: 2300, level: 0.16, vib: 9, rel: 0.4, noise: 0 });
  },
  choir(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const oscs = [osc(v, 'sawtooth', f, -9), osc(v, 'sawtooth', f, 8)];
    const mix = gainNode(v, 1);
    oscs.forEach((o) => o.connect(mix));
    [[720, 7, 1], [1150, 8, 0.45], [2800, 10, 0.2]].forEach(([fr, q, gg]) => {
      mix.connect(filter(v, 'bandpass', fr, q)).connect(gainNode(v, gg)).connect(v.out);
    });
    const end = adsr(v.out.gain, t, vel * 0.5, 0.3, 1, 1, dur, 0.5);
    vibrato(v, oscs, t, end, 4.6, 14, 0.3);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  glock(d, t, m, vel) {
    bellVoice(d, t, m, vel, 2.76, 5.4, 0.7, 0.42);
  },
  celesta(d, t, m, vel) {
    bellVoice(d, t, m, vel, 4.0, 8.0, 0.45, 0.42);
  },
  musicbox(d, t, m, vel) {
    bellVoice(d, t, m, vel, 3.0, 6.2, 0.35, 0.2);
  },
  /** FM bell (dark penthouse colour). */
  bell(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const car = osc(v, 'sine', f);
    const mod = osc(v, 'sine', f * 3.5);
    const idx = gainNode(v, 0);
    pluckEnv(idx.gain, t, f * 2.2 * vel, 0.002, 0.6);
    mod.connect(idx).connect(car.frequency);
    car.connect(v.out);
    pluckEnv(v.out.gain, t, vel * 0.16, 0.002, 1.2);
    const end = t + Math.max(dur, 0.5) + 3;
    v.src(car, t, end);
    v.src(mod, t, end);
    v.done();
  },
  vibes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const trem = gainNode(v, 0.8);
    const lfo = osc(v, 'sine', 5.2);
    const la = gainNode(v, 0.2);
    lfo.connect(la).connect(trem.gain);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 4);
    const bg = gainNode(v, 0);
    pluckEnv(bg.gain, t, 0.2, 0.001, 0.12);
    a.connect(trem);
    b.connect(bg).connect(trem);
    trem.connect(v.out);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.36, 0.002, 1.1);
    g.setTargetAtTime(0, t + Math.max(dur, 0.25), 0.25);
    const end = t + Math.max(dur, 0.25) + 1.5;
    [a, b, lfo].forEach((o) => v.src(o, t, end));
    v.done();
  },
  marimba(d, t, m, vel) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 3.93);
    const bg = gainNode(v, 0);
    pluckEnv(bg.gain, t, 0.28, 0.001, 0.035);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const tau = clamp(0.5 - (m - 48) * 0.008, 0.12, 0.5);
    pluckEnv(v.out.gain, t, vel * 0.48, 0.002, tau);
    v.src(a, t, t + tau * 7);
    v.src(b, t, t + tau * 7);
    v.done();
  },
  /** Upright bass: round pluck, finger thump, quick filter close. */
  upright(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1600, 1);
    sweepTo(lp.frequency, t, 1600, 520, 0.22);
    const o = osc(v, wave(v.ctx, 'bass'), f);
    o.frequency.setValueAtTime(f * 1.012, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.36, 0.005, 0.35, 0.45, dur, 0.06);
    v.src(o, t, end);
    v.done();
  },
  /** Slap bass (rockabilly): upright with a percussive click. */
  slap(d, t, m, vel, dur) {
    INSTRUMENTS.upright(d, t, m, vel, dur);
    hiss(d, t, 'bandpass', 2300, 1.5, 0.012, vel * 0.35);
  },
  /** Electric fingered bass. */
  ebass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1400, 0.9);
    sweepTo(lp.frequency, t, 1900, 700, 0.3);
    const o = osc(v, wave(v.ctx, 'bass'), f);
    const s = osc(v, 'triangle', f);
    const sg = gainNode(v, 0.5);
    o.connect(lp).connect(v.out);
    s.connect(sg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.004, 0.5, 0.6, dur, 0.05);
    v.src(o, t, end);
    v.src(s, t, end);
    v.done();
  },
  /** Sine sub with soft saturation so it still reads on small speakers. */
  sub(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, 'sine', f);
    o.frequency.setValueAtTime(f * 1.3, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = driveCurve(1.5);
    const pre = gainNode(v, 1.4);
    o.connect(pre).connect(ws).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.006, 0.4, 0.7, dur, 0.06);
    v.src(o, t, end);
    v.done();
  },
  synthbass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 2200, 4);
    sweepTo(lp.frequency, t, 300 + 2400 * vel, 320, 0.16);
    const o = osc(v, 'sawtooth', f);
    const s = osc(v, 'square', f / 2);
    const sg = gainNode(v, 0.35);
    o.connect(lp);
    s.connect(sg).connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.32, 0.004, 0.2, 0.65, dur, 0.04);
    v.src(o, t, end);
    v.src(s, t, end);
    v.done();
  },
  /** Chiptune pulse lead (25% duty) with delayed vibrato. */
  chip(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, wave(v.ctx, 'pulse25'), mtof(m));
    o.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.003, 0.15, 0.7, dur, 0.03);
    if (dur > 0.25) vibrato(v, [o], t, end, 6, 22, 0.15, 0.1);
    v.src(o, t, end);
    v.done();
  },
  /** Thin 12.5% pulse (arpeggios). */
  chipThin(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, wave(v.ctx, 'pulse12'), mtof(m));
    o.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.2, 0.002, 0.08, 0.5, Math.min(dur, 0.2), 0.02);
    v.src(o, t, end);
    v.done();
  },
  /** NES-style triangle bass. */
  chipBass(d, t, m, vel, dur) {
    const v = voice(d);
    const o = osc(v, 'triangle', mtof(m));
    o.connect(v.out);
    const g = v.out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(vel * 0.3, t + 0.003);
    g.setValueAtTime(vel * 0.3, t + dur);
    g.linearRampToValueAtTime(0, t + dur + 0.015);
    v.src(o, t, t + dur + 0.03);
    v.done();
  },
  /** Synthwave lead: detuned saws, filter envelope, vibrato. */
  sawLead(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 2600, 2);
    sweepTo(lp.frequency, t, 5200, 1800 + 1200 * vel, 0.35);
    const oscs = [osc(v, 'sawtooth', f, -9), osc(v, 'sawtooth', f, 9)];
    oscs.forEach((o) => o.connect(lp));
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.26, 0.01, 0.3, 0.75, dur, 0.12);
    if (dur > 0.3) vibrato(v, oscs, t, end, 5.5, 14, 0.25);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  /** Sequencer pluck (synthwave arps). */
  synthPluck(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3000, 3.5);
    sweepTo(lp.frequency, t, 600 + 4200 * vel, 380, 0.18);
    const a = osc(v, 'sawtooth', f, -6);
    const b = osc(v, 'square', f, 6);
    const bg = gainNode(v, 0.5);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluckEnv(g, t, vel * 0.38, 0.002, 0.22);
    g.setTargetAtTime(0, t + dur, 0.05);
    const end = t + Math.min(dur + 0.35, 1.4);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Warm analog pad: three detuned saws through a soft low-pass. */
  pad(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1500, 0.6);
    const oscs = [-11, 0, 10].map((c) => osc(v, 'sawtooth', f, c));
    oscs.forEach((o) => o.connect(lp));
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.11, 0.5, 1, 1, dur, 0.6);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  /** Dark cinematic pad with a slow filter breath. */
  darkPad(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 500, 1.2);
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(1100, t + Math.max(0.6, dur * 0.5));
    lp.frequency.linearRampToValueAtTime(500, t + Math.max(1, dur));
    const oscs = [osc(v, 'sawtooth', f, -8), osc(v, 'sawtooth', f, 8), osc(v, 'triangle', f / 2)];
    oscs.forEach((o) => o.connect(lp));
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.09, 0.7, 1, 1, dur, 0.8);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
};

/** Bird call for the garden: a few quick frequency-modulated chirps. */
export function birdCall(dest, t, kind, vel) {
  const v = voice(dest);
  const o = osc(v, 'sine', 3000);
  o.connect(v.out);
  const f = o.frequency;
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  let at = t;
  const n = 2 + (kind % 4);
  const base = 2600 + (kind % 5) * 380;
  for (let i = 0; i < n; i++) {
    const len = 0.045 + (kind % 3) * 0.02;
    const up = (kind + i) % 2 === 0;
    f.setValueAtTime(base * (up ? 0.8 : 1.3), at);
    f.exponentialRampToValueAtTime(base * (up ? 1.35 : 0.85), at + len);
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(vel, at + 0.008);
    g.linearRampToValueAtTime(0, at + len);
    at += len + 0.03 + (kind % 2) * 0.04;
  }
  v.src(o, t, at + 0.02);
  v.done();
}

/** Distant thunder: a low noise roll with a crackle at the front. */
export function thunderRumble(dest, t, vel, len = 4) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.loop = true;
  const lp = filter(v, 'lowpass', 260, 0.9);
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(140, t + len);
  s.connect(lp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel * 0.5, t + 0.08);
  g.setTargetAtTime(vel * 0.8, t + 0.1, 0.3);
  g.setTargetAtTime(vel * 0.4, t + len * 0.3, len * 0.15);
  g.setTargetAtTime(0, t + len * 0.55, len * 0.18);
  v.src(s, t, t + len * 1.6, noiseOffset());
  v.done();
  for (let i = 0; i < 4; i++) {
    hiss(dest, t + 0.02 + i * 0.07 + jitter() * 0.03, 'bandpass', 900 + i * 250, 0.8, 0.05, vel * 0.25 / (i + 1));
  }
  tone(dest, t, 55, 32, len * 0.25, vel * 0.5, 'sine', len * 0.3);
}
