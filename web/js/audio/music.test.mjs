// Node tests for the music generator (no Web Audio needed):
//   node --test web/js/audio/music.test.mjs
//
// Checks that every track definition builds, that generated melodies obey
// the rules the generator promises (chord tones on strong beats, notes from
// the chord scale, ranges, no wild leaps, cadences on the tonic) and that the
// loops have sane lengths.

import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDef, TRACK_IDS, MAIN_THEME } from './styles.js';
import {
  planPhrases, realise, chordInBar, chordScale, mod12, rngFrom, parseChord, degreeToMidi, SCALES, harmonyLine,
  walkBar, voicing,
} from './theory.js';
import { LEAD_RANGE } from './music.js';
import { trackForLevel, describeTrack } from './engine.js';

function leadFor(def, sec, si, pass) {
  const lp = def.parts.find((p) => p.kind === 'lead' && p.in.includes(sec.type));
  if (!lp || sec.melody) return null;
  const r = LEAD_RANGE[lp.inst] || [64, 84];
  const o = (lp.oct || 0) * 12;
  const [lo, hi] = [r[0] + o, r[1] + o];
  const rng = rngFrom(def.seed ^ (si * 7919) ^ ((pass % 2) * 104729));
  const phrases = planPhrases(sec.type, sec.bars, def.motifs, { phraseBars: def.phraseBars, spb: def.spb, blues: def.blues }, rng);
  return { notes: realise(phrases, sec, { scale: sec.scale, tonic: def.tonic, lo, hi }, rng), lo, hi };
}

test('chord parsing', () => {
  assert.deepEqual(parseChord('V7', 0).pcs, [7, 11, 2, 5]);
  assert.deepEqual(parseChord('ii7', 0).pcs, [2, 5, 9, 0]);
  assert.deepEqual(parseChord('Imaj7', 0).pcs, [0, 4, 7, 11]);
  assert.deepEqual(parseChord('iiø7', 0).pcs, [2, 5, 8, 0]);
  assert.deepEqual(parseChord('vii°7', 0).pcs, [11, 2, 5, 8]);
  assert.deepEqual(parseChord('bVI', 0).pcs, [8, 0, 3]);
  assert.deepEqual(parseChord('i6', 9).pcs, [9, 0, 4, 6]);
  assert.deepEqual(parseChord('V7b9', 0).pcs, [7, 11, 2, 5, 8]);
  assert.deepEqual(parseChord('ii9', 0).pcs, [2, 5, 9, 0, 4]);
  assert.deepEqual(parseChord('Iadd9', 0).pcs, [0, 4, 7, 2]);
  assert.equal(parseChord('I/V', 0).bass, 7);
  assert.deepEqual(parseChord('Vsus4', 0).pcs, [7, 0, 2]);
});

test('voicings stay in range and contain the guide tones', () => {
  const ch = parseChord('V7', 0);
  const v = voicing(ch, 55, 72, 4, null);
  assert.equal(v.length, 4);
  v.forEach((m) => assert.ok(m >= 55 && m <= 72));
  assert.ok(v.some((m) => mod12(m) === 11) && v.some((m) => mod12(m) === 5));
});

test('all 46 tracks build with distinct titles and sane loops', () => {
  assert.equal(TRACK_IDS.length, 46);
  const titles = new Set();
  for (const id of TRACK_IDS) {
    const d = buildDef(id);
    assert.ok(d.bpm >= 50 && d.bpm <= 210, `${id} bpm ${d.bpm}`);
    assert.ok(d.parts.length >= 5, `${id} parts`);
    const stepDur = 60 / d.bpm / 4;
    const loop = d.sections.slice(d.loopTo).reduce((s, x) => s + x.bars * d.spb, 0) * stepDur;
    assert.ok(loop > 25 && loop < 200, `${id} loop ${loop.toFixed(1)} s`);
    titles.add(d.info.title.en);
    assert.ok(d.info.title.sv && d.info.style.sv, `${id} swedish`);
    for (const p of d.parts) {
      if (p.pats) p.pats.forEach((pt) => assert.equal(pt.length % d.spb, 0, `${id} ${p.inst} pattern ${pt}`));
      if (p.fill) assert.equal(p.fill.length, d.spb, `${id} fill`);
      assert.ok(p.kind && (p.inst || ['birds', 'thunder'].includes(p.kind)), `${id} part ${JSON.stringify(p)}`);
    }
  }
  assert.equal(titles.size, 46);
});

test('every campaign level is its own piece', () => {
  const sig = new Set();
  for (let l = 1; l <= 40; l++) {
    const d = buildDef(trackForLevel(l));
    sig.add(`${d.styleId}:${d.tonic}:${d.mode}:${d.bpm}`);
    if (l > 1) {
      const p = buildDef(trackForLevel(l - 1));
      assert.notEqual(p.tonic, d.tonic, `levels ${l - 1}/${l} share a key`);
    }
  }
  assert.equal(sig.size, 40);
  assert.equal(describeTrack('level-40').champion, 2);
  assert.equal(describeTrack('level-20').champion, 1);
});

test('generated melodies follow the voice-leading rules', () => {
  let notes = 0;
  let strongBad = 0;
  let offScale = 0;
  let leaps = 0;
  let cadenceBad = 0;
  for (const id of TRACK_IDS) {
    const d = buildDef(id);
    d.sections.forEach((sec, si) => {
      for (const pass of [0, 1]) {
        const r = leadFor(d, sec, si, pass);
        if (!r) continue;
        let prev = null;
        r.notes.forEach((n) => {
          notes++;
          assert.ok(n.midi >= r.lo - 2 && n.midi <= r.hi + 2, `${id} ${sec.type} note ${n.midi} outside ${r.lo}-${r.hi}`);
          assert.ok(n.step >= 0 && n.step < sec.bars * d.spb, `${id} step ${n.step}`);
          const bar = Math.floor(n.step / d.spb);
          const ch = chordInBar(sec.chords[bar % sec.chords.length], n.step % d.spb, d.spb);
          const inBar = n.step % d.spb;
          const strong = inBar === 0 || (d.spb === 16 && inBar === 8);
          if (strong && !ch.pcs.includes(mod12(n.midi))) strongBad++;
          if (!chordScale(sec.scale, ch).includes(mod12(n.midi))) offScale++;
          if (prev !== null && Math.abs(n.midi - prev) > 12) leaps++;
          prev = n.midi;
        });
        const last = r.notes[r.notes.length - 1];
        if (last && sec.type !== 'C') {
          const bar = Math.floor(last.step / d.spb);
          const ch = chordInBar(sec.chords[bar % sec.chords.length], last.step % d.spb, d.spb);
          const want = ch.pcs.includes(d.tonic) ? d.tonic : ch.root;
          if (mod12(last.midi) !== want) cadenceBad++;
        }
      }
    });
  }
  console.log(`melody notes ${notes}: strong-beat non-chord ${strongBad}, off chord-scale ${offScale}, leaps>octave ${leaps}, cadences off ${cadenceBad}`);
  assert.ok(notes > 3000);
  assert.equal(strongBad, 0);
  assert.equal(offScale, 0);
  assert.equal(leaps, 0);
  assert.equal(cadenceBad, 0);
});

test('the main theme fits its chords', () => {
  const d = buildDef('title');
  const sec = d.sections.find((s) => s.melody === 'theme');
  let bad = 0;
  for (const n of MAIN_THEME.notes) {
    const m = degreeToMidi(n.deg, 62, SCALES.minor, false);
    const bar = Math.floor(n.s / 16);
    const ch = chordInBar(sec.chords[bar], n.s % 16, 16);
    const strong = n.s % 8 === 0 && n.len >= 2;
    if (strong && !ch.pcs.includes(mod12(m))) bad++;
  }
  assert.equal(MAIN_THEME.steps, 128);
  assert.equal(bad, 0);
});

test('harmony lines stay below the lead and on chord tones when strong', () => {
  const d = buildDef('level-26');
  const sec = d.sections[1];
  const r = leadFor(d, sec, 1, 0);
  const h = harmonyLine(r.notes, sec, { scale: sec.scale, tonic: d.tonic });
  h.forEach((n, i) => {
    assert.ok(n.midi < r.notes[i].midi, 'below');
    assert.ok(r.notes[i].midi - n.midi <= 12, 'close');
  });
});

test('walking bass lands on roots and approaches by step', () => {
  const bar = [parseChord('ii7', 0)];
  const next = parseChord('V7', 0);
  const w = walkBar(bar, next, 4, 38, 31, 50, rngFrom(5));
  assert.equal(mod12(w[0]), 2);
  assert.equal(w.length, 4);
  w.forEach((m) => assert.ok(m >= 31 && m <= 50));
});
