// Ruthless Reversi: procedural music runtime.
//
// A Track plays one definition from styles.js. Time grid: one step is a
// sixteenth note; a bar has 16 steps (4/4) or 12 (3/4). A lookahead scheduler
// (setTimeout every 25 ms, notes placed up to 120 ms ahead in AudioContext
// time) walks through the form intro → A → B → … and loops back seamlessly.
// Tracks crossfade with equal-power curves.
//
// Each part of the arrangement has its own gain/pan (and optional low-pass,
// reverb and delay sends). Layers switch on and off at bar lines according
// to the intensity (0..1) the game sets, so tension rises without clicks.

import { noiseGen, cachedBuffer } from './core.js';
import {
  INSTRUMENTS, drum, ensureKit, birdCall, thunderRumble, jitter, KIT_STROKES,
} from './synth.js';
import {
  rngFrom, mod12, nearestIn, voicing, chordInBar, planPhrases, realise, harmonyLine, guideTones,
  walkBar, degreeToMidi, SCALES,
} from './theory.js';
import { buildDef } from './styles.js';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;

/** Comfortable melodic range per lead instrument. */
export const LEAD_RANGE = {
  flute: [72, 91], whistle: [74, 93], oboe: [65, 84], clarinet: [58, 79], violin: [67, 88], viola: [58, 76],
  cello: [48, 67], accordion: [64, 84], bandoneon: [60, 79], vibes: [64, 84], sax: [58, 77], muted: [62, 79],
  trumpet: [64, 81], horn: [55, 72], nylon: [60, 79], rhodes: [62, 80], feltPiano: [62, 84], piano: [64, 86],
  chip: [67, 88], chipThin: [67, 88], sawLead: [62, 82], twang: [57, 79], organ: [60, 81], glock: [79, 100],
  harpsichord: [64, 86], synthPluck: [62, 82],
};

/** Instruments that a 'brass' section part spreads over. */
function playInst(name, d, t, m, vel, dur) {
  if (name === 'brass') {
    (m >= 66 ? INSTRUMENTS.trumpet : m >= 55 ? INSTRUMENTS.horn : INSTRUMENTS.trombone)(d, t, m, vel, dur);
    return;
  }
  const fn = INSTRUMENTS[name];
  if (fn) fn(d, t, m, vel, dur);
}

// ---------------------------------------------------------------------------
// Ambience loops (generated once per context)
// ---------------------------------------------------------------------------

function loopBuffer(ctx, seconds, fill) {
  const rate = ctx.sampleRate;
  const n = Math.floor(seconds * rate);
  const xf = Math.floor(0.25 * rate);
  const L = new Float32Array(n + xf);
  const R = new Float32Array(n + xf);
  fill(L, R, rate);
  const buf = ctx.createBuffer(2, n, rate);
  const bl = buf.getChannelData(0);
  const br = buf.getChannelData(1);
  for (let i = 0; i < n; i++) {
    bl[i] = L[i];
    br[i] = R[i];
  }
  for (let i = 0; i < xf; i++) { // fold the tail into the head: seamless loop
    const a = i / xf;
    bl[i] = L[i] * a + L[n + i] * (1 - a);
    br[i] = R[i] * a + R[n + i] * (1 - a);
  }
  return buf;
}

function vinylBuffer(ctx) {
  return loopBuffer(ctx, 5, (L, R) => {
    const rnd = noiseGen(777);
    let lp = 0;
    for (let i = 0; i < L.length; i++) { // soft band-limited surface hiss
      lp += 0.12 * (rnd() - lp);
      L[i] = lp * 0.25;
      R[i] = lp * 0.22;
    }
    for (let k = 0; k < 140; k++) { // crackles and the odd pop
      const at = Math.floor(Math.abs(rnd()) * (L.length - 400));
      const amp = 0.15 + Math.abs(rnd()) * (k % 9 === 0 ? 0.9 : 0.35);
      const len = 12 + Math.floor(Math.abs(rnd()) * 50);
      const pan = 0.5 + rnd() * 0.4;
      for (let i = 0; i < len; i++) {
        const x = rnd() * amp * Math.exp(-i / (len / 4));
        L[at + i] += x * (1 - pan);
        R[at + i] += x * pan;
      }
    }
  });
}

function rainBuffer(ctx) {
  return loopBuffer(ctx, 7, (L, R, rate) => {
    const rl = noiseGen(31337);
    const rr = noiseGen(4242);
    let a = 0;
    let b = 0;
    let c = 0;
    let d = 0;
    for (let i = 0; i < L.length; i++) { // two decorrelated low-passed noises
      a += 0.08 * (rl() - a);
      b += 0.5 * (a - b);
      c += 0.08 * (rr() - c);
      d += 0.5 * (c - d);
      const swell = 0.8 + 0.2 * Math.sin((i / rate) * 0.7);
      L[i] = (a - b * 0.6) * 0.9 * swell;
      R[i] = (c - d * 0.6) * 0.9 * swell;
    }
    const rnd = noiseGen(99);
    for (let k = 0; k < 900; k++) { // droplets on the window
      const at = Math.floor(Math.abs(rnd()) * (L.length - 600));
      const f = 2500 + Math.abs(rnd()) * 4000;
      const amp = 0.04 + Math.abs(rnd()) * 0.12;
      const pan = 0.5 + rnd() * 0.45;
      for (let i = 0; i < 300; i++) {
        const s = Math.sin((2 * Math.PI * f * i) / rate) * amp * Math.exp(-i / 50);
        L[at + i] += s * (1 - pan);
        R[at + i] += s * pan;
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Track
// ---------------------------------------------------------------------------

class Track {
  constructor(player, def, start) {
    const { ctx, mixer } = player;
    this.player = player;
    this.ctx = ctx;
    this.def = def;
    this.spb = def.spb;
    this.stepDur = 60 / def.bpm / 4;
    this.t0 = start;
    this.nextTime = start;
    this.si = 0;
    this.ss = 0;
    this.pass = 0;
    this.stopAt = Infinity;
    this.rng = rngFrom(def.seed ^ 0x5bd1e995);
    this.material = new Map();
    this.intensity = 0.5;

    const g = (v) => {
      const n = ctx.createGain();
      n.gain.value = v;
      return n;
    };
    this.fade = g(0);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = def.tone;
    tone.Q.value = 0.5;
    this.fade.connect(tone).connect(mixer.musicBus);
    const verbHp = ctx.createBiquadFilter(); // keep bass and kick out of the reverb
    verbHp.type = 'highpass';
    verbHp.frequency.value = 280;
    const send = g(def.verb);
    this.fade.connect(verbHp).connect(send).connect(mixer.musicVerbIn);
    this.verbIn = verbHp;
    this.graph = [this.fade, tone, verbHp, send];

    this.delayIn = null;
    if (def.delay) {
      const beat = 60 / def.bpm;
      const dl = ctx.createDelay(2);
      dl.delayTime.value = def.delay.sec || beat * def.delay.beats;
      const fb = g(def.delay.fb);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const wet = g(0.5);
      this.delayIn = g(1);
      this.delayIn.connect(dl).connect(lp).connect(fb).connect(dl);
      lp.connect(wet).connect(this.fade);
      this.graph.push(dl, fb, lp, wet, this.delayIn);
    }

    if (def.ambience) {
      const amb = ctx.createBufferSource();
      amb.buffer = cachedBuffer(ctx, def.ambience.kind, def.ambience.kind === 'rain' ? rainBuffer : vinylBuffer);
      amb.loop = true;
      const ag = g(def.ambience.level);
      amb.connect(ag).connect(this.fade);
      amb.start(start);
      this.ambience = amb;
      this.graph.push(amb, ag);
    }

    const keep = player.partFilter;
    this.parts = def.parts.filter((p) => !keep || keep(p)).map((p) => {
      const bus = g(p.vol);
      let head = bus;
      if (p.lp) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = p.lp;
        f.Q.value = 0.6;
        head.connect(f);
        head = f;
        this.graph.push(f);
      }
      const pan = ctx.createStereoPanner();
      pan.pan.value = p.pan || 0;
      head.connect(pan).connect(this.fade);
      this.graph.push(bus, pan);
      if (p.dly && this.delayIn) {
        const s = g(p.dly);
        pan.connect(s).connect(this.delayIn);
        this.graph.push(s);
      }
      if (p.verb && p.verb > 1) {
        const s = g((p.verb - 1) * def.verb);
        pan.connect(s).connect(mixer.musicVerbIn);
        this.graph.push(s);
      }
      return { ...p, bus, on: true, prev: null, lastBass: null, walk: null, chordSym: null, voiced: null };
    });
  }

  get section() {
    return this.def.sections[this.si];
  }

  fadeTo(target, sec) {
    const p = this.fade.gain;
    const now = this.ctx.currentTime;
    const from = p.value;
    p.cancelScheduledValues(now);
    const n = 32;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      const shape = target > from ? Math.sin((x * Math.PI) / 2) : 1 - Math.cos((x * Math.PI) / 2);
      curve[i] = from + (target - from) * shape;
    }
    p.setValueAtTime(from, now);
    p.setValueCurveAtTime(curve, now + 0.001, Math.max(0.02, sec));
  }

  nextSi(si) {
    return si + 1 < this.def.sections.length ? si + 1 : this.def.loopTo;
  }

  /** Chord at `ahead` steps from the current position (crossing sections). */
  chordAhead(ahead) {
    let si = this.si;
    let s = this.ss + ahead;
    let guard = 0;
    while (s >= this.def.sections[si].bars * this.spb && guard++ < 8) {
      s -= this.def.sections[si].bars * this.spb;
      si = this.nextSi(si);
    }
    const sec = this.def.sections[si];
    const bar = sec.chords[Math.floor(s / this.spb) % sec.chords.length];
    return chordInBar(bar, s % this.spb, this.spb);
  }

  scheduleUntil(limit) {
    const now = this.ctx.currentTime;
    if (this.nextTime < now - 0.08) { // timer starved: skip ahead on the grid
      const missed = Math.ceil((now - this.nextTime) / this.stepDur);
      for (let i = 0; i < missed; i++) this.advance();
    }
    while (this.nextTime < limit && this.nextTime < this.stopAt) {
      this.playStep(this.nextTime);
      this.advance();
    }
  }

  advance() {
    this.nextTime += this.stepDur;
    this.ss++;
    if (this.ss >= this.section.bars * this.spb) {
      this.ss = 0;
      const nsi = this.nextSi(this.si);
      if (nsi <= this.si) this.pass++;
      this.si = nsi;
    }
  }

  playStep(time) {
    const sec = this.section;
    const s = this.ss;
    const spb = this.spb;
    const bar = Math.floor(s / spb);
    const inBar = s % spb;
    const lastBar = bar === sec.bars - 1;
    const intensity = Math.max(this.intensity, this.def.minIntensity);
    // swing: delay the off-beat eighth (and/or off sixteenths)
    let t = time;
    if (inBar % 4 === 2) t += this.def.swing8 * this.stepDur * (2 / 3);
    if (inBar % 2 === 1) t += this.def.swing16 * this.stepDur;
    if (inBar === 0) {
      for (const p of this.parts) {
        p.on = intensity >= p.min && (p.max >= 1 || intensity < p.max);
      }
    }
    for (const p of this.parts) {
      if (!p.on || !p.in.includes(sec.type)) continue;
      if (p.once && bar > 0) continue;
      switch (p.kind) {
        case 'drum': this.drum(p, sec, bar, inBar, lastBar, t, intensity); break;
        case 'bass': this.bass(p, sec, bar, inBar, t); break;
        case 'comp': this.comp(p, sec, bar, inBar, t); break;
        case 'arp': this.arp(p, sec, bar, inBar, t); break;
        case 'pad': this.pad(p, sec, bar, inBar, t); break;
        case 'walk': this.walkStep(p, sec, bar, inBar, t); break;
        case 'boogie': this.boogie(p, sec, bar, inBar, t); break;
        case 'lead': this.lead(p, sec, s, t); break;
        case 'harmony': this.harmony(p, sec, s, t); break;
        case 'counter': this.counter(p, sec, s, t); break;
        case 'birds': this.birds(p, inBar, t); break;
        case 'sparkle': this.sparkle(p, inBar, t); break;
        case 'thunder': this.thunder(p, inBar, t); break;
        default: break;
      }
    }
  }

  /** Pattern char for this part at (bar, step), honouring variants and fills. */
  charAt(p, bar, inBar, lastBar) {
    if (lastBar && p.fill) return p.fill[inBar % p.fill.length];
    const pats = p.pats;
    const pt = pats[(this.pass + this.si) % pats.length];
    return pt[(bar * this.spb + inBar) % pt.length];
  }

  holdAfter(p, bar, inBar) {
    const pt = p.pats[(this.pass + this.si) % p.pats.length];
    const at = bar * this.spb + inBar;
    let n = 1;
    while (n < 32 && pt[(at + n) % pt.length] === '-') n++;
    return n;
  }

  human(t, accent) {
    const tt = t + jitter() * 0.008;
    const vel = (accent ? 1 : 0.74) * (0.92 + (jitter() + 0.5) * 0.12);
    return [Math.max(this.ctx.currentTime, tt), vel];
  }

  chordAt(sec, bar, inBar) {
    return chordInBar(sec.chords[bar % sec.chords.length], inBar, this.spb);
  }

  /** Chord for a hit: late hits in a chord's span anticipate the next chord. */
  hitChord(sec, bar, inBar) {
    const barCh = sec.chords[bar % sec.chords.length];
    const seg = this.spb / barCh.length;
    const pos = inBar % seg;
    if (pos >= seg - 2 && seg >= 8) return this.chordAhead(seg - pos);
    return this.chordAt(sec, bar, inBar);
  }

  drum(p, sec, bar, inBar, lastBar, t, intensity) {
    const c = this.charAt(p, bar, inBar, lastBar);
    if (c === '.' || c === '-') return;
    const lc = c.toLowerCase();
    const strokes = KIT_STROKES[p.inst] || 'x';
    const stroke = strokes.includes(lc) ? lc : strokes[0];
    const [tt, vel] = this.human(t, c !== lc);
    let rate = 1;
    if (p.inst === 'timpani') {
      const ch = this.chordAt(sec, bar, inBar);
      const pc = lc === 'f' ? ch.pcs[2] : ch.root;
      rate = Math.pow(2, (mod12(pc - 5)) / 12); // F2 .. E3
    }
    drum(p.bus, tt, p.inst, stroke, vel * (0.8 + 0.3 * intensity), rate);
  }

  bassNote(p, pc, ref) {
    const r = ref ?? p.lastBass ?? p.lo + 7;
    let best = null;
    for (let x = p.lo; x <= p.hi; x++) {
      if (mod12(x) === pc && (best === null || Math.abs(x - r) < Math.abs(best - r))) best = x;
    }
    return best ?? p.lo + mod12(pc - p.lo);
  }

  bass(p, sec, bar, inBar, t) {
    const c = this.charAt(p, bar, inBar, false);
    if (c === '.' || c === '-') return;
    const ch = this.chordAt(sec, bar, inBar);
    const seg = this.spb / sec.chords[bar % sec.chords.length].length;
    const next = this.chordAhead(seg - (inBar % seg));
    const root = this.bassNote(p, ch.bass);
    let m;
    switch (c) {
      case 'F': case 'f': m = this.bassNote(p, ch.pcs[2], root); break;
      case 'O': case 'o': m = root + 12 <= p.hi + 7 ? root + 12 : root; break;
      case 'T': case 't': m = this.bassNote(p, ch.pcs[1], root); break;
      case 'N': m = this.bassNote(p, next.bass); break;
      case 'A': case 'a': {
        const target = this.bassNote(p, next.bass, root);
        m = target === root ? target + 2 : target + (target > root ? -1 : 1);
        break;
      }
      default: m = root;
    }
    if (c !== 'O' && c !== 'o') p.lastBass = m;
    const [tt, vel] = this.human(t, c === c.toUpperCase());
    const steps = this.holdAfter(p, bar, inBar);
    playInst(p.inst, p.bus, tt, m, vel, steps * this.stepDur * 0.92);
  }

  voiced(p, ch) {
    if (p.chordSym !== ch.sym || !p.voiced) {
      p.voiced = voicing(ch, p.lo, p.hi, p.voices || 4, p.prev);
      p.prev = p.voiced;
      p.chordSym = ch.sym;
    }
    return p.voiced;
  }

  comp(p, sec, bar, inBar, t) {
    const c = this.charAt(p, bar, inBar, false);
    if (c === '.' || c === '-') return;
    const ch = this.hitChord(sec, bar, inBar);
    const accent = c === c.toUpperCase();
    const [tt, vel] = this.human(t, accent);
    const steps = Math.max(this.holdAfter(p, bar, inBar), p.ring || 0);
    const dur = steps * this.stepDur * 0.9;
    const lc = c.toLowerCase();
    if (lc === 'b' || lc === 'f') {
      const bm = this.bassNote({ lo: p.lo - 14, hi: p.lo - 3, lastBass: p.lo - 9 }, lc === 'b' ? ch.bass : ch.pcs[2]);
      playInst(p.inst, p.bus, tt, bm, vel, dur * 1.4);
      return;
    }
    const v = this.voiced(p, ch);
    const strum = p.inst === 'nylon' || p.inst === 'twang' ? 0.008 : 0.003;
    const k = lc === 'x' ? 0.35 : 0.78;
    v.forEach((m, i) => playInst(p.inst, p.bus, tt + i * strum, m, vel * k * (i === v.length - 1 ? 1.08 : 1), lc === 'x' ? 0.05 : dur));
  }

  arp(p, sec, bar, inBar, t) {
    const c = this.charAt(p, bar, inBar, false);
    if (c === '.' || c === '-') return;
    const ch = this.hitChord(sec, bar, inBar);
    const v = this.voiced(p, ch);
    let m;
    if (c === 'b') m = this.bassNote({ lo: p.lo - 15, hi: p.lo - 3, lastBass: p.lo - 10 }, ch.bass);
    else if (c === 'f') m = this.bassNote({ lo: p.lo - 15, hi: p.lo - 3, lastBass: p.lo - 8 }, ch.pcs[2]);
    else {
      const k = Number(c) - 1;
      m = v[k % v.length] + 12 * Math.floor(k / v.length);
    }
    const [tt, vel] = this.human(t, inBar % 4 === 0);
    const steps = Math.max(this.holdAfter(p, bar, inBar), p.ring || 2);
    playInst(p.inst, p.bus, tt, m, vel * 0.9, steps * this.stepDur);
  }

  pad(p, sec, bar, inBar, t) {
    const barCh = sec.chords[bar % sec.chords.length];
    const seg = this.spb / barCh.length;
    if (inBar % seg !== 0) return;
    const ch = chordInBar(barCh, inBar, this.spb);
    const abs = bar * this.spb + inBar;
    const changed = abs === 0 || p.padSym !== ch.sym;
    if (!changed && !(inBar === 0 && (p.pulse || bar % 2 === 0))) return;
    const total = sec.bars * this.spb;
    const at = (x) => chordInBar(sec.chords[Math.floor(x / this.spb) % sec.chords.length], x % this.spb, this.spb);
    let len = seg;
    while (len < this.spb * 2 && abs + len < total && at(abs + len).sym === ch.sym) len += seg;
    if (p.pulse) len = Math.min(len, this.spb - inBar);
    p.padSym = ch.sym;
    p.chordSym = null; // fresh voice-led voicing on each strike
    const v = this.voiced(p, ch);
    v.forEach((m) => playInst(p.inst, p.bus, t, m, 0.8, len * this.stepDur));
  }

  walkStep(p, sec, bar, inBar, t) {
    if (inBar % 4 !== 0) return;
    if (inBar === 0 || !p.walk) {
      const barCh = sec.chords[bar % sec.chords.length];
      const next = this.chordAhead(this.spb - inBar);
      p.walk = walkBar(barCh, next, this.spb / 4, p.lastBass ?? p.lo + 9, p.lo, p.hi, this.rng);
    }
    const m = p.walk[inBar / 4];
    p.lastBass = m;
    const [tt, vel] = this.human(t, inBar % 8 === 0);
    playInst(p.inst, p.bus, tt, m, vel * 0.95, this.stepDur * 3.6);
  }

  boogie(p, sec, bar, inBar, t) {
    const every = p.every || 2;
    if (inBar % every !== 0) return;
    const ch = this.chordAt(sec, bar, inBar);
    const idx = Math.floor((bar * this.spb + inBar) / every) % p.seq.length;
    const tok = p.seq[idx];
    const third = ch.iv[1];
    const iv = { R: 0, 3: third, 5: 7, 6: 9, b7: 10, 8: 12 }[tok] ?? 0;
    const root = this.bassNote(p, ch.bass, p.lo + 5);
    const [tt, vel] = this.human(t, inBar % 8 === 0);
    playInst(p.inst, p.bus, tt, root + iv, vel, every * this.stepDur * 0.85);
  }

  // ---- melodic material ---------------------------------------------------

  leadRange(p, inst) {
    const r = LEAD_RANGE[inst] || [64, 84];
    const o = (p.oct || 0) * 12;
    return [r[0] + o, r[1] + o];
  }

  /** Lead notes for the current section (cached per section and pass parity). */
  leadNotes(sec, lo, hi) {
    const key = `L:${this.si}:${this.pass % 2}:${lo}:${hi}`;
    let notes = this.material.get(key);
    if (notes) return notes;
    const def = this.def;
    if (sec.melody === 'theme' && def.theme) {
      const major = sec.major;
      const rel = major ? SCALES.major : SCALES.minor;
      let tm = lo + 5 + mod12(def.tonic - (lo + 5));
      if (tm + 14 > hi + 2) tm -= 12;
      if (sec.up && tm + sec.up + 14 <= hi + 5) tm += sec.up;
      notes = def.theme.notes.map((n) => {
        const inBar = n.s % this.spb;
        const strong = inBar % 4 === 0;
        return { step: n.s, midi: degreeToMidi(n.deg, tm, rel, major), len: n.len, vel: strong ? 0.95 : 0.8 };
      });
    } else {
      const rng = rngFrom(def.seed ^ (this.si * 7919) ^ ((this.pass % 2) * 104729));
      const phrases = planPhrases(sec.type, sec.bars, def.motifs, { phraseBars: def.phraseBars, spb: this.spb, blues: def.blues }, rng);
      notes = realise(phrases, sec, { scale: sec.scale, tonic: def.tonic, lo, hi }, rng);
    }
    this.material.set(key, notes);
    return notes;
  }

  /** The lead part that plays in a section (for harmony lines). */
  leadPartFor(sec) {
    return this.parts.find((q) => q.kind === 'lead' && q.in.includes(sec.type));
  }

  lead(p, sec, s, t) {
    const [lo, hi] = this.leadRange(p, p.inst);
    const notes = this.leadNotes(sec, lo, hi);
    for (const n of notes) {
      if (n.step !== s) continue;
      const [tt, vel] = this.human(t, n.vel > 0.9);
      playInst(p.inst, p.bus, tt, n.midi, vel * n.vel, n.len * this.stepDur * 0.94);
    }
  }

  harmony(p, sec, s, t) {
    const lp = this.leadPartFor(sec);
    if (!lp) return;
    const [lo, hi] = this.leadRange(lp, lp.inst);
    const key = `H:${this.si}:${this.pass % 2}:${p.idx}`;
    let notes = this.material.get(key);
    if (!notes) {
      const lead = this.leadNotes(sec, lo, hi);
      if (p.octave) notes = lead.map((n) => ({ ...n, midi: n.midi + 12 > 100 ? n.midi : n.midi + 12, len: Math.min(n.len, 4), vel: n.vel * 0.8 }));
      else notes = harmonyLine(lead, sec, { scale: sec.scale, tonic: this.def.tonic });
      this.material.set(key, notes);
    }
    for (const n of notes) {
      if (n.step !== s) continue;
      const [tt, vel] = this.human(t, n.vel > 0.85);
      playInst(p.inst, p.bus, tt + 0.004, n.midi, vel * n.vel, n.len * this.stepDur * 0.92);
    }
  }

  counter(p, sec, s, t) {
    const key = `C:${this.si}:${p.idx}`;
    let notes = this.material.get(key);
    if (!notes) {
      notes = guideTones(sec, p.lo, p.hi, p.lastBass);
      if (notes.length) p.lastBass = notes[notes.length - 1].midi;
      this.material.set(key, notes);
    }
    for (const n of notes) {
      if (n.step !== s) continue;
      playInst(p.inst, p.bus, t, n.midi, 0.75, n.len * this.stepDur * 0.97);
    }
  }

  // ---- ornaments ----------------------------------------------------------

  birds(p, inBar, t) {
    if (inBar !== 0 || this.rng() > p.rate) return;
    const at = t + this.rng() * this.stepDur * this.spb;
    birdCall(p.bus, at, Math.floor(this.rng() * 20), 0.5 + this.rng() * 0.5);
  }

  sparkle(p, inBar, t) {
    if (inBar % 8 !== 0 || this.rng() > p.rate * 0.5) return;
    const ch = this.chordAhead(0);
    const m = nearestIn(p.lo + Math.floor(this.rng() * (p.hi - p.lo)), ch.triad);
    playInst(p.inst, p.bus, t, m, 0.5 + this.rng() * 0.3, this.stepDur * 6);
  }

  thunder(p, inBar, t) {
    if (inBar !== 0 || this.rng() > p.rate * 0.25) return;
    thunderRumble(p.bus, t + this.rng() * 1.5, 0.6 + this.rng() * 0.4, 3 + this.rng() * 2.5);
  }

  dispose() {
    if (this.ambience) {
      try { this.ambience.stop(); } catch { /* already stopped */ }
    }
    this.graph.forEach((n) => n.disconnect());
  }
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------

export class MusicPlayer {
  constructor(ctx, mixer, { offline = false } = {}) {
    this.ctx = ctx;
    this.mixer = mixer;
    this.offline = offline;
    this.tracks = [];
    this.current = null;
    this.intensity = 0.4;
    this.timer = null;
    ensureKit(ctx);
  }

  /** Resolves once the drum kit is rendered (tests / offline renders). */
  ready() {
    return ensureKit(this.ctx);
  }

  play(trackId, { fade = 1.5 } = {}) {
    const def = buildDef(trackId);
    if (this.current && this.current.def.id === def.id && this.current.stopAt === Infinity) return;
    const hadMusic = !!this.current;
    this.stopTrack(this.current, fade);
    const tr = new Track(this, def, this.ctx.currentTime + 0.06);
    tr.intensity = this.intensity;
    tr.fadeTo(def.trim, hadMusic ? Math.max(0.05, fade) : Math.max(0.05, Math.min(fade, 0.6)));
    this.current = tr;
    this.tracks.push(tr);
    this.pump(this.ctx.currentTime + LOOKAHEAD);
    this.ensureTimer();
  }

  stop({ fade = 1 } = {}) {
    this.stopTrack(this.current, fade);
    this.current = null;
  }

  stopTrack(tr, sec) {
    if (!tr || tr.stopAt !== Infinity) return;
    const s = Math.max(0.05, sec);
    tr.fadeTo(0, s);
    tr.stopAt = this.ctx.currentTime + s;
  }

  setIntensity(x) {
    this.intensity = Math.min(1, Math.max(0, Number(x) || 0));
    for (const tr of this.tracks) tr.intensity = this.intensity;
  }

  pump(limit) {
    const now = this.ctx.currentTime;
    this.tracks = this.tracks.filter((tr) => {
      if (tr.stopAt + 4 < now) { // fade and reverb tail are over
        tr.dispose();
        return false;
      }
      return true;
    });
    for (const tr of this.tracks) tr.scheduleUntil(limit);
  }

  ensureTimer() {
    if (this.timer || this.offline) return;
    const tick = () => {
      this.timer = null;
      if (this.ctx.state === 'closed') return;
      this.pump(this.ctx.currentTime + LOOKAHEAD);
      if (this.tracks.length) this.timer = setTimeout(tick, TICK_MS);
    };
    this.timer = setTimeout(tick, TICK_MS);
  }

  /** 0..1 pulse on every beat (stronger on the downbeat), for visuals. */
  beat() {
    const tr = this.current;
    if (!tr) return 0;
    const t = this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0);
    if (t < tr.t0) return 0;
    const beats = (t - tr.t0) / (tr.stepDur * 4);
    const phase = beats - Math.floor(beats);
    const perBar = tr.spb / 4;
    const down = Math.floor(beats) % perBar === 0 ? 1 : 0.7;
    return down * Math.exp(-phase * 5);
  }

  info() {
    return this.current ? { ...this.current.def.info } : null;
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.tracks.forEach((tr) => tr.dispose());
    this.tracks = [];
    this.current = null;
  }
}
