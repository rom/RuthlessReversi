// Assembles a complete character SVG from traits: colour resolution,
// gradient/pattern definitions and the layer hierarchy the rig animates.

import { f, rng, shade, mix, luma, stop, lin, rad, esc } from './util.js';
import { HX, faceGeom, buildFace } from './face.js';
import { buildHair, buildHat, buildEyewear } from './hair.js';
import { bodyGeom, neckMarkup, buildTorso, upperArm, foreArm, buildHands, heldProp, tableProp, buildLegs, WAIST_Y, FLOOR_Y } from './body.js';
import { bossLayers } from './bosses.js';
import { MOODS } from './moods.js';

/** Heads are drawn in face space and enlarged for a stylised look. */
export const HEAD = { x: 200, y: 248, s: 1.2, py: 222 };
const HEAD_T = `translate(${HEAD.x} ${HEAD.y}) scale(${HEAD.s}) translate(-200 -${HEAD.py})`;

export const VIEW = {
  seated: [0, -40, 400, 540],
  standing: [-30, -40, 460, FLOOR_Y + 50],
  portrait: [70, 30, 260, 260],
};

/** Resolve every colour a character needs from its traits. */
export function resolveColours(t) {
  const skin = t.skin;
  const hair = t.hairColor || '#3a2416';
  const lips = t.lips || mix(skin, '#a8423f', luma(skin) > 0.5 ? 0.38 : 0.24);
  const eye = t.eyeColor || '#5a3416';
  return {
    skin, skinL: shade(skin, 0.16), skinD: shade(skin, -0.32), skinLine: shade(skin, -0.45),
    palm: mix(skin, '#f3c6b4', luma(skin) > 0.5 ? 0.25 : 0.42), nail: t.nails || mix(skin, '#ffe6e0', 0.5),
    lid: shade(skin, -0.04), lash: t.lashColor || '#1a0f0a', lowerLash: shade(skin, -0.5), pupil: '#070404', nostril: shade(skin, -0.62),
    lip: lips, mouthLine: shade(lips, -0.55),
    eye, irisLight: shade(eye, 0.55), irisDark: shade(eye, -0.6),
    hair, beard: t.beardColor || hair, brow: t.browColor || shade(hair, -0.12), browHair: shade(t.browColor || hair, -0.4),
    hat: t.hatColor || '#3a2a1e', hatBand: t.hatBand || '#1a1010',
    top: t.topColor || '#f4f0e6', jkt: (t.jacket && t.jacket.color) || '#333',
    button: t.buttonColor || '#e8e0d0', tie: t.tieColor || '#9a1c22', accent: t.accent || '#e0463a',
    collar: t.collarColor, print: t.print, frame: t.frameColor || '#1c1410', metal: t.metal || '#c0c0c8',
    gem: t.gem || '#c8102e', pocketSquare: t.pocketSquare, eyeshadow: t.eyeshadow,
    apron: t.apronColor || '#3b2a20', denim: t.denimColor || '#3d5f8c', scarf: t.scarfColor || '#c8102e',
    glove: t.gloveColor || '#e8e0d0', fanA: t.fanA || '#7a1530', fanB: t.fanB || '#f4e3c8',
    pants: t.pantsColor || '#2c2a30', belt: t.beltColor || '#2a1a10', shoes: t.shoeColor || '#1c1410',
    skirt: t.skirtColor || t.topColor || '#333', tips: t.tips, streak: t.streak, logo: t.logo, pin: t.pin,
  };
}

/** Fabric fill: a gradient or a pattern for plain / striped / checked / dotted cloth. */
function fabric(id, kind, base, ink, ink2, seed) {
  const R = rng(seed);
  const d = shade(base, -0.12), l = shade(base, 0.1);
  let body = '', w = 20, h = 20, tr = '';
  switch (kind) {
    case 'stripes': w = 400; h = 16; body = `<rect width="${w}" height="${h}" fill="${base}"/><rect width="${w}" height="7" fill="${ink}"/>`; break;
    case 'breton': w = 400; h = 14; body = `<rect width="${w}" height="${h}" fill="${base}"/><rect width="${w}" height="5" fill="${ink}"/>`; break;
    case 'pinstripe': w = 11; h = 400; body = `<rect width="${w}" height="${h}" fill="${base}"/><rect width="1" height="${h}" fill="${ink}" opacity=".7"/>`; break;
    case 'dots': w = 22; h = 22; body = `<rect width="${w}" height="${h}" fill="${base}"/><circle cx="5.5" cy="5.5" r="4" fill="${ink}"/><circle cx="16.5" cy="16.5" r="4" fill="${ink}"/>`; break;
    case 'plaid':
      w = 40; h = 40;
      body = `<rect width="${w}" height="${h}" fill="${base}"/><rect width="16" height="40" fill="${ink}" opacity=".45"/><rect width="40" height="16" fill="${ink}" opacity=".45"/>` +
        `<rect x="26" width="2" height="40" fill="${ink2 || '#fff'}" opacity=".5"/><rect y="26" width="40" height="2" fill="${ink2 || '#fff'}" opacity=".5"/>`;
      break;
    case 'tweed': {
      w = 24; h = 24;
      let s = '';
      for (let i = 0; i < 70; i++) s += `M${f(R() * 24)},${f(R() * 24)}l${f((R() - 0.5) * 3)},${f((R() - 0.5) * 3)}`;
      body = `<rect width="${w}" height="${h}" fill="${base}"/><path d="${s}" stroke="${ink}" stroke-width=".9" opacity=".55"/><path d="M0,12h24M12,0v24" stroke="${ink2 || ink}" stroke-width=".8" opacity=".4"/>`;
      break;
    }
    case 'herringbone':
      w = 12; h = 8; body = `<rect width="${w}" height="${h}" fill="${base}"/><path d="M0,8L6,0M6,0L12,8" stroke="${ink}" stroke-width="1.2" opacity=".35"/>`; break;
    case 'knit':
      w = 8; h = 8; body = `<rect width="${w}" height="${h}" fill="${base}"/><path d="M0,0l4,6l4,-6M0,4l4,6l4,-6" stroke="${ink}" stroke-width="1" fill="none" opacity=".35"/>`; break;
    case 'sequin':
      w = 7; h = 6;
      body = `<rect width="7" height="6" fill="${d}"/><circle cx="3.5" cy="3" r="2.7" fill="${base}"/><circle cx="2.7" cy="2.2" r="1" fill="#fff" opacity=".5"/><circle cx="0" cy="0" r="2.4" fill="${l}"/><circle cx="7" cy="6" r="2.4" fill="${l}"/>`;
      break;
    case 'velvet':
      return lin(id, 0, 0, 1, 0.3, stop(0, shade(base, -0.35)) + stop(0.25, shade(base, 0.12)) + stop(0.45, base) + stop(0.6, shade(base, -0.3)) + stop(0.8, shade(base, 0.08)) + stop(1, shade(base, -0.4)));
    case 'split':
      return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${HX - 1}" y1="0" x2="${HX + 1}" y2="0">${stop(0, '#0c0c10') + stop(0.5, '#0c0c10') + stop(0.5, '#f2efe8') + stop(1, '#f2efe8')}</linearGradient>`;
    case 'polka':
      w = 30; h = 30; body = `<rect width="${w}" height="${h}" fill="${base}"/><circle cx="7" cy="7" r="5.5" fill="${ink}"/><circle cx="22" cy="22" r="5.5" fill="${ink}"/>`; break;
    case 'floral': {
      w = 60; h = 60;
      body = `<rect width="${w}" height="${h}" fill="${base}"/>`;
      const fl = (x, y, s, c) => {
        let p = '';
        for (let i = 0; i < 5; i++) p += `<ellipse cx="0" cy="${-4 * s}" rx="${3 * s}" ry="${4.4 * s}" transform="rotate(${i * 72})" fill="${c}"/>`;
        return `<g transform="translate(${x} ${y})">${p}<circle r="${1.6 * s}" fill="#ffd34a"/></g>`;
      };
      body += fl(14, 16, 1.2, ink) + fl(44, 42, 1, ink2 || ink) + fl(48, 10, 0.7, ink) + fl(16, 50, 0.8, ink2 || ink);
      break;
    }
    case 'camo':
      w = 60; h = 60;
      body = `<rect width="60" height="60" fill="${base}"/><path d="M5,10q15,-10,25,5t20,0q5,15,-10,15t-25,-5Z" fill="${ink}"/><path d="M30,40q10,-6,20,2t5,15q-15,4,-25,-5Z" fill="${ink2 || ink}"/>`;
      break;
    default:
      return lin(id, 0, 0, 0, 1, stop(0, l) + stop(1, d));
  }
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"${tr}>${body}</pattern>`;
}

function defs(t, col, u) {
  const s = col.skin;
  const hl = shade(col.hair, 0.32), hd = shade(col.hair, -0.48);
  let d = '';
  d += rad(`${u}skin`, 0.42, 0.36, 0.72, stop(0, col.skinL) + stop(0.5, s) + stop(1, shade(s, -0.15)));
  d += rad(`${u}faceShade`, 0.47, 0.42, 0.62, stop(0.62, col.skinD, 0) + stop(1, col.skinD, 0.48));
  d += lin(`${u}sideShade`, 0, 0, 1, 0, stop(0.45, col.skinD, 0) + stop(1, col.skinD, 0.34));
  d += lin(`${u}rim`, 0, 0, 1, 0, stop(0, '#fff3dc', 0.55) + stop(0.3, '#fff3dc', 0));
  d += rad(`${u}soft`, 0.5, 0.5, 0.5, stop(0, '#ffffff', 0.34) + stop(1, '#ffffff', 0));
  d += lin(`${u}noseSh`, 0, 0, 1, 0, stop(0, col.skinD, 0.05) + stop(0.5, col.skinD, 0.3) + stop(1, col.skinD, 0.05));
  d += lin(`${u}skinS`, 0, 0, 1, 0, stop(0, col.skinL) + stop(1, col.skinD));
  d += lin(`${u}neck`, 0, 0, 0, 1, stop(0, shade(s, -0.4)) + stop(0.42, shade(s, -0.14)) + stop(1, s));
  d += rad(`${u}chest`, 0.4, 0.05, 0.6, stop(0, col.skinL) + stop(0.6, s) + stop(1, shade(s, -0.22)));
  d += lin(`${u}armG`, 0, 0, 1, 0, stop(0, col.skinL) + stop(0.45, s) + stop(1, col.skinD));
  d += rad(`${u}handG`, 0.4, 0.3, 0.8, stop(0, col.skinL) + stop(1, shade(s, -0.14)));
  d += lin(`${u}gloveG`, 0, 0, 1, 0, stop(0, shade(col.glove, 0.2)) + stop(0.45, col.glove) + stop(1, shade(col.glove, -0.35)));
  d += rad(`${u}gloveHand`, 0.4, 0.3, 0.8, stop(0, shade(col.glove, 0.2)) + stop(1, shade(col.glove, -0.2)));
  d += rad(`${u}blush`, 0.5, 0.5, 0.5, stop(0, t.blushColor || '#e0505a', 0.55) + stop(1, t.blushColor || '#e0505a', 0));
  d += rad(`${u}hollow`, 0.5, 0.5, 0.5, stop(0, col.skinD, 0.16) + stop(1, col.skinD, 0));
  d += rad(`${u}socket`, 0.5, 0.55, 0.5, stop(0, col.skinD, 0.34) + stop(1, col.skinD, 0));
  d += rad(`${u}sclera`, 0.45, 0.45, 0.6, stop(0, '#fffdf9') + stop(0.7, '#f4ece4') + stop(1, '#d6c3b6'));
  d += rad(`${u}iris`, 0.5, 0.5, 0.5, stop(0, shade(col.eye, -0.3)) + stop(0.32, shade(col.eye, 0.35)) + stop(0.75, col.eye) + stop(1, shade(col.eye, -0.62)));
  d += rad(`${u}eyeGlow`, 0.5, 0.5, 0.5, stop(0, '#ffffff', 0.95) + stop(0.4, t.glowColor || '#b04cff', 0.8) + stop(1, t.glowColor || '#b04cff', 0));
  d += lin(`${u}brow`, 0, 0, 1, 0, stop(0, col.brow) + stop(1, shade(col.brow, 0.15)));
  d += rad(`${u}noseTip`, 0.4, 0.35, 0.6, stop(0, col.skinL, 0.6) + stop(1, s, 0));
  d += rad(`${u}mouthIn`, 0.5, 0.35, 0.7, stop(0, '#6a2220') + stop(1, '#250707'));
  d += lin(`${u}teeth`, 0, 0, 0, 1, stop(0, '#fffdf6') + stop(1, '#e0d3c0'));
  d += rad(`${u}tongue`, 0.5, 0.3, 0.7, stop(0, '#e07a7a') + stop(1, '#a83a40'));
  d += lin(`${u}lipU`, 0, 0, 0, 1, stop(0, shade(col.lip, -0.05)) + stop(1, shade(col.lip, -0.28)));
  d += lin(`${u}lipL`, 0, 0, 0, 1, stop(0, shade(col.lip, -0.14)) + stop(0.45, shade(col.lip, 0.12)) + stop(1, shade(col.lip, -0.14)));
  d += lin(`${u}lidG`, 0, 0, 0, 1, stop(0, col.lid) + stop(1, shade(col.lid, -0.1)));
  d += lin(`${u}gold`, 0, 0, 1, 1, stop(0, '#fff4b8') + stop(0.3, '#eab94c') + stop(0.65, '#a5721c') + stop(1, '#f7d97c'));
  d += lin(`${u}silver`, 0, 0, 1, 1, stop(0, '#ffffff') + stop(0.35, '#c8ccd4') + stop(0.7, '#7c828e') + stop(1, '#e8ecf2'));
  d += lin(`${u}steel`, 0, 0, 1, 1, stop(0, '#dfe6ee') + stop(0.4, '#9aa4b2') + stop(0.75, '#5c6676') + stop(1, '#aab4c2'));
  d += lin(`${u}hairG`, 0, 0, 0, 1, stop(0, hl) + stop(0.4, col.hair) + stop(1, hd));
  d += lin(`${u}beardG`, 0, 0, 0, 1, stop(0, shade(col.beard, 0.2)) + stop(0.5, col.beard) + stop(1, shade(col.beard, -0.4)));
  d += rad(`${u}curl`, 0.35, 0.3, 0.75, stop(0, hl) + stop(0.55, col.hair) + stop(1, hd));
  d += lin(`${u}hairShade`, 0, 0, 0, 1, stop(0, hd, 0.65) + stop(0.4, hd, 0) + stop(1, hd, 0.3));
  if (col.tips) d += lin(`${u}tipsG`, 0, 1, 0, 0, stop(0, col.tips, 0) + stop(0.55, col.tips, 0) + stop(0.8, col.tips, 0.95) + stop(1, col.tips, 1));
  d += `<linearGradient id="${u}splitG" gradientUnits="userSpaceOnUse" x1="${HX - 1}" y1="0" x2="${HX + 1}" y2="0">${stop(0, '#000', 0) + stop(0.5, '#000', 0) + stop(0.5, '#f4f2ee', 0.97) + stop(1, '#f4f2ee', 0.97)}</linearGradient>`;
  {
    const R = rng(t.seed + 5);
    let dots = '';
    for (let i = 0; i < 26; i++) dots += `<circle cx="${f(R() * 11)}" cy="${f(R() * 11)}" r="${f(0.35 + R() * 0.3)}"/>`;
    d += `<pattern id="${u}stubbleP" patternUnits="userSpaceOnUse" width="11" height="11"><g fill="${shade(col.hair, -0.2)}">${dots}</g></pattern>`;
  }
  d += lin(`${u}hatG`, 0, 0, 0, 1, stop(0, shade(col.hat, 0.25)) + stop(0.5, col.hat) + stop(1, shade(col.hat, -0.32)));
  d += rad(`${u}clothShade`, 0.36, 0.18, 0.95, stop(0, '#ffffff', 0.16) + stop(0.4, '#ffffff', 0) + stop(1, '#140804', 0.45));
  d += lin(`${u}sleeveShade`, 0, 0, 1, 0, stop(0, '#ffffff', 0.18) + stop(0.4, '#ffffff', 0) + stop(1, '#140804', 0.4));
  d += fabric(`${u}topF`, t.topPattern, col.top, t.topInk || shade(col.top, -0.4), t.topInk2, t.seed + 1);
  d += fabric(`${u}jktF`, t.jacket ? t.jacket.pattern : 'plain', col.jkt, (t.jacket && t.jacket.ink) || shade(col.jkt, -0.4), t.jacket && t.jacket.ink2, t.seed + 2);
  d += fabric(`${u}skirtF`, t.skirtPattern || t.topPattern, col.skirt, t.skirtInk || t.topInk || shade(col.skirt, -0.4), t.topInk2, t.seed + 3);
  d += lin(`${u}skirtShade`, 0, 0, 1, 0, stop(0, '#000', 0.35) + stop(0.3, '#000', 0) + stop(0.55, '#fff', 0.08) + stop(1, '#000', 0.4));
  d += `<pattern id="${u}tieP" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(35)"><rect width="8" height="8" fill="${col.tie}"/>${t.tiePattern === 'plain' ? '' : `<rect width="8" height="2.2" fill="${shade(col.tie, 0.3)}"/>`}</pattern>`;
  d += lin(`${u}lensClear`, 0, 0, 0, 1, stop(0, '#ffffff', 0.32) + stop(0.5, '#cfe8ff', 0.08) + stop(1, '#ffffff', 0.2));
  d += lin(`${u}lensDark`, 0, 0, 0, 1, stop(0, '#0d0d14') + stop(0.6, '#26223a') + stop(1, '#5a4a6a'));
  d += rad(`${u}pearl`, 0.35, 0.3, 0.7, stop(0, '#ffffff') + stop(0.7, '#e8e0d6') + stop(1, '#bfb5aa'));
  d += lin(`${u}cup`, 0, 0, 1, 0, stop(0, '#ffffff') + stop(1, '#d6cdbd'));
  d += lin(`${u}glass`, 0, 0, 1, 0, stop(0, '#ffffff', 0.4) + stop(0.5, '#ffffff', 0.08) + stop(1, '#ffffff', 0.32));
  d += lin(`${u}can`, 0, 0, 1, 0, stop(0, '#0e1a12') + stop(0.3, '#2b3a30') + stop(0.5, '#101814') + stop(1, '#050806'));
  d += lin(`${u}wood`, 0, 0, 0, 1, stop(0, '#8a4a22') + stop(1, '#4a2410'));
  d += lin(`${u}terracotta`, 0, 0, 1, 0, stop(0, '#e08a54') + stop(1, '#9a4a24'));
  d += lin(`${u}screen`, 0, 0, 0, 1, stop(0, '#6a3cc8') + stop(1, '#ff6aa8'));
  d += lin(`${u}apronG`, 0, 0, 0, 1, stop(0, shade(col.apron, 0.12)) + stop(1, shade(col.apron, -0.15)));
  d += `<pattern id="${u}denim" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)"><rect width="4" height="4" fill="${col.denim}"/><rect width="4" height="1.4" fill="${shade(col.denim, 0.18)}"/></pattern>`;
  d += lin(`${u}towel`, 0, 0, 1, 0, stop(0, '#ffffff') + stop(1, '#d9d4ca'));
  d += lin(`${u}capeIn`, 0, 0, 1, 0, stop(0, '#4a0614') + stop(0.5, '#a3122a') + stop(1, '#4a0614'));
  d += lin(`${u}capeOut`, 0, 0, 0, 1, stop(0, '#2a2a30') + stop(1, '#050508'));
  d += lin(`${u}fur`, 0, 0, 0, 1, stop(0, '#ffffff') + stop(1, '#e2ddd4'));
  d += `<pattern id="${u}scarfP" patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill="${col.scarf}"/><circle cx="5" cy="5" r="1.6" fill="#fff" opacity=".8"/></pattern>`;
  d += `<pattern id="${u}bandanaP" patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill="${col.hat}"/><circle cx="3" cy="3" r="1.8" fill="#fff"/><circle cx="8" cy="8" r="1.8" fill="#fff"/></pattern>`;
  d += `<pattern id="${u}net" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><path d="M0,0H7M0,0V7" stroke="#111" stroke-width=".7" fill="none"/><circle cx="0" cy="0" r=".9" fill="#111"/></pattern>`;
  d += rad(`${u}discW`, 0.4, 0.35, 0.7, stop(0, '#ffffff') + stop(0.7, '#ecebe6') + stop(1, '#b8b6b0'));
  d += rad(`${u}discB`, 0.4, 0.35, 0.7, stop(0, '#4a4a50') + stop(0.6, '#1a1a1e') + stop(1, '#000000'));
  d += lin(`${u}pantsG`, 0, 0, 1, 0, stop(0, shade(col.pants, 0.12)) + stop(0.5, col.pants) + stop(1, shade(col.pants, -0.3)));
  d += lin(`${u}shoeG`, 0, 0, 0, 1, stop(0, shade(col.shoes, 0.3)) + stop(1, shade(col.shoes, -0.3)));
  d += `<linearGradient id="${u}shimmer" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="400" y2="500" data-p="shimmerG">` +
    stop(0, '#fff', 0) + stop(0.42, '#fff', 0) + stop(0.5, '#fff', 0.5) + stop(0.58, '#fff', 0) + stop(1, '#fff', 0) + `</linearGradient>`;
  if (col.eyeshadow) d += rad(`${u}shadowLid`, 0.5, 0.75, 0.7, stop(0, shade(col.eyeshadow, 0.15), 0.95) + stop(0.6, col.eyeshadow, 0.8) + stop(1, col.eyeshadow, 0));
  if (t.boss) {
    const hc = t.haloColor || '#ffd76a';
    d += rad(`${u}halo`, 0.5, 0.45, 0.5, stop(0, hc, 0.5) + stop(0.55, hc, 0.16) + stop(1, hc, 0));
  }
  d += rad(`${u}shadow`, 0.5, 0.5, 0.5, stop(0, '#000', 0.42) + stop(1, '#000', 0));
  if (t.extraDefs) d += t.extraDefs(u, col);
  return `<defs>${d}</defs>`;
}

/**
 * Build the SVG markup for a character.
 * opts: { pose: 'seated'|'standing'|'portrait', mood: name, mirror }
 * Returns { svg, geom: {face, body}, col }.
 */
export function buildSVG(t, u, opts = {}) {
  const pose = opts.pose || 'seated';
  const m0 = MOODS[opts.mood] || MOODS.neutral;
  const col = resolveColours(t);
  const g = faceGeom(t);
  const b = bodyGeom(t);
  const face = buildFace(t, g, col, u, m0);
  const hair = buildHair(t, g, col, u);
  const hat = buildHat(t, g, col, u);
  const eyewear = t.eyewear === 'shadesUp' ? '' : buildEyewear(t, g, col, u);
  const onHead = t.eyewear === 'shadesUp' ? buildEyewear(t, g, col, u) : '';
  const torso = buildTorso(t, b, col, u);
  const boss = bossLayers(t, u);
  const view = pose === 'portrait' ? (t.portraitBox || VIEW.portrait) : VIEW[pose] || VIEW.seated;
  const portrait = pose === 'portrait';
  const standing = pose === 'standing';
  const prop = heldProp(t, col, u);

  const arm = (side) => {
    const S = side < 0 ? 'L' : 'R';
    return `<g data-p="ua${S}">${upperArm(b, torso.sleeves, col, u, t)}</g>` +
      `<g data-p="fa${S}">${foreArm(b, torso.sleeves, col, u, t)}</g>` +
      `<g data-p="h${S}"><g transform="scale(${side < 0 ? -1 : 1} 1)">${buildHands(t, b, col, u, side < 0 ? (prop ? `<g transform="scale(-1 1)">${prop}</g>` : '') : '')}</g></g>`;
  };
  const sweat = `<g data-p="sweat" opacity="${f(m0.sweat)}"><path d="M${HX + g.tw - 6},110q-5,9,0,12q5,-3,0,-12Z" fill="#cfefff" stroke="#8cc8e8" stroke-width=".8"/><circle cx="${HX + g.tw - 7}" cy="118" r="1" fill="#fff"/></g>`;
  const mirror = opts.mirror ? ` transform="translate(400 0) scale(-1 1)"` : '';

  let legs = '';
  if (standing) {
    const lg = buildLegs(t, b, col, u);
    const leg = (side) => {
      const S = side < 0 ? 'L' : 'R';
      return `<g data-p="th${S}">${lg.thigh(side)}</g><g data-p="sh${S}">${lg.shin(side)}</g>`;
    };
    legs = `<ellipse cx="${HX}" cy="${FLOOR_Y + 4}" rx="${b.hip + 50}" ry="16" fill="url(#${u}shadow)"/>` +
      `<g data-p="legs">${leg(-1)}${leg(1)}</g><g data-p="hips">${lg.hips}${lg.skirt}</g>`;
    if (lg.skirtLen === 'long') {
      // feet peeking under a floor-length gown
      legs = `<ellipse cx="${HX}" cy="${FLOOR_Y + 4}" rx="${b.hip + 80}" ry="18" fill="url(#${u}shadow)"/>` +
        `<g data-p="legs"><g data-p="thL"></g><g data-p="shL"><g transform="translate(0 0)">${lg.shin(-1)}</g></g><g data-p="thR"></g><g data-p="shR">${lg.shin(1)}</g></g>` +
        `<g data-p="hips">${lg.skirt}</g>`;
    }
  }

  const headInner = `${face.ears}${face.face}` +
    `<g data-p="feat">${face.features}<g data-p="jawg">${face.jaw}</g>${eyewear}</g>` +
    `<g data-p="hairF">${hair.front}${onHead}</g>${hat.front}${boss.head}${sweat}`;

  const markup =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" preserveAspectRatio="xMidYMax meet" class="rr-char-svg" role="img" aria-label="${esc(t.name)}" style="overflow:visible">` +
    defs(t, col, u) +
    `<g data-p="mirror"${mirror}><g data-p="root">` +
    `<g data-p="aura">${boss.aura}</g>` +
    (standing ? legs : `<ellipse cx="${HX}" cy="${WAIST_Y - 20}" rx="${b.sw + 40}" ry="40" fill="url(#${u}shadow)"/>`) +
    `<g data-p="body">` +
    `<g data-p="hairBack"><g transform="${HEAD_T}">${hair.back}${hat.back}</g></g>` +
    `<g data-p="cape">${torso.back}</g>` +
    `<g data-p="torso">${neckMarkup(b, col, u)}${torso.torso}</g>` +
    `<g data-p="head"><g transform="${HEAD_T}">${headInner}</g></g>` +
    `</g>` +
    (!standing && !portrait ? `<g data-p="prop">${tableProp(t, col, u, b)}</g>` : '') +
    (portrait ? `<g data-p="arms">${torso.afterArms}</g>` : `<g data-p="arms">${arm(-1) + arm(1)}${torso.afterArms}</g>`) +
    `<g data-p="fx">${boss.fx}</g>` +
    `</g></g>` +
    `</svg>`;
  return { svg: markup, geom: { face: g, body: b }, col, pose };
}
