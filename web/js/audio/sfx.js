// Ruthless Reversi: synthesised sound effects.
//
// playSfx(ctx, mixer, name, opts) plays one effect through the sfx bus. Discs
// are modelled as a few damped resonant modes plus contact noise and a board
// thump; musical stings reuse the music instruments; crowd sounds (applause,
// "ooh", cheering) are rendered once per context into buffers by small DSP
// routines and then played with a single buffer source.
//
// opts: { index (flip cascade position), amount 0..1 (applause), pan -1..1,
//         volume 0..1 }

import { voice, noiseGen, cachedBuffer, duck } from './core.js';
import {
  INSTRUMENTS as I, tone, hiss, partials, filter, osc, noiseSrc, drum, thunderRumble, mtof, jitter,
} from './synth.js';

const MAX_ACTIVE = 28;
const IMPORTANT = new Set(['win', 'lose', 'draw', 'levelUp', 'champion', 'cornerTake', 'thunder']);
const MIN_GAP = {
  hover: 0.04, click: 0.03, tick: 0.05, xpTick: 0.03, typewriter: 0.025, flip: 0.012, place: 0.02, invalid: 0.12,
};

const states = new WeakMap(); // ctx -> { active, last: Map, tock }
const st = (ctx) => {
  let s = states.get(ctx);
  if (!s) {
    s = { active: 0, last: new Map(), tock: false };
    states.set(ctx, s);
  }
  return s;
};

const rnd = (a, b) => a + (jitter() + 0.5) * (b - a);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** A disc hitting the board: resonant modes + contact noise + board thump. */
function clack(d, t, vel, pitch = 1, heavy = 0) {
  const modes = [[1850, 0.42, 0.03], [3020, 0.22, 0.022], [4710, 0.1, 0.014], [6900, 0.05, 0.008]];
  for (const [f, a, tau] of modes) {
    const ff = f * pitch * rnd(0.98, 1.02);
    tone(d, t, ff * 1.01, ff, tau * (1 + heavy), vel * a, 'sine', 0.004);
  }
  hiss(d, t, 'bandpass', 3200 * pitch, 1.1, 0.0035, vel * 0.55);
  tone(d, t, 170 * (1 - heavy * 0.3), 115 * (1 - heavy * 0.3), 0.045 + heavy * 0.08, vel * (0.5 + heavy * 0.5), 'sine', 0.02);
  hiss(d, t, 'lowpass', 900, 0.7, 0.012 + heavy * 0.02, vel * 0.25);
}

/** Band-passed noise whose centre follows `freqs` over `dur` (a whoosh). */
function sweep(d, t, dur, freqs, vel, q = 1.4, shape = 'hump') {
  const v = voice(d);
  const s = noiseSrc(v);
  const bp = filter(v, 'bandpass', freqs[0], q);
  bp.frequency.setValueAtTime(freqs[0], t);
  freqs.slice(1).forEach((f, i) => {
    bp.frequency.exponentialRampToValueAtTime(f, t + (dur * (i + 1)) / (freqs.length - 1));
  });
  s.connect(bp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0.0001, t);
  if (shape === 'reverse') { // swell, then cut
    g.exponentialRampToValueAtTime(vel, t + dur * 0.92);
    g.linearRampToValueAtTime(0, t + dur);
  } else {
    g.linearRampToValueAtTime(vel, t + dur * 0.4);
    g.linearRampToValueAtTime(0, t + dur);
  }
  v.src(s, t, t + dur + 0.02, rnd(0.1, 1.5));
  v.done();
}

/** Pitch-swept sine blip. */
function blip(d, t, f0, f1, vel, dur, type = 'sine') {
  const v = voice(d);
  const o = osc(v, type, f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + 0.004);
  g.setTargetAtTime(0, t + dur * 0.6, dur * 0.25);
  v.src(o, t, t + dur * 2);
  v.done();
}

function chime(d, t, midi, vel, tau = 0.6) {
  const f = mtof(midi);
  partials(d, t, [[f, 0.3, tau], [f * 2.76, 0.12, tau * 0.35], [f * 5.4, 0.05, tau * 0.15]], vel);
}

/** High glassy shimmer: a cluster of quiet detuned partials. */
function shimmer(d, t, vel, dur = 1.2, base = 2200) {
  const list = [];
  for (let k = 0; k < 7; k++) list.push([base * (1 + k * 0.37) * rnd(0.99, 1.01), 0.1, dur * rnd(0.3, 0.6)]);
  partials(d, t, list, vel, 0.02);
  hiss(d, t, 'highpass', 9000, 0.7, dur * 0.25, vel * 0.08, 0.05);
}

function brassChord(d, t, notes, vel, dur) {
  notes.forEach((m, i) => (m >= 66 ? I.trumpet : m >= 55 ? I.horn : I.trombone)(d, t + i * 0.004, m, vel * (i ? 0.75 : 1), dur));
}

function playBuffer(d, t, buf, vel, rate = 1) {
  const v = voice(d, vel);
  const s = v.ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = rate;
  s.connect(v.out);
  v.src(s, t, t + buf.duration / rate + 0.02);
  v.done();
}

// ---------------------------------------------------------------------------
// Pre-rendered crowd buffers
// ---------------------------------------------------------------------------

/** RBJ band-pass biquad as a per-sample closure. */
function bandpass(freq, q, rate) {
  const w = (2 * Math.PI * freq) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function makeBuffer(ctx, seconds, fill) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(2, Math.floor(rate * seconds), rate);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  fill(L, R, rate);
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (peak > 0) {
    const k = 0.9 / peak;
    for (let i = 0; i < L.length; i++) {
      L[i] *= k;
      R[i] *= k;
    }
  }
  return buf;
}

/** Many hands clapping: each clap a short filtered burst, density swelling then thinning. */
function applauseBuffer(ctx) {
  return makeBuffer(ctx, 4.5, (L, R, rate) => {
    const r = noiseGen(1234);
    const u = () => (r() + 1) / 2;
    const people = 26;
    for (let p = 0; p < people; p++) {
      const pan = 0.1 + u() * 0.8;
      const f = 900 + u() * 1600;
      const q = 0.9 + u() * 0.8;
      const bp = bandpass(f, q, rate);
      const period = 0.17 + u() * 0.12;
      let at = u() * 0.25;
      const stop = 2.6 + u() * 1.6;
      while (at < stop) {
        const i0 = Math.floor(at * rate);
        const fade = Math.min(1, at / 0.3) * Math.max(0, Math.min(1, (stop - at) / 1.2));
        const amp = (0.5 + u() * 0.5) * fade;
        const n = Math.floor(0.025 * rate);
        for (let i = 0; i < n && i0 + i < L.length; i++) {
          const s = bp(r()) * Math.exp(-i / (0.004 * rate)) * amp;
          L[i0 + i] += s * (1 - pan);
          R[i0 + i] += s * pan;
        }
        at += period * (0.85 + u() * 0.3);
      }
    }
  });
}

/** Voiced crowd through two vowel formants (gasp "ooh" or cheering "yeah"). */
function crowdVoices(L, R, rate, n, { f1, f2, start, dur, pitch, glide, seed, amp = 1 }) {
  const r = noiseGen(seed);
  const u = () => (r() + 1) / 2;
  for (let v = 0; v < n; v++) {
    const s0 = start[0] + u() * (start[1] - start[0]);
    const d = dur[0] + u() * (dur[1] - dur[0]);
    const f0 = pitch[0] + u() * (pitch[1] - pitch[0]);
    const F1 = bandpass(f1 * (0.85 + u() * 0.3), 5, rate);
    const F2 = bandpass(f2 * (0.85 + u() * 0.3), 7, rate);
    const pan = 0.1 + u() * 0.8;
    const a = (0.35 + u() * 0.65) * amp;
    const i0 = Math.floor(s0 * rate);
    const len = Math.min(L.length - i0, Math.floor(d * rate));
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const f = f0 * (1 + glide * Math.sin(Math.PI * Math.min(1, x * 1.3))) * (1 + 0.012 * Math.sin((i / rate) * 31));
      ph += f / rate;
      const saw = (ph % 1) * 2 - 1;
      const src = saw * 0.7 + r() * 0.35;
      const env = Math.min(1, x * 6) * Math.pow(1 - x, 1.3);
      const s = (F1(src) + 0.5 * F2(src)) * env * a;
      L[i0 + i] += s * (1 - pan);
      R[i0 + i] += s * pan;
    }
  }
}

function gaspBuffer(ctx) {
  return makeBuffer(ctx, 1.9, (L, R, rate) => {
    crowdVoices(L, R, rate, 18, { f1: 380, f2: 820, start: [0, 0.12], dur: [0.9, 1.6], pitch: [140, 300], glide: 0.3, seed: 55 });
    const r = noiseGen(66); // the intake of breath
    let lp = 0;
    for (let i = 0; i < 0.25 * rate; i++) {
      lp += 0.3 * (r() - lp);
      const s = lp * 0.25 * Math.sin((Math.PI * i) / (0.25 * rate));
      L[i] += s;
      R[i] += s;
    }
  });
}

function cheerBuffer(ctx) {
  return makeBuffer(ctx, 3.2, (L, R, rate) => {
    crowdVoices(L, R, rate, 24, { f1: 700, f2: 1500, start: [0, 0.4], dur: [1, 2.4], pitch: [160, 380], glide: 0.25, seed: 77 });
    const r = noiseGen(88);
    const u = () => (r() + 1) / 2;
    for (let k = 0; k < 90; k++) { // claps inside the cheer
      const at = 0.1 + u() * 2.7;
      const i0 = Math.floor(at * rate);
      const bp = bandpass(900 + u() * 1500, 1.2, rate);
      const pan = 0.1 + u() * 0.8;
      const amp = (0.4 + u() * 0.6) * (1 - at / 3.2);
      for (let i = 0; i < 0.02 * rate && i0 + i < L.length; i++) {
        const s = bp(r()) * Math.exp(-i / (0.004 * rate)) * amp * 1.5;
        L[i0 + i] += s * (1 - pan);
        R[i0 + i] += s * pan;
      }
    }
    let ph = 0; // a whistle
    const w0 = Math.floor(0.55 * rate);
    const wl = Math.floor(0.6 * rate);
    for (let i = 0; i < wl && w0 + i < L.length; i++) {
      const x = i / wl;
      ph += (1800 + 1000 * Math.sin(Math.PI * x)) / rate;
      const s = Math.sin(2 * Math.PI * ph) * 0.1 * Math.sin(Math.PI * x);
      L[w0 + i] += s * 0.35;
      R[w0 + i] += s;
    }
  });
}

const crowd = (ctx, key) => cachedBuffer(ctx, `sfx:${key}`, { applause: applauseBuffer, gasp: gaspBuffer, cheer: cheerBuffer }[key]);

// ---------------------------------------------------------------------------
// The effects: (dest, time, opts, ctx, mixer) -> length in seconds
// ---------------------------------------------------------------------------

const VERB = {
  place: 0.08, flip: 0.1, cornerTake: 0.25, win: 0.35, lose: 0.3, draw: 0.3, levelUp: 0.35, hint: 0.35,
  champion: 0.5, thunder: 0.3, applause: 0.2, cheer: 0.2, gasp: 0.25, open: 0.15, close: 0.15, xpTick: 0.15,
};

const SFX = {
  place(d, t) {
    clack(d, t, rnd(0.75, 0.92), rnd(0.95, 1.05));
    return 0.35;
  },
  flip(d, t, o) {
    const i = Math.max(0, Math.min(PENTA.length - 1, Math.floor(Number(o.index) || 0)));
    const up = Math.pow(2, PENTA[i] / 12);
    sweep(d, t, 0.11, [700 * Math.sqrt(up), 3200 * Math.sqrt(up)], 0.32, 1.6);
    const tt = t + 0.085;
    clack(d, tt, 0.55, 1.05 * Math.pow(up, 0.25));
    chime(d, tt, 84 + PENTA[i], 0.35, 0.25);
    return 0.5;
  },
  cornerTake(d, t, o, ctx, mixer) {
    duck(mixer, 0.35, 0.5, 0.8);
    clack(d, t, 0.75, 0.85, 1);
    tone(d, t, 95, 42, 0.2, 0.65, 'sine', 0.08);
    hiss(d, t, 'lowpass', 1600, 0.7, 0.05, 0.5);
    [79, 84, 88, 91].forEach((m, k) => chime(d, t + 0.06 + k * 0.05, m, 0.35, 0.7));
    shimmer(d, t + 0.1, 0.4, 1.4);
    return 2;
  },
  invalid(d, t) {
    [0, 0.11].forEach((dt, k) => {
      const v = voice(d);
      const o = osc(v, 'square', k ? 139 : 147);
      const lp = filter(v, 'lowpass', 600, 0.8);
      o.connect(lp).connect(v.out);
      const g = v.out.gain;
      g.setValueAtTime(0, t + dt);
      g.linearRampToValueAtTime(0.12, t + dt + 0.012);
      g.setValueAtTime(0.12, t + dt + 0.07);
      g.linearRampToValueAtTime(0, t + dt + 0.095);
      v.src(o, t + dt, t + dt + 0.11);
      v.done();
    });
    return 0.35;
  },
  pass(d, t) {
    sweep(d, t, 0.32, [500, 1800, 700], 0.38, 1.2);
    I.marimba(d, t + 0.12, 74, 0.55);
    I.marimba(d, t + 0.27, 69, 0.5);
    return 0.8;
  },
  hover(d, t) {
    tone(d, t, 3100, 3000, 0.008, 0.09, 'sine', 0.005);
    return 0.08;
  },
  click(d, t) {
    hiss(d, t, 'bandpass', 2800, 1.4, 0.004, 0.35);
    tone(d, t, 1450, 1380, 0.012, 0.2, 'sine', 0.008);
    return 0.1;
  },
  open(d, t) {
    sweep(d, t, 0.26, [400, 2600], 0.4, 1.3);
    chime(d, t + 0.16, 88, 0.3, 0.35);
    return 0.6;
  },
  close(d, t) {
    sweep(d, t, 0.22, [2400, 450], 0.38, 1.3);
    tone(d, t + 0.18, 220, 150, 0.04, 0.25, 'sine', 0.03);
    return 0.5;
  },
  hint(d, t) {
    [91, 95, 98, 103].forEach((m, k) => I.celesta(d, t + k * 0.06, m, 0.55 - k * 0.06));
    shimmer(d, t + 0.05, 0.3, 0.9, 3200);
    return 1.1;
  },
  undo(d, t) {
    sweep(d, t, 0.3, [3000, 600], 0.7, 1.3, 'reverse');
    blip(d, t + 0.28, 900, 520, 0.22, 0.08, 'triangle');
    return 0.5;
  },
  win(d, t, o, ctx, mixer) {
    duck(mixer, 0.65, 2.2, 1.2);
    for (let k = 0; k < 10; k++) drum(d, t + k * 0.035, 'snare', k % 2 ? 'g' : 's', 0.25 + k * 0.05);
    [72, 76, 79].forEach((m, k) => brassChord(d, t + k * 0.13, [m, m - 12], 0.8, 0.11));
    brassChord(d, t + 0.39, [84, 79, 76, 72, 60, 48], 1, 1.3);
    drum(d, t + 0.39, 'crash', 'x', 0.9);
    drum(d, t + 0.39, 'timpani', 't', 0.9, Math.pow(2, 7 / 12));
    [84, 88, 91, 96].forEach((m, k) => I.glock(d, t + 0.45 + k * 0.08, m, 0.5));
    playBuffer(d, t + 0.4, crowd(ctx, 'cheer'), 0.22);
    return 3.6;
  },
  lose(d, t, o, ctx, mixer) {
    duck(mixer, 0.6, 2.4, 1.2);
    const notes = [62, 61, 60];
    notes.forEach((m, k) => I.muted(d, t + k * 0.42, m, 0.7, 0.34));
    I.muted(d, t + 1.26, 59, 0.75, 1.3);
    I.vibes(d, t + 1.26, 47, 0.4, 1.2);
    I.vibes(d, t + 1.26, 55, 0.3, 1.2);
    return 3.2;
  },
  draw(d, t, o, ctx, mixer) {
    duck(mixer, 0.5, 1.2, 1);
    I.vibes(d, t, 72, 0.6, 0.5);
    I.vibes(d, t + 0.18, 79, 0.55, 0.5);
    I.vibes(d, t + 0.4, 74, 0.5, 1.2);
    I.vibes(d, t + 0.4, 79, 0.45, 1.2);
    chime(d, t + 0.4, 91, 0.25, 0.8);
    return 2.2;
  },
  levelUp(d, t, o, ctx, mixer) {
    duck(mixer, 0.6, 1.6, 1.1);
    [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, k) => I.harp(d, t + k * 0.045, m, 0.7, 0.6));
    brassChord(d, t + 0.38, [84, 79, 76, 72, 60], 0.9, 0.9);
    drum(d, t + 0.38, 'crash', 'x', 0.7);
    [96, 100, 103, 108].forEach((m, k) => chime(d, t + 0.45 + k * 0.07, m, 0.45, 0.7));
    shimmer(d, t + 0.4, 0.5, 1.6);
    return 2.6;
  },
  xpTick(d, t) {
    blip(d, t, mtof(95), mtof(95), 0.11, 0.05, 'square');
    blip(d, t + 0.045, mtof(100), mtof(100), 0.11, 0.09, 'square');
    chime(d, t + 0.045, 100, 0.25, 0.2);
    return 0.35;
  },
  applause(d, t, o, ctx) {
    const amount = Math.min(1, Math.max(0, o.amount === undefined ? 0.7 : Number(o.amount) || 0));
    const buf = crowd(ctx, 'applause');
    const v = voice(d, 0.25 + 0.6 * amount);
    const s = v.ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rnd(0.95, 1.05);
    s.connect(v.out);
    const len = 1.2 + 3 * amount; // a smaller crowd claps for a shorter time
    v.out.gain.setValueAtTime(0.25 + 0.6 * amount, t + len - 0.6);
    v.out.gain.linearRampToValueAtTime(0, t + len);
    v.src(s, t, t + len + 0.02);
    v.done();
    return len;
  },
  gasp(d, t, o, ctx) {
    playBuffer(d, t, crowd(ctx, 'gasp'), 0.55, rnd(0.96, 1.04));
    return 2;
  },
  cheer(d, t, o, ctx) {
    playBuffer(d, t, crowd(ctx, 'cheer'), 0.6, rnd(0.97, 1.03));
    return 3.3;
  },
  tick(d, t, o, ctx) {
    const s = st(ctx);
    s.tock = !s.tock;
    const f = s.tock ? 2400 : 2050;
    tone(d, t, f, f * 0.97, 0.012, 0.3, 'sine', 0.004);
    hiss(d, t, 'bandpass', f * 1.6, 2, 0.004, 0.2);
    tone(d, t, 900, 800, 0.01, 0.1, 'triangle', 0.005);
    return 0.1;
  },
  timeWarning(d, t) {
    [0, 0.16].forEach((dt) => {
      partials(d, t + dt, [[1320, 0.3, 0.08], [2640, 0.08, 0.05], [3960, 0.03, 0.03]], 0.8, 0.003);
    });
    return 0.5;
  },
  thunder(d, t, o, ctx, mixer) {
    duck(mixer, 0.25, 1, 1.5);
    hiss(d, t, 'highpass', 1800, 0.7, 0.06, 0.6, 0.002); // the crack
    hiss(d, t + 0.03, 'bandpass', 3200, 0.8, 0.12, 0.35);
    thunderRumble(d, t + 0.05, 1, 5);
    return 7;
  },
  champion(d, t, o, ctx, mixer) {
    duck(mixer, 0.7, 2.6, 1.5);
    sweep(d, t, 0.9, [300, 5000], 0.3, 0.8, 'reverse');
    const tg = t + 0.9;
    const f = 82;
    partials(d, tg, [ // gong: inharmonic, slowly decaying, beating partials
      [f, 0.55, 2.2], [f * 1.005, 0.3, 2], [f * 1.48, 0.35, 1.6], [f * 2.02, 0.3, 1.4], [f * 2.67, 0.25, 1.1],
      [f * 3.41, 0.2, 0.9], [f * 4.12, 0.14, 0.7], [f * 5.38, 0.1, 0.5], [f * 6.9, 0.06, 0.35],
    ], 1, 0.008);
    drum(d, tg, 'boom', 'x', 1);
    hiss(d, tg, 'bandpass', 2500, 0.6, 0.6, 0.12, 0.01);
    brassChord(d, tg + 0.02, [50, 49, 43, 38], 0.7, 1.6);
    return 6.5;
  },
  typewriter(d, t) {
    const p = rnd(0.9, 1.12);
    hiss(d, t, 'bandpass', 3600 * p, 1.6, 0.006, 0.35);
    tone(d, t, 1300 * p, 1100 * p, 0.012, 0.18, 'triangle', 0.006);
    tone(d, t + 0.004, 160, 120, 0.02, 0.22, 'sine', 0.01);
    return 0.12;
  },
  whoosh(d, t) {
    sweep(d, t, 0.42, [300, 2600, 600], 0.5, 1.3);
    return 0.55;
  },
};

/** Effect names (for settings / dev pages). */
export const SFX_NAMES = Object.keys(SFX);

/**
 * Play an effect. Ignored for unknown names, when the same effect was just
 * triggered (hover spam) or when too many effects are sounding already.
 */
export function playSfx(ctx, mixer, name, opts = {}) {
  const fn = SFX[name];
  if (!ctx || !mixer || !fn || ctx.state === 'closed') return false;
  const s = st(ctx);
  const now = ctx.currentTime;
  const last = s.last.get(name);
  if (last !== undefined && now - last < (MIN_GAP[name] ?? 0.02) && now >= last) return false;
  if (s.active >= MAX_ACTIVE && !IMPORTANT.has(name)) return false;
  s.last.set(name, now);

  const out = ctx.createGain();
  out.gain.value = Math.min(1, Math.max(0, opts.volume === undefined ? 1 : Number(opts.volume) || 0));
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.min(1, Math.max(-1, Number(opts.pan) || 0));
  const send = ctx.createGain();
  send.gain.value = VERB[name] ?? 0.06;
  out.connect(pan).connect(mixer.sfxBus);
  pan.connect(send).connect(mixer.sfxVerbIn);

  const t = now + 0.004;
  const len = fn(out, t, opts, ctx, mixer);

  // A silent clock source tells us, sample-accurately and also offline, when
  // the effect is over so its routing nodes can be released.
  s.active++;
  const clock = ctx.createConstantSource();
  const mute = ctx.createGain();
  mute.gain.value = 0;
  clock.connect(mute).connect(out);
  clock.onended = () => {
    s.active--;
    [clock, mute, out, pan, send].forEach((n) => n.disconnect());
  };
  clock.start(t);
  clock.stop(t + len + 1.5);
  return true;
}

