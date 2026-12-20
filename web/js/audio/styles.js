// Ruthless Reversi: musical styles and track definitions (pure data).
//
// Each venue has a family of styles; every campaign level picks one of them
// and derives its own key, mode, tempo, progressions, instrumentation, motif
// and arrangement from a seed, so all forty levels are distinct pieces:
//
//   garden      pastoral folk (4/4) and pastoral waltz (3/4): harp, flute, birds
//   cafe        bossa nova and French musette waltz; champion: jazz manouche
//   livingroom  lo-fi hip hop: Rhodes, dusty drums, vinyl crackle
//   gameroom    chiptune and synthwave; champion: chip-wave showdown
//   bar         twelve-bar blues shuffle and rockabilly
//   club        baroque chamber and classical minuet; champion: baroque storm
//   lounge      smoky swing, jazz ballad, jazz waltz
//   penthouse   tango noir electronica and dark cinematic; level 40: epic finale
//
// Named themes: title (main theme), map, demo, victory, defeat, finale.
// The main theme is a fixed melody (in scale degrees) that also appears in
// the map (in major), the defeat music, level 40 and the finale.
//
// Pattern strings: one character per sixteenth ('.' rest, '-' hold), spaces
// and '|' only for readability. Upper case = accent.

import {
  rngFrom, hashStr, pick, wpick, SCALES, parseBars, makeMotif, CELLS, mod12, parseDegrees,
} from './theory.js';

export const VENUES = ['garden', 'cafe', 'livingroom', 'gameroom', 'bar', 'club', 'lounge', 'penthouse'];
export const venueForLevel = (level) => VENUES[Math.floor((Math.max(1, Math.min(40, level)) - 1) / 5)];

function pat(s) {
  const p = s.replace(/[\s|]/g, '');
  if (![12, 16, 24, 32, 48, 64].includes(p.length)) throw new Error(`pattern length ${p.length}: ${s}`);
  return p;
}
const P = (...xs) => xs.map(pat);

/** A part of the arrangement. */
const part = (kind, inst, o = {}) => ({ kind, inst, in: 'iABCD', min: 0, max: 1, vol: 0.5, pan: 0, ...o });

// ---------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------

const BIRDS = part('birds', null, { in: 'iABC', vol: 0.05, rate: 0.45, pan: 0.5 });
const VINYL = { kind: 'vinyl', level: 0.05 };
const RAIN = { kind: 'rain', level: 0.07 };

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const STYLES = {
  // ---------------------------------------------------------------- garden
  pastoral: {
    trim: 2,
    name: { en: 'Pastoral folk', sv: 'Pastoral folkton' },
    spb: 16, bpm: [84, 100], phraseBars: 2,
    modes: [['major', 3], ['mixolydian', 1]],
    prog: {
      major: {
        A: [['I', 'IV', 'I', 'V'], ['I', 'vi', 'IV', 'V'], ['I', 'iii', 'IV', 'I/V V'], ['I', 'V/vii', 'vi', 'IV V']],
        B: [['IV', 'V', 'iii', 'vi'], ['vi', 'IV', 'I', 'V'], ['ii', 'V', 'I', 'vi'], ['IV', 'I/iii', 'ii', 'Vsus4 V']],
        C: [['vi', 'iii', 'IV', 'I'], ['IV', 'iv', 'I', 'V']],
      },
      mixolydian: {
        A: [['I', 'bVII', 'IV', 'I'], ['I', 'v', 'bVII', 'IV']],
        B: [['IV', 'bVII', 'I', 'I'], ['bVII', 'IV', 'v', 'I']],
        C: [['IV', 'I', 'bVII', 'I']],
      },
    },
    cells: 'lyrical', leap: 0.14,
    choose: { lead: ['flute', 'whistle', 'oboe'], lead2: ['clarinet', 'violin', 'flute'], acc: ['harp', 'nylon', 'harp'] },
    verb: 0.32, tone: 14000,
    parts: [
      part('arp', '$acc', { pats: P('b.1.2.3.4.3.2.1.', 'b.2.3.2.4.2.3.2.', 'b...1.2.3...2.1.'), lo: 55, hi: 74, ring: 6, vol: 0.55, pan: -0.2 }),
      part('bass', 'pizz', { pats: P('R.......F.......', 'R.......R...F...'), lo: 36, hi: 50, vol: 0.7 }),
      part('pad', 'strings', { in: 'BCD', min: 0.15, lo: 55, hi: 72, voices: 3, vol: 0.45 }),
      part('counter', 'horn', { in: 'B', min: 0.3, lo: 53, hi: 67, vol: 0.4, pan: 0.25 }),
      part('arp', 'glock', { in: 'BD', min: 0.25, pats: P('4.......  ........ | ........ 3...5...'), lo: 72, hi: 88, vol: 0.35, pan: 0.3 }),
      part('lead', '$lead', { in: 'AC', vol: 0.6, pan: 0.08 }),
      part('lead', '$lead2', { in: 'BD', vol: 0.55, pan: -0.05 }),
      part('harmony', 'clarinet', { in: 'A', min: 0.45, vol: 0.32, pan: -0.15 }),
      part('drum', 'shaker', { in: 'ABD', min: 0.3, pats: P('..x...x...x...x.', '..x.x.x...x.x.x.'), vol: 0.35, pan: 0.4 }),
      part('drum', 'tamb', { in: 'BD', min: 0.5, pats: P('....x.......x...'), vol: 0.3, pan: -0.35 }),
      part('drum', 'kickSoft', { in: 'ABD', min: 0.6, pats: P('k.......k.......'), vol: 0.45 }),
      part('drum', 'triangle', { in: 'BC', pats: P('x...............'), once: true, vol: 0.25, pan: 0.3 }),
      BIRDS,
    ],
  },
  pastoralWaltz: {
    trim: 2,
    name: { en: 'Pastoral waltz', sv: 'Pastoral vals' },
    spb: 12, bpm: [112, 132], phraseBars: 4, sectionBars: { i: 4, A: 16, B: 16, C: 8, D: 16 },
    modes: [['major', 1]],
    prog: {
      major: {
        A: [['I', 'I', 'IV', 'I', 'I', 'V', 'V', 'I'], ['I', 'vi', 'ii', 'V', 'I', 'IV', 'V', 'I'], ['I', 'iii', 'IV', 'I', 'ii', 'V', 'V7', 'I']],
        B: [['IV', 'IV', 'I', 'I', 'ii', 'V', 'I', 'V'], ['vi', 'iii', 'IV', 'I', 'IV', 'I', 'ii', 'V']],
        C: [['IV', 'iv', 'I', 'V']],
      },
    },
    cells: 'lyrical', leap: 0.15,
    choose: { lead: ['flute', 'oboe', 'whistle'], lead2: ['violin', 'clarinet'], acc: ['harp', 'nylon'] },
    verb: 0.34, tone: 14000,
    parts: [
      part('arp', '$acc', { pats: P('b...1.2.3.2.', 'b...2.3.4.3.'), lo: 55, hi: 74, ring: 6, vol: 0.55, pan: -0.2 }),
      part('bass', 'pizz', { pats: P('R...........F...........'), lo: 36, hi: 50, vol: 0.7 }),
      part('pad', 'strings', { in: 'BCD', min: 0.2, lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      part('counter', 'cello', { in: 'B', min: 0.3, lo: 45, hi: 60, vol: 0.4, pan: 0.2 }),
      part('lead', '$lead', { in: 'AC', vol: 0.6 }),
      part('lead', '$lead2', { in: 'BD', vol: 0.55 }),
      part('arp', 'celesta', { in: 'AD', min: 0.4, pats: P('............|....5.......'), lo: 72, hi: 88, vol: 0.35, pan: 0.3 }),
      part('drum', 'shaker', { in: 'AB', min: 0.35, pats: P('....x...x...'), vol: 0.3, pan: 0.4 }),
      part('drum', 'triangle', { in: 'BC', pats: P('x...........'), once: true, vol: 0.25 }),
      BIRDS,
    ],
  },

  // ------------------------------------------------------------------ cafe
  bossa: {
    trim: -1,
    name: { en: 'Bossa nova', sv: 'Bossa nova' },
    spb: 16, bpm: [124, 140], phraseBars: 2,
    modes: [['major', 2], ['minor', 1]],
    prog: {
      major: {
        A: [['Imaj7', 'Imaj7', 'II7', 'II7', 'ii7', 'bII7', 'Imaj7', 'bII7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['Imaj7', 'IVmaj7', 'iii7', 'VI7', 'ii7', 'V7', 'Imaj7', 'V7']],
        B: [['IVmaj7', 'IVmaj7', 'iv6', 'iv6', 'iii7', 'VI7', 'ii7', 'V7'], ['ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'iii7 VI7', 'ii7 V7']],
        C: [['ii7', 'V7', 'Imaj7', 'Imaj7']],
      },
      minor: {
        A: [['i6', 'i6', 'iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'iiø7 V7', 'i6 V7'], ['i7', 'iv7', 'iiø7', 'V7']],
        B: [['iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'iiø7', 'V7b9', 'i6', 'V7']],
        C: [['bVImaj7', 'V7', 'i6', 'i6']],
      },
    },
    cells: 'syncop', leap: 0.12,
    choose: { lead: ['flute', 'vibes', 'sax'], lead2: ['accordion', 'vibes', 'nylon'] },
    verb: 0.24,
    parts: [
      part('drum', 'rim', { in: 'ABCD', pats: P('x..x..x...x..x..|..x..x..x...x...'), vol: 0.32, pan: -0.2 }),
      part('drum', 'kickSoft', { in: 'ABCD', pats: P('K.....k.K.....k.'), vol: 0.4 }),
      part('drum', 'shaker', { pats: P('Xxxx Xxxx Xxxx Xxxx'), vol: 0.3, pan: 0.35 }),
      part('drum', 'brush', { in: 'BD', min: 0.4, pats: P('l...t...l...t...'), vol: 0.3, pan: -0.3 }),
      part('bass', 'upright', { pats: P('R-----R-F-----F-'), lo: 31, hi: 48, vol: 0.72 }),
      part('comp', 'nylon', { pats: P('B..c..c.F..c..c.|B..c..c.F.c..c..'), lo: 55, hi: 71, voices: 4, ring: 3, vol: 0.62, pan: 0.15 }),
      part('pad', 'rhodes', { in: 'BC', min: 0.3, lo: 60, hi: 76, voices: 4, vol: 0.35, pan: -0.15 }),
      part('counter', 'strings', { in: 'BD', min: 0.45, lo: 57, hi: 72, vol: 0.4 }),
      part('lead', '$lead', { in: 'AC', vol: 0.6, pan: 0.05 }),
      part('lead', '$lead2', { in: 'BD', vol: 0.55 }),
    ],
  },
  musette: {
    trim: 2,
    name: { en: 'French café musette', sv: 'Fransk kafémusette' },
    spb: 12, bpm: [150, 172], phraseBars: 4, sectionBars: { i: 4, A: 16, B: 16, C: 8, D: 16 },
    modes: [['minor', 2], ['major', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'i', 'V7', 'V7', 'V7', 'V7', 'i', 'i'], ['i', 'i', 'iv', 'iv', 'V7', 'V7', 'i', 'V7']],
        B: [['bIII', 'bIII', 'bVII7', 'bVII7', 'bIII', 'iv', 'V7', 'V7'], ['iv', 'iv', 'i', 'i', 'II7', 'II7', 'V7', 'V7']],
        C: [['iv', 'i', 'V7', 'i']],
      },
      major: {
        A: [['I', 'I', 'V7', 'V7', 'V7', 'V7', 'I', 'I'], ['I', 'I', 'IV', 'IV', 'I', 'V7', 'I', 'I']],
        B: [['IV', 'IV', 'I', 'I', 'II7', 'II7', 'V7', 'V7'], ['vi', 'vi', 'II7', 'II7', 'V7', 'V7', 'I', 'V7']],
        C: [['IV', 'I', 'V7', 'I']],
      },
    },
    cells: 'lyrical', leap: 0.16,
    choose: { lead: ['accordion'], lead2: ['violin', 'clarinet', 'accordion'] },
    verb: 0.22,
    parts: [
      part('bass', 'upright', { pats: P('R...........F...........'), lo: 33, hi: 48, vol: 0.72 }),
      part('comp', 'nylon', { pats: P('....c-..c-..'), lo: 55, hi: 70, voices: 3, vol: 0.55, pan: 0.2 }),
      part('comp', 'accordion', { in: 'BD', min: 0.3, pats: P('....c...c...'), lo: 57, hi: 70, voices: 3, vol: 0.35, pan: -0.25 }),
      part('drum', 'brush', { pats: P('l...t...t...'), vol: 0.3, pan: -0.2 }),
      part('drum', 'tamb', { in: 'BD', min: 0.5, pats: P('....x...x...'), vol: 0.25, pan: 0.35 }),
      part('counter', 'clarinet', { in: 'B', min: 0.35, lo: 55, hi: 70, vol: 0.38, pan: 0.25 }),
      part('lead', '$lead', { in: 'AC', vol: 0.62 }),
      part('lead', '$lead2', { in: 'BD', vol: 0.55 }),
    ],
  },
  manouche: { // champion, level 10
    name: { en: 'Jazz manouche (champion)', sv: 'Jazz manouche (mästare)' },
    spb: 16, bpm: [184, 196], swing8: 0.5, phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i6', 'i6', 'iv6', 'iv6', 'V7', 'V7', 'i6', 'i6'], ['i6', 'iv6', 'i6', 'V7', 'i6', 'iv6', 'V7', 'i6']],
        B: [['iv6', 'iv6', 'i6', 'i6', 'II7', 'II7', 'V7', 'V7'], ['bVI7', 'V7', 'i6', 'i6', 'iv6', 'i6', 'V7', 'V7']],
        C: [['i6', 'iv6', 'V7', 'i6']],
      },
    },
    cells: 'swing', leap: 0.15, form: 'champion',
    choose: { lead: ['violin'], lead2: ['clarinet', 'accordion'] },
    verb: 0.2, minIntensity: 0.3,
    parts: [
      part('comp', 'nylon', { pats: P('c...C...c...C...'), lo: 52, hi: 67, voices: 4, vol: 0.62, pan: 0.15 }),
      part('bass', 'upright', { max: 0.45, pats: P('R.......F.......'), lo: 31, hi: 48, vol: 0.72 }),
      part('walk', 'upright', { min: 0.45, lo: 31, hi: 50, vol: 0.72 }),
      part('drum', 'brush', { pats: P('t...s...t...s...'), vol: 0.3, pan: -0.25 }),
      part('drum', 'rim', { in: 'BD', min: 0.55, pats: P('....x.......x...'), vol: 0.25, pan: 0.3 }),
      part('counter', 'accordion', { in: 'BD', min: 0.3, lo: 57, hi: 72, vol: 0.32, pan: -0.2 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('harmony', 'clarinet', { in: 'D', vol: 0.35, pan: 0.25 }),
      part('drum', 'crash', { in: 'BD', pats: P('x...............'), once: true, vol: 0.3 }),
    ],
  },

  // ------------------------------------------------------------ livingroom
  lofi: {
    name: { en: 'Lo-fi hip hop', sv: 'Lo-fi-hiphop' },
    spb: 16, bpm: [72, 86], swing16: 0.2, phraseBars: 2,
    modes: [['major', 2], ['minor', 1], ['dorian', 1]],
    prog: {
      major: {
        A: [['IVmaj7', 'iii7', 'ii7', 'Imaj7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['ii9', 'V9', 'Imaj9', 'vi9'], ['Imaj7', 'III7', 'vi7', 'I7']],
        B: [['iii7', 'vi7', 'ii7', 'V7'], ['IVmaj7', 'IVmaj7', 'iii7', 'VI7'], ['ii7', 'iii7', 'IVmaj7', 'V7']],
        C: [['IVmaj7', 'iv6', 'Imaj7', 'Imaj7']],
      },
      minor: {
        A: [['i9', 'iv9', 'bVIImaj7', 'bIIImaj7'], ['i7', 'bVImaj7', 'iv7', 'V7'], ['iiø7', 'V7', 'i9', 'i9']],
        B: [['bVImaj7', 'bVII', 'i7', 'i7'], ['iv9', 'bVII9', 'bIIImaj7', 'V7']],
        C: [['bVImaj7', 'bVImaj7', 'V7', 'V7']],
      },
      dorian: {
        A: [['i7', 'IV9', 'i7', 'IV9'], ['i9', 'ii7', 'bIIImaj7', 'IV7']],
        B: [['bVIImaj7', 'bVIImaj7', 'IV9', 'IV9'], ['bIIImaj7', 'ii7', 'i7', 'IV7']],
        C: [['bVIImaj7', 'IV9', 'i7', 'i7']],
      },
    },
    cells: 'sparse', leap: 0.12,
    choose: { lead: ['rhodes', 'vibes', 'feltPiano', 'flute'], lead2: ['muted', 'nylon', 'vibes', 'sax'] },
    verb: 0.22, tone: 6800, ambience: VINYL,
    parts: [
      part('drum', 'kickSoft', { in: 'ABCD', pats: P('K.....K...K.....', 'K.......K.K.....', 'K.....K.......k.'), vol: 0.6, lp: 1400 }),
      part('drum', 'snare', { in: 'ABCD', pats: P('....S.......S...', '....S......gS...'), vol: 0.5, lp: 3800 }),
      part('drum', 'hat', { in: 'ABCD', pats: P('C.c.C.c.C.c.C.co'), vol: 0.45, lp: 6500, pan: 0.25 }),
      part('drum', 'shaker', { in: 'BD', min: 0.4, pats: P('..x...x...x...x.'), vol: 0.3, pan: -0.35, lp: 7000 }),
      part('drum', 'clap', { in: 'D', min: 0.7, pats: P('....x.......x...'), vol: 0.25, lp: 5000 }),
      part('comp', 'rhodes', { pats: P('C-------....c---', 'C-----c-----....', 'C-----------..c-'), lo: 55, hi: 72, voices: 4, vol: 0.4, pan: -0.15 }),
      part('bass', 'sub', { in: 'ABCD', pats: P('R-------..R-.F--', 'R-----R-....F-..'), lo: 33, hi: 45, vol: 0.5 }),
      part('counter', 'pad', { in: 'BD', min: 0.35, lo: 57, hi: 72, vol: 0.4 }),
      part('pad', 'pad', { in: 'iC', lo: 55, hi: 70, voices: 3, vol: 0.4 }),
      part('drum', 'hat', { in: 'i', pats: P('..c...c...c...c.'), vol: 0.3, lp: 6000, pan: 0.25 }),
      part('lead', '$lead', { in: 'AC', vol: 0.55, pan: 0.1 }),
      part('lead', '$lead2', { in: 'BD', vol: 0.5, pan: -0.1 }),
    ],
  },

  // -------------------------------------------------------------- gameroom
  chiptune: {
    trim: 2,
    name: { en: 'Chiptune', sv: 'Chiptune' },
    spb: 16, bpm: [138, 160], phraseBars: 2,
    modes: [['major', 2], ['minor', 2]],
    prog: {
      major: {
        A: [['I', 'V', 'vi', 'IV'], ['I', 'iii', 'IV', 'V'], ['vi', 'IV', 'I', 'V'], ['I', 'bVII', 'IV', 'I']],
        B: [['IV', 'V', 'iii', 'vi'], ['ii', 'V', 'I', 'vi'], ['IV', 'IV', 'V', 'V']],
        C: [['bVI', 'bVII', 'I', 'I']],
      },
      minor: {
        A: [['i', 'bVI', 'bVII', 'i'], ['i', 'bVII', 'bVI', 'V'], ['i', 'iv', 'bVII', 'bIII']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'V', 'bVI', 'V']],
        C: [['bVI', 'bVII', 'V', 'V']],
      },
    },
    scaleOf: { minor: 'minor' },
    cells: 'busy', leap: 0.15,
    choose: { lead: ['chip'], lead2: ['chip'] },
    verb: 0.12, delay: { beats: 0.75, fb: 0.28 },
    parts: [
      part('drum', 'kickChip', { in: 'ABCD', pats: P('K.......K.k.....', 'K.....K...K.....'), vol: 0.7 }),
      part('drum', 'chipNoise', { in: 'ABCD', pats: P('....S.......S...'), fill: pat('....S.......S.SS'), vol: 0.5 }),
      part('drum', 'chipNoise', { in: 'ABCD', min: 0.3, pats: P('h.h.h.h.h.h.h.ho'), vol: 0.4, pan: 0.2 }),
      part('bass', 'chipBass', { pats: P('R.O.R.O.R.O.R.O.', 'R.R.O.R.R.R.O.R.'), lo: 33, hi: 52, vol: 0.62 }),
      part('arp', 'chipThin', { in: 'iBCD', pats: P('1234123412341234', '1324132413241324'), lo: 64, hi: 82, vol: 0.4, pan: -0.25 }),
      part('arp', 'chipThin', { in: 'A', min: 0.5, pats: P('1.3.2.4.1.3.2.4.'), lo: 64, hi: 82, vol: 0.35, pan: -0.25 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.55, dly: 0.25, pan: 0.1 }),
      part('lead', '$lead2', { in: 'B', vol: 0.5, dly: 0.25, pan: 0.1, oct: 1 }),
      part('harmony', 'chipThin', { in: 'BD', min: 0.4, vol: 0.4, pan: -0.15 }),
    ],
  },
  synthwave: {
    name: { en: 'Synthwave', sv: 'Synthwave' },
    spb: 16, bpm: [96, 114], phraseBars: 2,
    modes: [['minor', 3], ['major', 1]],
    prog: {
      minor: {
        A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'iv', 'bVI', 'V']],
        B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bVI', 'bVII', 'bVII']],
        C: [['bVI', 'bVI', 'bVII', 'bVII']],
      },
      major: {
        A: [['I', 'V', 'vi', 'IV'], ['vi', 'IV', 'I', 'V']],
        B: [['IV', 'V', 'vi', 'vi'], ['ii', 'IV', 'V', 'V']],
        C: [['IV', 'IV', 'V', 'V']],
      },
    },
    cells: 'syncop', leap: 0.12,
    choose: { lead: ['sawLead'], lead2: ['sawLead', 'chip'] },
    verb: 0.3, delay: { beats: 0.75, fb: 0.35 },
    parts: [
      part('drum', 'kick', { in: 'ABCD', max: 0.6, pats: P('K.......K.......'), vol: 0.7 }),
      part('drum', 'kick', { in: 'ABCD', min: 0.6, pats: P('K...K...K...K...'), vol: 0.7 }),
      part('drum', 'snareGated', { in: 'ABCD', pats: P('....S.......S...'), vol: 0.5 }),
      part('drum', 'hat', { in: 'ABCD', max: 0.5, pats: P('c.c.c.c.c.c.c.c.'), vol: 0.35, pan: 0.25 }),
      part('drum', 'hat', { in: 'ABCD', min: 0.5, pats: P('cccccccCcccccccO'), vol: 0.32, pan: 0.25 }),
      part('drum', 'tom', { in: 'ABD', min: 0.35, pats: P('................'), fill: pat('........h.m.l.l.'), vol: 0.45 }),
      part('bass', 'synthbass', { pats: P('R.R.R.R.R.R.R.R.', 'R.R.O.R.R.R.O.R.'), lo: 33, hi: 48, vol: 0.62 }),
      part('arp', 'synthPluck', { in: 'iBCD', pats: P('1.2.3.4.3.2.3.4.', '1.3.2.4.1.3.2.4.'), lo: 60, hi: 79, vol: 0.4, dly: 0.45, pan: -0.25 }),
      part('pad', 'pad', { lo: 55, hi: 72, voices: 4, vol: 0.55 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.55, dly: 0.3 }),
      part('lead', '$lead2', { in: 'B', vol: 0.5, dly: 0.3 }),
      part('drum', 'crash', { in: 'BD', pats: P('x...............'), once: true, vol: 0.3 }),
    ],
  },
  chipwave: { // champion, level 20
    name: { en: 'Chip-wave showdown (champion)', sv: 'Chipwave-uppgörelse (mästare)' },
    spb: 16, bpm: [146, 154], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'bVI', 'bVII', 'i'], ['i', 'iv', 'V', 'i']],
        B: [['bVI', 'bVII', 'V', 'i'], ['iv', 'bVII', 'bIII', 'V']],
        C: [['bVI', 'bVI', 'V', 'V']],
      },
    },
    cells: 'busy', leap: 0.16, form: 'champion',
    choose: { lead: ['sawLead'], lead2: ['chip'] },
    verb: 0.2, delay: { beats: 0.75, fb: 0.3 }, minIntensity: 0.3,
    parts: [
      part('drum', 'kick', { in: 'ABCD', pats: P('K...K...K...K...'), vol: 0.7 }),
      part('drum', 'snareGated', { in: 'ABCD', pats: P('....S.......S...'), fill: pat('....S...S.S.SSSS'), vol: 0.5 }),
      part('drum', 'chipNoise', { pats: P('h.h.h.h.h.h.h.ho'), vol: 0.4, pan: 0.25 }),
      part('drum', 'boom', { in: 'BD', pats: P('x...............'), once: true, vol: 0.4 }),
      part('bass', 'synthbass', { pats: P('R.R.O.R.R.R.O.R.'), lo: 33, hi: 48, vol: 0.62 }),
      part('arp', 'chipThin', { pats: P('1234123412341234'), lo: 64, hi: 84, vol: 0.38, pan: -0.25 }),
      part('pad', 'pad', { in: 'BCD', lo: 55, hi: 72, voices: 4, vol: 0.5 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.55, dly: 0.25 }),
      part('lead', '$lead2', { in: 'B', vol: 0.5, dly: 0.25, oct: 1 }),
      part('harmony', 'chip', { in: 'D', vol: 0.35, pan: -0.2 }),
      part('drum', 'crash', { in: 'BD', pats: P('x...............'), once: true, vol: 0.3 }),
    ],
  },

  // ------------------------------------------------------------------- bar
  shuffle: {
    name: { en: 'Blues shuffle', sv: 'Bluesshuffle' },
    spb: 16, bpm: [90, 112], swing8: 0.62, phraseBars: 2, form: 'blues',
    modes: [['major', 3], ['minor', 1]],
    prog: {
      major: {
        A: [['I7', 'I7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7'],
          ['I7', 'IV7', 'I7', 'I7', 'IV7', 'IV7', 'I7', 'I7', 'V7', 'IV7', 'I7', 'V7']],
        B: [['I7', 'IV7', 'I7', 'I7', 'IV7', '#iv°7', 'I7', 'vi7', 'ii7', 'V7', 'I7 vi7', 'ii7 V7']],
        i: [['I7', 'IV7', 'I7', 'V7']],
      },
      minor: {
        A: [['i7', 'i7', 'i7', 'i7', 'iv7', 'iv7', 'i7', 'i7', 'bVI7', 'V7', 'i7', 'V7']],
        B: [['i7', 'iv7', 'i7', 'i7', 'iv7', 'iv7', 'i7', 'i7', 'bVI7', 'V7', 'i7', 'V7']],
        i: [['i7', 'iv7', 'i7', 'V7']],
      },
    },
    scaleOf: { major: 'mixolydian', minor: 'dorian' },
    cells: 'swing', leap: 0.14,
    choose: { lead: ['twang', 'sax', 'organ'], lead2: ['sax', 'twang', 'piano'], bassKind: ['walk', 'boogie'] },
    verb: 0.2, delay: { beats: 0.333, fb: 0.15 },
    parts: [
      part('drum', 'kick', { in: 'ABCD', pats: P('K.......K.......'), vol: 0.5 }),
      part('drum', 'snare', { in: 'ABCD', pats: P('....S.......S...', '....S.....g.S...'), vol: 0.45 }),
      part('drum', 'hat', { max: 0.6, pats: P('c.c.C.c.c.c.C.c.'), vol: 0.35, pan: 0.25 }),
      part('drum', 'ride', { min: 0.6, pats: P('r.r.R.r.r.r.R.r.'), vol: 0.3, pan: 0.25 }),
      part('walk', 'upright', { group: 'bass', lo: 31, hi: 50, vol: 0.72 }),
      part('boogie', 'ebass', { group: 'bass', seq: ['R', '3', '5', '6', 'b7', '6', '5', '3'], every: 2, lo: 31, hi: 52, vol: 0.62 }),
      part('pad', 'organ', { lo: 55, hi: 70, voices: 4, vol: 0.4, pulse: true, pan: -0.15 }),
      part('comp', 'piano', { min: 0.4, pats: P('..c...c...c...c.'), lo: 60, hi: 74, voices: 3, vol: 0.4, pan: 0.2 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, dly: 0.15 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, dly: 0.15 }),
    ],
  },
  rockabilly: {
    name: { en: 'Rockabilly', sv: 'Rockabilly' },
    spb: 16, bpm: [164, 182], swing8: 0.34, phraseBars: 2, form: 'blues',
    modes: [['major', 1]],
    prog: {
      major: {
        A: [['I', 'I', 'I', 'I7', 'IV7', 'IV7', 'I', 'I', 'V7', 'IV7', 'I', 'V7']],
        B: [['I', 'IV7', 'I', 'I7', 'IV7', 'IV7', 'I', 'I', 'V7', 'V7', 'I', 'V7']],
        i: [['I', 'IV7', 'I', 'V7']],
      },
    },
    scaleOf: { major: 'mixolydian' },
    cells: 'swing', leap: 0.14,
    choose: { lead: ['twang'], lead2: ['twang', 'piano', 'sax'] },
    verb: 0.14, delay: { sec: 0.11, fb: 0.12 },
    parts: [
      part('boogie', 'slap', { seq: ['R', '3', '5', '6', 'b7', '6', '5', '3'], every: 4, lo: 33, hi: 52, vol: 0.55 }),
      part('drum', 'kick', { in: 'ABCD', pats: P('K.......K.......'), vol: 0.5 }),
      part('drum', 'snare', { pats: P('....S.......S...', '....S..g....S.g.'), vol: 0.5 }),
      part('drum', 'hat', { min: 0.25, pats: P('c.c.c.c.c.c.c.c.'), vol: 0.3, pan: 0.25 }),
      part('comp', 'twang', { min: 0.3, pats: P('..c...c...c...c.'), lo: 55, hi: 67, voices: 3, vol: 0.35, pan: -0.3 }),
      part('comp', 'piano', { in: 'BD', min: 0.45, pats: P('c.c.c.c.c.c.c.c.'), lo: 60, hi: 76, voices: 3, vol: 0.3, pan: 0.3 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, dly: 0.4 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, dly: 0.3 }),
    ],
  },

  // ------------------------------------------------------------------ club
  baroque: {
    trim: 3,
    name: { en: 'Baroque chamber', sv: 'Barock kammarmusik' },
    spb: 16, bpm: [84, 102], phraseBars: 2,
    modes: [['major', 2], ['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      major: {
        A: [['I', 'IV', 'vii°', 'iii', 'vi', 'ii', 'V', 'I'], ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'], ['I', 'V/vii', 'vi', 'I/V', 'IV', 'I/iii', 'ii', 'V']],
        B: [['vi', 'ii', 'V', 'I', 'IV', 'vii°', 'iii', 'vi'], ['V', 'I', 'ii', 'V', 'iii', 'vi', 'ii V', 'I']],
        C: [['IV', 'V', 'iii', 'vi'], ['ii', 'V', 'I', 'I']],
      },
      minor: {
        A: [['i', 'iv', 'bVII', 'bIII', 'bVI', 'ii°', 'V', 'i'], ['i', 'iv', 'V', 'i', 'bVI', 'iv', 'V7', 'i']],
        B: [['bIII', 'bVII', 'i', 'V', 'bVI', 'iv', 'V7', 'i']],
        C: [['iv', 'V', 'i', 'V']],
      },
    },
    cells: 'busy', leap: 0.1,
    choose: { lead: ['violin'], lead2: ['oboe', 'flute', 'violin'] },
    verb: 0.3,
    parts: [
      part('arp', 'harpsichord', { pats: P('1.2.3.2.1.2.3.2.', '1323132313231323', 'b.1.2.3.b.1.2.3.'), lo: 55, hi: 72, vol: 0.5, pan: -0.25 }),
      part('bass', 'continuo', { pats: P('R.O.R.O.F.O.F.O.', 'R...F...R...F...', 'R.R.F.F.R.R.A.A.'), lo: 36, hi: 52, vol: 0.62 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, pan: 0.2 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, pan: 0.15 }),
      part('harmony', 'violin', { in: 'AD', min: 0.35, vol: 0.4, pan: -0.1 }),
      part('counter', 'viola', { in: 'BC', min: 0.25, lo: 53, hi: 69, vol: 0.4, pan: -0.15 }),
      part('arp', 'spiccato', { in: 'D', min: 0.6, pats: P('4343434343434343'), lo: 60, hi: 76, vol: 0.32, pan: 0.3 }),
    ],
  },
  minuet: {
    trim: 3.5,
    name: { en: 'Classical minuet', sv: 'Klassisk menuett' },
    spb: 12, bpm: [112, 126], phraseBars: 4, sectionBars: { i: 4, A: 16, B: 16, C: 8, D: 16 },
    modes: [['major', 3], ['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      major: {
        A: [['I', 'V', 'I', 'IV', 'I', 'V', 'V', 'I'], ['I', 'IV', 'V', 'I', 'vi', 'ii', 'V', 'I']],
        B: [['V', 'I', 'V', 'I', 'ii', 'V', 'I', 'V'], ['vi', 'iii', 'IV', 'I', 'ii', 'I/V', 'V7', 'I']],
        C: [['IV', 'V', 'I', 'I']],
      },
      minor: {
        A: [['i', 'V', 'i', 'iv', 'i', 'V', 'V', 'i']],
        B: [['bIII', 'bVII', 'bIII', 'V', 'i', 'iv', 'V7', 'i']],
        C: [['iv', 'V', 'i', 'i']],
      },
    },
    cells: 'march', leap: 0.12,
    choose: { lead: ['violin', 'flute'], lead2: ['oboe', 'flute'] },
    verb: 0.3,
    parts: [
      part('comp', 'harpsichord', { pats: P('B...c...c...'), lo: 55, hi: 70, voices: 3, vol: 0.5, pan: -0.2 }),
      part('bass', 'continuo', { pats: P('R...........', 'R.......F...'), lo: 36, hi: 52, vol: 0.55 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, pan: 0.15 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, pan: 0.15 }),
      part('harmony', 'viola', { in: 'AD', min: 0.4, vol: 0.38, pan: -0.1 }),
      part('counter', 'cello', { in: 'B', min: 0.3, lo: 45, hi: 60, vol: 0.4 }),
    ],
  },
  storm: { // champion, level 30
    trim: 1,
    name: { en: 'Baroque storm (champion)', sv: 'Barockstorm (mästare)' },
    spb: 16, bpm: [132, 140], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'i', 'iv', 'V', 'i', 'bVI', 'iiø7 V7', 'i'], ['i', 'bVII', 'bVI', 'V', 'i', 'iv', 'V7', 'i']],
        B: [['bIII', 'bVII', 'i', 'V', 'bVI', 'iv', 'V7', 'V7']],
        C: [['bVI', 'iv', 'V', 'V']],
      },
    },
    cells: 'busy', leap: 0.12, form: 'champion',
    choose: { lead: ['violin'], lead2: ['oboe'] },
    verb: 0.3, minIntensity: 0.35,
    parts: [
      part('arp', 'spiccato', { pats: P('4343434343434343', '3434343434343434'), lo: 60, hi: 77, vol: 0.4, pan: 0.3 }),
      part('arp', 'harpsichord', { pats: P('1323132313231323'), lo: 55, hi: 72, vol: 0.4, pan: -0.3 }),
      part('bass', 'continuo', { pats: P('R.R.R.R.R.R.R.R.'), lo: 36, hi: 50, vol: 0.62 }),
      part('drum', 'timpani', { in: 'ABD', min: 0.3, pats: P('t...........t...'), fill: pat('t...t...t.t.tttt'), vol: 0.32 }),
      part('drum', 'boom', { in: 'BD', pats: P('x...............'), once: true, vol: 0.35 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, pan: 0.1 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('harmony', 'viola', { in: 'AD', vol: 0.4, pan: -0.15 }),
      part('counter', 'cello', { in: 'BC', lo: 45, hi: 60, vol: 0.45 }),
    ],
  },

  // ---------------------------------------------------------------- lounge
  swing: {
    name: { en: 'Smoky jazz swing', sv: 'Rökig jazzswing' },
    spb: 16, bpm: [112, 136], swing8: 0.6, phraseBars: 2,
    modes: [['major', 2], ['minor', 1]],
    prog: {
      major: {
        A: [['ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'Imaj7', 'Imaj7'], ['Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7'], ['Imaj7', 'I7', 'IVmaj7', 'iv7', 'iii7', 'VI7', 'ii7', 'V7']],
        B: [['IVmaj7', 'IVmaj7', 'iii7', 'VI7', 'ii7', 'ii7', 'V7', 'V7'], ['vi7', 'II7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7']],
        C: [['ii7', 'V7', 'iii7 VI7', 'ii7 V7']],
      },
      minor: {
        A: [['i7', 'i7', 'iv7', 'iv7', 'iiø7', 'V7b9', 'i7', 'V7b9'], ['i7', 'iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'iiø7', 'V7b9', 'i6']],
        B: [['iv7', 'bVII7', 'bIIImaj7', 'bVImaj7', 'iiø7', 'V7b9', 'i7', 'i7']],
        C: [['bVImaj7', 'V7b9', 'i6', 'i6']],
      },
    },
    scaleOf: { minor: 'dorian' },
    cells: 'swing', leap: 0.15,
    choose: { lead: ['sax', 'muted', 'vibes'], lead2: ['vibes', 'piano', 'muted'] },
    verb: 0.26, tone: 11000,
    parts: [
      part('drum', 'ride', { pats: P('R...R.r.R...R.r.'), vol: 0.35, pan: 0.3 }),
      part('drum', 'hat', { in: 'ABCD', pats: P('....p.......p...'), vol: 0.4, pan: 0.3 }),
      part('drum', 'snare', { in: 'BD', min: 0.45, pats: P('......g.......g.|..........g.....'), vol: 0.35, pan: -0.1 }),
      part('drum', 'kickSoft', { in: 'ABCD', min: 0.6, pats: P('k...k...k...k...'), vol: 0.18 }),
      part('walk', 'upright', { lo: 31, hi: 50, vol: 0.75 }),
      part('comp', 'piano', { pats: P('C.....c.........', '......C.....c...', 'C.........c.....|....c.....C.....'), lo: 52, hi: 67, voices: 4, ring: 3, vol: 0.38, pan: -0.2 }),
      part('counter', 'strings', { in: 'B', min: 0.55, lo: 57, hi: 72, vol: 0.32 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, pan: 0.1 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, pan: 0.15 }),
    ],
  },
  ballad: {
    name: { en: 'Jazz ballad', sv: 'Jazzballad' },
    spb: 16, bpm: [62, 72], swing8: 0.5, phraseBars: 2,
    modes: [['major', 2], ['minor', 1]],
    prog: {
      major: {
        A: [['Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7'], ['Imaj7', 'IVmaj7', 'iii7', 'VI7', 'ii7', 'V7', 'Imaj7', 'V7']],
        B: [['IVmaj7', 'iv6', 'iii7', 'VI7', 'ii7', 'V7', 'Imaj7', 'V7']],
        C: [['ii7', 'V7', 'Imaj7', 'Imaj7']],
      },
      minor: {
        A: [['i7', 'iv7', 'iiø7', 'V7b9', 'i7', 'bVImaj7', 'iiø7', 'V7b9']],
        B: [['bIIImaj7', 'bVImaj7', 'iiø7', 'V7b9', 'i6', 'iv7', 'iiø7', 'V7b9']],
        C: [['bVImaj7', 'V7b9', 'i6', 'i6']],
      },
    },
    scaleOf: { minor: 'harmonic' },
    cells: 'sparse', leap: 0.14,
    choose: { lead: ['sax', 'muted', 'flute'], lead2: ['piano', 'vibes'] },
    verb: 0.32, tone: 10000,
    parts: [
      part('drum', 'brush', { pats: P('l...t...l...t...'), vol: 0.35, pan: -0.2 }),
      part('drum', 'ride', { in: 'BD', min: 0.5, pats: P('r...r.r.r...r.r.'), vol: 0.22, pan: 0.3 }),
      part('bass', 'upright', { max: 0.55, pats: P('R-------F-------'), lo: 31, hi: 48, vol: 0.72 }),
      part('walk', 'upright', { min: 0.55, lo: 31, hi: 50, vol: 0.72 }),
      part('comp', 'piano', { pats: P('C-------c-------', 'C-----------c---'), lo: 52, hi: 69, voices: 4, vol: 0.4, pan: -0.2 }),
      part('counter', 'strings', { in: 'BC', min: 0.3, lo: 57, hi: 72, vol: 0.38 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
    ],
  },
  jazzWaltz: {
    name: { en: 'Jazz waltz', sv: 'Jazzvals' },
    spb: 12, bpm: [138, 154], swing8: 0.6, phraseBars: 4, sectionBars: { i: 4, A: 16, B: 16, C: 8, D: 16 },
    modes: [['major', 1], ['dorian', 1]],
    prog: {
      major: {
        A: [['Imaj7', 'Imaj7', 'vi7', 'vi7', 'ii7', 'ii7', 'V7', 'V7'], ['Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'VI7', 'ii7', 'V7']],
        B: [['IVmaj7', 'IVmaj7', 'iv7', 'bVII7', 'iii7', 'VI7', 'ii7', 'V7']],
        C: [['ii7', 'V7', 'Imaj7', 'Imaj7']],
      },
      dorian: {
        A: [['i7', 'i7', 'IV7', 'IV7', 'i7', 'i7', 'bVIImaj7', 'bVIImaj7']],
        B: [['bIIImaj7', 'bIIImaj7', 'ii7', 'V7', 'i7', 'IV7', 'bVIImaj7', 'V7']],
        C: [['IV7', 'IV7', 'i7', 'i7']],
      },
    },
    cells: 'swing', leap: 0.14,
    choose: { lead: ['vibes', 'flute', 'sax'], lead2: ['piano', 'muted', 'vibes'] },
    verb: 0.26, tone: 11000,
    parts: [
      part('drum', 'ride', { pats: P('R...R.r.R...'), vol: 0.35, pan: 0.3 }),
      part('drum', 'hat', { in: 'ABCD', pats: P('....p...p...'), vol: 0.35, pan: 0.3 }),
      part('walk', 'upright', { lo: 31, hi: 50, vol: 0.75 }),
      part('comp', 'piano', { pats: P('C.....c.....', '......C...c.'), lo: 52, hi: 67, voices: 4, ring: 3, vol: 0.38, pan: -0.2 }),
      part('counter', 'strings', { in: 'B', min: 0.45, lo: 57, hi: 72, vol: 0.32 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
    ],
  },

  // ------------------------------------------------------------- penthouse
  tango: {
    trim: -1,
    name: { en: 'Tango noir electronica', sv: 'Tango noir-elektronika' },
    spb: 16, bpm: [110, 122], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'i', 'V7', 'V7', 'V7', 'V7', 'i', 'i'], ['i', 'iv', 'V7', 'i', 'i', 'bVI', 'V7', 'i'], ['i', 'bVII', 'bVI', 'V7']],
        B: [['bIII', 'bIII', 'bVII7', 'bVII7', 'bIII', 'iv', 'V7', 'V7'], ['iv', 'iv', 'i', 'i', 'bII', 'bII', 'V7', 'V7']],
        C: [['i', 'bVI', 'iv', 'V7']],
      },
    },
    cells: 'march', leap: 0.16,
    choose: { lead: ['bandoneon'], lead2: ['violin', 'bandoneon'], marc: ['piano', 'pizz'] },
    verb: 0.3, tone: 15000, ambience: RAIN, delay: { beats: 0.75, fb: 0.25 },
    parts: [
      part('bass', 'upright', { pats: P('R-..r-..R-..r-.A', 'R..r..F.R..r..F.'), lo: 31, hi: 48, vol: 0.7 }),
      part('bass', 'sub', { min: 0.3, pats: P('R-..r-..R-..r-..'), lo: 31, hi: 43, vol: 0.45 }),
      part('comp', '$marc', { pats: P('C...c...C...c...', 'C..c..c.C..c..c.'), lo: 52, hi: 67, voices: 3, vol: 0.5, pan: -0.2 }),
      part('pad', 'darkPad', { in: 'iBC', lo: 50, hi: 67, voices: 3, vol: 0.45 }),
      part('drum', 'kick808', { in: 'ABCD', min: 0.35, pats: P('K..k..k.K.......'), vol: 0.5 }),
      part('drum', 'clap', { in: 'ABD', min: 0.5, pats: P('............x...'), vol: 0.35 }),
      part('drum', 'hat', { in: 'ABD', min: 0.6, pats: P('c.ccc.ccc.ccc.cc'), vol: 0.28, pan: 0.3, dly: 0.2 }),
      part('drum', 'castanet', { in: 'ABD', min: 0.45, pats: P('..x...x...x...xx'), vol: 0.35, pan: -0.4 }),
      part('counter', 'cello', { in: 'B', lo: 43, hi: 58, vol: 0.45, pan: 0.2 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.6, pan: 0.08 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, pan: -0.05 }),
      part('sparkle', 'bell', { in: 'C', rate: 0.5, lo: 72, hi: 86, vol: 0.3, dly: 0.4 }),
      part('thunder', null, { rate: 0.12, vol: 0.5 }),
    ],
  },
  noir: {
    name: { en: 'Dark cinematic', sv: 'Mörk filmmusik' },
    spb: 16, bpm: [76, 90], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'bVI', 'iv', 'V7'], ['i', 'i', 'bVI', 'bVI', 'iv', 'iv', 'V7', 'V7'], ['i', 'bVII', 'bVI', 'V7']],
        B: [['bVI', 'bIII', 'iv', 'V7'], ['iv', 'i', 'bII', 'V7']],
        C: [['bVI', 'bVI', 'V7', 'V7']],
      },
    },
    cells: 'sparse', leap: 0.18,
    choose: { lead: ['piano', 'feltPiano'], lead2: ['cello', 'bandoneon'] },
    verb: 0.38, ambience: RAIN, delay: { beats: 0.75, fb: 0.3 },
    parts: [
      part('bass', 'synthbass', { pats: P('R.R.R.R.R.R.R.R.'), lo: 28, hi: 43, vol: 0.45, lp: 700 }),
      part('pad', 'darkPad', { lo: 50, hi: 67, voices: 3, vol: 0.55 }),
      part('counter', 'strings', { in: 'ABD', min: 0.2, lo: 55, hi: 70, vol: 0.4 }),
      part('arp', 'spiccato', { in: 'BD', min: 0.55, pats: P('1.2.1.2.1.2.1.2.'), lo: 55, hi: 72, vol: 0.35, pan: 0.3 }),
      part('drum', 'hat', { in: 'ABD', min: 0.4, pats: P('c.c.c.c.c.c.c.c.'), vol: 0.25, pan: 0.3 }),
      part('drum', 'snare', { in: 'ABD', min: 0.35, pats: P('........S.......'), vol: 0.4, verb: 2 }),
      part('drum', 'kick808', { in: 'ABD', min: 0.45, pats: P('K.........K.....'), vol: 0.5 }),
      part('drum', 'boom', { in: 'ABD', pats: P('x...............'), once: true, vol: 0.4 }),
      part('lead', '$lead', { in: 'ACD', vol: 0.55, dly: 0.25 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('sparkle', 'bell', { in: 'iC', rate: 0.6, lo: 72, hi: 86, vol: 0.3, dly: 0.4 }),
      part('thunder', null, { rate: 0.15, vol: 0.55 }),
    ],
  },
  epic: { // level 40: Madame Noir
    trim: -1,
    name: { en: 'Epic tango noir (final boss)', sv: 'Episk tango noir (slutboss)' },
    spb: 16, bpm: [126, 130], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'V7', 'iv', 'bVI V7', 'i', 'V7', 'iv bII', 'V7 i']],
        B: [['bVI', 'bVII', 'i', 'i', 'iv', 'bII', 'V7', 'V7']],
        C: [['i', 'bVI', 'iv', 'V7']],
        i: [['i', 'i', 'bVI', 'V7']],
      },
    },
    cells: 'march', leap: 0.16, form: 'epic', theme: 'main',
    choose: { lead: ['bandoneon'], lead2: ['violin'] },
    verb: 0.32, tone: 16000, ambience: RAIN, minIntensity: 0.4, delay: { beats: 0.75, fb: 0.22 },
    parts: [
      part('bass', 'upright', { pats: P('R-..r-..R-..r-.A'), lo: 31, hi: 48, vol: 0.65 }),
      part('bass', 'sub', { pats: P('R-..r-..R-..r-..'), lo: 31, hi: 43, vol: 0.45 }),
      part('arp', 'spiccato', { in: 'ABD', pats: P('4343434343434343'), lo: 60, hi: 77, vol: 0.38, pan: 0.3 }),
      part('comp', 'brass', { in: 'BD', min: 0.3, pats: P('C..c..c.C...C...'), lo: 55, hi: 72, voices: 4, vol: 0.4, pan: -0.15 }),
      part('pad', 'choir', { in: 'BD', lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      part('pad', 'organ', { in: 'iC', lo: 50, hi: 67, voices: 4, vol: 0.5 }),
      part('drum', 'timpani', { pats: P('t.......t.....f.'), fill: pat('t...t...t.t.tttt'), vol: 0.3 }),
      part('drum', 'boom', { pats: P('x...............'), once: true, vol: 0.4 }),
      part('drum', 'kick', { in: 'ABCD', min: 0.3, pats: P('K...K...K...K...'), vol: 0.6 }),
      part('drum', 'snareGated', { in: 'BD', min: 0.45, pats: P('....S.......S...'), vol: 0.42 }),
      part('drum', 'castanet', { in: 'AD', pats: P('..x...x...x...xx'), vol: 0.35, pan: -0.4 }),
      part('drum', 'crash', { in: 'BD', pats: P('x...............'), once: true, vol: 0.3 }),
      part('lead', '$lead', { in: 'A', vol: 0.6 }),
      part('lead', '$lead2', { in: 'BC', vol: 0.55 }),
      part('lead', 'trumpet', { in: 'D', vol: 0.5, oct: 0 }),
      part('harmony', 'horn', { in: 'D', vol: 0.4, pan: -0.2 }),
      part('counter', 'cello', { in: 'AB', lo: 43, hi: 58, vol: 0.42, pan: 0.2 }),
      part('thunder', null, { rate: 0.2, vol: 0.6 }),
    ],
  },

  // ---------------------------------------------------------------- themes
  titleTango: {
    name: { en: 'Tango noir swagger', sv: 'Tango noir med attityd' },
    spb: 16, bpm: [104, 104], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'V7', 'iv', 'bVI V7', 'i', 'V7', 'iv bII', 'V7 i']],
        B: [['bVI', 'bVII', 'bIII', 'bIII', 'iv', 'bII', 'V7', 'V7']],
        C: [['iv', 'bII', 'V7', 'V7']],
        i: [['i', 'i', 'bVI', 'V7']],
      },
    },
    cells: 'march', leap: 0.14, form: 'title', theme: 'main',
    choose: { lead: ['sax'], lead2: ['bandoneon'] },
    verb: 0.28, delay: { beats: 0.75, fb: 0.2 },
    parts: [
      part('bass', 'upright', { pats: P('R-..r-..R-..r-.A', 'R..r..F.R..r..F.'), lo: 31, hi: 48, vol: 0.7 }),
      part('comp', 'pizz', { pats: P('C..c..c.C...c...'), lo: 52, hi: 67, voices: 3, vol: 0.45, pan: -0.25 }),
      part('comp', 'piano', { in: 'BD', min: 0.3, pats: P('C...c...C...c...'), lo: 52, hi: 67, voices: 3, vol: 0.35, pan: 0.2 }),
      part('drum', 'snap', { in: 'ABCD', pats: P('....x.......x...'), vol: 0.4, pan: 0.35 }),
      part('drum', 'castanet', { in: 'BD', min: 0.3, pats: P('..x...x...x...xx'), vol: 0.32, pan: -0.4 }),
      part('drum', 'brush', { pats: P('l...t...l...t...'), vol: 0.25, pan: -0.15 }),
      part('drum', 'kick808', { in: 'BD', min: 0.4, pats: P('K..k..k.K.......'), vol: 0.45 }),
      part('pad', 'darkPad', { in: 'iBC', lo: 50, hi: 67, voices: 3, vol: 0.45 }),
      part('counter', 'cello', { in: 'BD', lo: 43, hi: 58, vol: 0.42, pan: 0.2 }),
      part('lead', '$lead', { in: 'AC', vol: 0.62 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('lead', 'violin', { in: 'D', vol: 0.55 }),
      part('harmony', 'viola', { in: 'D', vol: 0.35, pan: -0.2 }),
    ],
  },
  mapMarch: {
    name: { en: 'Light orchestral march', sv: 'Lätt orkestermarsch' },
    spb: 16, bpm: [108, 108], phraseBars: 2,
    modes: [['major', 1]],
    prog: {
      major: {
        A: [['I', 'V7', 'IV', 'vi V7', 'I', 'V7', 'IV ii', 'V7 I']],
        B: [['IV', 'V', 'iii', 'vi', 'ii', 'V', 'I', 'V7']],
        C: [['IV', 'I/iii', 'ii', 'V7']],
        i: [['I', 'IV', 'I/V', 'V7']],
      },
    },
    cells: 'march', leap: 0.12, form: 'theme', theme: 'main',
    choose: { lead: ['flute'], lead2: ['clarinet'] },
    verb: 0.3,
    parts: [
      part('bass', 'pizz', { pats: P('R...F...R...F...'), lo: 36, hi: 50, vol: 0.7 }),
      part('arp', 'harp', { pats: P('b.1.2.3.4.3.2.1.'), lo: 55, hi: 74, ring: 4, vol: 0.45, pan: -0.25 }),
      part('drum', 'snare', { min: 0.2, pats: P('g.g.S.g.g.g.S.g.'), vol: 0.22, pan: 0.15 }),
      part('drum', 'kickSoft', { min: 0.4, pats: P('k.......k.......'), vol: 0.4 }),
      part('drum', 'triangle', { in: 'AB', pats: P('x...............'), once: true, vol: 0.25 }),
      part('pad', 'strings', { in: 'BC', lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      part('lead', '$lead', { in: 'AC', vol: 0.6 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('harmony', 'glock', { in: 'A', octave: true, vol: 0.3, pan: 0.3 }),
      part('counter', 'horn', { in: 'B', lo: 52, hi: 67, vol: 0.38 }),
    ],
  },
  victory: {
    name: { en: 'Victory fanfare', sv: 'Segerfanfar' },
    spb: 16, bpm: [128, 128], phraseBars: 2,
    modes: [['major', 1]],
    prog: {
      major: {
        A: [['I', 'IV', 'V', 'I', 'vi', 'IV', 'ii V', 'I']],
        B: [['IV', 'V', 'iii', 'vi', 'ii', 'V', 'I', 'V7']],
        i: [['I', 'IV I/V', 'V7', 'I']],
      },
    },
    cells: 'march', leap: 0.14, form: 'victory',
    choose: { lead: ['trumpet'], lead2: ['flute'] },
    verb: 0.3,
    parts: [
      part('comp', 'brass', { in: 'i', pats: P('C.C.C...C------- C.C.C.C.C------- C...C...C.C.C... C---------------'), lo: 60, hi: 76, voices: 4, vol: 0.8 }),
      part('drum', 'timpani', { in: 'i', pats: P('t.t.t...t....... t.......t...t... t...t...t.t.tttt t...............'), vol: 0.5 }),
      part('drum', 'crash', { in: 'iA', pats: P('x...............'), once: true, vol: 0.35 }),
      part('bass', 'upright', { in: 'AB', pats: P('R...F...R...F...'), lo: 33, hi: 50, vol: 0.65 }),
      part('arp', 'harp', { in: 'AB', pats: P('b.1.2.3.4.3.2.1.'), lo: 55, hi: 74, ring: 4, vol: 0.4, pan: -0.25 }),
      part('pad', 'strings', { in: 'AB', lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      part('comp', 'brass', { in: 'B', pats: P('..c...c...c...c.'), lo: 58, hi: 72, voices: 3, vol: 0.3, pan: 0.2 }),
      part('drum', 'kickSoft', { in: 'AB', pats: P('k.......k.......'), vol: 0.45 }),
      part('drum', 'snare', { in: 'AB', pats: P('....S.......S...'), vol: 0.3 }),
      part('drum', 'tamb', { in: 'AB', pats: P('..x...x...x...x.'), vol: 0.25, pan: 0.35 }),
      part('lead', '$lead', { in: 'A', vol: 0.55 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55, oct: 1 }),
      part('harmony', 'glock', { in: 'AB', octave: true, vol: 0.28, pan: 0.3 }),
    ],
  },
  lament: {
    trim: 3,
    name: { en: 'Lament', sv: 'Klagosång' },
    spb: 16, bpm: [60, 60], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'V7', 'iv', 'bVI V7', 'i', 'V7', 'iv bII', 'V7 i']],
        B: [['bVI', 'iv', 'i', 'V7', 'bVI', 'bII', 'V7', 'V7']],
        i: [['i', 'iv', 'V7', 'i']],
      },
    },
    cells: 'sparse', leap: 0.12, form: 'lament', theme: 'main',
    choose: { lead: ['feltPiano'], lead2: ['cello'] },
    verb: 0.4, tone: 9000, ambience: RAIN,
    parts: [
      part('pad', 'strings', { lo: 53, hi: 69, voices: 3, vol: 0.45 }),
      part('bass', 'cello', { pats: P('R---------------'), lo: 36, hi: 50, vol: 0.4 }),
      part('arp', 'harp', { in: 'B', pats: P('b...1...2...3...'), lo: 55, hi: 72, ring: 6, vol: 0.35, pan: -0.25 }),
      part('lead', '$lead', { in: 'A', vol: 0.55 }),
      part('lead', '$lead2', { in: 'B', vol: 0.55 }),
      part('sparkle', 'bell', { in: 'iA', rate: 0.25, lo: 72, hi: 84, vol: 0.2 }),
    ],
  },
  finale: {
    trim: 0,
    name: { en: 'Finale: the main theme, full arrangement', sv: 'Final: huvudtemat i full orkestrering' },
    spb: 16, bpm: [108, 108], phraseBars: 2,
    modes: [['minor', 1]], scaleOf: { minor: 'harmonic' },
    prog: {
      minor: {
        A: [['i', 'V7', 'iv', 'bVI V7', 'i', 'V7', 'iv bII', 'V7 i']],
        B: [['bVI', 'bVII', 'bIII', 'bIII', 'iv', 'bII', 'V7', 'V7']],
        C: [['iv', 'bII', 'V7', 'V7']],
        i: [['i', 'bVI', 'iv', 'V7']],
      },
      major: { M: [['I', 'V7', 'IV', 'vi V7', 'I', 'V7', 'IV ii', 'V7 I']] },
    },
    cells: 'march', leap: 0.14, form: 'finale', theme: 'main',
    choose: { lead: ['feltPiano'], lead2: ['bandoneon'] },
    verb: 0.32, delay: { beats: 0.75, fb: 0.2 },
    parts: [
      // section tags: i intro, P piano solo, A tango, B development, M major, D tutti, C break
      part('pad', 'darkPad', { in: 'iPC', lo: 50, hi: 67, voices: 3, vol: 0.45 }),
      part('sparkle', 'bell', { in: 'iP', rate: 0.5, lo: 72, hi: 86, vol: 0.25 }),
      part('pad', 'strings', { in: 'PAM', lo: 55, hi: 72, voices: 3, vol: 0.38 }),
      part('bass', 'upright', { in: 'ABD', pats: P('R-..r-..R-..r-.A', 'R..r..F.R..r..F.'), lo: 31, hi: 48, vol: 0.68 }),
      part('bass', 'sub', { in: 'BD', pats: P('R-..r-..R-..r-..'), lo: 31, hi: 43, vol: 0.4 }),
      part('bass', 'pizz', { in: 'M', pats: P('R...F...R...F...'), lo: 36, hi: 50, vol: 0.65 }),
      part('comp', 'pizz', { in: 'AB', pats: P('C..c..c.C...c...'), lo: 52, hi: 67, voices: 3, vol: 0.42, pan: -0.25 }),
      part('comp', 'brass', { in: 'MD', pats: P('C..c..c.C...C...'), lo: 55, hi: 72, voices: 4, vol: 0.38, pan: -0.1 }),
      part('arp', 'spiccato', { in: 'D', pats: P('4343434343434343'), lo: 60, hi: 77, vol: 0.36, pan: 0.3 }),
      part('arp', 'harp', { in: 'M', pats: P('b.1.2.3.4.3.2.1.'), lo: 55, hi: 74, ring: 4, vol: 0.38, pan: 0.25 }),
      part('pad', 'choir', { in: 'D', lo: 55, hi: 72, voices: 3, vol: 0.4 }),
      part('drum', 'castanet', { in: 'AD', pats: P('..x...x...x...xx'), vol: 0.32, pan: -0.4 }),
      part('drum', 'snap', { in: 'A', pats: P('....x.......x...'), vol: 0.35, pan: 0.35 }),
      part('drum', 'kick808', { in: 'B', pats: P('K..k..k.K.......'), vol: 0.45 }),
      part('drum', 'kick', { in: 'D', pats: P('K...K...K...K...'), vol: 0.55 }),
      part('drum', 'snareGated', { in: 'BD', pats: P('....S.......S...'), vol: 0.4 }),
      part('drum', 'hat', { in: 'B', pats: P('c.ccc.ccc.ccc.cc'), vol: 0.25, pan: 0.3 }),
      part('drum', 'timpani', { in: 'MD', pats: P('t.......t.....f.'), fill: pat('t...t...t.t.tttt'), vol: 0.45 }),
      part('drum', 'snare', { in: 'M', pats: P('g.g.S.g.g.g.S.g.'), vol: 0.25 }),
      part('drum', 'boom', { in: 'iDC', pats: P('x...............'), once: true, vol: 0.4 }),
      part('drum', 'crash', { in: 'MD', pats: P('x...............'), once: true, vol: 0.32 }),
      part('lead', 'feltPiano', { in: 'P', vol: 0.6 }),
      part('lead', 'violin', { in: 'A', vol: 0.58 }),
      part('lead', 'bandoneon', { in: 'BC', vol: 0.55 }),
      part('lead', 'trumpet', { in: 'M', vol: 0.5 }),
      part('lead', 'sax', { in: 'D', vol: 0.55 }),
      part('harmony', 'horn', { in: 'MD', vol: 0.35, pan: -0.2 }),
      part('harmony', 'glock', { in: 'M', octave: true, vol: 0.25, pan: 0.3 }),
      part('counter', 'cello', { in: 'AB', lo: 43, hi: 58, vol: 0.42, pan: 0.2 }),
    ],
  },
};

// ---------------------------------------------------------------------------
// The main theme ("Madame Noir"), in scale degrees of a natural-minor scale.
// Chords (minor): i | V7 | iv | bVI V7 | i | V7 | iv bII | V7 i
// ---------------------------------------------------------------------------

export const MAIN_THEME = parseDegrees(`
  r:2 -3:1 0:1 2:3 1:1 0:2 4:6 |
  3:2 2:1 1:1 2:2 1:2 L:4 r:2 -3:2 |
  0:2 1:1 2:1 3:2 4:2 5:3 4:1 3:2 2:2 |
  0:4 2:2 0:2 L:4 1:2 -3:2 |
  r:2 -3:1 0:1 2:3 1:1 0:2 4:6 |
  3:2 2:1 1:1 2:2 3:2 4:2 L7:2 8:2 r:2 |
  7:2 6:1 5:1 4:2 3:2 8b:4 7:2 5:2 |
  4:2 3:1 1:1 L:4 0:8 |
`);

// ---------------------------------------------------------------------------
// Forms. Section: [type, bars, progression key, extra]
// ---------------------------------------------------------------------------

const FORMS = {
  standard: [['i', 4, 'A'], ['A', 8, 'A'], ['B', 8, 'B'], ['A', 8, 'A2'], ['C', 4, 'C'], ['B', 8, 'B']],
  champion: [['i', 4, 'A'], ['A', 8, 'A'], ['B', 8, 'B'], ['D', 8, 'A2'], ['C', 4, 'C'], ['A', 8, 'A'], ['B', 8, 'B']],
  blues: [['i', 4, 'i'], ['A', 12, 'A'], ['A', 12, 'A'], ['B', 12, 'B'], ['A', 12, 'A'], ['D', 12, 'B']],
  epic: [['i', 4, 'i'], ['A', 8, 'A', { melody: 'theme' }], ['B', 8, 'B'], ['D', 8, 'A', { melody: 'theme', up: 12 }], ['C', 4, 'C'], ['B', 8, 'B'], ['D', 8, 'A', { melody: 'theme', up: 12 }]],
  title: [['i', 4, 'i'], ['A', 8, 'A', { melody: 'theme' }], ['B', 8, 'B'], ['D', 8, 'A', { melody: 'theme', up: 12 }], ['C', 4, 'C']],
  theme: [['i', 4, 'i'], ['A', 8, 'A', { melody: 'theme', major: true }], ['B', 8, 'B'], ['A', 8, 'A', { melody: 'theme', major: true }], ['C', 4, 'C']],
  victory: [['i', 4, 'i'], ['A', 8, 'A'], ['B', 8, 'B']],
  lament: [['i', 4, 'i'], ['A', 8, 'A', { melody: 'theme' }], ['B', 8, 'B']],
  finale: [['i', 4, 'i'], ['P', 8, 'A', { melody: 'theme' }], ['A', 8, 'A', { melody: 'theme' }], ['B', 8, 'B'],
    ['M', 8, 'M', { melody: 'theme', major: true }], ['D', 8, 'A', { melody: 'theme', up: 12 }], ['C', 4, 'C']],
};
const LOOP_TO = { victory: 1, finale: 2 };

// ---------------------------------------------------------------------------
// Level plan, titles and named themes
// ---------------------------------------------------------------------------

const LEVEL_STYLE = [
  'pastoral', 'pastoralWaltz', 'pastoral', 'pastoralWaltz', 'pastoral',
  'bossa', 'musette', 'bossa', 'musette', 'manouche',
  'lofi', 'lofi', 'lofi', 'lofi', 'lofi',
  'chiptune', 'synthwave', 'chiptune', 'synthwave', 'chipwave',
  'shuffle', 'rockabilly', 'shuffle', 'rockabilly', 'shuffle',
  'baroque', 'minuet', 'baroque', 'minuet', 'storm',
  'swing', 'ballad', 'jazzWaltz', 'swing', 'ballad',
  'tango', 'noir', 'tango', 'noir', 'epic',
];

const LEVEL_TITLES = [
  ['Greenhouse Gambit', 'Växthusgambit'], ['Dew on the Diagonal', 'Dagg på diagonalen'],
  ['Rose Hedge Rondo', 'Rosenhäckens rondo'], ['Bumblebee Bluff', 'Humlans bluff'],
  ['Sundial Serenade', 'Solurets serenad'],
  ['Café au Lait Corner', 'Café au lait i hörnet'], ['Croissant Waltz', 'Croissantvalsen'],
  ['Espresso Edge', 'Espressokanten'], ['Sugar Cube Musette', 'Sockerbitsmusette'],
  ['The Baron\'s Flip', 'Baronens vändning'],
  ['Sunday Slippers', 'Söndagstofflor'], ['Rain on the Window', 'Regn på rutan'],
  ['Cocoa and Corners', 'Kakao och hörn'], ['Lamplight Ladder', 'I lampans sken'],
  ['Hygge Hustle', 'Mysig maktkamp'],
  ['Pixel Pincer', 'Pixeltången'], ['Neon Nocturne', 'Neonnocturne'],
  ['Extra Life', 'Extra liv'], ['Arcade Afterglow', 'Arkadens efterglöd'],
  ['The Duchess Presses Start', 'Hertiginnan trycker start'],
  ['Last Call Shuffle', 'Sista beställningen'], ['Jukebox Jailbreak', 'Jukeboxrymningen'],
  ['Whiskey on the Edge', 'Whisky på kanten'], ['Neon Cowboy Boogie', 'Neoncowboyns boogie'],
  ['Two-Tone Blues', 'Tvåfärgsblues'],
  ['Sonata for Black and White', 'Sonat för svart och vitt'], ['Minuet of Flanks', 'Flankernas menuett'],
  ['Fugue in the Corners', 'Fuga i hörnen'], ['Gavotte Gambit', 'Gavottgambit'],
  ['Ironclad Allegro', 'Järnhård allegro'],
  ['Velvet Smoke', 'Sammetsrök'], ['Blue Hour Ballad', 'Blå timmens ballad'],
  ['Martini Parity', 'Martiniparitet'], ['Midnight Mobility', 'Midnattsrörlighet'],
  ['Last Set at the Lounge', 'Sista setet i loungen'],
  ['Skyline Stratagem', 'Skylinestrategi'], ['Storm over the Board', 'Storm över brädet'],
  ['Tango of Shadows', 'Skuggornas tango'], ['Glass Ceiling Gambit', 'Glastaksgambit'],
  ['Madame Noir, the Ruthless Queen', 'Madame Noir, den hänsynslösa drottningen'],
];

const THEMES = {
  title: { style: 'titleTango', key: 2, mode: 'minor', bpm: 104, seed: 101, title: ['Ruthless Reversi (Main Theme)', 'Ruthless Reversi (huvudtema)'] },
  map: { style: 'mapMarch', key: 7, mode: 'major', bpm: 108, seed: 202, title: ['The Road to the Penthouse', 'Vägen till takvåningen'] },
  demo: { style: 'swing', key: 10, mode: 'major', bpm: 124, seed: 4242, title: ['Self-Playing Swing', 'Självspelande swing'] },
  victory: { style: 'victory', key: 0, mode: 'major', bpm: 128, seed: 303, title: ['Sweet Victory', 'Ljuv seger'] },
  defeat: { style: 'lament', key: 9, mode: 'minor', bpm: 60, seed: 404, title: ['Flipped and Forgotten', 'Vänd och glömd'] },
  finale: { style: 'finale', key: 2, mode: 'minor', bpm: 108, seed: 505, title: ['Long Live the Queen (Finale)', 'Länge leve drottningen (final)'] },
};

export const THEME_IDS = Object.keys(THEMES);
export const TRACK_IDS = [...THEME_IDS, ...Array.from({ length: 40 }, (_, i) => `level-${i + 1}`)];

const KEY_EN = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const KEY_SV = ['C', 'Dess', 'D', 'Ess', 'E', 'F', 'Fiss', 'G', 'Ass', 'A', 'B', 'H'];
const MODE_NAME = {
  major: ['major', 'dur'], minor: ['minor', 'moll'], dorian: ['Dorian', 'dorisk'], mixolydian: ['Mixolydian', 'mixolydisk'],
};
const INST_NAME = {
  flute: ['flute', 'flöjt'], whistle: ['tin whistle', 'visselflöjt'], oboe: ['oboe', 'oboe'], clarinet: ['clarinet', 'klarinett'],
  violin: ['violin', 'fiol'], accordion: ['accordion', 'dragspel'], vibes: ['vibraphone', 'vibrafon'], sax: ['saxophone', 'saxofon'],
  nylon: ['nylon guitar', 'nylongitarr'], rhodes: ['Rhodes piano', 'Rhodespiano'], feltPiano: ['felt piano', 'filtpiano'],
  muted: ['muted trumpet', 'sordinerad trumpet'], chip: ['8-bit pulse', '8-bitarspuls'], sawLead: ['analog synth', 'analog synt'],
  twang: ['twang guitar', 'twanggitarr'], organ: ['organ', 'orgel'], piano: ['piano', 'piano'], bandoneon: ['bandoneon', 'bandoneon'],
  cello: ['cello', 'cello'], trumpet: ['trumpet', 'trumpet'], harp: ['harp', 'harpa'],
};

// ---------------------------------------------------------------------------
// Building a definition
// ---------------------------------------------------------------------------

function parseId(trackId) {
  const m = /^level-(\d+)$/.exec(String(trackId));
  if (m) return { level: Math.max(1, Math.min(40, Number(m[1]))) };
  if (THEMES[trackId]) return { theme: trackId };
  return null;
}

/** Canonical track id ('level-7', 'title', …) or null if unknown. */
export function normaliseTrackId(trackId) {
  const p = parseId(trackId);
  if (!p) return null;
  return p.theme || `level-${p.level}`;
}

const defCache = new Map();

/** Deterministic, pure description of a track (cached). */
export function buildDef(trackId) {
  const id = normaliseTrackId(trackId) || 'title';
  if (defCache.has(id)) return defCache.get(id);
  const p = parseId(id);
  let styleId;
  let seed;
  let fixed = {};
  let title;
  let champion = 0;
  if (p.theme) {
    fixed = THEMES[p.theme];
    styleId = fixed.style;
    seed = fixed.seed;
    title = fixed.title;
  } else {
    styleId = LEVEL_STYLE[p.level - 1];
    seed = hashStr(`ruthless:${p.level}:${styleId}`);
    title = LEVEL_TITLES[p.level - 1];
    champion = p.level === 40 ? 2 : p.level % 10 === 0 ? 1 : 0;
  }
  const st = STYLES[styleId];
  const rng = rngFrom(seed);
  const level = p.level || 0;
  const venue = level ? venueForLevel(level) : null;

  // key, mode, tempo
  let mode = fixed.mode || wpick(rng, st.modes);
  if (!st.prog[mode]) mode = Object.keys(st.prog)[0];
  let tonic;
  if (fixed.key !== undefined) tonic = fixed.key;
  else {
    // consecutive levels a fifth apart (never the same key twice in a venue),
    // nudged by the seed so venues do not all start in the same key
    const vi = Math.floor((level - 1) / 5);
    tonic = mod12(level * 7 + vi * 3);
  }
  const within = level ? ((level - 1) % 5) / 4 : 0.5; // later levels in a venue drive harder
  let bpm = fixed.bpm || Math.round(st.bpm[0] + (st.bpm[1] - st.bpm[0]) * (0.35 * rng() + 0.65 * within));
  const scaleName = (st.scaleOf && st.scaleOf[mode]) || mode;
  const scale = SCALES[scaleName].map((x) => mod12(x + tonic));

  // progressions per section key
  const progs = st.prog[mode];
  const chosen = {};
  const progFor = (key) => {
    if (chosen[key]) return chosen[key];
    let src;
    if (key === 'A2') src = progs.A.length > 1 ? progs.A[(progs.A.indexOf(chosen.Asrc) + 1) % progs.A.length] : progs.A[0];
    else if (key === 'M') src = st.prog.major.M[0];
    else src = pick(rng, progs[key] || progs.A);
    if (key === 'A') chosen.Asrc = src;
    const ton = tonic;
    chosen[key] = parseBars(src, ton);
    return chosen[key];
  };
  progFor('A');

  // form
  const formName = st.form || 'standard';
  const bars = st.sectionBars || {};
  const sections = FORMS[formName].map(([type, nBars, key, extra = {}]) => {
    let n = bars[type] || nBars;
    if (st.spb === 12 && !bars[type]) n *= 2;
    const chords = key === 'i' && !progs.i ? progFor('A').slice(0, 4) : progFor(key);
    const sec = { type, bars: n, chords, spb: st.spb, scale, major: !!extra.major, melody: extra.melody || null, up: extra.up || 0 };
    if (extra.major) sec.scale = SCALES.major.map((x) => mod12(x + tonic));
    return sec;
  });

  // choices: lead instruments, accompaniment, groups
  const choose = {};
  for (const [k, arr] of Object.entries(st.choose || {})) choose[k] = pick(rng, arr);
  if (choose.lead === choose.lead2 && (st.choose.lead2 || []).length > 1) {
    choose.lead2 = st.choose.lead2.find((x) => x !== choose.lead) || choose.lead2;
  }
  const groups = {};
  const parts = [];
  st.parts.forEach((pt) => {
    if (pt.group) {
      if (!(pt.group in groups)) {
        const opts = st.parts.filter((q) => q.group === pt.group);
        const want = choose.bassKind;
        groups[pt.group] = (want && opts.find((q) => q.kind === want)) || pick(rng, opts);
      }
      if (groups[pt.group] !== pt) return;
    }
    const q = { ...pt, idx: parts.length };
    if (typeof q.inst === 'string' && q.inst.startsWith('$')) q.inst = choose[q.inst.slice(1)];
    parts.push(q);
  });

  // motifs (the hook of the piece and its contrasting idea)
  const beats = (st.phraseBars * st.spb) / 4;
  const cells = CELLS[st.cells] || CELLS.lyrical;
  const motifs = {
    a: makeMotif(rng, cells, beats, { leap: st.leap }),
    b: makeMotif(rng, cells, beats, { leap: st.leap * 0.8 }),
  };

  const swing8 = st.swing8 || 0;
  const swing16 = st.swing16 || 0;
  const minor = !['major', 'mixolydian', 'lydian'].includes(mode);
  const leadName = INST_NAME[choose.lead] || [choose.lead, choose.lead];
  const modeName = MODE_NAME[mode] || [mode, mode];
  const def = {
    id, level, venue, champion, styleId, seed, tonic, mode, minor, scale, bpm,
    spb: st.spb, swing8, swing16, phraseBars: st.phraseBars, blues: formName === 'blues',
    sections, loopTo: LOOP_TO[formName] ?? 1, parts, motifs,
    verb: st.verb ?? 0.25, tone: st.tone || 18000, delay: st.delay || null, ambience: st.ambience || null,
    minIntensity: st.minIntensity || 0, theme: st.theme ? MAIN_THEME : null, trim: Math.pow(10, (st.trim || 0) / 20),
    info: {
      id,
      title: { en: title[0], sv: title[1] },
      style: {
        en: `${st.name.en} · ${KEY_EN[tonic]} ${modeName[0]} · ${bpm} BPM · ${leadName[0]}`,
        sv: `${st.name.sv} · ${minor ? KEY_SV[tonic].toLowerCase() : KEY_SV[tonic]}-${modeName[1]} · ${bpm} BPM · ${leadName[1]}`,
      },
      styleName: { ...st.name },
      venue, level: level || null, champion, bpm,
      key: `${KEY_EN[tonic]} ${modeName[0]}`,
      lead: choose.lead,
    },
  };
  defCache.set(id, def);
  return def;
}
