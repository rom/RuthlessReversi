// Hair styles, hats, head-wear and eyewear (face space, see face.js).
//
// Hair has two layers: `back` (drawn behind the torso, for long hair and
// buns) and `front` (drawn over the forehead). Every style combines a
// gradient mass, several hundred individual strand strokes in a dark and a
// light tone, and glossy sheen bands, for an illustrated, glossy look.

import { f, rng, shade } from './util.js';
import { HX } from './face.js';

/** Hair cap following the skull, with a hairline across the forehead. */
export function capPath(g, lift = 4, hairY = 104, side = 150, widen = 4, peak = 0) {
  const tw = g.tw + widen;
  return (
    `M${HX - tw + 1},${side}C${HX - tw - 3},112,${f(HX - tw * 0.82)},${70 - lift},${HX},${68 - lift}` +
    `C${f(HX + tw * 0.82)},${70 - lift},${HX + tw + 3},112,${HX + tw - 1},${side}` +
    `L${HX + tw - 7},${side}C${HX + tw - 8},124,${f(HX + tw * 0.55)},${hairY + 2},${HX + 6},${hairY}` +
    `L${HX},${hairY + peak}L${HX - 6},${hairY}` +
    `C${f(HX - tw * 0.55)},${hairY + 2},${HX - tw + 8},124,${HX - tw + 7},${side}Z`
  );
}

/** Thin strokes from a hairline up to the crown. */
function combStrands(R, g, n, col, op, crownY, hairY, spread = 1, w = 0.9, part = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * 2 - 1;
    const x0 = HX + k * (g.tw - 3) * spread + (R() - 0.5) * 3;
    const y0 = hairY + Math.abs(k) * 15 + R() * 4;
    const cx = HX + k * g.tw * 0.95 + (R() - 0.5) * 8;
    const x1 = HX + part + k * 16 + (R() - 0.5) * 10;
    d += `M${f(x0)},${f(y0)}Q${f(cx)},${f((y0 + crownY) / 2 - 7)},${f(x1)},${f(crownY + R() * 6)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
}

/** Strands following a cubic "flow" curve, fanned between two edges. */
function flow(R, n, a0, a1, b0, b1, c0, c1, d0, d1, col, op, w = 0.9) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0.5 : i / (n - 1) + (R() - 0.5) * 0.04;
    const P = (p, q) => [p[0] + (q[0] - p[0]) * k + (R() - 0.5) * 1.6, p[1] + (q[1] - p[1]) * k + (R() - 0.5) * 1.6];
    const A = P(a0, a1), B = P(b0, b1), C = P(c0, c1), D = P(d0, d1);
    d += `M${f(A[0])},${f(A[1])}C${f(B[0])},${f(B[1])},${f(C[0])},${f(C[1])},${f(D[0])},${f(D[1])}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
}

/** Cluster of shaded curls. */
function curls(R, cx, cy, rx, ry, n, r0, r1, hc, u, inner = 0) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = inner + Math.sqrt(R()) * (1 - inner);
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const r = r0 + R() * (r1 - r0);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${u}curl)" stroke="${shade(hc, -0.42)}" stroke-width=".8" stroke-opacity=".6"/>`;
    s += `<path d="M${f(x - r * 0.55)},${f(y + r * 0.2)}a${f(r * 0.55)},${f(r * 0.5)} 0 1 1 ${f(r * 0.7)},${f(r * 0.35)}" stroke="${shade(hc, 0.5)}" stroke-width="${f(Math.max(0.8, r * 0.16))}" fill="none" opacity=".55" stroke-linecap="round"/>`;
  }
  return s;
}

const sheen = (d, op = 0.28, w = 5) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;

/** A plait: overlapping, alternating lobes from (x0,y0) to (x1,y1). */
function braid(x0, y0, x1, y1, n, w, hc, u, bend = 0) {
  const hd = shade(hc, -0.45), hl = shade(hc, 0.4);
  let s = '';
  const step = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const x = x0 + (x1 - x0) * k + Math.sin(k * Math.PI) * bend, y = y0 + (y1 - y0) * k;
    const ww = w * (1 - k * 0.4), h = step * 1.9;
    const sd = i % 2 ? 1 : -1;
    const d = `M${f(x - sd * ww * 0.55)},${f(y - h * 0.5)}Q${f(x + sd * ww * 0.7)},${f(y - h * 0.3)},${f(x + sd * ww * 0.5)},${f(y + h * 0.45)}Q${f(x)},${f(y + h * 0.2)},${f(x - sd * ww * 0.55)},${f(y - h * 0.5)}Z`;
    s += `<path d="${d}" fill="url(#${u}hairG)" stroke="${hd}" stroke-width=".9"/>`;
    s += `<path d="M${f(x - sd * ww * 0.35)},${f(y - h * 0.36)}Q${f(x + sd * ww * 0.45)},${f(y - h * 0.18)},${f(x + sd * ww * 0.36)},${f(y + h * 0.3)}M${f(x - sd * ww * 0.2)},${f(y - h * 0.25)}Q${f(x + sd * ww * 0.3)},${f(y - h * 0.05)},${f(x + sd * ww * 0.22)},${f(y + h * 0.25)}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".6"/>`;
  }
  return s;
}

export function buildHair(t, g, col, u) {
  const R = rng(t.seed * 31 + 11);
  const hc = col.hair, hl = shade(hc, 0.34), hd = shade(hc, -0.45);
  const G = `url(#${u}hairG)`;
  let back = '', front = '';
  const tw = g.tw;
  switch (t.hair) {
    case 'bald':
      front += `<ellipse cx="${HX - 14}" cy="95" rx="20" ry="9" fill="#fff" opacity=".26" transform="rotate(-12 ${HX - 14} 95)"/>`;
      front += `<ellipse cx="${HX - 8}" cy="92" rx="7" ry="3" fill="#fff" opacity=".35"/>`;
      if (t.stubbleHead) front += `<path d="${capPath(g, 0, 98, 146, 1)}" fill="url(#${u}stubbleP)" opacity=".55"/>`;
      break;
    case 'balding': {
      for (const s of [-1, 1]) {
        const d = `M${HX + s * (tw + 4)},154C${HX + s * (tw + 7)},132,${HX + s * (tw + 4)},112,${HX + s * (tw - 8)},100C${HX + s * (tw - 4)},114,${HX + s * (tw - 5)},132,${HX + s * (tw - 4)},154Z`;
        front += `<path d="${d}" fill="${G}"/>`;
        front += flow(R, 16, [HX + s * (tw + 3), 150], [HX + s * (tw - 4), 150], [HX + s * (tw + 6), 130], [HX + s * (tw - 2), 128], [HX + s * (tw + 2), 112], [HX + s * (tw - 6), 112], [HX + s * (tw - 8), 102], [HX + s * (tw - 9), 104], hl, 0.55, 0.8);
      }
      front += `<path d="M${HX - 22},86q22,-8,44,2" stroke="${hl}" stroke-width=".8" fill="none" opacity=".5"/><path d="M${HX - 18},90q18,-6,36,1" stroke="${hl}" stroke-width=".7" fill="none" opacity=".45"/>`;
      front += `<ellipse cx="${HX - 10}" cy="94" rx="22" ry="9" fill="#fff" opacity=".22"/>`;
      break;
    }
    case 'short':
    case 'curlyShort': {
      if (t.hair === 'curlyShort') {
        front += `<path d="${capPath(g, 7, 103, 142, 5)}" fill="${hd}"/>`;
        front += curls(R, HX, 84, tw + 2, 18, 44, 5, 8, hc, u);
        front += curls(R, HX, 100, tw - 6, 4, 12, 4.5, 6.5, hc, u);
        for (const sd of [-1, 1]) front += curls(R, HX + sd * (tw + 2), 124, 6, 18, 8, 4, 6, hc, u);
        break;
      }
      front += `<path d="${capPath(g, 6, 102, 148, 4)}" fill="${G}"/>`;
      front += combStrands(R, g, 40, hd, 0.5, 74, 104, 1, 1, -6);
      front += combStrands(R, g, 30, hl, 0.45, 72, 104, 0.95, 0.8, -6);
      front += `<path d="M${HX - 20},103Q${HX - 22},86,${HX - 14},70" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".7"/>`;
      front += sheen(`M${HX - 36},90Q${HX - 18},70,${HX + 12},72`, 0.2);
      break;
    }
    case 'slick': {
      front += `<path d="${capPath(g, 8, 98, 146, 3, 5)}" fill="${G}"/>`;
      front += combStrands(R, g, 44, hd, 0.5, 60, 100, 1.02, 1, 10);
      front += combStrands(R, g, 30, hl, 0.42, 58, 100, 0.96, 0.8, 10);
      if (t.greyTemples) for (const s of [-1, 1]) front += flow(R, 9, [HX + s * (tw + 1), 146], [HX + s * (tw - 4), 146], [HX + s * (tw + 2), 128], [HX + s * (tw - 4), 128], [HX + s * (tw - 2), 112], [HX + s * (tw - 8), 114], [HX + s * (tw - 10), 100], [HX + s * (tw - 14), 104], '#e4e0da', 0.8, 1.1);
      front += sheen(`M${HX - 26},84C${HX - 14},74,${HX + 6},70,${HX + 26},72`, 0.22, 3);
      break;
    }
    case 'undercut': {
      // shaved sides, long spiky top swept to one side, dyed tips
      front += `<path d="${capPath(g, 0, 108, 148, 1.5)}" fill="${hd}" opacity=".9"/>`;
      front += `<path d="${capPath(g, 0, 108, 148, 1.5)}" fill="url(#${u}stubbleP)" opacity=".8"/>`;
      const top = `M${HX - tw + 6},106C${HX - tw},76,${HX - 30},52,${HX + 2},50C${HX + 30},46,${HX + tw + 18},58,${HX + tw + 22},78L${HX + tw + 8},84C${HX + tw + 10},92,${HX + tw - 2},98,${HX + tw - 8},104C${HX + 20},94,${HX - 20},110,${HX - tw + 6},106Z`;
      front += `<path d="${top}" fill="${G}"/>`;
      // spikes
      let sp = '';
      for (let i = 0; i < 9; i++) {
        const x = HX - 34 + i * 10, y = 56 + Math.abs(i - 4) * 2;
        sp += `M${x - 6},${y + 14}L${x + 10 + i},${y - 10 - (i % 3) * 3}L${x + 8},${y + 12}Z`;
      }
      front += `<path d="${sp}" fill="${G}"/>`;
      if (col.tips) front += `<path d="${sp}" fill="url(#${u}tipsG)"/>`;
      front += flow(R, 26, [HX - tw + 8, 104], [HX + tw - 10, 100], [HX - 30, 80], [HX + 30, 76], [HX - 10, 60], [HX + 40, 58], [HX + 14, 46], [HX + tw + 18, 70], hl, 0.45, 0.9);
      front += flow(R, 20, [HX - tw + 10, 106], [HX + tw - 12, 102], [HX - 26, 84], [HX + 26, 80], [HX - 8, 64], [HX + 36, 60], [HX + 10, 52], [HX + tw + 12, 74], hd, 0.5, 0.9);
      front += sheen(`M${HX - 28},76C${HX - 14},60,${HX + 10},56,${HX + 30},60`, 0.35);
      break;
    }
    case 'sideBob':
    case 'bob':
    case 'bobBangs': {
      // straight bob (sleek or with blunt bangs)
      const bottom = t.hair === 'sideBob' ? 226 : 214;
      const sp = 66;
      let d = `M${HX - tw - 6},96C${HX - tw - 18},140,${HX - sp - 2},${bottom - 50},${HX - sp},${bottom - 6}`;
      d += `C${HX - sp + 14},${bottom + 4},${HX - 40},${bottom + 2},${HX - 30},${bottom - 6}`;
      d += `L${HX + 30},${bottom - 6}C${HX + 40},${bottom + 2},${HX + sp - 14},${bottom + 4},${HX + sp},${bottom - 6}`;
      d += `C${HX + sp + 2},${bottom - 50},${HX + tw + 18},140,${HX + tw + 6},96Z`;
      back += `<path d="${d}" fill="${G}"/><path d="${d}" fill="url(#${u}hairShade)"/>`;
      front += `<path d="${capPath(g, 9, 102, 132, 7)}" fill="${G}"/>`;
      if (t.hair === 'bobBangs') {
        const bang = `M${HX - tw - 6},104C${HX - 30},80,${HX + 30},80,${HX + tw + 6},104L${HX + tw + 2},126C${HX + 30},118,${HX + 10},124,${HX},120C${HX - 14},124,${HX - 30},118,${HX - tw - 2},126Z`;
        front += `<path d="${bang}" fill="${G}"/>`;
        let b = '';
        for (let i = 0; i < 30; i++) { const x = HX - tw + (i / 29) * tw * 2; b += `M${f(x)},${f(92 + R() * 4)}L${f(x + (R() - 0.5) * 3)},${f(119 + R() * 5)}`; }
        front += `<path d="${b}" stroke="${hd}" stroke-width="1" opacity=".5"/><path d="${b}" stroke="${hl}" stroke-width=".7" opacity=".35" transform="translate(1.5 -1)"/>`;
        front += sheen(`M${HX - 30},100Q${HX - 6},92,${HX + 22},98`, 0.14, 3);
      } else {
        // deep side part sweeping across the forehead
        const px = HX - 22;
        const sweep = `M${px},74C${HX + 20},72,${HX + tw + 12},96,${HX + tw + 10},140C${HX + tw + 12},176,${HX + tw + 4},${bottom - 20},${HX + tw - 2},${bottom - 6}C${HX + tw - 6},180,${HX + tw - 2},140,${HX + tw - 12},120C${HX + 20},104,${HX - 10},112,${HX - tw + 2},124C${HX - tw + 2},100,${px - 10},84,${px},74Z`;
        front += `<path d="${sweep}" fill="${G}"/>`;
        front += `<path d="M${px},74C${HX - 40},82,${HX - tw - 8},106,${HX - tw - 9},146C${HX - tw - 10},180,${HX - tw - 6},${bottom - 20},${HX - tw + 2},${bottom - 6}C${HX - tw + 6},180,${HX - tw + 2},140,${HX - tw + 8},118C${HX - 40},98,${px - 4},92,${px},74Z" fill="${G}"/>`;
        front += flow(R, 26, [px + 2, 76], [px + 6, 80], [HX + 20, 76], [HX + 30, 96], [HX + tw + 10, 110], [HX + tw, 140], [HX + tw + 6, bottom - 12], [HX + tw - 4, bottom - 20], hd, 0.45, 0.9);
        front += flow(R, 18, [px + 2, 76], [px + 6, 82], [HX + 14, 78], [HX + 24, 98], [HX + tw + 6, 112], [HX + tw - 4, 140], [HX + tw + 2, bottom - 16], [HX + tw - 6, bottom - 26], hl, 0.4, 0.8);
        front += flow(R, 14, [px - 2, 76], [px - 4, 82], [HX - 40, 84], [HX - 36, 96], [HX - tw - 8, 120], [HX - tw - 2, 130], [HX - tw - 4, bottom - 12], [HX - tw + 2, bottom - 18], hd, 0.45, 0.9);
        front += sheen(`M${HX - 10},80C${HX + 14},78,${HX + 34},92,${HX + 42},110`, 0.38, 4.5);
      }
      back += flow(R, 30, [HX - tw - 6, 100], [HX - tw - 2, 110], [HX - sp - 4, 140], [HX - sp + 8, 150], [HX - sp, bottom - 40], [HX - sp + 14, bottom - 40], [HX - sp + 4, bottom - 6], [HX - 34, bottom - 4], hl, 0.3, 1);
      back += flow(R, 30, [HX + tw + 6, 100], [HX + tw + 2, 110], [HX + sp + 4, 140], [HX + sp - 8, 150], [HX + sp, bottom - 40], [HX + sp - 14, bottom - 40], [HX + sp - 4, bottom - 6], [HX + 34, bottom - 4], hd, 0.35, 1);
      if (t.splitHair) {
        // Madame Noir: right half white
        front += `<path d="${capPath(g, 9, 102, 132, 7)}" fill="url(#${u}splitG)"/>`;
      }
      break;
    }
    case 'long':
    case 'longWavy':
    case 'sleekLong': {
      const wavy = t.hair === 'longWavy';
      const bottom = t.hair === 'sleekLong' ? 330 : 350;
      const spread = wavy ? 92 : 74;
      // organic outline: dome over the crown, fuller at the shoulders, a
      // ragged edge of individual locks at the ends
      let d = `M${HX - tw - 4},120C${HX - tw - 8},70,${HX - 30},50,${HX},50C${HX + 30},50,${HX + tw + 8},70,${HX + tw + 4},120`;
      d += `C${HX + tw + 18},170,${HX + spread + 8},${bottom - 120},${HX + spread},${bottom - 30}`;
      const locks = 9;
      for (let i = 0; i <= locks; i++) {
        const k = i / locks;
        const x = HX + spread - k * spread * 2;
        const y = bottom - 30 + Math.sin(k * Math.PI) * 34 + (i % 2 ? -8 : 6) * (wavy ? 1.6 : 0.8);
        const cx = x + spread / locks;
        d += `Q${f(cx)},${f(y + (wavy ? 16 : 10))},${f(x)},${f(y)}`;
      }
      d += `C${HX - spread - 8},${bottom - 120},${HX - tw - 18},170,${HX - tw - 4},120Z`;
      back += `<path d="${d}" fill="${G}"/><path d="${d}" fill="url(#${u}hairShade)"/>`;
      if (wavy) {
        for (const s of [-1, 1]) back += curls(R, HX + s * (spread - 18), bottom - 40, 16, 30, 10, 9, 13, hc, u);
      }
      let s = '';
      for (let i = 0; i < 60; i++) {
        const side = i % 2 ? 1 : -1;
        const x0 = HX + side * (tw * 0.6 + R() * 20);
        const x1 = HX + side * (spread * (0.45 + R() * 0.55));
        const w = wavy ? 10 : 2;
        s += `M${f(x0)},${f(110 + R() * 20)}C${f(x0 + side * 24)},150,${f(x1 - side * w)},${f(bottom - 80)},${f(x1 + side * w * 0.5)},${f(bottom - 6 - R() * 22)}`;
      }
      back += `<path d="${s}" stroke="${hl}" stroke-width="1.1" fill="none" opacity=".35"/>`;
      back += `<path d="${s}" stroke="${hd}" stroke-width=".8" fill="none" opacity=".45" transform="translate(3 2)"/>`;
      front += `<path d="${capPath(g, 10, 102, 132, 7)}" fill="${G}"/>`;
      const px = t.hair === 'sleekLong' ? HX : HX - 12;
      const lockB = wavy ? 290 : 300;
      front += `<path d="M${px},76C${HX - 40},84,${HX - tw - 9},110,${HX - tw - 11},150C${HX - tw - 14},210,${HX - tw - 8},250,${HX - tw + 2},${lockB}C${HX - tw + 8},240,${HX - tw + 2},160,${HX - tw + 10},124C${HX - 34},102,${px - 4},96,${px},76Z" fill="${G}"/>`;
      front += `<path d="M${px},76C${HX + 34},78,${HX + tw + 11},104,${HX + tw + 11},146C${HX + tw + 14},210,${HX + tw + 6},250,${HX + tw - 4},${lockB + 6}C${HX + tw - 6},240,${HX + tw},160,${HX + tw - 12},120C${HX + 16},98,${px + 10},96,${px},76Z" fill="${G}"/>`;
      for (const sd of [-1, 1]) {
        const wv = wavy ? 9 : 2;
        front += flow(R, 18, [px + sd * 3, 78], [px + sd * 8, 84], [HX + sd * (tw - 4), 96], [HX + sd * (tw + 4), 110], [HX + sd * (tw + 10 + wv), 180], [HX + sd * (tw + 4 - wv), 190], [HX + sd * (tw + 2), lockB - 20], [HX + sd * (tw - 6), lockB - 40], hd, 0.45, 0.9);
        front += flow(R, 14, [px + sd * 2, 78], [px + sd * 6, 84], [HX + sd * (tw - 8), 94], [HX + sd * (tw), 108], [HX + sd * (tw + 6 - wv), 170], [HX + sd * (tw - wv), 186], [HX + sd * (tw + 3), lockB - 28], [HX + sd * (tw - 4), lockB - 48], hl, 0.45, 0.8);
      }
      front += sheen(`M${HX - 36},96C${HX - 24},80,${HX - 4},76,${HX + 16},78`, 0.38);
      front += sheen(`M${HX + tw + 4},130C${HX + tw + 8},160,${HX + tw + 8},190,${HX + tw + 4},220`, 0.2, 4);
      if (col.streak) front += `<path d="M${px - 3},78C${HX - 32},88,${HX - tw - 6},112,${HX - tw - 7},150C${HX - tw - 9},200,${HX - tw - 5},240,${HX - tw + 1},${lockB - 14}" stroke="${col.streak}" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>`;
      break;
    }
    case 'beanieLong': {
      // shoulder-length hair escaping under a beanie
      for (const s of [-1, 1]) {
        const d = `M${HX + s * (tw + 2)},100C${HX + s * (tw + 14)},140,${HX + s * (tw + 18)},200,${HX + s * (tw + 12)},248C${HX + s * (tw + 2)},252,${HX + s * (tw - 4)},236,${HX + s * (tw - 2)},210C${HX + s * (tw - 2)},170,${HX + s * (tw - 4)},130,${HX + s * (tw - 8)},104Z`;
        back += `<path d="${d}" fill="${G}"/>`;
        back += flow(R, 18, [HX + s * (tw + 2), 104], [HX + s * (tw - 6), 106], [HX + s * (tw + 14), 150], [HX + s * (tw + 2), 150], [HX + s * (tw + 16), 210], [HX + s * (tw - 2), 200], [HX + s * (tw + 10), 246], [HX + s * (tw - 2), 236], hl, 0.4, 0.9);
        front += `<path d="M${HX + s * (tw + 4)},104C${HX + s * (tw + 8)},130,${HX + s * (tw + 8)},150,${HX + s * (tw + 4)},166C${HX + s * (tw - 2)},150,${HX + s * (tw - 4)},126,${HX + s * (tw - 6)},106Z" fill="${G}"/>`;
      }
      front += `<path d="M${HX - tw + 2},108C${HX - 30},100,${HX - 10},112,${HX + 4},110C${HX + 20},104,${HX + 36},106,${HX + tw - 2},110L${HX + tw},100L${HX - tw},100Z" fill="${G}"/>`;
      front += flow(R, 24, [HX - tw + 2, 100], [HX + tw - 2, 100], [HX - 30, 104], [HX + 30, 104], [HX - 26, 108], [HX + 26, 108], [HX - tw + 6, 110], [HX + tw - 6, 112], hd, 0.5, 0.8);
      break;
    }
    case 'bunUnderHat': {
      // soft grey waves visible under a sun hat, low bun at the nape
      back += `<ellipse cx="${HX + 30}" cy="182" rx="22" ry="18" fill="${G}"/>`;
      back += `<path d="M${HX + 14},172q16,-10,34,2M${HX + 12},182q18,-8,36,2M${HX + 16},192q14,-6,28,0" stroke="${hl}" stroke-width="1.2" fill="none" opacity=".6"/>`;
      for (const s of [-1, 1]) {
        const d = `M${HX + s * 6},96C${HX + s * 30},96,${HX + s * (tw + 8)},110,${HX + s * (tw + 8)},140C${HX + s * (tw + 10)},156,${HX + s * (tw + 4)},166,${HX + s * (tw - 2)},170C${HX + s * (tw - 4)},150,${HX + s * (tw - 4)},128,${HX + s * (tw - 12)},116C${HX + s * 30},106,${HX + s * 16},108,${HX + s * 6},104Z`;
        front += `<path d="${d}" fill="${G}"/>`;
        front += flow(R, 16, [HX + s * 8, 98], [HX + s * 10, 104], [HX + s * 34, 96], [HX + s * 30, 110], [HX + s * (tw + 10), 120], [HX + s * (tw - 2), 128], [HX + s * (tw + 4), 164], [HX + s * (tw - 3), 158], hl, 0.55, 0.9);
        front += `<path d="M${HX + s * 16},104q${s * 10},-6,${s * 22},2q${s * 8},6,${s * 14},20" stroke="${hd}" stroke-width="1.2" fill="none" opacity=".45"/>`;
      }
      break;
    }
    case 'victoryRolls': {
      // two glossy rolls on the crown, curled ends at the nape
      back += `<path d="M${HX - tw - 8},110C${HX - tw - 20},160,${HX - tw - 14},210,${HX - 40},226L${HX + 40},226C${HX + tw + 14},210,${HX + tw + 20},160,${HX + tw + 8},110Z" fill="${G}"/>`;
      back += curls(R, HX, 214, tw + 6, 14, 14, 9, 13, hc, u);
      front += `<path d="${capPath(g, 8, 100, 138, 6)}" fill="${G}"/>`;
      for (const s of [-1, 1]) {
        const cx = HX + s * 22, cy = 74;
        front += `<g transform="rotate(${s * -18} ${cx} ${cy})"><ellipse cx="${cx}" cy="${cy}" rx="22" ry="17" fill="${G}" stroke="${hd}" stroke-width="1"/>` +
          `<ellipse cx="${cx + s * 4}" cy="${cy + 3}" rx="9" ry="7" fill="${hd}"/>` +
          `<path d="M${cx - 18},${cy - 2}C${cx - 16},${cy - 16},${cx + 14},${cy - 18},${cx + 19},${cy - 2}" stroke="${hl}" stroke-width="2.4" fill="none" opacity=".55"/>` +
          `<path d="M${cx - 14},${cy + 6}C${cx - 10},${cy - 10},${cx + 10},${cy - 12},${cx + 14},${cy + 4}M${cx - 10},${cy + 10}C${cx - 6},${cy - 4},${cx + 6},${cy - 6},${cx + 10},${cy + 8}" stroke="${hd}" stroke-width="1" fill="none" opacity=".6"/></g>`;
      }
      front += combStrands(R, g, 24, hl, 0.35, 90, 102, 1, 0.8);
      break;
    }
    case 'updo':
    case 'grandUpdo': {
      const grand = t.hair === 'grandUpdo';
      back += `<ellipse cx="${HX}" cy="${grand ? 62 : 58}" rx="${grand ? 46 : 28}" ry="${grand ? 30 : 24}" fill="${G}"/>`;
      if (grand) {
        back += `<path d="M${HX - 40},70c10,-30,70,-34,82,-4M${HX - 36},78c14,-22,60,-24,72,-2M${HX - 30},58c14,-18,48,-18,60,0" stroke="${hl}" stroke-width="1.6" fill="none" opacity=".55"/>`;
        back += curls(R, HX, 40, 26, 8, 9, 5, 7, hc, u);
      }
      else back += `<path d="M${HX - 24},56c10,-18,40,-18,48,2M${HX - 22},66c12,-12,36,-12,44,0M${HX - 16},46c8,-8,24,-8,32,0" stroke="${hl}" stroke-width="1.5" fill="none" opacity=".5"/>`;
      front += `<path d="${capPath(g, 6, 102, 146, 4)}" fill="${G}"/>`;
      // swept-up strands
      front += flow(R, 30, [HX - tw + 2, 140], [HX - 8, 104], [HX - tw - 6, 108], [HX - 20, 90], [HX - 34, 74], [HX - 10, 72], [HX - 10, 58], [HX, 60], hl, 0.45, 0.9);
      front += flow(R, 30, [HX + tw - 2, 140], [HX + 8, 104], [HX + tw + 6, 108], [HX + 20, 90], [HX + 34, 74], [HX + 10, 72], [HX + 10, 58], [HX, 60], hd, 0.45, 0.9);
      // face-framing tendrils
      for (const s of [-1, 1]) front += `<path d="M${HX + s * (tw - 2)},118c${s * 8},14,${s * -2},26,${s * 6},40c${s * 4},8,${s * -2},14,${s * 2},20" stroke="${G}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
      front += sheen(`M${HX - 34},96Q${HX - 18},76,${HX + 6},74`, 0.32);
      break;
    }
    case 'sideBraid': {
      // hair pulled tightly back and gathered into one long plait over the shoulder
      front += `<path d="${capPath(g, 5, 100, 140, 3)}" fill="${G}"/>`;
      front += combStrands(R, g, 40, hd, 0.5, 70, 102, 1, 0.9, 26);
      front += combStrands(R, g, 30, hl, 0.5, 68, 102, 0.96, 0.8, 26);
      front += `<path d="M${HX + tw - 6},100C${HX + tw + 10},118,${HX + tw + 16},160,${HX + tw + 12},196L${HX + tw - 2},198C${HX + tw},164,${HX + tw - 2},132,${HX + tw - 12},112Z" fill="${G}"/>`;
      front += flow(R, 10, [HX + tw - 6, 104], [HX + tw - 10, 112], [HX + tw + 8, 124], [HX + tw, 130], [HX + tw + 12, 166], [HX + tw + 2, 166], [HX + tw + 10, 194], [HX + tw, 196], hl, 0.5, 0.8);
      front += braid(HX + tw + 6, 196, HX + tw - 10, 346, 10, 24, hc, u, 6);
      front += `<rect x="${HX + tw - 22}" y="344" width="22" height="8" rx="3" fill="url(#${u}silver)" stroke="#555" stroke-width=".6"/>`;
      front += `<path d="M${HX + tw - 18},352l-6,20M${HX + tw - 12},353l-1,22M${HX + tw - 6},352l5,20" stroke="${G}" stroke-width="3" stroke-linecap="round"/>`;
      front += sheen(`M${HX - 34},96Q${HX - 10},74,${HX + 20},78`, 0.3);
      break;
    }
    default:
  }
  return { back, front };
}

// ---- hats and headwear -----------------------------------------------------------------

export function buildHat(t, g, col, u) {
  const tw = g.tw;
  const url = (n) => `url(#${u}${n})`;
  const R = rng(t.seed * 3 + 1);
  const hat = col.hat, hd = shade(hat, -0.35), hl = shade(hat, 0.3);
  let back = '', front = '';
  switch (t.hat) {
    case 'sunhat': {
      // wide straw brim with woven texture, ribbon band and flowers
      back += `<ellipse cx="${HX}" cy="96" rx="${tw + 64}" ry="26" fill="${hd}"/>`;
      front += `<path d="M${HX - tw - 64},98C${HX - tw - 70},84,${HX - 40},76,${HX},76C${HX + 40},76,${HX + tw + 70},84,${HX + tw + 64},98C${HX + tw + 50},112,${HX + 30},106,${HX},104C${HX - 30},106,${HX - tw - 50},112,${HX - tw - 64},98Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1.2"/>`;
      let weave = '';
      for (let i = 0; i < 9; i++) weave += `M${HX - tw - 60 + i * 4},${97 - i * 0.3}C${HX - 40},${86 - i * 0.8},${HX + 40},${86 - i * 0.8},${HX + tw + 60 - i * 4},${97 - i * 0.3}`;
      front += `<path d="${weave}" stroke="${hd}" stroke-width=".8" fill="none" opacity=".35" stroke-dasharray="3 2"/>`;
      front += `<path d="M${HX - 40},84C${HX - 42},50,${HX - 24},42,${HX},42C${HX + 24},42,${HX + 42},50,${HX + 40},84Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1.2"/>`;
      let cw = '';
      for (let i = 0; i < 10; i++) cw += `M${HX - 38 + i * 0.5},${82 - i * 4}Q${HX},${78 - i * 4.4},${HX + 38 - i * 0.5},${82 - i * 4}`;
      front += `<path d="${cw}" stroke="${hd}" stroke-width=".8" fill="none" opacity=".35" stroke-dasharray="3 2"/>`;
      front += `<path d="M${HX - 40},76C${HX - 20},80,${HX + 20},80,${HX + 40},76L${HX + 40},86C${HX + 20},90,${HX - 20},90,${HX - 40},86Z" fill="${col.hatBand}"/>`;
      front += `<path d="M${HX + 36},84l16,20l-6,2l-8,-14ZM${HX + 38},84l6,24l-6,0l-2,-18Z" fill="${shade(col.hatBand, -0.15)}"/>`;
      // flowers on the band
      const flower = (x, y, r, c) => {
        let p = '';
        for (let i = 0; i < 5; i++) p += `<ellipse cx="0" cy="${-r * 0.62}" rx="${r * 0.45}" ry="${r * 0.62}" transform="rotate(${i * 72})" fill="${c}" stroke="${shade(c, -0.3)}" stroke-width=".6"/>`;
        return `<g transform="translate(${x} ${y}) rotate(${Math.round(R() * 60)})">${p}<circle r="${r * 0.3}" fill="#ffd34a" stroke="#c9952a" stroke-width=".6"/><circle r="${r * 0.12}" cx="-${r * 0.08}" cy="-${r * 0.08}" fill="#fff6c0"/></g>`;
      };
      front += `<path d="M${HX - 34},84q-12,-2,-18,6q10,2,18,-6ZM${HX - 20},88q-4,10,4,14q2,-8,-4,-14Z" fill="#4f8a3a"/>`;
      front += flower(HX - 30, 80, 10, '#f4a7c0') + flower(HX - 14, 84, 8, '#ffffff') + flower(HX - 44, 88, 7, '#b79cf0');
      break;
    }
    case 'cap': {
      front += `<path d="M${HX - tw - 4},112C${HX - tw - 8},66,${HX - 26},56,${HX},56C${HX + 26},56,${HX + tw + 8},66,${HX + tw + 4},112C${HX + 20},104,${HX - 20},104,${HX - tw - 4},112Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1.2"/>`;
      front += `<path d="M${HX},56V108M${HX - 28},62Q${HX - 34},84,${HX - 36},108M${HX + 28},62Q${HX + 34},84,${HX + 36},108" stroke="${hd}" stroke-width="1" fill="none" opacity=".5" stroke-dasharray="2 1.6"/>`;
      front += `<circle cx="${HX}" cy="57" r="3.4" fill="${hat}" stroke="${hd}" stroke-width="1"/>`;
      // brim (front, curved)
      front += `<path d="M${HX - tw - 6},108C${HX - 30},100,${HX + 30},100,${HX + tw + 6},108C${HX + tw + 10},116,${HX + 34},124,${HX},124C${HX - 34},124,${HX - tw - 10},116,${HX - tw - 6},108Z" fill="${hd}"/>`;
      front += `<path d="M${HX - tw - 2},110C${HX - 30},104,${HX + 30},104,${HX + tw + 2},110" stroke="${hl}" stroke-width="1.6" fill="none" opacity=".5"/>`;
      if (col.logo) front += `<g transform="translate(${HX} 84)"><circle r="10" fill="#fff" opacity=".9"/><path d="M-5,4c0,-6,4,-10,8,-11c0,6,-3,10,-8,11ZM-1,0c-3,-4,-6,-4,-8,-3c2,3,5,4,8,3Z" fill="${col.logo}"/></g>`;
      break;
    }
    case 'beret': {
      front += `<path d="M${HX - tw - 14},96C${HX - tw - 20},70,${HX - 10},48,${HX + 24},52C${HX + tw + 30},56,${HX + tw + 24},86,${HX + tw - 2},100C${HX + 20},92,${HX - 20},92,${HX - tw - 14},96Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1.2"/>`;
      front += `<path d="M${HX - tw - 8},96C${HX - 20},90,${HX + 20},90,${HX + tw},100L${HX + tw - 2},105C${HX + 20},97,${HX - 20},96,${HX - tw - 8},102Z" fill="${hd}"/>`;
      front += `<path d="M${HX + 22},52l2,-8" stroke="${hd}" stroke-width="3" stroke-linecap="round"/>`;
      front += sheen(`M${HX - 30},70Q${HX - 4},54,${HX + 30},58`, 0.2, 4);
      if (col.pin) front += `<g transform="translate(${HX + 34} 80)"><circle r="5" fill="${col.pin}" stroke="#fff" stroke-width="1.2"/><circle r="2" fill="#fff"/></g>`;
      break;
    }
    case 'beanie': {
      front += `<path d="M${HX - tw - 6},104C${HX - tw - 10},58,${HX - 24},42,${HX},42C${HX + 24},42,${HX + tw + 10},58,${HX + tw + 6},104Z" fill="${url('hatG')}"/>`;
      let rib = '';
      for (let i = -9; i <= 9; i++) rib += `M${HX + i * 5.8},${104}Q${HX + i * 4.2},70,${HX + i * 2},46`;
      front += `<path d="${rib}" stroke="${hd}" stroke-width="1.4" fill="none" opacity=".4"/>`;
      front += `<path d="${rib}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".3" transform="translate(1.6 0)"/>`;
      front += `<path d="M${HX - tw - 8},94C${HX - 30},88,${HX + 30},88,${HX + tw + 8},94L${HX + tw + 8},110C${HX + 30},104,${HX - 30},104,${HX - tw - 8},110Z" fill="${shade(hat, -0.1)}" stroke="${hd}" stroke-width="1"/>`;
      let cuff = '';
      for (let i = -14; i <= 14; i++) cuff += `M${HX + i * 4},${92 + Math.abs(i) * 0.06}v15`;
      front += `<path d="${cuff}" stroke="${hd}" stroke-width="1.2" opacity=".45"/>`;
      if (t.beanieTag) front += `<rect x="${HX + 22}" y="96" width="14" height="8" rx="1" fill="${t.beanieTag}"/>`;
      break;
    }
    case 'fedora': {
      front += `<path d="M${HX - tw - 36},100C${HX - tw - 30},90,${HX - 40},86,${HX},86C${HX + 40},86,${HX + tw + 30},88,${HX + tw + 40},94C${HX + tw + 30},106,${HX + 30},104,${HX},102C${HX - 30},104,${HX - tw - 30},110,${HX - tw - 36},100Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1"/>`;
      front += `<path d="M${HX - 40},92C${HX - 44},60,${HX - 30},40,${HX - 6},40C${HX + 4},46,${HX + 4},46,${HX + 10},40C${HX + 30},40,${HX + 44},58,${HX + 40},92Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1"/>`;
      front += `<path d="M${HX - 12},44Q${HX + 2},58,${HX + 14},44" stroke="${hd}" stroke-width="2" fill="none" opacity=".6"/>`;
      front += `<path d="M${HX - 41},80C${HX - 20},84,${HX + 20},84,${HX + 41},80L${HX + 40},92C${HX + 20},96,${HX - 20},96,${HX - 40},92Z" fill="${col.hatBand}"/>`;
      front += `<path d="M${HX + 26},84l10,-6l2,10Z" fill="${shade(col.hatBand, 0.2)}"/>`;
      front += sheen(`M${HX - 34},70Q${HX - 28},48,${HX - 10},44`, 0.18, 4);
      break;
    }
    case 'tophat': {
      front += `<path d="M${HX - tw - 26},92C${HX - tw - 30},82,${HX - 40},84,${HX},84C${HX + 40},84,${HX + tw + 30},82,${HX + tw + 26},92C${HX + tw + 14},102,${HX + 30},98,${HX},98C${HX - 30},98,${HX - tw - 14},102,${HX - tw - 26},92Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1"/>`;
      front += `<path d="M${HX - 38},88L${HX - 42},2C${HX - 20},-6,${HX + 20},-6,${HX + 42},2L${HX + 38},88Z" fill="${url('hatG')}" stroke="${hd}" stroke-width="1"/>`;
      front += `<ellipse cx="${HX}" cy="2" rx="42" ry="7" fill="${hd}"/>`;
      front += `<path d="M${HX - 39},66L${HX + 39},66L${HX + 38},86L${HX - 38},86Z" fill="${col.hatBand}"/>`;
      front += `<path d="M${HX - 30},10L${HX - 30},84" stroke="#fff" stroke-width="5" opacity=".12"/>`;
      // a playing-disc tucked in the band
      front += `<g transform="translate(${HX + 26} 64)"><ellipse rx="9" ry="9" fill="#111"/><ellipse rx="9" ry="9" fill="#f6f2ea" transform="translate(0 -3)" stroke="#999" stroke-width=".6"/><ellipse rx="5" ry="5" cx="0" cy="-3" fill="none" stroke="#ccc" stroke-width=".8"/></g>`;
      break;
    }
    case 'tiara': {
      let d = `M${HX - 40},94`;
      for (let i = 0; i <= 8; i++) {
        const x = HX - 40 + i * 10;
        const h = 10 + (4 - Math.abs(i - 4)) * 5;
        d += `L${x - 5},${94 - h * 0.35}L${x},${94 - h}L${x + 5},${94 - h * 0.35}`;
      }
      d += `L${HX + 40},94Z`;
      front += `<path d="${d}" fill="${url('silver')}" stroke="#8a8a96" stroke-width=".8"/>`;
      for (let i = 0; i <= 8; i++) {
        const x = HX - 40 + i * 10, h = 10 + (4 - Math.abs(i - 4)) * 5;
        front += `<circle cx="${x}" cy="${94 - h + 2}" r="${i === 4 ? 4.5 : 2}" fill="${i === 4 ? col.gem : '#e8f6ff'}" stroke="#fff" stroke-width=".6"/>`;
      }
      front += `<path d="M${HX - 42},94Q${HX},88,${HX + 42},94" stroke="${url('silver')}" stroke-width="4" fill="none"/>`;
      front += `<g data-p="spark" transform="translate(${HX} 58) scale(0)"><path d="M0,-10L2,-2L10,0L2,2L0,10L-2,2L-10,0L-2,-2Z" fill="#fff"/></g>`;
      break;
    }
    case 'veil': {
      // small tilted pillbox with net veil and feathers, black & white
      back += `<g transform="rotate(-14 ${HX + 20} 70)"><path d="M${HX + 4},70C${HX + 20},20,${HX + 60},10,${HX + 80},30C${HX + 64},28,${HX + 40},40,${HX + 24},70Z" fill="#f4f2ee" stroke="#555" stroke-width=".8"/>` +
        `<path d="M${HX + 12},68C${HX + 30},30,${HX + 64},22,${HX + 76},32" stroke="#999" stroke-width=".8" fill="none"/></g>`;
      front += `<g transform="rotate(-14 ${HX + 20} 76)"><ellipse cx="${HX + 18}" cy="78" rx="32" ry="9" fill="#0d0d10"/><path d="M${HX - 12},78L${HX - 8},58C${HX + 6},52,${HX + 30},52,${HX + 44},58L${HX + 48},78Z" fill="url(#${u}hatG)"/>` +
        `<path d="M${HX - 10},70H${HX + 46}" stroke="#f4f2ee" stroke-width="3"/></g>`;
      front += `<g transform="translate(${HX + 36} 64)"><circle r="5" fill="#f4f2ee" stroke="#111" stroke-width="1.5"/><circle r="2" fill="#111"/></g>`;
      // net veil over the eyes
      front += `<path data-p="veil" d="M${HX - tw - 4},86C${HX - 20},74,${HX + 30},70,${HX + tw + 6},84L${HX + tw + 2},158C${HX + 20},164,${HX - 20},164,${HX - tw - 4},154Z" fill="url(#${u}net)" opacity=".85"/>`;
      front += `<path d="M${HX - tw - 4},154C${HX - 20},164,${HX + 20},164,${HX + tw + 2},158" stroke="#111" stroke-width=".8" fill="none" opacity=".6"/>`;
      break;
    }
    case 'headset': {
      front += `<path d="M${HX - tw - 8},140C${HX - tw - 14},70,${HX - 30},48,${HX},46C${HX + 30},48,${HX + tw + 14},70,${HX + tw + 8},140" stroke="#1d1f26" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      front += `<path d="M${HX - tw - 8},140C${HX - tw - 14},70,${HX - 30},48,${HX},46C${HX + 30},48,${HX + tw + 14},70,${HX + tw + 8},140" stroke="${col.accent}" stroke-width="2" fill="none" opacity=".7"/>`;
      for (const s of [-1, 1]) {
        front += `<g transform="translate(${HX + s * (tw + 10)} 154)"><rect x="-11" y="-22" width="22" height="42" rx="10" fill="#22252e" stroke="#0c0d10" stroke-width="1"/>` +
          `<rect x="-7" y="-17" width="14" height="32" rx="7" fill="#2f333f"/><path d="M-4,-12v22" stroke="${col.accent}" stroke-width="2.4" stroke-linecap="round" data-p="rgb"/></g>`;
      }
      front += `<path d="M${HX - tw - 12},166C${HX - tw - 6},196,${HX - 40},206,${HX - 22},206" stroke="#1d1f26" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
      front += `<ellipse cx="${HX - 20}" cy="206" rx="5" ry="4" fill="#2f333f" stroke="#0c0d10" stroke-width="1"/>`;
      break;
    }
    case 'bandana': {
      front += `<path d="M${HX - tw - 6},112C${HX - tw - 2},96,${HX - 20},92,${HX},96C${HX + 20},92,${HX + tw + 2},96,${HX + tw + 6},112C${HX + 20},104,${HX - 20},104,${HX - tw - 6},112Z" fill="url(#${u}bandanaP)" stroke="${hd}" stroke-width=".8"/>`;
      front += `<g transform="translate(${HX + 8} 92)"><path d="M0,4C-14,-16,-28,-6,-18,2C-26,8,-14,18,0,4Z" fill="url(#${u}bandanaP)" stroke="${hd}" stroke-width=".8"/><path d="M0,4C14,-16,28,-6,18,2C26,8,14,18,0,4Z" fill="url(#${u}bandanaP)" stroke="${hd}" stroke-width=".8"/><circle r="4" cy="3" fill="${hat}" stroke="${hd}" stroke-width=".8"/></g>`;
      break;
    }
    default:
  }
  return { back, front };
}

// ---- eyewear (moves with the facial features) --------------------------------------------

export function buildEyewear(t, g, col, u) {
  const ey = 150, sp = g.spacing;
  const url = (n) => `url(#${u}${n})`;
  const fr = col.frame;
  switch (t.eyewear) {
    case 'round': {
      let s = '';
      for (const x of [HX - sp, HX + sp]) {
        s += `<circle cx="${x}" cy="${ey + 1}" r="15" fill="${url('lensClear')}" stroke="${fr}" stroke-width="2.2"/>`;
        s += `<path d="M${x - 9},${ey - 8}l6,-3" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>`;
      }
      s += `<path d="M${HX - sp + 15},${ey}Q${HX},${ey - 6},${HX + sp - 15},${ey}" stroke="${fr}" stroke-width="2" fill="none"/>`;
      s += `<path d="M${HX - sp - 15},${ey - 2}L${HX - g.cw},${ey - 4}M${HX + sp + 15},${ey - 2}L${HX + g.cw},${ey - 4}" stroke="${fr}" stroke-width="2"/>`;
      return s;
    }
    case 'cateye':
    case 'rect': {
      const cat = t.eyewear === 'cateye';
      let s = '';
      for (const side of [-1, 1]) {
        const x = HX + side * sp;
        const d = cat
          ? `M${x - side * 15},${ey - 6}Q${x},${ey - 12},${x + side * 19},${ey - 13}Q${x + side * 17},${ey + 10},${x},${ey + 11}Q${x - side * 15},${ey + 10},${x - side * 15},${ey - 6}Z`
          : `M${x - 16},${ey - 9}H${x + 16}V${ey + 9}Q${x},${ey + 12},${x - 16},${ey + 9}Z`;
        s += `<path d="${d}" fill="${url('lensClear')}" stroke="${fr}" stroke-width="2.6" stroke-linejoin="round"/>`;
        s += `<path d="M${x - 8},${ey - 6}l7,-2" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;
      }
      s += `<path d="M${HX - sp + 15},${ey - 4}Q${HX},${ey - 8},${HX + sp - 15},${ey - 4}" stroke="${fr}" stroke-width="2.4" fill="none"/>`;
      s += `<path d="M${HX - sp - 16},${ey - 6}L${HX - g.cw},${ey - 6}M${HX + sp + 16},${ey - 6}L${HX + g.cw},${ey - 6}" stroke="${fr}" stroke-width="2.4"/>`;
      return s;
    }
    case 'halfmoon': {
      // reading glasses low on the nose, with a beaded chain
      let s = '';
      for (const x of [HX - sp + 1, HX + sp - 1]) {
        s += `<path d="M${x - 14},${ey + 6}H${x + 14}Q${x + 13},${ey + 18},${x},${ey + 18}Q${x - 13},${ey + 18},${x - 14},${ey + 6}Z" fill="${url('lensClear')}" stroke="${fr}" stroke-width="2"/>`;
        s += `<path d="M${x - 8},${ey + 9}h6" stroke="#fff" stroke-width="1.6" opacity=".5" stroke-linecap="round"/>`;
      }
      s += `<path d="M${HX - sp + 15},${ey + 7}Q${HX},${ey + 2},${HX + sp - 15},${ey + 7}" stroke="${fr}" stroke-width="1.8" fill="none"/>`;
      s += `<path d="M${HX - sp - 13},${ey + 7}L${HX - g.cw},${ey}M${HX + sp + 13},${ey + 7}L${HX + g.cw},${ey}" stroke="${fr}" stroke-width="1.8"/>`;
      s += `<path d="M${HX - g.cw + 1},${ey + 1}C${HX - g.cw - 6},${ey + 50},${HX - g.cw + 4},${ey + 90},${HX - 30},${ey + 110}M${HX + g.cw - 1},${ey + 1}C${HX + g.cw + 6},${ey + 50},${HX + g.cw - 4},${ey + 90},${HX + 30},${ey + 110}" stroke="${url('gold')}" stroke-width="1.4" fill="none" stroke-dasharray="1.6 1.2"/>`;
      return s;
    }
    case 'monocle': {
      const x = HX + sp, y = ey;
      return `<circle cx="${x}" cy="${y}" r="16" fill="${url('lensClear')}" stroke="${url('gold')}" stroke-width="2.8"/>` +
        `<circle cx="${x}" cy="${y}" r="13.6" fill="none" stroke="#7a5a1c" stroke-width=".7" opacity=".6"/>` +
        `<path d="M${x - 8},${y - 8}a12,12 0 0 1 10,-3" stroke="#fff" stroke-width="2.2" opacity=".6" fill="none" stroke-linecap="round"/>` +
        `<path d="M${x + 14},${y + 8}C${x + 22},${y + 40},${x + 6},${y + 70},${x + 20},${y + 110}" stroke="${url('gold')}" stroke-width="1.3" fill="none"/>`;
    }
    case 'shadesUp': {
      // sunglasses pushed up on the head
      const y = 92;
      let s = '';
      for (const side of [-1, 1]) {
        const x = HX + side * 22;
        s += `<path d="M${x - 17},${y - 6}H${x + 17}Q${x + 16},${y + 8},${x},${y + 9}Q${x - 16},${y + 8},${x - 17},${y - 6}Z" fill="${url('lensDark')}" stroke="${fr}" stroke-width="2"/>`;
        s += `<path d="M${x - 10},${y - 3}l9,0" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/>`;
      }
      s += `<path d="M${HX - 6},${y - 4}Q${HX},${y - 8},${HX + 6},${y - 4}" stroke="${fr}" stroke-width="2.2" fill="none"/>`;
      s += `<path d="M${HX - 39},${y - 4}L${HX - g.tw - 4},${y + 10}M${HX + 39},${y - 4}L${HX + g.tw + 4},${y + 10}" stroke="${fr}" stroke-width="2.2"/>`;
      return s;
    }
    default:
      return '';
  }
}
