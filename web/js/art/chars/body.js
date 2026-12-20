// Torso, outfits (tops, jackets, overlays, neckwear), arms, hands, legs
// and table/hand props.
//
// Arms are two-bone chains posed by the rig with analytic IK; each segment
// is drawn in its own local frame where the bone runs from (0,0) down the
// +y axis. Hands are drawn with the wrist at the origin and the fingers
// pointing along +y; several hand shapes exist and the rig shows one at a
// time. Legs (standing pose only) are thigh + shin chains driven the same way.

import { f, rng, shade, mix } from './util.js';
import { HX } from './face.js';

const BUILDS = {
  slim: { sw: 88, ww: 70, nw: 19, r0: 17, r1: 14, fr0: 13.5, fr1: 10.5, hs: 1.06, hip: 74, leg: 26 },
  average: { sw: 98, ww: 80, nw: 21.5, r0: 19.5, r1: 16.5, fr0: 15.5, fr1: 12, hs: 1.12, hip: 82, leg: 30 },
  broad: { sw: 114, ww: 94, nw: 26, r0: 24, r1: 20.5, fr0: 19.5, fr1: 14.5, hs: 1.26, hip: 94, leg: 36 },
  heavy: { sw: 110, ww: 106, nw: 25, r0: 23, r1: 19, fr0: 18, fr1: 13.5, hs: 1.22, hip: 104, leg: 38 },
  curvy: { sw: 86, ww: 64, nw: 18, r0: 16.5, r1: 13.5, fr0: 13, fr1: 10, hs: 1.02, hip: 84, leg: 28 },
};

export const WAIST_Y = 500;
export const FLOOR_Y = 950;

export function bodyGeom(t) {
  const b = { ...(BUILDS[t.build] || BUILDS.average) };
  b.shoulderY = 284;
  b.S = [[HX - b.sw + 16, b.shoulderY], [HX + b.sw - 16, b.shoulderY]];
  b.L1 = 100;
  b.L2 = 92;
  // seated: hands resting on the table, near the bottom edge
  b.rest = [[HX - 46, 448], [HX + 50, 452]];
  // standing: arms hanging relaxed at the sides
  b.stand = [[HX - b.sw - 2, 468], [HX + b.sw + 2, 468]];
  b.hipY = 540;
  b.hipX = [HX - b.hip * 0.5, HX + b.hip * 0.5];
  b.leg = b.hip * 0.5;
  b.T1 = 196; // thigh
  b.T2 = 184; // shin
  return b;
}

export function torsoPath(b, top = 0) {
  const { sw, ww, nw } = b;
  const R = (d) => HX + d, L = (d) => HX - d;
  return (
    `M${L(nw + 4)},${246 + top}C${L(nw + 26)},${253 + top},${L(sw - 20)},256,${L(sw - 2)},270` +
    `C${L(sw + 10)},282,${L(sw + 6)},322,${L(sw - 2)},354L${L(ww)},${WAIST_Y + 6}L${R(ww)},${WAIST_Y + 6}L${R(sw - 2)},354` +
    `C${R(sw + 6)},322,${R(sw + 10)},282,${R(sw - 2)},270C${R(sw - 20)},256,${R(nw + 26)},${253 + top},${R(nw + 4)},${246 + top}` +
    `Q${HX},${256 + top},${L(nw + 4)},${246 + top}Z`
  );
}

export function neckMarkup(b, col, u) {
  const n = b.nw;
  return `<path d="M${HX - n},186L${HX - n - 1},240C${HX - n - 3},252,${HX - n - 14},258,${HX - n - 26},263L${HX + n + 26},263C${HX + n + 14},258,${HX + n + 3},252,${HX + n + 1},240L${HX + n},186Z" fill="url(#${u}neck)"/>` +
    // sternocleidomastoid hints, jugular notch, cast shadow from the jaw
    `<path d="M${HX - n + 3},200Q${HX - 8},230,${HX - 5},252M${HX + n - 3},200Q${HX + 8},230,${HX + 5},252" stroke="${col.skinD}" stroke-width="2" fill="none" opacity=".18"/>` +
    `<path d="M${HX - 6},248q6,6,12,0" stroke="${col.skinD}" stroke-width="1.3" fill="none" opacity=".4"/>` +
    `<ellipse cx="${HX}" cy="214" rx="${n + 2}" ry="14" fill="${col.skinD}" opacity=".35"/>`;
}

/** Collarbones + chest shading over the skin of a low neckline. */
function chestSkin(b, col, u, topY = 300) {
  return `<path d="${torsoPath(b)}" fill="url(#${u}chest)"/>` +
    `<path d="M${HX - 48},${266}Q${HX - 24},${260},${HX - 6},${266}M${HX + 48},266Q${HX + 24},260,${HX + 6},266" stroke="${col.skinD}" stroke-width="1.6" fill="none" opacity=".32"/>` +
    `<path d="M${HX - 46},270Q${HX - 24},264,${HX - 8},270M${HX + 46},270Q${HX + 24},264,${HX + 8},270" stroke="#fff" stroke-width="1.6" fill="none" opacity=".18"/>` +
    `<path d="M${HX - 30},${topY - 20}Q${HX - 14},${topY - 10},${HX - 4},${topY - 12}M${HX + 30},${topY - 20}Q${HX + 14},${topY - 10},${HX + 4},${topY - 12}" stroke="${col.skinD}" stroke-width="1.3" fill="none" opacity=".25"/>`;
}

const buttons = (x, ys, r, fill, ring = '#000') => ys.map((y) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" stroke="${ring}" stroke-opacity=".35" stroke-width=".7"/>` +
  `<circle cx="${f(x - r * 0.25)}" cy="${f(y - r * 0.2)}" r="${f(r * 0.18)}" fill="#000" opacity=".35"/><circle cx="${f(x + r * 0.25)}" cy="${f(y + r * 0.2)}" r="${f(r * 0.18)}" fill="#000" opacity=".35"/>` +
  `<circle cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.45)}" r="${f(r * 0.3)}" fill="#fff" opacity=".45"/>`).join('');

function folds(R, b, n, colr, op = 0.25, yMin = 380) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const x = HX + side * (b.ww * 0.45 + R() * b.ww * 0.45);
    const y = yMin + R() * (WAIST_Y - yMin - 20);
    d += `M${f(x)},${f(y)}q${f(-side * 8)},${f(10 + R() * 8)},${f(-side * (14 + R() * 10))},${f(16 + R() * 14)}`;
  }
  // armpit / waist creases
  d += `M${HX - b.sw + 8},330q14,10,18,30M${HX + b.sw - 8},330q-14,10,-18,30`;
  return `<path d="${d}" stroke="${colr}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="${op}"/>`;
}

// ---- tops ------------------------------------------------------------------------

function buildTop(t, b, col, u, R) {
  const tp = torsoPath(b);
  const c = col.top, cd = shade(c, -0.3), cl = shade(c, 0.3);
  const fill = `url(#${u}topF)`;
  const shadeOver = `<path d="${tp}" fill="url(#${u}clothShade)"/><path d="${tp}" fill="none" stroke="url(#${u}rim)" stroke-width="2.5"/>`;
  let s = '';
  const sl = { type: t.sleeve || 'long', fill, cuff: cl, base: c };
  switch (t.top) {
    case 'tee':
    case 'vtee':
    case 'henley': {
      const v = t.top === 'vtee';
      if (v) s += chestSkin(b, col, u);
      s += v ? `<path d="M${HX - b.nw - 6},250L${HX},300L${HX + b.nw + 6},250L${HX + b.sw},270L${HX + b.ww},${WAIST_Y + 6}L${HX - b.ww},${WAIST_Y + 6}L${HX - b.sw},270Z" fill="${fill}"/>` : `<path d="${tp}" fill="${fill}"/>`;
      s += shadeOver;
      if (v) s += `<path d="M${HX - b.nw - 6},250L${HX},300L${HX + b.nw + 6},250" stroke="${cl}" stroke-width="4" fill="none"/><path d="M${HX - b.nw - 6},253L${HX},303L${HX + b.nw + 6},253" stroke="${cd}" stroke-width="1" fill="none"/>`;
      else s += `<path d="M${HX - b.nw - 5},247Q${HX},268,${HX + b.nw + 5},247" stroke="${cl}" stroke-width="5" fill="none"/><path d="M${HX - b.nw - 5},250Q${HX},271,${HX + b.nw + 5},250" stroke="${cd}" stroke-width="1" fill="none"/>`;
      if (t.top === 'henley') {
        s += `<path d="M${HX - 6},258V316H${HX + 6}V258" fill="${cl}" stroke="${cd}" stroke-width="1"/>` + buttons(HX, [272, 288, 304], 2.3, '#e9e0cc');
      }
      if (col.print) s += t.printFn ? t.printFn(u) : '';
      sl.type = t.sleeve || 'short';
      break;
    }
    case 'shirt':
    case 'blouse': {
      const open = t.openCollar;
      s += chestSkin(b, col, u);
      s += `<path d="${open ? `M${HX - b.nw - 4},246L${HX},${296}L${HX + b.nw + 4},246L${HX + b.sw},270L${HX + b.ww},${WAIST_Y + 6}L${HX - b.ww},${WAIST_Y + 6}L${HX - b.sw},270Z` : tp}" fill="${fill}"/>` + shadeOver;
      s += `<path d="M${HX - 5},${open ? 296 : 262}V${WAIST_Y}H${HX + 5}V${open ? 296 : 262}" fill="${cl}" opacity=".5" stroke="${cd}" stroke-width=".8"/>`;
      s += buttons(HX, open ? [320, 360, 400, 440, 480] : [276, 316, 356, 396, 436, 476], 2.4, col.button);
      if (t.top === 'blouse' && t.collar === 'peter') {
        for (const sx of [-1, 1]) s += `<path d="M${HX},258C${HX + sx * 10},256,${HX + sx * 28},250,${HX + sx * (b.nw + 10)},246C${HX + sx * (b.nw + 18)},258,${HX + sx * 30},282,${HX + sx * 4},${282}Z" fill="${col.collar || cl}" stroke="${cd}" stroke-width="1"/>`;
        s += `<path d="M${HX - 26},262C${HX - 20},274,${HX - 10},278,${HX - 4},278M${HX + 26},262C${HX + 20},274,${HX + 10},278,${HX + 4},278" stroke="${cd}" stroke-width=".8" stroke-dasharray="1.5 1.5" fill="none" opacity=".6"/>`;
      } else {
        for (const sx of [-1, 1]) {
          s += `<path d="M${HX + sx * (b.nw + 3)},240L${HX + sx * (open ? 10 : 4)},${open ? 290 : 274}L${HX + sx * (open ? 26 : 18)},${open ? 292 : 282}L${HX + sx * (b.nw + 12)},252Z" fill="${col.collar || cl}" stroke="${cd}" stroke-width="1.1"/>`;
          s += `<path d="M${HX + sx * (b.nw + 4)},244L${HX + sx * (open ? 12 : 6)},${open ? 286 : 272}" stroke="#fff" stroke-width="1" opacity=".3"/>`;
        }
      }
      s += folds(R, b, 6, cd, 0.2);
      if (t.pocket !== false && t.top === 'shirt') s += `<path d="M${HX + 30},330h26v26q-13,4,-26,0Z" fill="none" stroke="${cd}" stroke-width="1.1" opacity=".7"/>`;
      break;
    }
    case 'turtleneck': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      // rolled collar hugging the neck
      s += `<path d="M${HX - b.nw - 3},204C${HX - b.nw - 6},226,${HX - b.nw - 8},246,${HX - b.nw - 12},258Q${HX},272,${HX + b.nw + 12},258C${HX + b.nw + 8},246,${HX + b.nw + 6},226,${HX + b.nw + 3},204Q${HX},214,${HX - b.nw - 3},204Z" fill="${fill}"/>`;
      let rib = '';
      for (let i = -6; i <= 6; i++) rib += `M${HX + i * (b.nw / 6.5)},${208 + Math.abs(i) * 0.3}L${HX + i * ((b.nw + 10) / 6.5)},${262 - Math.abs(i) * 0.6}`;
      s += `<path d="${rib}" stroke="${cd}" stroke-width="1.2" opacity=".45"/>`;
      s += `<path d="M${HX - b.nw - 8},236Q${HX},248,${HX + b.nw + 8},236" stroke="${cd}" stroke-width="2" fill="none" opacity=".4"/>`;
      s += `<path d="M${HX - b.nw - 3},206Q${HX},216,${HX + b.nw + 3},206" stroke="${cl}" stroke-width="2" fill="none" opacity=".5"/>`;
      s += folds(R, b, 5, cd, 0.2);
      break;
    }
    case 'gown':
    case 'halter':
    case 'offshoulder': {
      s += chestSkin(b, col, u, 312);
      let top;
      if (t.top === 'halter') {
        top = `M${HX - 18},250L${HX - 30},300C${HX - 46},306,${HX - b.sw + 10},320,${HX - b.sw + 6},356L${HX - b.ww},${WAIST_Y + 6}L${HX + b.ww},${WAIST_Y + 6}L${HX + b.sw - 6},356C${HX + b.sw - 10},320,${HX + 46},306,${HX + 30},300L${HX + 18},250Q${HX},258,${HX - 18},250Z`;
        sl.type = 'none';
      } else if (t.top === 'offshoulder') {
        top = `M${HX - b.sw - 8},300C${HX - 50},${296},${HX - 20},${318},${HX},${312}C${HX + 20},${318},${HX + 50},${296},${HX + b.sw + 8},300L${HX + b.sw - 2},352L${HX + b.ww},${WAIST_Y + 6}L${HX - b.ww},${WAIST_Y + 6}L${HX - b.sw + 2},352Z`;
        sl.type = t.sleeve || 'none';
      } else {
        top = `M${HX - b.sw + 14},304C${HX - 50},${292},${HX - 20},${300},${HX},${322}C${HX + 20},${300},${HX + 50},${292},${HX + b.sw - 14},304L${HX + b.sw - 2},352L${HX + b.ww},${WAIST_Y + 6}L${HX - b.ww},${WAIST_Y + 6}L${HX - b.sw + 2},352Z`;
        sl.type = t.sleeve || 'none';
      }
      s += `<path d="${top}" fill="${fill}"/><path d="${top}" fill="url(#${u}clothShade)"/>`;
      if (t.topPattern === 'sequin') s += `<path data-p="shimmer" d="${top}" fill="url(#${u}shimmer)"/>`;
      if (t.top === 'offshoulder') s += `<path d="M${HX - b.sw - 8},300C${HX - 50},296,${HX - 20},318,${HX},312C${HX + 20},318,${HX + 50},296,${HX + b.sw + 8},300" stroke="${cl}" stroke-width="5" fill="none" opacity=".6"/>`;
      if (t.top === 'halter') s += `<path d="M${HX - 18},250Q${HX},262,${HX + 18},250" stroke="${cd}" stroke-width="2" fill="none"/>`;
      if (t.top === 'gown') {
        // boned bodice seams
        s += `<path d="M${HX - 30},330L${HX - 34},${WAIST_Y}M${HX + 30},330L${HX + 34},${WAIST_Y}M${HX},322V${WAIST_Y}" stroke="${cd}" stroke-width="1.2" opacity=".45"/>`;
      }
      s += `<path d="M${HX - b.ww + 6},460Q${HX},470,${HX + b.ww - 6},460" stroke="${cd}" stroke-width="3" fill="none" opacity=".35"/>`;
      s += folds(R, b, 4, cd, 0.18, 400);
      break;
    }
    default:
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
  }
  return { s, sl };
}

// ---- jackets ----------------------------------------------------------------------

function lapels(b, kind, fillL, stroke, hi, depth = 380) {
  let s = '';
  for (const sx of [-1, 1]) {
    let d;
    if (kind === 'peak') {
      d = `M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 24)},258L${HX + sx * 50},${300}L${HX + sx * 62},${292}L${HX + sx * 44},${318}L${HX + sx * 4},${depth}L${HX + sx * 6},${depth - 30}L${HX + sx * 22},${300}L${HX + sx * (b.nw - 2)},254Z`;
    } else if (kind === 'shawl') {
      d = `M${HX + sx * (b.nw + 6)},244C${HX + sx * (b.nw + 30)},262,${HX + sx * 48},${320},${HX + sx * 4},${depth}L${HX + sx * 8},${depth - 30}C${HX + sx * 30},${320},${HX + sx * 20},${280},${HX + sx * (b.nw - 2)},254Z`;
    } else if (kind === 'wide') {
      d = `M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 30)},262L${HX + sx * 66},${306}L${HX + sx * 50},${322}L${HX + sx * 8},${depth}L${HX + sx * 10},${depth - 34}L${HX + sx * 24},${300}L${HX + sx * (b.nw - 2)},254Z`;
    } else {
      d = `M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 22)},260L${HX + sx * 44},${302}L${HX + sx * 32},${308}L${HX + sx * 4},${depth}L${HX + sx * 5},${depth - 30}L${HX + sx * 20},${302}L${HX + sx * (b.nw - 2)},254Z`;
    }
    s += `<path d="${d}" fill="${fillL}" stroke="${stroke}" stroke-width="1.1" stroke-linejoin="round"/>`;
    s += `<path d="M${HX + sx * (b.nw + 10)},252L${HX + sx * 40},304" stroke="${hi}" stroke-width="1.3" opacity=".45"/>`;
    s += `<path d="M${HX + sx * 30},${312}L${HX + sx * 8},${depth - 6}" stroke="${stroke}" stroke-width=".8" opacity=".5" stroke-dasharray="2 2"/>`;
  }
  return s;
}

function buildJacket(t, b, col, u, R) {
  const j = t.jacket;
  if (!j) return { s: '', sl: null, back: '' };
  const c = col.jkt, cd = shade(c, -0.32), cl = shade(c, 0.28);
  const fill = `url(#${u}jktF)`;
  const tp = torsoPath(b);
  const open = j.open !== false;
  const depth = j.depth || 380;
  // the two front panels, leaving a V opening down to `depth`
  // closed jackets overlap below the V (right panel over left), open ones leave a gap
  const ov = ['blazer', 'tailcoat', 'cardigan', 'armour'].includes(j.type) ? -8 : 4;
  const panels = open
    ? `M${HX - b.nw - 6},244L${HX - ov},${depth}L${HX - ov},${WAIST_Y + 6}L${HX - b.ww},${WAIST_Y + 6}L${HX - b.sw + 2},354C${HX - b.sw - 6},322,${HX - b.sw - 10},282,${HX - b.sw + 2},270C${HX - b.sw + 20},256,${HX - b.nw - 26},252,${HX - b.nw - 6},244Z` +
      `M${HX + b.nw + 6},244L${HX + ov},${depth}L${HX + ov},${WAIST_Y + 6}L${HX + b.ww},${WAIST_Y + 6}L${HX + b.sw - 2},354C${HX + b.sw + 6},322,${HX + b.sw + 10},282,${HX + b.sw - 2},270C${HX + b.sw - 20},256,${HX + b.nw + 26},252,${HX + b.nw + 6},244Z`
    : tp;
  // each panel is its own element: the panels overlap with opposite winding
  let s = '';
  for (const pp of panels.split('Z').filter((x) => x.trim()).map((x) => x + 'Z')) {
    s += `<path d="${pp}" fill="${fill}"/><path d="${pp}" fill="url(#${u}clothShade)"/><path d="${pp}" fill="none" stroke="url(#${u}rim)" stroke-width="2.5"/>`;
  }
  const sl = { type: 'long', fill, cuff: j.cuff || null, base: c };
  let back = '';
  switch (j.type) {
    case 'blazer':
    case 'tailcoat': {
      const lc = j.lapelColor || shade(c, -0.08);
      s += lapels(b, j.lapel || 'notch', lc, cd, cl, depth);
      if (j.type === 'tailcoat') {
        s += buttons(HX - 22, [depth + 20, depth + 56], 3.4, `url(#${u}gold)`) + buttons(HX + 22, [depth + 20, depth + 56], 3.4, `url(#${u}gold)`);
      } else {
        s += buttons(HX, [depth + 40, depth + 84], 3.2, col.button);
      }
      s += `<path d="M${HX + ov},${depth}V${WAIST_Y}" stroke="${cd}" stroke-width="1.4"/><path d="M${HX + ov + 1.5},${depth}V${WAIST_Y}" stroke="${cl}" stroke-width="1" opacity=".4"/>`;
      // breast pocket + pocket square, side pocket flaps
      s += `<path d="M${HX + 36},330l28,-3l1,6l-28,3Z" fill="${cd}" opacity=".55"/>`;
      if (col.pocketSquare) s += `<path d="M${HX + 40},331l5,-11l5,8l5,-10l5,11Z" fill="${col.pocketSquare}" stroke="${shade(col.pocketSquare, -0.3)}" stroke-width=".6"/>`;
      s += `<path d="M${HX - 74},450h34l1,8h-34ZM${HX + 40},450h34l-1,8h-34Z" fill="${cd}" opacity=".5"/>`;
      s += `<path d="M${HX - 50},300Q${HX - 56},360,${HX - 60},430M${HX + 50},300Q${HX + 56},360,${HX + 60},430" stroke="${cd}" stroke-width="1" fill="none" opacity=".4"/>`;
      if (j.boutonniere) s += `<g transform="translate(${HX - 46} 300)"><circle r="6" fill="${j.boutonniere}"/><circle r="3" fill="${shade(j.boutonniere, 0.3)}"/><path d="M2,5l6,10" stroke="#2f6a2a" stroke-width="1.6"/></g>`;
      break;
    }
    case 'cardigan': {
      // ribbed button band, knit texture, patch pockets
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.nw + 6)},244L${HX + sx * 4},${depth}L${HX + sx * 4},${WAIST_Y + 6}" stroke="${cl}" stroke-width="10" fill="none"/>`;
        s += `<path d="M${HX + sx * (b.nw + 6)},244L${HX + sx * 4},${depth}L${HX + sx * 4},${WAIST_Y + 6}" stroke="${cd}" stroke-width="10" fill="none" stroke-dasharray="1 2.4" opacity=".5"/>`;
        s += `<path d="M${HX + sx * 26},420h${sx * 40}v40h${-sx * 40}Z" fill="${fill}" stroke="${cd}" stroke-width="1.2"/><path d="M${HX + sx * 26},424h${sx * 40}" stroke="${cl}" stroke-width="4" opacity=".6"/>`;
      }
      s += buttons(HX - 4, [depth + 14, depth + 48, depth + 82, depth + 116].filter((y) => y < 498), 3.4, col.button);
      let knit = '';
      for (let y = 280; y < 500; y += 7) knit += `M${HX - b.sw},${y}h${b.sw - 10}M${HX + 10},${y}h${b.sw}`;
      s += `<path d="${knit}" stroke="${cd}" stroke-width=".7" opacity=".18" stroke-dasharray="3 2"/>`;
      sl.cuffRib = true;
      break;
    }
    case 'labcoat': {
      s += lapels(b, 'notch', shade(c, -0.04), cd, '#fff', depth);
      s += `<path d="M${HX + 32},340h34v40h-34Z" fill="${shade(c, -0.03)}" stroke="${cd}" stroke-width="1"/>`;
      s += `<rect x="${HX + 38}" y="322" width="4" height="28" rx="1.5" fill="#2a5bd7"/><rect x="${HX + 45}" y="318" width="4" height="30" rx="1.5" fill="#d23a3a"/><rect x="${HX + 52}" y="326" width="4" height="24" rx="1.5" fill="#222"/>`;
      s += `<rect x="${HX + 37}" y="318" width="6" height="5" fill="#c0c0c8"/><rect x="${HX + 44}" y="314" width="6" height="5" fill="#c0c0c8"/>`;
      // name badge
      s += `<g transform="translate(${HX - 70} 332) rotate(-4)"><rect width="34" height="20" rx="2" fill="#fff" stroke="#9aa" stroke-width=".8"/><rect width="34" height="6" rx="2" fill="${col.accent}"/><path d="M5,12h22M5,16h16" stroke="#555" stroke-width="1.4"/></g>`;
      s += buttons(HX - 6, [depth + 30, depth + 80], 3, '#f4f4f4');
      s += folds(R, b, 6, cd, 0.22);
      break;
    }
    case 'leather': {
      s += lapels(b, 'wide', shade(c, 0.06), cd, cl, depth);
      // zip on each panel edge, seams and shine
      s += `<path d="M${HX - 8},${depth}V${WAIST_Y}" stroke="#b8b8c0" stroke-width="2.4" stroke-dasharray="1.6 1.2"/>`;
      s += `<path d="M${HX - 60},300Q${HX - 50},380,${HX - 64},480M${HX + 60},300Q${HX + 50},380,${HX + 64},480" stroke="${cd}" stroke-width="1.2" fill="none" opacity=".7"/>`;
      s += `<path d="M${HX - 74},420l30,-6M${HX + 44},414l30,6" stroke="#c8c8d0" stroke-width="2.2"/>`;
      s += `<path d="M${HX - 70},300Q${HX - 76},350,${HX - 72},400" stroke="#fff" stroke-width="6" opacity=".12" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M${HX + 70},290Q${HX + 80},340,${HX + 78},380" stroke="#fff" stroke-width="4" opacity=".1" fill="none" stroke-linecap="round"/>`;
      s += `<circle cx="${HX - 62}" cy="${292}" r="2.4" fill="#c8c8d0"/><circle cx="${HX + 62}" cy="${292}" r="2.4" fill="#c8c8d0"/>`;
      break;
    }
    case 'hoodie': {
      back += `<path d="M${HX - b.nw - 40},270C${HX - b.nw - 50},236,${HX - 40},214,${HX},214C${HX + 40},214,${HX + b.nw + 50},236,${HX + b.nw + 40},270Z" fill="${shade(c, -0.25)}"/>`;
      s += `<path d="M${HX - b.nw - 16},250C${HX - 20},276,${HX + 20},276,${HX + b.nw + 16},250C${HX + b.nw + 6},262,${HX + 20},286,${HX},286C${HX - 20},286,${HX - b.nw - 6},262,${HX - b.nw - 16},250Z" fill="${shade(c, -0.15)}" stroke="${cd}" stroke-width="1.2"/>`;
      s += `<path d="M${HX - 12},282C${HX - 14},300,${HX - 10},320,${HX - 14},340M${HX + 12},282C${HX + 14},300,${HX + 10},320,${HX + 14},340" stroke="${col.accent || '#eee'}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
      s += `<rect x="${HX - 17}" y="338" width="6" height="9" rx="2" fill="#ddd"/><rect x="${HX + 11}" y="338" width="6" height="9" rx="2" fill="#ddd"/>`;
      s += `<path d="M${HX - 62},420L${HX + 62},420L${HX + 74},${WAIST_Y + 6}L${HX - 74},${WAIST_Y + 6}Z" fill="${shade(c, -0.06)}" stroke="${cd}" stroke-width="1.2"/>`;
      s += `<path d="M${HX - 62},420L${HX - 74},${WAIST_Y}M${HX + 62},420L${HX + 74},${WAIST_Y}" stroke="${cl}" stroke-width="1" opacity=".4"/>`;
      if (j.logo) s += j.logo;
      s += folds(R, b, 6, cd, 0.25);
      sl.cuffRib = true;
      break;
    }
    case 'coat': {
      // double-breasted with a tall standing collar framing the jaw
      s += `<path d="M${HX - 4},${depth}L${HX + 40},${depth + 4}L${HX + 40},${WAIST_Y + 6}" stroke="${cd}" stroke-width="1.4" fill="none"/>`;
      s += buttons(HX - 26, [320, 380, 440], 3.6, `url(#${u}silver)`) + buttons(HX + 26, [320, 380, 440], 3.6, `url(#${u}silver)`);
      back += `<path d="M${HX - b.nw - 30},270C${HX - b.nw - 34},220,${HX - b.nw - 22},180,${HX - b.nw - 6},168L${HX + b.nw + 6},168C${HX + b.nw + 22},180,${HX + b.nw + 34},220,${HX + b.nw + 30},270Z" fill="${shade(c, -0.3)}"/>`;
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.nw + 6)},178C${HX + sx * (b.nw + 24)},196,${HX + sx * (b.nw + 32)},232,${HX + sx * (b.nw + 30)},272L${HX + sx * 6},300L${HX + sx * (b.nw - 2)},250Z" fill="${shade(c, 0.05)}" stroke="${cd}" stroke-width="1.1"/>`;
        s += `<path d="M${HX + sx * (b.nw + 10)},186C${HX + sx * (b.nw + 24)},206,${HX + sx * (b.nw + 28)},236,${HX + sx * (b.nw + 26)},266" stroke="${cl}" stroke-width="1.4" fill="none" opacity=".5"/>`;
      }
      s += `<path d="M${HX - 60},300L${HX - 58},${WAIST_Y}M${HX + 60},300L${HX + 58},${WAIST_Y}" stroke="${cd}" stroke-width="1" opacity=".45"/>`;
      s += `<path d="M${HX - 66},440l26,-2M${HX + 40},438l26,2" stroke="${cd}" stroke-width="2" opacity=".6"/>`;
      break;
    }
    case 'armour': {
      // structured jacket with riveted plates and shoulder pauldrons
      s += lapels(b, 'notch', shade(c, -0.1), cd, cl, depth);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const y = 330 + i * 44;
          s += `<path d="M${HX + sx * 18},${y}L${HX + sx * (b.sw - 14)},${y - 6}L${HX + sx * (b.sw - 10)},${y + 34}L${HX + sx * 20},${y + 38}Z" fill="url(#${u}steel)" stroke="${shade('#7c8696', -0.4)}" stroke-width="1.1"/>`;
          s += `<circle cx="${HX + sx * 24}" cy="${y + 5}" r="1.8" fill="#dfe6ee"/><circle cx="${HX + sx * (b.sw - 18)}" cy="${y}" r="1.8" fill="#dfe6ee"/>`;
          s += `<path d="M${HX + sx * 22},${y + 3}L${HX + sx * (b.sw - 16)},${y - 3}" stroke="#fff" stroke-width="1.2" opacity=".4"/>`;
        }
      }
      sl.pauldron = true;
      break;
    }
    case 'waistcoat': {
      const wc = `M${HX - b.nw - 4},262L${HX},350L${HX + b.nw + 4},262L${HX + b.sw - 26},300L${HX + b.ww - 4},${WAIST_Y + 6}L${HX - b.ww + 4},${WAIST_Y + 6}L${HX - b.sw + 26},300Z`;
      s = `<path d="${wc}" fill="${fill}"/><path d="${wc}" fill="url(#${u}clothShade)"/>`;
      s += buttons(HX, [372, 404, 436, 468], 2.6, col.button);
      sl.type = null;
      break;
    }
    default:
  }
  if (!['hoodie', 'labcoat'].includes(j.type)) s += folds(R, b, 5, cd, 0.18);
  if (j.watchChain) s += `<path d="M${HX - 30},440Q${HX - 6},466,${HX + 20},446" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-dasharray="2 1"/>`;
  return { s, sl, back };
}

// ---- overlays and neckwear -----------------------------------------------------------

function buildOverlay(t, b, col, u) {
  let front = '', back = '', afterArms = '';
  const ov = t.overlay || [];
  for (const o of ov) {
    switch (o) {
      case 'apron': {
        const a = col.apron, ad = shade(a, -0.3);
        front += `<path d="M${HX - 44},300L${HX + 44},300L${HX + 52},360L${HX + b.ww + 8},380L${HX + b.ww + 6},${WAIST_Y + 6}L${HX - b.ww - 6},${WAIST_Y + 6}L${HX - b.ww - 8},380L${HX - 52},360Z" fill="url(#${u}apronG)" stroke="${ad}" stroke-width="1.2"/>`;
        front += `<path d="M${HX - 40},300L${HX - b.nw - 4},248M${HX + 40},300L${HX + b.nw + 4},248" stroke="${a}" stroke-width="6"/>`;
        front += `<path d="M${HX - b.ww - 8},380C${HX - 60},388,${HX + 60},388,${HX + b.ww + 8},380" stroke="${ad}" stroke-width="5" fill="none"/>`;
        front += `<path d="M${HX - 30},410h60v40q-30,6,-60,0Z" fill="none" stroke="${ad}" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        front += `<path d="M${HX},410v44" stroke="${ad}" stroke-width="1" stroke-dasharray="3 2"/>`;
        if (t.apronLogo) front += t.apronLogo;
        break;
      }
      case 'dungarees': {
        const d = col.denim, dd = shade(d, -0.3), dl = shade(d, 0.25);
        front += `<path d="M${HX - 46},340L${HX + 46},340L${HX + 52},420L${HX + b.ww + 4},430L${HX + b.ww + 4},${WAIST_Y + 6}L${HX - b.ww - 4},${WAIST_Y + 6}L${HX - b.ww - 4},430L${HX - 52},420Z" fill="url(#${u}denim)" stroke="${dd}" stroke-width="1.2"/>`;
        front += `<path d="M${HX - 42},344L${HX + 42},344M${HX - 48},418L${HX + 48},418" stroke="#e8b04a" stroke-width="1" stroke-dasharray="3 2" opacity=".8"/>`;
        front += `<path d="M${HX - 24},360h48v30q-24,6,-48,0Z" fill="url(#${u}denim)" stroke="${dd}" stroke-width="1"/><path d="M${HX - 22},364h44" stroke="#e8b04a" stroke-width="1" stroke-dasharray="3 2" opacity=".8"/>`;
        for (const sx of [-1, 1]) {
          front += `<path d="M${HX + sx * 40},342L${HX + sx * (b.sw - 30)},276" stroke="${d}" stroke-width="14"/><path d="M${HX + sx * 34},342L${HX + sx * (b.sw - 36)},276M${HX + sx * 46},342L${HX + sx * (b.sw - 24)},276" stroke="#e8b04a" stroke-width=".9" stroke-dasharray="3 2" opacity=".8"/>`;
          front += `<circle cx="${HX + sx * 40}" cy="350" r="5" fill="url(#${u}silver)" stroke="#666" stroke-width=".8"/>`;
        }
        front += `<path d="M${HX - 30},400l6,-14" stroke="${dl}" stroke-width="1" opacity=".5"/>`;
        break;
      }
      case 'towel': {
        // bar towel over the left (screen-left) shoulder
        const x = HX - b.sw + 18;
        afterArms += `<g><path d="M${x - 26},262C${x - 10},250,${x + 18},250,${x + 30},266L${x + 24},360L${x - 2},368L${x - 30},354Z" fill="url(#${u}towel)" stroke="#a9a59c" stroke-width="1"/>` +
          `<path d="M${x - 28},330L${x + 26},340M${x - 28},338L${x + 26},348" stroke="${col.accent}" stroke-width="3" opacity=".8"/>` +
          `<path d="M${x - 24},356l2,10M${x - 14},360l1,10M${x - 4},364l0,10M${x + 6},364l-1,10M${x + 16},362l-1,10" stroke="#d6d2c8" stroke-width="1.6"/></g>`;
        break;
      }
      case 'cape': {
        back += `<path d="M${HX - b.sw - 6},276C${HX - b.sw - 40},360,${HX - b.sw - 54},460,${HX - b.sw - 60},${WAIST_Y + 60}L${HX + b.sw + 60},${WAIST_Y + 60}C${HX + b.sw + 54},460,${HX + b.sw + 40},360,${HX + b.sw + 6},276Z" fill="url(#${u}capeIn)"/>`;
        back += `<path d="M${HX - b.nw - 18},250C${HX - b.nw - 56},216,${HX - b.nw - 60},170,${HX - b.nw - 44},150L${HX - b.nw - 4},236Z" fill="url(#${u}capeOut)" stroke="#111" stroke-width="1"/>` +
          `<path d="M${HX + b.nw + 18},250C${HX + b.nw + 56},216,${HX + b.nw + 60},170,${HX + b.nw + 44},150L${HX + b.nw + 4},236Z" fill="url(#${u}capeOut)" stroke="#111" stroke-width="1"/>`;
        front += `<path d="M${HX - b.sw + 4},272C${HX - b.sw + 20},264,${HX - b.nw - 30},254,${HX - b.nw - 10},250" stroke="#1a0b10" stroke-width="10" fill="none" stroke-linecap="round"/>`;
        front += `<path d="M${HX + b.sw - 4},272C${HX + b.sw - 20},264,${HX + b.nw + 30},254,${HX + b.nw + 10},250" stroke="#1a0b10" stroke-width="10" fill="none" stroke-linecap="round"/>`;
        front += `<path d="M${HX - b.nw - 12},262Q${HX},282,${HX + b.nw + 12},262" stroke="url(#${u}gold)" stroke-width="2" fill="none" stroke-dasharray="3 2"/>`;
        break;
      }
      case 'stole': {
        // ermine stole: white fur with black tail tips
        const st = `M${HX - b.sw - 14},300C${HX - b.sw - 8},260,${HX - 40},262,${HX},${296}C${HX + 40},262,${HX + b.sw + 8},260,${HX + b.sw + 14},300C${HX + b.sw},330,${HX + 60},326,${HX + 40},340C${HX + 20},352,${HX - 20},352,${HX - 40},340C${HX - 60},326,${HX - b.sw},330,${HX - b.sw - 14},300Z`;
        front += `<path d="${st}" fill="url(#${u}fur)" stroke="#c9c4bc" stroke-width="1"/>`;
        const R2 = rng(7);
        let spots = '', tuft = '';
        for (let i = 0; i < 16; i++) {
          const x = HX - b.sw + 4 + i * ((b.sw * 2 - 8) / 15) + (R2() - 0.5) * 6, y = 300 + Math.abs(i - 7.5) * -1.2 + R2() * 18;
          spots += `<path d="M${f(x)},${f(y)}q1.5,4,0,7q-1.5,-3,0,-7Z" fill="#141414"/>`;
        }
        for (let i = 0; i < 60; i++) {
          const x = HX - b.sw + R2() * b.sw * 2, y = 290 + R2() * 44;
          tuft += `M${f(x)},${f(y)}l${f((R2() - 0.5) * 4)},${f(3 + R2() * 3)}`;
        }
        front += spots + `<path d="${tuft}" stroke="#fff" stroke-width="1" opacity=".7"/>`;
        break;
      }
      case 'tattoos':
        break;
      default:
    }
  }
  return { front, back, afterArms };
}

function buildNeckwear(t, b, col, u) {
  let s = '';
  const n = t.neck;
  if (!n) return '';
  if (n === 'tie') {
    s += `<path d="M${HX - 7},264L${HX + 7},264L${HX + 4},276L${HX + 11},370L${HX},388L${HX - 11},370L${HX - 4},276Z" fill="url(#${u}tieP)" stroke="${shade(col.tie, -0.4)}" stroke-width=".6"/>`;
    s += `<path d="M${HX - 8},262L${HX + 8},262L${HX + 5},277L${HX - 5},277Z" fill="${shade(col.tie, -0.25)}"/>`;
    s += `<path d="M${HX - 2},280L${HX - 4},370" stroke="#fff" stroke-width="1.4" opacity=".2"/>`;
    if (t.tiepin) s += `<rect x="${HX - 14}" y="320" width="28" height="3" rx="1.5" fill="url(#${u}gold)"/>`;
  } else if (n === 'bowtie') {
    s += `<path d="M${HX},270C${HX - 8},262,${HX - 18},258,${HX - 22},260C${HX - 25},268,${HX - 25},276,${HX - 22},282C${HX - 18},284,${HX - 8},280,${HX},274C${HX + 8},280,${HX + 18},284,${HX + 22},282C${HX + 25},276,${HX + 25},268,${HX + 22},260C${HX + 18},258,${HX + 8},262,${HX},270Z" fill="url(#${u}tieP)" stroke="${shade(col.tie, -0.45)}" stroke-width=".8"/>`;
    s += `<path d="M${HX - 18},264q4,6,0,14M${HX + 18},264q-4,6,0,14" stroke="${shade(col.tie, -0.4)}" stroke-width=".8" fill="none" opacity=".6"/>`;
    s += `<rect x="${HX - 4.5}" y="264" width="9" height="12" rx="2.5" fill="${shade(col.tie, -0.15)}" stroke="${shade(col.tie, -0.45)}" stroke-width=".6"/>`;
  } else if (n === 'pearls' || n === 'pearls2') {
    const rows = n === 'pearls2' ? [[0, 6], [14, 5]] : [[0, 5.2]];
    for (const [dy, r] of rows) {
      const n2 = 17;
      for (let i = 0; i <= n2; i++) {
        const k = i / n2, a = Math.PI * (0.05 + 0.9 * k);
        const x = HX - Math.cos(a) * (b.nw + 22 + dy * 0.8), y = 252 + Math.sin(a) * (30 + dy * 1.4) + dy * 0.4;
        s += `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#${u}pearl)" stroke="#a89f94" stroke-width=".4"/>`;
      }
    }
  } else if (n === 'cravat') {
    s += `<path d="M${HX - 16},262C${HX - 24},280,${HX - 22},300,${HX - 6},320C${HX - 18},330,${HX - 14},350,${HX},360C${HX + 14},350,${HX + 18},330,${HX + 6},320C${HX + 22},300,${HX + 24},280,${HX + 16},262Z" fill="url(#${u}tieP)" stroke="${shade(col.tie, -0.3)}" stroke-width=".8"/>`;
    s += `<path d="M${HX - 10},280q10,8,20,0M${HX - 12},300q12,8,24,0M${HX - 8},336q8,6,16,0" stroke="${shade(col.tie, -0.3)}" stroke-width="1" fill="none" opacity=".6"/>`;
    s += `<circle cx="${HX}" cy="292" r="4" fill="${col.gem || '#c8102e'}" stroke="url(#${u}gold)" stroke-width="1.6"/>`;
  } else if (n === 'jabot') {
    for (let i = 0; i < 5; i++) {
      const y = 268 + i * 16;
      s += `<path d="M${HX - 16 + i},${y}C${HX - 24},${y + 10},${HX - 10},${y + 16},${HX},${y + 12}C${HX + 10},${y + 16},${HX + 24},${y + 10},${HX + 16 - i},${y}Q${HX},${y + 6},${HX - 16 + i},${y}Z" fill="#fbf8f2" stroke="#c9c1b4" stroke-width=".8"/>`;
    }
  } else if (n === 'scarf') {
    s += `<path d="M${HX - b.nw - 8},246C${HX - 10},262,${HX + 10},262,${HX + b.nw + 8},246L${HX + b.nw + 10},258C${HX + 10},276,${HX - 10},276,${HX - b.nw - 10},258Z" fill="url(#${u}scarfP)"/>`;
    s += `<path d="M${HX + 6},266l14,34l-10,4l-10,-30ZM${HX + 2},266l-2,40l-10,-2l4,-36Z" fill="url(#${u}scarfP)" stroke="${shade(col.scarf, -0.3)}" stroke-width=".6"/>`;
    s += `<circle cx="${HX + 4}" cy="266" r="6" fill="${col.scarf}" stroke="${shade(col.scarf, -0.3)}" stroke-width=".8"/>`;
  } else if (n === 'chain') {
    s += `<path d="M${HX - b.nw - 6},252Q${HX},${310},${HX + b.nw + 6},252" stroke="url(#${u}silver)" stroke-width="2" fill="none" stroke-dasharray="2.4 1"/>`;
    s += `<g transform="translate(${HX} 300)"><rect x="-8" y="0" width="16" height="22" rx="4" fill="url(#${u}silver)" stroke="#777" stroke-width=".8"/><path d="M-4,7h8M-4,11h8M-4,15h5" stroke="#666" stroke-width="1"/></g>`;
  } else if (n === 'choker') {
    s += `<path d="M${HX - b.nw - 1},222Q${HX},232,${HX + b.nw + 1},222" stroke="#111" stroke-width="5" fill="none"/>`;
    s += `<g transform="translate(${HX} 232)"><circle r="7" fill="#111" stroke="#f4f2ee" stroke-width="1.6"/><path d="M0,-7A7,7 0 0 1 0,7Z" fill="#f4f2ee"/></g>`;
  } else if (n === 'lanyard') {
    s += `<path d="M${HX - b.nw - 4},250L${HX - 14},360M${HX + b.nw + 4},250L${HX - 6},360" stroke="${col.accent}" stroke-width="3.4" fill="none"/>`;
    s += `<g transform="translate(${HX - 26} 360) rotate(4)"><rect width="30" height="40" rx="3" fill="#fff" stroke="#aab" stroke-width=".8"/><rect x="5" y="5" width="20" height="16" rx="2" fill="#c9d6e8"/><circle cx="15" cy="11" r="4" fill="#7a8aa0"/><path d="M8,20q7,-6,14,0" fill="#7a8aa0"/><path d="M5,27h20M5,32h14" stroke="#556" stroke-width="1.6"/></g>`;
  } else if (n === 'pendant') {
    s += `<path d="M${HX - b.nw - 6},252Q${HX},${330},${HX + b.nw + 6},252" stroke="url(#${u}gold)" stroke-width="1.4" fill="none"/>`;
    s += `<g transform="translate(${HX} 322)"><ellipse rx="9" ry="11" fill="url(#${u}gold)"/><ellipse rx="6.5" ry="8.5" fill="${col.gem || '#7a1530'}"/><ellipse cx="-2" cy="-3" rx="2" ry="3" fill="#fff" opacity=".45"/></g>`;
  }
  return s;
}

// ---- arms ---------------------------------------------------------------------------------

function capsule(r0, r1, len, ext = 1.05) {
  return `M${-r0},0C${-r0},${-r0 * ext},${r0},${-r0 * ext},${r0},0L${r1},${len}C${r1},${len + r1 * ext},${-r1},${len + r1 * ext},${-r1},${len}Z`;
}

export function upperArm(b, sl, col, u, t) {
  const { r0, r1, L1 } = b;
  const skinFill = sl.glove === 'long' && t.gloveHigh ? `url(#${u}gloveG)` : `url(#${u}armG)`;
  let s = `<path d="${capsule(r0, r1, L1)}" fill="${skinFill}" stroke="${col.skinLine}" stroke-width="1"/>`;
  if (sl.type === 'none' || !sl.type) {
    s += `<path d="M${-r0 * 0.5},6Q${-r0 * 0.7},40,${-r1 * 0.4},${L1 - 10}" stroke="#fff" stroke-width="3" opacity=".14" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M${r0 * 0.4},20Q${r0 * 0.6},50,${r1 * 0.5},${L1 - 16}" stroke="${col.skinD}" stroke-width="3" opacity=".12" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  const len = sl.type === 'short' ? L1 * 0.56 : sl.type === 'cap' ? L1 * 0.3 : L1 + 2;
  const sr0 = r0 + 3.5, sr1 = sl.type === 'short' ? r0 + 1.6 : r1 + 2.5;
  const shape = `M${-sr0},0C${-sr0},${-sr0 * 1.1},${sr0},${-sr0 * 1.1},${sr0},0L${sr1},${len}Q0,${len + 3},${-sr1},${len}Z`;
  s += `<path d="${shape}" fill="${sl.fill}"/><path d="${shape}" fill="url(#${u}sleeveShade)"/>`;
  const sd = shade(sl.base, -0.35);
  if (sl.type === 'short' || sl.type === 'cap') {
    s += `<path d="M${-sr1},${len - 4}Q0,${len - 1},${sr1},${len - 4}" stroke="${sd}" stroke-width="1.4" fill="none" opacity=".7"/>`;
  } else {
    s += `<path d="M${-sr1 + 3},${L1 * 0.62}q${sr1 * 0.6},-6,${sr1 * 1.2},2M${-sr1 + 4},${L1 * 0.82}q${sr1 * 0.5},-5,${sr1},1M${sr0 - 3},10q-4,20,-2,40" stroke="${sd}" stroke-width="1.3" fill="none" opacity=".5"/>`;
  }
  if (sl.pauldron) {
    s += `<path d="M${-sr0 - 6},-10C${-sr0 - 6},${-sr0 - 14},${sr0 + 6},${-sr0 - 14},${sr0 + 6},-10L${sr0 + 4},22Q0,30,${-sr0 - 4},22Z" fill="url(#${u}steel)" stroke="#3c434e" stroke-width="1.2"/>`;
    s += `<path d="M${-sr0 - 4},6Q0,14,${sr0 + 4},6" stroke="#3c434e" stroke-width="1.2" fill="none"/><path d="M${-sr0},-14Q0,${-sr0 - 8},${sr0},-14" stroke="#fff" stroke-width="2" fill="none" opacity=".4"/>`;
    s += `<circle cx="${-sr0 + 2}" cy="14" r="1.8" fill="#dfe6ee"/><circle cx="${sr0 - 2}" cy="14" r="1.8" fill="#dfe6ee"/>`;
  }
  if (sl.stripe) s += `<path d="M${sr0 - 5},0L${sr1 - 4},${len}" stroke="${sl.stripe}" stroke-width="3"/>`;
  return s;
}

export function foreArm(b, sl, col, u, t) {
  const { fr0, fr1, L2 } = b;
  const gl = sl.glove === 'long';
  let s = `<path d="${capsule(fr0, fr1, L2)}" fill="${gl ? `url(#${u}gloveG)` : `url(#${u}armG)`}" stroke="${gl ? shade(col.glove, -0.4) : col.skinLine}" stroke-width="1"/>`;
  if (!gl && t.overlay && t.overlay.includes('tattoos')) {
    // anchor + rose + script band tattoos
    s += `<g opacity=".78"><g transform="translate(0 ${L2 * 0.52}) scale(.95)" fill="none" stroke="#24405a" stroke-width="1.6" stroke-linecap="round">` +
      `<path d="M0,-18v30M-8,-12h16M-10,4q10,14,20,0"/><circle cy="-21" r="3"/></g>` +
      `<g transform="translate(-1 ${L2 * 0.22})"><circle r="5.5" fill="#b0283a"/><path d="M-3,-1a3,3 0 0 1 6,0a2,2 0 0 1 -4,1" stroke="#5a0c18" stroke-width="1" fill="none"/>` +
      `<path d="M4,3q6,2,8,8M-4,3q-6,2,-8,8" stroke="#2f6a2a" stroke-width="2" fill="none"/></g>` +
      `<path d="M${-fr1 - 1},${L2 * 0.82}h${fr1 * 2 + 2}" stroke="#24405a" stroke-width="2.4"/>` +
      `<path d="M${-fr1},${L2 * 0.86}l4,-3l4,3l4,-3l4,3l4,-3l4,3" stroke="#24405a" stroke-width="1" fill="none"/></g>`;
  }
  if (!gl && t.hairyArms) s += `<path d="M-6,30l2,4M2,24l1,4M-3,48l2,4M5,52l1,4M-7,62l2,3M1,70l1,4M-4,16l1,4M6,40l1,4" stroke="${col.beard}" stroke-width=".7" opacity=".5"/>`;
  if (!gl) s += `<path d="M${-fr0 * 0.4},10Q${-fr0 * 0.6},40,${-fr1 * 0.3},${L2 - 16}" stroke="#fff" stroke-width="2.6" opacity=".12" fill="none" stroke-linecap="round"/>`;
  if (sl.type === 'long') {
    const shape = `M${-fr0 - 3},0C${-fr0 - 3},${-fr0 * 1.2},${fr0 + 3},${-fr0 * 1.2},${fr0 + 3},0L${fr1 + 2.5},${L2 - 6}L${-fr1 - 2.5},${L2 - 6}Z`;
    s += `<path d="${shape}" fill="${sl.fill}"/><path d="${shape}" fill="url(#${u}sleeveShade)"/>`;
    s += `<path d="M${-fr0 - 2},4Q0,${-fr0 * 0.5},${fr0 + 2},4" stroke="${shade(sl.base, -0.4)}" stroke-width="1.2" fill="none" opacity=".35"/>`;
    s += `<path d="M${-fr0},${L2 * 0.4}q${fr0},-5,${fr0 * 2},0M${-fr0 + 2},${L2 * 0.62}q${fr0 * 0.8},-4,${fr0 * 1.6},0" stroke="${shade(sl.base, -0.35)}" stroke-width="1.2" fill="none" opacity=".5"/>`;
    if (sl.cuffRib) {
      s += `<rect x="${-fr1 - 3}" y="${L2 - 16}" width="${(fr1 + 3) * 2}" height="13" rx="3" fill="${shade(sl.base, -0.08)}"/>`;
      s += `<path d="M${-fr1},${L2 - 15}v11M${-fr1 + 4},${L2 - 15}v11M${-fr1 + 8},${L2 - 15}v11M${-fr1 + 12},${L2 - 15}v11M${-fr1 + 16},${L2 - 15}v11M${-fr1 + 20},${L2 - 15}v11" stroke="${shade(sl.base, -0.35)}" stroke-width=".8" opacity=".5"/>`;
    } else if (sl.cuff) {
      s += `<rect x="${-fr1 - 2}" y="${L2 - 10}" width="${(fr1 + 2) * 2}" height="9" rx="2" fill="${sl.cuff}"/>`;
      if (t.cufflinks) s += `<rect x="${fr1 - 4}" y="${L2 - 8}" width="5" height="5" rx="1" fill="url(#${u}gold)"/><circle cx="${fr1 - 2.6}" cy="${L2 - 6.6}" r=".8" fill="#fff"/>`;
    }
    if (sl.stripe) s += `<path d="M${fr0 - 4},0L${fr1 - 3},${L2 - 12}" stroke="${sl.stripe}" stroke-width="3"/>`;
  } else if (sl.type === 'rolled') {
    s += `<path d="M${-fr0 - 4},-4L${-fr0 - 3},14Q0,20,${fr0 + 3},14L${fr0 + 4},-4Z" fill="${sl.fill}" stroke="${shade(sl.base, -0.3)}" stroke-width="1"/>`;
  }
  if (t.watch) s += `<rect x="${-fr1 - 2}" y="${L2 - 14}" width="${fr1 * 2 + 4}" height="8" rx="2" fill="${t.watch}"/><circle cx="${fr1 * 0.3}" cy="${L2 - 10}" r="4.4" fill="url(#${u}gold)"/>`;
  if (t.bangles && !gl) s += `<ellipse cx="0" cy="${L2 - 8}" rx="${fr1 + 3}" ry="2.6" fill="none" stroke="url(#${u}gold)" stroke-width="2"/><ellipse cx="0" cy="${L2 - 13}" rx="${fr1 + 3}" ry="2.6" fill="none" stroke="${col.accent}" stroke-width="2"/>`;
  return s;
}

// ---- hands ---------------------------------------------------------------------------------

/**
 * One tapered finger from base (x, y) along angle a (deg from +y), with the
 * lengths of the two visible segments and a curl (deg) at the middle knuckle.
 * Drawn as a filled outline (wide at the knuckle, rounded at the tip) with a
 * crease, a nail and a soft highlight.
 */
function finger(x, y, a, l1, l2, w, curl, fillS, line, nail, opts = {}) {
  const r = (deg) => (deg * Math.PI) / 180;
  const a1 = r(a), a2 = r(a + curl);
  const d1 = [-Math.sin(a1), Math.cos(a1)], d2 = [-Math.sin(a2), Math.cos(a2)];
  const n1 = [d1[1], -d1[0]], n2 = [d2[1], -d2[0]];
  const mx = x + d1[0] * l1, my = y + d1[1] * l1;
  const tx = mx + d2[0] * l2, ty = my + d2[1] * l2;
  const w0 = w * 0.54, wm = w * 0.48, wt = w * 0.4;
  const nm = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2];
  const P = (px, py, n, k) => `${f(px + n[0] * k)},${f(py + n[1] * k)}`;
  const d = `M${P(x, y, n1, w0)}L${P(mx, my, nm, wm)}L${P(tx, ty, n2, wt)}` +
    `C${P(tx + d2[0] * wt * 1.3, ty + d2[1] * wt * 1.3, n2, wt)} ${P(tx + d2[0] * wt * 1.3, ty + d2[1] * wt * 1.3, n2, -wt)} ${P(tx, ty, n2, -wt)}` +
    `L${P(mx, my, nm, -wm)}L${P(x, y, n1, -w0)}Z`;
  let s = `<path d="${d}" fill="${fillS}" stroke="${line}" stroke-width=".9" stroke-linejoin="round"/>`;
  s += `<path d="M${P(x + d1[0] * 2, y + d1[1] * 2, n1, -w0 * 0.35)}L${P(tx, ty, n2, -wt * 0.35)}" stroke="#fff" stroke-width="${f(w * 0.22)}" opacity=".18" stroke-linecap="round"/>`;
  s += `<path d="M${P(mx, my, nm, wm * 0.7)}L${P(mx, my, nm, -wm * 0.7)}" stroke="${line}" stroke-width=".7" opacity=".45"/>`;
  if (nail && !opts.noNail) {
    const nx = tx + d2[0] * wt * 0.25, ny = ty + d2[1] * wt * 0.25;
    s += `<ellipse cx="${f(nx)}" cy="${f(ny)}" rx="${f(wt * 0.62)}" ry="${f(wt * 0.85)}" transform="rotate(${f(a + curl)} ${f(nx)} ${f(ny)})" fill="${nail}" opacity=".85"/>`;
  }
  return s;
}

/** Hand shapes for one side (drawn as a right hand; the left is mirrored). */
export function buildHands(t, b, col, u, prop) {
  const k = b.hs;
  const gl = t.gloves;
  const fillS = gl ? col.glove : col.skin;
  const line = gl ? shade(col.glove, -0.45) : col.skinLine;
  const nail = gl ? null : col.nail;
  const pf = `url(#${u}${gl ? 'gloveHand' : 'handG'})`;
  const w = 7.6 * k;
  const S = (inner) => `<g transform="scale(${f(k)})">${inner}</g>`;
  // palm (back of hand) shape in unscaled units
  const palm = (h = 26, wd = 16) => `<path d="M-${wd * 0.8},-2C-${wd},${h * 0.4},-${wd * 0.95},${h * 0.8},-${wd * 0.7},${h}L${wd * 0.75},${h}C${wd},${h * 0.8},${wd + 1},${h * 0.4},${wd * 0.85},-2Z" fill="${pf}" stroke="${line}" stroke-width="${f(1 / k)}"/>`;
  const knuckles = (y) => `<path d="M-9,${y}q2,-2,4,0M-3,${y + 1}q2,-2,4,0M3,${y + 1}q2,-2,4,0M8,${y}q2,-2,3,0" stroke="${line}" stroke-width=".7" fill="none" opacity=".45"/>`;
  const tendons = `<path d="M-6,6L-7,22M0,5L-1,23M6,6L5,22" stroke="#fff" stroke-width=".9" opacity=".16"/>`;
  const fingers = (spec, scale = 1) => spec.map(([x, y, a, l1, l2, c]) => finger(x * k, y * k, a, l1 * k * scale, l2 * k * scale, w * (x > 8 ? 0.86 : 1), c, fillS, line, nail)).join('');
  const thumb = (x, y, a, c, l = 1) => finger(x * k, y * k, a, 12 * k * l, 11 * k * l, w * 1.12, c, fillS, line, nail);
  const shapes = {};

  // relaxed on the table, fingers slightly curled toward the viewer
  shapes.relax = thumb(-13, 6, 34, 14, 0.9) + S(palm(26, 16) + tendons) +
    fingers([[-10.5, 23, 7, 10, 8, 8], [-3.6, 25, 2, 11.5, 9, 6], [3.4, 25, -2, 11.5, 9, 6], [10, 23, -7, 9, 7.5, 8]]) + S(knuckles(24));

  // open palm facing the viewer (wave, shrug, clap)
  shapes.open = S(palm(26, 16) + `<path d="M-8,10q8,6,16,0M-10,18q10,4,18,-2" stroke="${line}" stroke-width=".8" fill="none" opacity=".45"/>` +
    `<ellipse cx="0" cy="14" rx="9" ry="7" fill="${gl ? '#000' : col.palm}" opacity=".18"/>`) +
    fingers([[-10.5, 23, 14, 12, 10, 3], [-3.6, 25, 5, 14, 11.5, 2], [3.4, 25, -4, 14, 11.5, 2], [10, 23, -14, 11, 9, 3]]) + thumb(-13, 4, 66, 12);

  // fist (fistpump, slam, think)
  shapes.fist = S(`<path d="M-15,-2C-18,10,-17,24,-14,32Q0,38,15,32C18,24,18,10,15,-2Z" fill="${pf}" stroke="${line}" stroke-width="${f(1 / k)}"/>` +
    `<path d="M-14,22h28M-13,28h26" stroke="${line}" stroke-width=".8" opacity=".35"/>` +
    `<path d="M-13,20q3.5,-3,7,0q3.5,-3,7,0q3.5,-3,7,0q3.5,-3,6,0" stroke="${line}" stroke-width="1" fill="none" opacity=".6"/>` +
    `<path d="M-10,8q6,-3,12,0" stroke="#fff" stroke-width="2" opacity=".18" fill="none"/>` +
    (nail ? `<g fill="${nail}" opacity=".7"><ellipse cx="-9.5" cy="31" rx="2.4" ry="1.6"/><ellipse cx="-2.5" cy="32" rx="2.4" ry="1.6"/><ellipse cx="4.5" cy="32" rx="2.4" ry="1.6"/></g>` : '')) +
    thumb(-14, 8, 62, 58, 0.95);

  // index finger extended
  shapes.point = S(`<path d="M-15,-2C-18,10,-17,24,-14,32Q0,38,15,32C18,24,18,10,15,-2Z" fill="${pf}" stroke="${line}" stroke-width="${f(1 / k)}"/>` +
    `<path d="M-3,20q3.5,-3,7,0q3.5,-3,7,0" stroke="${line}" stroke-width="1" fill="none" opacity=".6"/>`) +
    fingers([[-10, 26, 4, 16, 14, 0]]) + thumb(-14, 8, 60, 50, 0.9);

  // thumb and index pinching a disc (flip, tap)
  const disc = `<g data-p="pdisc"><g data-p="pdiscS"><ellipse cx="0" cy="0" rx="15" ry="15" fill="url(#${u}discW)" stroke="#5c5c5c" stroke-width=".8"/><ellipse cx="0" cy="0" rx="9.5" ry="9.5" fill="none" stroke="#bbb" stroke-width=".8"/></g>` +
    `<g data-p="pdiscB" style="display:none"><ellipse cx="0" cy="0" rx="15" ry="15" fill="url(#${u}discB)" stroke="#000" stroke-width=".8"/><ellipse cx="0" cy="0" rx="9.5" ry="9.5" fill="none" stroke="#444" stroke-width=".8"/></g></g>`;
  shapes.pinch = S(palm(24, 15) + knuckles(23)) +
    fingers([[3.5, 24, 30, 12, 10, 40], [10, 22, 10, 10, 9, 50]]) +
    `<g transform="translate(${f(-10 * k)} ${f(44 * k)})">${disc}</g>` +
    fingers([[-10, 24, 18, 12, 11, -6]]) + thumb(-14, 6, 58, 10);

  // gripping a prop (the prop is drawn inside the hand)
  if (prop) {
    shapes.hold = S(`<path d="M-15,-2C-18,10,-17,24,-14,32Q0,38,15,32C18,24,18,10,15,-2Z" fill="${pf}" stroke="${line}" stroke-width="${f(1 / k)}"/>`) +
      `<g transform="scale(${f(k)})">${prop}</g>` +
      S(`<path d="M-13,20q3.5,-3,7,0q3.5,-3,7,0q3.5,-3,7,0q3.5,-3,6,0" stroke="${line}" stroke-width="1" fill="none" opacity=".6"/>` +
        `<path d="M-14,24C-15,30,-10,34,-4,34L13,34C17,32,17,26,15,22Z" fill="${pf}" stroke="${line}" stroke-width="${f(1 / k)}"/>`) +
      thumb(-14, 8, 66, 50, 0.9);
  }
  let out = '';
  for (const [name, m] of Object.entries(shapes)) out += `<g data-p="hs-${name}" style="display:none">${m}</g>`;
  // glove cuffs (gardening gloves etc.)
  if (gl && t.gloveCuff) out = `<path d="M${-12 * k},${-6}L${-14 * k},${10}L${14 * k},${10}L${12 * k},${-6}Z" fill="${t.gloveCuff}" stroke="${line}" stroke-width="1"/>` + out;
  return out;
}

// ---- props held in the left hand --------------------------------------------------------------

export function heldProp(t, col, u) {
  switch (t.held) {
    case 'phone':
      return `<g transform="translate(2 -6) rotate(-8)"><rect x="-13" y="-30" width="28" height="52" rx="5" fill="#1c1c22" stroke="#444" stroke-width="1"/><rect x="-11" y="-27" width="24" height="44" rx="3" fill="url(#${u}screen)"/>` +
        `<circle cx="1" cy="-5" r="6" fill="#ff5fa8" opacity=".8"/><path d="M-2,-5l5,-3v6Z" fill="#fff"/><rect x="-8" y="6" width="18" height="2" rx="1" fill="#fff" opacity=".6"/><rect x="-8" y="10" width="12" height="2" rx="1" fill="#fff" opacity=".4"/>` +
        `<rect x="-10" y="-34" width="8" height="5" rx="2" fill="${col.accent}"/></g>`;
    case 'fan':
      return `<g data-p="fan" transform="translate(0 4)">${fanMarkup(col)}</g>`;
    case 'cards':
      return `<g transform="translate(0 -10)">${[-24, -12, 0, 12].map((a, i) => `<g transform="rotate(${a})"><rect x="-9" y="-34" width="18" height="26" rx="2" fill="#fbfaf6" stroke="#999" stroke-width=".7"/><text x="-6" y="-24" font-size="8" font-family="serif" font-weight="bold" fill="${i % 2 ? '#c8102e' : '#111'}">${['A', 'K', 'Q', 'J'][i]}</text><path d="M3,-15l3,-4l3,4l-3,4Z" fill="${i % 2 ? '#c8102e' : '#111'}"/></g>`).join('')}</g>`;
    case 'lorgnette':
      return `<g transform="translate(0 6) rotate(-10)"><rect x="-2" y="-40" width="4" height="40" rx="2" fill="url(#${u}gold)"/>` +
        `<circle cx="-12" cy="-52" r="10" fill="url(#${u}lensClear)" stroke="url(#${u}gold)" stroke-width="2.6"/><circle cx="12" cy="-52" r="10" fill="url(#${u}lensClear)" stroke="url(#${u}gold)" stroke-width="2.6"/>` +
        `<path d="M-2,-52h4" stroke="url(#${u}gold)" stroke-width="2.4"/><path d="M-16,-56l4,-2M8,-56l4,-2" stroke="#fff" stroke-width="1.6" opacity=".6"/></g>`;
    case 'wand':
      return `<g transform="rotate(-20)"><rect x="-2.2" y="-60" width="4.4" height="80" rx="2" fill="#111"/><rect x="-2.4" y="-62" width="4.8" height="10" rx="1.5" fill="#f4f2ee"/><rect x="-2.4" y="14" width="4.8" height="8" rx="1.5" fill="#f4f2ee"/></g>`;
    default:
      return '';
  }
}

function fanMarkup(col) {
  let s = '';
  for (let i = 0; i < 13; i++) {
    const a = -70 + i * 11.6;
    s += `<path d="M0,0L${f(Math.sin((a * Math.PI) / 180) * -58)},${f(-Math.cos((a * Math.PI) / 180) * 58)}A58,58 0 0 1 ${f(Math.sin(((a + 11.6) * Math.PI) / 180) * -58)},${f(-Math.cos(((a + 11.6) * Math.PI) / 180) * 58)}Z" fill="${i % 2 ? col.fanA : col.fanB}" stroke="${shade(col.fanA, -0.4)}" stroke-width=".5"/>`;
  }
  s += `<path d="M-50,-30A58,58 0 0 1 50,-30" stroke="${shade(col.fanB, 0.3)}" stroke-width="1.2" fill="none" opacity=".7"/>`;
  s += `<path d="M-40,-24q10,-8,20,0q10,-8,20,0q10,-8,20,0q10,-8,20,0" stroke="${col.fanA}" stroke-width="1.4" fill="none" opacity=".8"/>`;
  s += `<circle r="3.6" fill="#c9a43a" stroke="#7a5a1c" stroke-width=".6"/>`;
  return `<g transform="rotate(-8)">${s}</g>`;
}

// ---- table props (seated pose: sit on the table in front of the waist) ------------------------

export function tableProp(t, col, u, b) {
  const x = t.propX ?? HX - 112, y = 478;
  switch (t.table) {
    case 'latte':
    case 'cup': {
      const art = t.table === 'latte';
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="22" rx="30" ry="7" fill="#000" opacity=".25"/><ellipse cx="0" cy="18" rx="28" ry="7" fill="#fbf9f4" stroke="#c9c1b4" stroke-width="1"/>` +
        `<path d="M-18,-10L-15,14Q0,20,15,14L18,-10Z" fill="url(#${u}cup)" stroke="#b9b0a2" stroke-width="1"/>` +
        `<path d="M17,-4q12,0,10,10q-2,8,-12,6" stroke="#e8e2d6" stroke-width="4" fill="none"/>` +
        `<ellipse cx="0" cy="-10" rx="18" ry="5" fill="#fbf9f4" stroke="#b9b0a2" stroke-width="1"/><ellipse cx="0" cy="-9.4" rx="15.5" ry="3.8" fill="${art ? '#c69a6a' : '#5a3418'}"/>` +
        (art ? `<path d="M0,-12c-4,0,-6,2,-5,3c1,1,4,1,5,-1c1,2,4,2,5,1c1,-1,-1,-3,-5,-3Z" fill="#fff6e6"/><path d="M0,-8v2.4" stroke="#fff6e6" stroke-width="1"/>` : '') +
        `<g data-p="steam" opacity=".4"><path d="M-6,-16q-4,-8,0,-14q4,-6,0,-12M4,-18q-4,-8,0,-14" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>`;
    }
    case 'oat':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="20" rx="20" ry="5" fill="#000" opacity=".25"/>` +
        `<path d="M-15,-30L-12,18Q0,22,12,18L15,-30Z" fill="url(#${u}glass)" stroke="#d8e4ea" stroke-width="1"/>` +
        `<path d="M-14,-6L-12,17Q0,21,12,17L14,-6Z" fill="#c8a27c" opacity=".9"/><path d="M-14.5,-16L-14,-6H14L14.5,-16Z" fill="#f3eadb"/>` +
        `<path d="M-10,-28L-8,14" stroke="#fff" stroke-width="2.6" opacity=".45"/><rect x="4" y="-46" width="3.6" height="40" rx="1.6" fill="#7fbf7a" transform="rotate(10 6 -26)"/></g>`;
    case 'can':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="20" rx="18" ry="5" fill="#000" opacity=".25"/>` +
        `<path d="M-13,-28L-13,16Q0,21,13,16L13,-28Z" fill="url(#${u}can)"/><ellipse cx="0" cy="-28" rx="13" ry="4" fill="url(#${u}silver)" stroke="#888" stroke-width=".6"/>` +
        `<path d="M-6,-14l8,-6l-3,8l7,-2l-10,12l3,-9Z" fill="${col.accent}" stroke="#111" stroke-width=".6"/>` +
        `<text x="0" y="8" font-size="7" font-family="sans-serif" font-weight="900" text-anchor="middle" fill="#fff">VOLT</text>` +
        `<path d="M-9,-24L-9,14" stroke="#fff" stroke-width="2.4" opacity=".35"/></g>`;
    case 'whisky':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="18" rx="22" ry="5" fill="#000" opacity=".25"/>` +
        `<path d="M-17,-18L-15,14Q0,18,15,14L17,-18Z" fill="url(#${u}glass)" stroke="#d8e4ea" stroke-width="1.2"/>` +
        `<path d="M-16,-2L-15,13Q0,17,15,13L16,-2Z" fill="#c8761c" opacity=".8"/><rect x="-7" y="-10" width="11" height="10" rx="2" fill="#e8f6ff" opacity=".7" transform="rotate(12)"/>` +
        `<path d="M-15,4h30M-15,9h30" stroke="#fff" stroke-width=".8" opacity=".35"/><path d="M-12,-16L-11,12" stroke="#fff" stroke-width="2.4" opacity=".5"/></g>`;
    case 'cocktail':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="22" rx="16" ry="4" fill="#000" opacity=".25"/>` +
        `<path d="M-24,-34L24,-34L2,-6L2,16L12,20H-12L-2,16L-2,-6Z" fill="url(#${u}glass)" stroke="#d8e4ea" stroke-width="1"/>` +
        `<path d="M-19,-29L19,-29L1,-8L-1,-8Z" fill="#e8344a" opacity=".85"/><circle cx="10" cy="-36" r="5" fill="#c8102e"/><path d="M10,-41q4,-8,10,-10" stroke="#2f6a2a" stroke-width="1.4" fill="none"/>` +
        `<circle cx="8.5" cy="-37.5" r="1.4" fill="#fff" opacity=".7"/></g>`;
    case 'teacup':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="18" rx="30" ry="7" fill="#000" opacity=".22"/><ellipse cx="0" cy="14" rx="28" ry="7" fill="#fbf9f4" stroke="#7a9ab0" stroke-width="1"/>` +
        `<path d="M-20,-6Q-18,12,0,13Q18,12,20,-6Z" fill="url(#${u}cup)" stroke="#9ab" stroke-width="1"/><path d="M-16,2q16,6,32,0" stroke="#4a6fa0" stroke-width="2" fill="none"/>` +
        `<path d="M19,-2q10,-2,9,6q-1,6,-11,6" stroke="#e8e2d6" stroke-width="3" fill="none"/><ellipse cx="0" cy="-6" rx="20" ry="5" fill="#fbf9f4" stroke="#9ab" stroke-width="1"/><ellipse cx="0" cy="-5.5" rx="17.5" ry="3.6" fill="#a8641e"/>` +
        `<g data-p="steam" opacity=".4"><path d="M-4,-12q-4,-8,0,-14q4,-6,0,-12" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>`;
    case 'mug':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="20" rx="22" ry="5" fill="#000" opacity=".25"/>` +
        `<path d="M-17,-22L-17,14Q0,20,17,14L17,-22Z" fill="${col.accent}" stroke="${shade(col.accent, -0.4)}" stroke-width="1"/><path d="M16,-14q14,0,12,12q-2,10,-12,8" stroke="${col.accent}" stroke-width="5" fill="none"/>` +
        `<ellipse cx="0" cy="-22" rx="17" ry="4.5" fill="${shade(col.accent, -0.2)}"/><ellipse cx="0" cy="-21.5" rx="14.5" ry="3.2" fill="#5a3418"/>` +
        `<text x="0" y="2" font-size="8" font-family="serif" font-weight="bold" text-anchor="middle" fill="#fff">#1</text>` +
        `<path d="M-12,-18L-12,10" stroke="#fff" stroke-width="2.4" opacity=".25"/><g data-p="steam" opacity=".4"><path d="M-4,-28q-4,-8,0,-14q4,-6,0,-12" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>`;
    case 'pot':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="22" rx="26" ry="6" fill="#000" opacity=".25"/>` +
        `<path d="M-20,-10L-15,18Q0,23,15,18L20,-10Z" fill="url(#${u}terracotta)" stroke="#7a3a1c" stroke-width="1"/><rect x="-23" y="-16" width="46" height="9" rx="2" fill="#c8693a" stroke="#7a3a1c" stroke-width="1"/>` +
        `<path d="M0,-16C-2,-30,-4,-40,0,-52" stroke="#3f7a2f" stroke-width="2.4" fill="none"/><path d="M0,-30c-16,-6,-20,-16,-18,-22c10,2,16,10,18,22ZM0,-40c14,-8,20,-14,20,-22c-10,0,-18,8,-20,22Z" fill="#5a9a3c" stroke="#2f5f22" stroke-width=".8"/>` +
        `<g transform="translate(0 -56)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-5" rx="3.4" ry="5" transform="rotate(${a})" fill="#ff7aa8"/>`).join('')}<circle r="2.6" fill="#ffd34a"/></g></g>`;
    case 'notebook':
      return `<g transform="translate(${x + 6} ${y + 4}) rotate(-8)"><rect x="-30" y="-20" width="60" height="40" rx="2" fill="#fdfcf6" stroke="#9aa" stroke-width="1"/><path d="M0,-20V20" stroke="#bbb" stroke-width="1.2"/>` +
        `<path d="M-26,-12h20M-26,-6h16M-26,0h22M-26,6h12M4,-12h20M4,-6h14M4,0h18" stroke="#3a5aa0" stroke-width="1" opacity=".75"/><text x="-26" y="16" font-size="7" font-family="serif" font-style="italic" fill="#c8102e">∑=64</text>` +
        `<rect x="18" y="-26" width="3.4" height="40" rx="1.4" fill="#f2c230" transform="rotate(30 20 -6)"/></g>`;
    case 'clock':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="20" rx="34" ry="6" fill="#000" opacity=".25"/>` +
        `<path d="M-32,16L-28,-14L28,-14L32,16Z" fill="url(#${u}wood)" stroke="#3a1c0c" stroke-width="1"/>` +
        `<circle cx="-14" cy="2" r="10" fill="#fbf9f4" stroke="#333" stroke-width="1.2"/><circle cx="14" cy="2" r="10" fill="#fbf9f4" stroke="#333" stroke-width="1.2"/>` +
        `<path d="M-14,2l0,-7M-14,2l4,2M14,2l-5,-5M14,2l0,6" stroke="#111" stroke-width="1.2"/><circle cx="14" cy="-5" r="1.4" fill="#c8102e"/>` +
        `<rect x="-20" y="-20" width="10" height="6" rx="1.5" fill="#888"/><rect x="10" y="-18" width="10" height="4" rx="1.5" fill="#888"/></g>`;
    case 'shaker':
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="20" rx="18" ry="5" fill="#000" opacity=".25"/>` +
        `<path d="M-14,-12L-11,16Q0,20,11,16L14,-12Z" fill="url(#${u}silver)" stroke="#777" stroke-width="1"/><path d="M-12,-26L-14,-12H14L12,-26Z" fill="url(#${u}silver)" stroke="#777" stroke-width="1"/><path d="M-5,-36L-9,-26H9L5,-36Z" fill="url(#${u}silver)" stroke="#777" stroke-width="1"/>` +
        `<path d="M-9,-22L-8,12" stroke="#fff" stroke-width="2.6" opacity=".6"/></g>`;
    default:
      return '';
  }
}

// ---- legs (standing pose) ------------------------------------------------------------------

/**
 * Lower body: hips/skirt plus two legs (thigh + shin groups posed by the rig).
 * Returns { hips, legL, legR, skirt } markup; legs are drawn in local frames.
 */
export function buildLegs(t, b, col, u) {
  const lg = b.leg;
  const pants = col.pants;
  const pd = shade(pants, -0.35), pl = shade(pants, 0.25);
  const skirtLen = t.skirt;
  const thigh = (side) => {
    if (skirtLen === 'long') return '';
    const r0 = lg, r1 = lg * 0.74;
    const bare = t.legs === 'bare' || skirtLen === 'knee';
    const fill = bare ? `url(#${u}armG)` : `url(#${u}pantsG)`;
    let s = `<path d="${capsule(r0, r1, b.T1)}" fill="${fill}" stroke="${bare ? col.skinLine : pd}" stroke-width="1"/>`;
    if (!bare) {
      s += `<path d="M${-r0 * 0.3},10Q${-r0 * 0.5},${b.T1 * 0.5},${-r1 * 0.3},${b.T1 - 10}" stroke="${pl}" stroke-width="3" fill="none" opacity=".25"/>`;
      if (t.pantsCrease !== false) s += `<path d="M${side * 2},4L${side * 2},${b.T1}" stroke="${pd}" stroke-width="1" opacity=".5"/>`;
      if (t.pantsPattern === 'pinstripe') s += `<path d="M${-r0 * 0.6},0L${-r1 * 0.6},${b.T1}M${-r0 * 0.2},0L${-r1 * 0.2},${b.T1}M${r0 * 0.2},0L${r1 * 0.2},${b.T1}M${r0 * 0.6},0L${r1 * 0.6},${b.T1}" stroke="#fff" stroke-width=".6" opacity=".35"/>`;
    }
    return s;
  };
  const shin = (side) => {
    if (skirtLen === 'long') return '';
    const r0 = lg * 0.74, r1 = lg * 0.5;
    const bare = t.legs === 'bare' || skirtLen === 'knee' || skirtLen === 'short';
    const sockOrBoot = t.shoes === 'boots';
    const fill = bare ? `url(#${u}armG)` : `url(#${u}pantsG)`;
    let s = `<path d="${capsule(r0, r1, b.T2)}" fill="${fill}" stroke="${bare ? col.skinLine : pd}" stroke-width="1"/>`;
    if (!bare) s += `<path d="M${side * 1.5},0L${side * 1},${b.T2 - 10}" stroke="${pd}" stroke-width="1" opacity=".45"/><path d="M${-r1 - 2},${b.T2 - 8}Q0,${b.T2 - 2},${r1 + 2},${b.T2 - 8}" stroke="${pd}" stroke-width="1.2" fill="none" opacity=".6"/>`;
    if (bare && t.tights) s += `<path d="${capsule(r0, r1, b.T2)}" fill="${t.tights}" opacity=".35"/>`;
    if (sockOrBoot) s += `<path d="M${-r1 - 4},${b.T2 * 0.45}L${-r1 - 3},${b.T2 + 4}L${r1 + 3},${b.T2 + 4}L${r1 + 4},${b.T2 * 0.45}Q0,${b.T2 * 0.45 - 6},${-r1 - 4},${b.T2 * 0.45}Z" fill="url(#${u}shoeG)" stroke="#000" stroke-width="1"/>`;
    s += shoe(side);
    return s;
  };
  const shoe = (side) => {
    // front view: a rounded toe box wider than the ankle, sole, laces / heel
    const sh = col.shoes;
    const heel = t.shoes === 'heels';
    const y0 = b.T2 - 8, w = lg * 0.62 + 6;
    let s = heel
      ? `<path d="M${-w * 0.7},${y0}C${-w * 0.8},${y0 + 14},${-w * 0.7},${y0 + 24},${-w * 0.2},${y0 + 27}L${w * 0.2},${y0 + 27}C${w * 0.7},${y0 + 24},${w * 0.8},${y0 + 14},${w * 0.7},${y0}Z" fill="url(#${u}shoeG)" stroke="#000" stroke-width="1"/>` +
        `<path d="M${-w * 0.6},${y0 + 4}Q0,${y0 + 12},${w * 0.6},${y0 + 4}" stroke="${shade(sh, 0.4)}" stroke-width="1.4" fill="none" opacity=".6"/>`
      : `<path d="M${-w * 0.8},${y0}C${-w * 1.05},${y0 + 10},${-w * 1.1},${y0 + 26},${-w * 0.6},${y0 + 30}L${w * 0.6},${y0 + 30}C${w * 1.1},${y0 + 26},${w * 1.05},${y0 + 10},${w * 0.8},${y0}Z" fill="url(#${u}shoeG)" stroke="#000" stroke-width="1"/>` +
        `<path d="M${-w * 0.95},${y0 + 25}Q0,${y0 + 33},${w * 0.95},${y0 + 25}" stroke="${t.shoes === 'sneakers' ? '#f4f4f4' : shade(sh, -0.5)}" stroke-width="${t.shoes === 'sneakers' ? 5 : 2.4}" fill="none"/>` +
        `<ellipse cx="${-w * 0.2}" cy="${y0 + 12}" rx="${w * 0.45}" ry="4" fill="#fff" opacity=".22"/>`;
    if (t.shoes === 'sneakers' || t.shoes === 'boots') s += `<path d="M${-w * 0.4},${y0 + 4}h${w * 0.8}M${-w * 0.4},${y0 + 9}h${w * 0.8}M${-w * 0.4},${y0 + 14}h${w * 0.8}" stroke="${t.shoes === 'sneakers' ? '#fff' : '#a08060'}" stroke-width="1.4"/>`;
    return `<g transform="translate(${side * 2} 0)">${s}</g>`;
  };
  // hips / belt
  let hips = '';
  const hw = b.hip;
  if (skirtLen) {
    const len = skirtLen === 'long' ? FLOOR_Y - WAIST_Y - 12 : skirtLen === 'knee' ? 250 : skirtLen === 'midi' ? 330 : 170;
    const flare = skirtLen === 'long' ? (t.skirtFlare || 70) : 34;
    const d = `M${HX - b.ww},${WAIST_Y - 4}C${HX - hw - 6},${WAIST_Y + 40},${HX - hw - flare * 0.6},${WAIST_Y + len * 0.6},${HX - hw - flare},${WAIST_Y + len}` +
      `Q${HX},${WAIST_Y + len + 16},${HX + hw + flare},${WAIST_Y + len}` +
      `C${HX + hw + flare * 0.6},${WAIST_Y + len * 0.6},${HX + hw + 6},${WAIST_Y + 40},${HX + b.ww},${WAIST_Y - 4}Z`;
    let pleats = '';
    for (let i = -3; i <= 3; i++) pleats += `M${HX + i * hw * 0.22},${WAIST_Y + 20}Q${HX + i * (hw + flare) * 0.2},${WAIST_Y + len * 0.6},${HX + i * (hw + flare) * 0.3},${WAIST_Y + len + 6}`;
    const skirt = `<g data-p="skirt"><path d="${d}" fill="url(#${u}skirtF)"/><path d="${d}" fill="url(#${u}skirtShade)"/>` +
      (t.skirtPattern === 'sequin' ? `<path d="${d}" fill="url(#${u}shimmer)"/>` : '') +
      `<path d="${pleats}" stroke="${shade(col.skirt, -0.4)}" stroke-width="2" fill="none" opacity=".35"/>` +
      `<path d="${pleats}" stroke="${shade(col.skirt, 0.4)}" stroke-width="1" fill="none" opacity=".25" transform="translate(4 0)"/>` +
      (t.skirtHem ? `<path d="M${HX - hw - flare},${WAIST_Y + len}Q${HX},${WAIST_Y + len + 16},${HX + hw + flare},${WAIST_Y + len}" stroke="${t.skirtHem}" stroke-width="8" fill="none"/>` : '') +
      `</g>`;
    return { hips: '', skirt, thigh, shin, skirtLen };
  }
  hips = `<path d="M${HX - b.ww},${WAIST_Y - 4}L${HX - hw},${WAIST_Y + 50}L${HX - hw + 6},${WAIST_Y + 90}L${HX + hw - 6},${WAIST_Y + 90}L${HX + hw},${WAIST_Y + 50}L${HX + b.ww},${WAIST_Y - 4}Z" fill="url(#${u}pantsG)" stroke="${pd}" stroke-width="1"/>` +
    `<path d="M${HX},${WAIST_Y + 10}L${HX},${WAIST_Y + 80}" stroke="${pd}" stroke-width="1.2" opacity=".6"/>` +
    `<rect x="${HX - b.ww - 2}" y="${WAIST_Y - 6}" width="${b.ww * 2 + 4}" height="12" fill="${col.belt}"/><rect x="${HX - 9}" y="${WAIST_Y - 7}" width="18" height="14" rx="2" fill="none" stroke="url(#${u}gold)" stroke-width="2.6"/>`;
  return { hips, skirt: '', thigh, shin, skirtLen };
}

export function buildTorso(t, b, col, u) {
  const R = rng(t.seed * 19 + 7);
  const top = buildTop(t, b, col, u, R);
  const jk = buildJacket(t, b, col, u, R);
  const ov = buildOverlay(t, b, col, u);
  let torso = top.s + jk.s + ov.front + buildNeckwear(t, b, col, u);
  if (t.torsoExtra) torso += t.torsoExtra(u, b, col);
  const sl = jk.sl && jk.sl.type ? jk.sl : top.sl;
  if (t.gloves === 'long') sl.glove = 'long';
  return { torso, sleeves: sl, back: jk.back + ov.back, afterArms: ov.afterArms };
}

export { mix };
