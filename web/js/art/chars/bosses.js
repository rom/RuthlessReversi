// Extra layers for the four champions: auras, orbiting discs, sparkles and
// smoke. Animated nodes carry data-p attributes driven by the rig.

import { f, rng, STAR } from './util.js';
import { HX } from './face.js';

/** A Reversi disc seen face-on: white face, dark rim, or the reverse. */
export function discMarkup(u, r = 12) {
  return `<g data-p="odiscW"><circle r="${r}" fill="url(#${u}discW)" stroke="#555" stroke-width=".8"/><circle r="${f(r * 0.6)}" fill="none" stroke="#c8c8c8" stroke-width=".8"/></g>` +
    `<g data-p="odiscB" style="display:none"><circle r="${r}" fill="url(#${u}discB)" stroke="#000" stroke-width=".8"/><circle r="${f(r * 0.6)}" fill="none" stroke="#3a3a3a" stroke-width=".8"/></g>`;
}

export function bossLayers(t, u) {
  const L = { aura: '', back: '', head: '', fx: '' };
  const url = (n) => `url(#${u}${n})`;
  if (!t.boss) return L;
  const R = rng(t.seed + 99);
  const halo = `<ellipse data-p="pulse" cx="${HX}" cy="250" rx="210" ry="240" fill="${url('halo')}"/>`;
  const sparks = (spots) => spots.map(([x, y], i) => `<g data-p="spark" data-i="${i}" transform="translate(${x} ${y}) scale(0)"><path d="${STAR}" fill="#fff"/><circle r="2.4" fill="#fff"/></g>`).join('');
  const orbit = (n, r) => Array.from({ length: n }, (_, i) => `<g data-p="orbit" data-i="${i}" transform="translate(${HX} 200) scale(0)"><g data-p="ospin">${discMarkup(u, r)}</g></g>`).join('');
  switch (t.boss) {
    case 'baron':
      L.aura = halo + `<g opacity=".55">${Array.from({ length: 12 }, (_, i) => `<path d="M${HX},250L${f(HX + Math.cos((i / 12) * Math.PI * 2) * 300)},${f(250 + Math.sin((i / 12) * Math.PI * 2) * 300)}L${f(HX + Math.cos((i / 12 + 0.03) * Math.PI * 2) * 300)},${f(250 + Math.sin((i / 12 + 0.03) * Math.PI * 2) * 300)}Z" fill="#ffd76a" opacity=".18"/>`).join('')}</g>`;
      L.fx = orbit(4, 11) + sparks([[96, 140], [306, 120], [80, 330], [320, 360], [200, -10]]);
      break;
    case 'duchess':
      L.aura = halo;
      L.fx = sparks([[110, 90], [296, 100], [130, 360], [280, 330], [200, 30], [90, 230], [316, 240]]);
      break;
    case 'ingrid': {
      L.aura = halo;
      let shards = '';
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.9 + (i / 8) * Math.PI * 0.8, d = 190 + R() * 40;
        const x = HX + Math.cos(a) * d, y = 260 + Math.sin(a) * d;
        shards += `<path d="M${f(x)},${f(y - 16)}l5,16l-5,16l-5,-16Z" fill="#cfe8ff" opacity=".35" transform="rotate(${f((a * 180) / Math.PI + 90)} ${f(x)} ${f(y)})"/>`;
      }
      L.aura += shards;
      L.fx = sparks([[120, 120], [290, 140], [200, 10]]);
      break;
    }
    case 'noir': {
      // black & white smoke tendrils behind her, orbiting discs, pulsing aura
      L.aura = halo;
      let smoke = '';
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1, x = HX + side * (80 + R() * 70), h = 200 + R() * 160;
        smoke += `<path data-p="tendril" data-i="${i}" d="M${f(x)},520C${f(x - side * 40)},${f(520 - h * 0.4)},${f(x + side * 50)},${f(520 - h * 0.7)},${f(x)},${f(520 - h)}" stroke="${side < 0 ? '#0a0a0c' : '#f4f2ee'}" stroke-width="${f(14 + R() * 16)}" fill="none" stroke-linecap="round" opacity=".28"/>`;
      }
      L.aura += smoke;
      L.fx = orbit(6, 12) + sparks([[96, 120], [304, 120], [200, -20]]);
      break;
    }
    default:
  }
  return L;
}
