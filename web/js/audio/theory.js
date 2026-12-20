// Ruthless Reversi: music theory helpers (pure, no Web Audio).
//
// Seeded randomness, roman-numeral chord parsing, voice-led voicings, chord
// scales, and the generators that write the music: motif-based melodies,
// diatonic harmony lines, guide-tone counter-melodies and walking bass.
//
// A melody is built from a two-bar motif (a rhythm plus a contour of scale
// steps). Sections develop it: statement, sequence (same contour a step
// higher), a contrasting phrase (inverted contour) and a cadence that comes
// to rest on the tonic. Notes that fall on strong beats or are held for a
// beat or more are moved to the nearest chord tone; the rest move by scale
// step, so every non-chord tone is a passing or neighbour tone.

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mod12 = (x) => ((x % 12) + 12) % 12;

/** mulberry32 PRNG. */
export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/** Weighted pick from [[item, weight], ...]. */
export function wpick(rng, pairs) {
  const total = pairs.reduce((s, p) => s + p[1], 0);
  let x = rng() * total;
  for (const [item, w] of pairs) {
    x -= w;
    if (x <= 0) return item;
  }
  return pairs[pairs.length - 1][0];
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  blues: [0, 3, 5, 6, 7, 10],
  majorPent: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
};

const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
const RN = /^(b|#)?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)/;

/**
 * Parse a roman-numeral chord relative to a tonic pitch class.
 * Upper case = major, lower case = minor. Suffixes: maj7, maj9, 7, 9, 13,
 * 6, 7b9, sus4, add9, ° / °7 (diminished), ø (half-diminished), + (augmented).
 * "/X" sets a bass note (roman numeral of the bass degree), e.g. "I/V".
 */
export function parseChord(sym, tonic) {
  const [main, slash] = sym.split('/');
  const m = RN.exec(main);
  if (!m) throw new Error(`bad chord ${sym}`);
  const [whole, acc, rn] = m;
  const suf = main.slice(whole.length);
  const root = mod12(tonic + ROMAN[rn.toUpperCase()] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0));
  const minor = rn === rn.toLowerCase();
  let iv;
  let quality = minor ? 'min' : 'maj';
  if (suf.startsWith('°')) {
    iv = suf.includes('7') ? [0, 3, 6, 9] : [0, 3, 6];
    quality = 'dim';
  } else if (suf.startsWith('ø')) {
    iv = [0, 3, 6, 10];
    quality = 'hdim';
  } else if (suf.startsWith('+')) {
    iv = [0, 4, 8];
    quality = 'aug';
  } else {
    iv = [0, minor ? 3 : 4, 7];
    if (suf.includes('sus4')) iv[1] = 5;
    if (suf.includes('maj7') || suf.includes('maj9')) iv.push(11);
    else if (/(^|[^j])(7|9|13)/.test(suf) && !suf.includes('add9')) iv.push(10);
    else if (suf.includes('6')) iv.push(9);
    if (suf.includes('b9')) iv.push(13);
    else if (suf.includes('9')) iv.push(14);
    if (suf.includes('13')) iv.push(21);
    if (!minor && iv.includes(10) && !iv.includes(11)) quality = 'dom';
  }
  const pcs = iv.map((x) => mod12(root + x));
  let bass = root;
  if (slash) {
    const b = RN.exec(slash);
    if (!b) throw new Error(`bad bass ${sym}`);
    bass = mod12(tonic + ROMAN[b[2].toUpperCase()] + (b[1] === 'b' ? -1 : b[1] === '#' ? 1 : 0));
  }
  return { sym, root, iv, pcs, bass, quality, triad: pcs.slice(0, 3) };
}

/** Parse bars of chord symbols. "A B" = two chords in one bar. */
export function parseBars(bars, tonic) {
  return bars.map((bar) => bar.split(' ').map((s) => parseChord(s, tonic)));
}

/** Chord tones to voice, most characteristic first (3rd, 7th, root, 9th, 5th). */
function voiceTones(ch, n) {
  const order = [1, 3, 0, 4, 2, 5];
  const tones = order.filter((i) => i < ch.iv.length).slice(0, n).map((i) => ch.pcs[i]);
  if (tones.length < n && !tones.includes(ch.pcs[2])) tones.push(ch.pcs[2]);
  while (tones.length < n) tones.push(ch.pcs[0]); // small chords: double the root
  return tones;
}

/** Close voicing in [lo, hi] that moves least from prev (smooth voice leading). */
export function voicing(ch, lo, hi, n, prev) {
  const pcs = [...new Set(voiceTones(ch, n))].sort((a, b) => mod12(a - ch.root) - mod12(b - ch.root));
  let best = null;
  let bestCost = Infinity;
  for (let r = 0; r < pcs.length; r++) {
    for (const lift of [0, 12]) {
      const notes = [lo + mod12(pcs[r] - lo) + lift];
      for (let k = 1; k < pcs.length; k++) {
        const pc = pcs[(r + k) % pcs.length];
        const x = notes[k - 1] + 1;
        notes.push(x + mod12(pc - x));
      }
      if (notes[notes.length - 1] > hi) continue;
      const centre = notes.reduce((a, b) => a + b, 0) / notes.length;
      let cost = Math.abs(centre - (lo + hi) / 2) * 0.5;
      if (prev && prev.length) {
        const pc = prev.reduce((a, b) => a + b, 0) / prev.length;
        cost = Math.abs(centre - pc) + Math.abs(notes[notes.length - 1] - prev[prev.length - 1]) * 0.5;
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = notes;
      }
    }
  }
  return best || pcs.map((pc) => lo + mod12(pc - lo));
}

/** Nearest midi note whose pitch class is in pcs (ties prefer dir, default up). */
export function nearestIn(m, pcs, dir = 1) {
  for (let d = 0; d < 12; d++) {
    if (pcs.includes(mod12(m + d * dir))) return m + d * dir;
    if (pcs.includes(mod12(m - d * dir))) return m - d * dir;
  }
  return m;
}

/**
 * Scale adapted to a chord: chord tones always belong; a scale note a
 * semitone away from a chromatic chord tone yields to it (e.g. the leading
 * tone over V in minor).
 */
export function chordScale(scale, ch) {
  const out = new Set();
  for (const pc of scale) {
    if (ch.pcs.includes(pc)) out.add(pc);
    else if (ch.pcs.includes(mod12(pc + 1)) && !scale.includes(mod12(pc + 1))) out.add(mod12(pc + 1));
    else if (ch.pcs.includes(mod12(pc - 1)) && !scale.includes(mod12(pc - 1))) out.add(mod12(pc - 1));
    else out.add(pc);
  }
  ch.pcs.forEach((pc) => out.add(pc));
  // a chord tone a semitone from a scale note: drop the clashing scale note
  for (const pc of [...out]) {
    if (ch.pcs.includes(pc)) continue;
    if (ch.pcs.includes(mod12(pc + 1)) && ch.pcs.includes(mod12(pc - 1))) continue;
    if (ch.pcs.some((c) => mod12(c - pc) === 1 || mod12(pc - c) === 1) && out.size > 7) out.delete(pc);
  }
  return [...out].sort((a, b) => a - b);
}

/** Move n steps within pcs from midi m. */
export function scaleStep(m, n, pcs) {
  let x = m;
  const dir = Math.sign(n);
  for (let k = 0; k < Math.abs(n); k++) {
    x += dir;
    let guard = 0;
    while (!pcs.includes(mod12(x)) && guard++ < 12) x += dir;
  }
  return x;
}

/** Bring m into [lo, hi] by octaves, then by scale steps. */
export function fitRange(m, pcs, lo, hi) {
  let x = m;
  while (x > hi) x -= 12;
  while (x < lo) x += 12;
  if (x > hi) x = scaleStep(hi + 1, -1, pcs);
  if (!pcs.includes(mod12(x))) x = nearestIn(x, pcs, x > (lo + hi) / 2 ? -1 : 1);
  return x;
}

/** Chord sounding at step s of a bar of spb steps (bar = array of chords). */
export function chordInBar(bar, s, spb) {
  return bar[Math.min(bar.length - 1, Math.floor((s * bar.length) / spb))];
}

// ---------------------------------------------------------------------------
// Rhythm cells and motifs
// ---------------------------------------------------------------------------

// One cell = one beat (4 sixteenths). 'x' onset, '-' hold, '.' rest.
export const CELLS = {
  lyrical: [['x---', 5], ['x-x-', 4], ['----', 3], ['x--x', 2], ['..x-', 1.5], ['x-xx', 0.8]],
  syncop: [['x---', 3], ['x-x-', 2], ['..x-', 3], ['-.x-', 2], ['x--x', 2.5], ['----', 3], ['.x-x', 1]],
  swing: [['x---', 3], ['x-x-', 4], ['..x-', 3], ['----', 2.5], ['x-..', 1.5]],
  busy: [['x-x-', 4], ['xxxx', 2.5], ['x-xx', 2], ['xx-x', 1.5], ['x---', 2], ['x--x', 1.5]],
  sparse: [['x---', 4], ['----', 5], ['..x-', 2], ['x-x-', 1.5], ['....', 1.2]],
  march: [['x---', 4], ['x-x-', 3], ['x--x', 3], ['xxx-', 1], ['----', 1.5]],
};

/**
 * Generate a motif: rhythm (onsets within a phrase of `beats` beats) and a
 * contour (scale steps between successive notes). The motif ends on a long
 * note followed by a breath.
 */
export function makeMotif(rng, cells, beats, opts = {}) {
  const leap = opts.leap ?? 0.12;
  let s = '';
  for (let b = 0; b < beats; b++) {
    let c;
    if (b === beats - 1) c = rng() < 0.55 ? '....' : '--..';
    else if (b === beats - 2) c = pick(rng, ['x---', 'x---', 'x-x-', '..x-']);
    else c = wpick(rng, cells);
    if (b === 0 && (c[0] === '-' || c === '....')) c = 'x' + c.slice(1).replace(/-/g, '-');
    if (b === 0 && c[0] !== 'x' && !opts.pickup) c = 'x' + c.slice(1);
    s += c;
  }
  const rhythm = rhythmFrom(s);
  if (rhythm.length < 3) return makeMotif(rng, cells, beats, opts);
  const contour = [];
  let dir = rng() < 0.6 ? 1 : -1;
  let lastLeap = 0;
  for (let i = 1; i < rhythm.length; i++) {
    let step;
    if (lastLeap) { // gap fill: step back against a leap
      step = -Math.sign(lastLeap) * (rng() < 0.75 ? 1 : 2);
      lastLeap = 0;
    } else {
      const r = rng();
      if (r < leap) {
        step = dir * (rng() < 0.6 ? 3 : 4);
        lastLeap = step;
      } else if (r < leap + 0.08) step = 0;
      else step = dir * (rng() < 0.72 ? 1 : 2);
      if (rng() < 0.25) dir = -dir;
    }
    contour.push(step);
  }
  return { rhythm, contour, beats, pattern: s };
}

/** "x--x-..." → [{s, len}] */
export function rhythmFrom(s) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== 'x') continue;
    let len = 1;
    while (i + len < s.length && s[i + len] === '-') len++;
    out.push({ s: i, len });
  }
  return out;
}

/** Variation: same rhythm, contour altered near the end. */
export function varyMotif(m, rng) {
  const contour = m.contour.slice();
  const n = contour.length;
  for (let i = Math.max(0, n - 2); i < n; i++) contour[i] = -contour[i] || (rng() < 0.5 ? 1 : -1);
  return { ...m, contour };
}

/** Inversion: mirror the contour. */
export function invertMotif(m) {
  return { ...m, contour: m.contour.map((x) => -x) };
}

/** Cadence phrase: the motif's first half, then a long final note. */
export function cadenceOf(m, beats) {
  const half = Math.floor(beats / 2) * 4;
  const rhythm = m.rhythm.filter((r) => r.s < half - 1).map((r) => ({ s: r.s, len: Math.min(r.len, half - r.s) }));
  const total = beats * 4;
  const finalLen = Math.max(4, total - half - 2);
  rhythm.push({ s: half, len: finalLen, final: true });
  const contour = m.contour.slice(0, rhythm.length - 1);
  return { rhythm, contour, beats, cadence: true };
}

/** Fragment: first beat-group of the motif, repeated (for bridges). */
export function fragmentOf(m, beats) {
  const half = Math.max(4, Math.floor(beats / 2) * 4);
  const head = m.rhythm.filter((r) => r.s < half).map((r) => ({ s: r.s, len: Math.min(r.len, half - r.s) }));
  const rhythm = head.concat(head.map((r) => ({ s: r.s + half, len: r.len })));
  const c = m.contour.slice(0, Math.max(0, head.length - 1));
  const contour = c.concat([1], c); // second statement a step higher
  return { rhythm, contour: contour.slice(0, rhythm.length - 1), beats };
}

/** A phrase of rest (the band fills). */
export const REST = { rhythm: [], contour: [], beats: 0, rest: true };

// ---------------------------------------------------------------------------
// Realising phrases into notes
// ---------------------------------------------------------------------------

/**
 * Move a note onto a chord tone, preferring the nearest one that keeps the
 * line moving in the intended direction (and does not just repeat prev).
 */
export function snapToChord(m, pcs, prev, step) {
  let best = null;
  let bestCost = Infinity;
  for (let x = m - 5; x <= m + 5; x++) {
    if (!pcs.includes(mod12(x))) continue;
    let cost = Math.abs(x - m);
    if (prev !== null && prev !== undefined) {
      if (step !== 0 && x === prev) cost += 3;
      if ((step > 0 && x < prev) || (step < 0 && x > prev)) cost += 2.5;
    }
    if (cost < bestCost) {
      best = x;
      bestCost = cost;
    }
  }
  return best ?? m;
}

/**
 * Turn a list of phrases into notes over a section.
 * sec: { bars, chords: [[chord...] per bar], spb }; ctx: { scale, tonic, lo, hi }
 * Returns [{ step, midi, len, vel }] with steps relative to the section start.
 */
export function realise(phrases, sec, ctx, rng) {
  const { spb } = sec;
  const { lo, hi } = ctx;
  const notes = [];
  const centre = Math.round((lo + hi) / 2);
  let prev = null;
  let phraseStart = 0;
  let anchor = null; // first pitch of the last theme statement (for sequences)
  for (const ph of phrases) {
    if (ph.rest) {
      phraseStart += ph.len || spb * 2;
      continue;
    }
    let k = 0;
    for (const r of ph.rhythm) {
      const abs = phraseStart + r.s;
      const bar = Math.floor(abs / spb) % sec.chords.length;
      const inBar = abs % spb;
      const ch = chordInBar(sec.chords[bar], inBar, spb);
      const pcs = chordScale(ctx.scale, ch);
      const strongPcs = ch.pcs.slice(0, 4);
      const strong = inBar === 0 || (spb === 16 && inBar === 8) || (r.len >= 4 && inBar % 4 === 0) || r.len >= 6;
      let m;
      let step = 0;
      if (prev === null) m = nearestIn(centre + Math.round((rng() - 0.5) * 4), ch.triad);
      else if (k === 0 && ph.sequence !== undefined && anchor !== null) {
        m = scaleStep(anchor, ph.sequence, pcs);
        step = Math.sign(m - prev);
      } else if (k === 0) {
        step = rng() < 0.5 ? 1 : -1;
        m = scaleStep(prev, step, pcs);
      } else {
        step = ph.contour[k - 1] ?? 0;
        const probe = scaleStep(prev, step, pcs); // turn around near the range edges
        if (probe > hi - 1 || probe < lo + 1) step = -step;
        m = scaleStep(prev, step, pcs);
      }
      if (strong) m = snapToChord(m, strongPcs, prev, step);
      if (r.final) m = nearestIn(m, ch.pcs.includes(ctx.tonic) ? [ctx.tonic] : [ch.root]);
      m = fitRange(m, strong || r.final ? strongPcs : pcs, lo, hi);
      if (r.final && !ch.pcs.includes(ctx.tonic)) m = fitRange(m, [ch.root], lo, hi);
      if (r.final && ch.pcs.includes(ctx.tonic)) m = fitRange(m, [ctx.tonic], lo, hi);
      if (prev !== null && Math.abs(m - prev) > 9) { // tame big leaps by an octave
        const alt = m > prev ? m - 12 : m + 12;
        if (alt >= lo && alt <= hi) m = alt;
      }
      if (k === 0 && ph.theme) anchor = m;
      const accent = inBar % 4 === 0 ? 1 : 0.84;
      notes.push({ step: abs, midi: m, len: r.len, vel: (strong ? 0.95 : 0.82) * accent + 0.05 * rng() });
      prev = m;
      k++;
    }
    phraseStart += ph.beats * 4;
  }
  return notes;
}

/**
 * Plan phrases for a section from the track's motifs.
 * kind: 'A' | 'B' | 'C' | 'D' | 'i'; bars; phraseBars; blues (AAB form).
 */
export function planPhrases(kind, bars, motifs, opts, rng) {
  const { phraseBars, spb, blues } = opts;
  const beats = (phraseBars * spb) / 4;
  const n = Math.max(1, Math.round(bars / phraseBars));
  const M = motifs.a;
  const B = motifs.b;
  const tag = (m, extra) => ({ ...m, ...extra });
  if (blues) {
    // 12 bars: call / rest / call / rest / answer / cadence (in 2-bar phrases)
    const restLen = phraseBars * spb;
    return [tag(M, { theme: true }), { ...REST, len: restLen }, tag(M, { sequence: 0 }), { ...REST, len: restLen },
      tag(B, {}), cadenceOf(M, beats)].slice(0, n);
  }
  let base;
  if (kind === 'B') base = [tag(B, { theme: true }), tag(varyMotif(B, rng), { sequence: 1 }), invertMotif(M), cadenceOf(B, beats)];
  else if (kind === 'C') base = [fragmentOf(M, beats), tag(fragmentOf(M, beats), { sequence: 1 }), fragmentOf(B, beats), cadenceOf(M, beats)];
  else if (kind === 'D') base = [tag(M, { theme: true }), tag(M, { sequence: 2 }), tag(invertMotif(B), {}), cadenceOf(M, beats)];
  else base = [tag(M, { theme: true }), tag(varyMotif(M, rng), { sequence: 1 }), invertMotif(B), cadenceOf(M, beats)];
  if (n <= 2) return [base[0], base[3]];
  const out = [];
  for (let i = 0; i < n; i++) out.push(i === n - 1 ? base[3] : base[i % 3]);
  return out;
}

// ---------------------------------------------------------------------------
// Fixed themes written in scale degrees
// ---------------------------------------------------------------------------

/**
 * Parse a melody in scale degrees: "r:2 -3:1 0:1 2:3 L:4 8b:4 |".
 * Degree 0 = tonic (7 = octave, negative = below), suffix b/# alters by a
 * semitone (ignored in major renderings), L = leading tone below the tonic,
 * L7 = leading tone an octave up. ":n" = length in sixteenths.
 */
export function parseDegrees(src) {
  const out = [];
  let s = 0;
  for (const tok of src.split(/[\s|]+/).filter(Boolean)) {
    const [d, l] = tok.split(':');
    const len = Number(l);
    if (d !== 'r') out.push({ s, len, deg: d });
    s += len;
  }
  return { notes: out, steps: s };
}

/** Degree token to a midi note in a 7-note scale (pcs relative tonic). */
export function degreeToMidi(tok, tonicMidi, scaleRel, major) {
  if (tok === 'L') return tonicMidi - 1;
  if (tok === 'L7') return tonicMidi + 11;
  const m = /^(-?\d+)([b#]?)$/.exec(tok);
  const d = Number(m[1]);
  const oct = Math.floor(d / 7);
  const idx = ((d % 7) + 7) % 7;
  let x = tonicMidi + oct * 12 + scaleRel[idx];
  if (!major && m[2] === 'b') x -= 1;
  if (!major && m[2] === '#') x += 1;
  return x;
}

// ---------------------------------------------------------------------------
// Supporting lines
// ---------------------------------------------------------------------------

/** Diatonic harmony a third (or sixth) below each lead note. */
export function harmonyLine(lead, sec, ctx) {
  const { spb } = sec;
  return lead.map((n) => {
    const bar = Math.floor(n.step / spb) % sec.chords.length;
    const ch = chordInBar(sec.chords[bar], n.step % spb, spb);
    const pcs = chordScale(ctx.scale, ch);
    let h = scaleStep(n.midi, -2, pcs);
    const strong = n.step % 4 === 0 || n.len >= 4;
    if (strong && !ch.pcs.includes(mod12(h))) {
      const six = scaleStep(n.midi, -5, pcs);
      h = ch.pcs.includes(mod12(six)) ? six : nearestIn(h, ch.pcs, -1);
    }
    if (h >= n.midi) h -= 12;
    if (n.midi - h > 10) h += 12;
    if (h >= n.midi) h = nearestIn(n.midi - 3, ch.pcs, -1);
    return { ...n, midi: h, vel: n.vel * 0.8 };
  });
}

/**
 * Guide-tone counter line: on each chord change take the 3rd or 7th nearest
 * the previous note (smoothest voice leading), held until the next change.
 */
export function guideTones(sec, lo, hi, startPrev) {
  const { spb } = sec;
  const out = [];
  let prev = startPrev ?? Math.round((lo + hi) / 2);
  let last = null;
  for (let b = 0; b < sec.bars; b++) {
    const bar = sec.chords[b % sec.chords.length];
    bar.forEach((ch, i) => {
      const step = b * spb + Math.floor((i * spb) / bar.length);
      const len = Math.floor(spb / bar.length);
      if (last && last.sym === ch.sym && out.length) {
        out[out.length - 1].len += len;
        return;
      }
      const guide = [ch.pcs[1]];
      if (ch.pcs.length > 3) guide.push(ch.pcs[3]);
      else guide.push(ch.pcs[2]);
      let best = null;
      for (const pc of guide) {
        for (let x = lo; x <= hi; x++) {
          if (mod12(x) !== pc) continue;
          if (best === null || Math.abs(x - prev) < Math.abs(best - prev)) best = x;
        }
      }
      if (best === null) best = fitRange(prev, ch.pcs, lo, hi);
      out.push({ step, midi: best, len, vel: 0.8 });
      prev = best;
      last = ch;
    });
  }
  return out;
}

/**
 * Walking bass for one bar: quarter notes; beat 1 is the chord root (or
 * slash bass), the last beat before a chord change approaches the next root
 * chromatically or from its fifth, the other beats move through chord tones.
 */
export function walkBar(bar, nextChord, beats, prev, lo, hi, rng) {
  const notes = [];
  let p = prev;
  const spbBeats = beats;
  const near = (pc, ref) => {
    let best = null;
    for (let x = lo; x <= hi; x++) {
      if (mod12(x) === pc && (best === null || Math.abs(x - ref) < Math.abs(best - ref))) best = x;
    }
    return best ?? lo + mod12(pc - lo);
  };
  for (let b = 0; b < spbBeats; b++) {
    const ci = Math.min(bar.length - 1, Math.floor((b * bar.length) / spbBeats));
    const ch = bar[ci];
    const changeHere = b === 0 || ci !== Math.min(bar.length - 1, Math.floor(((b - 1) * bar.length) / spbBeats));
    const nextIdx = Math.min(bar.length - 1, Math.floor(((b + 1) * bar.length) / spbBeats));
    const target = b === spbBeats - 1 ? nextChord : bar[nextIdx];
    const changeNext = b === spbBeats - 1 || nextIdx !== ci;
    let m;
    if (changeHere) m = near(ch.bass, p);
    else if (changeNext) {
      const t = near(target.bass, p);
      const r = rng();
      if (r < 0.55) m = t + (t > p ? -1 : 1); // chromatic approach
      else if (r < 0.8) m = near(mod12(target.bass + 7), t + (t > p ? -4 : 4)); // its fifth
      else m = t + (t > p ? -2 : 2); // scale-ish approach
    } else {
      const options = ch.pcs.slice(1, 4).map((pc) => near(pc, p)).filter((x) => x !== p);
      m = options.length ? options[Math.floor(rng() * options.length)] : p + 2;
    }
    if (m < lo) m += 12;
    if (m > hi) m -= 12;
    notes.push(m);
    p = m;
  }
  return notes;
}
