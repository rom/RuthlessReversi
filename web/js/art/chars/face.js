// Faces: skull and jaw, ears, eyes (sclera, iris, lids, lashes), brows, nose,
// mouth (lips, teeth, tongue), age lines, make-up and facial hair.
//
// Heads are drawn in "face space": the face is centred on x=200 with the eye
// line at y=150 and the chin near y=216. The builder in build.js scales the
// whole head up a little around the neck for a stylised look. Parts that
// animate (eyelids, lashes, brows, mouth) are produced by the *Path
// functions, which the rig calls again whenever the expression changes.

import { f, shade, rng, mix } from './util.js';

export const HX = 200;
export const EYE_Y = 150;

const FACE_SHAPES = {
  oval: { tw: 49, cw: 52, jw: 40, chw: 13, jawY: 196, chinY: 217 },
  round: { tw: 51, cw: 56, jw: 46, chw: 18, jawY: 199, chinY: 214 },
  square: { tw: 51, cw: 54, jw: 49, chw: 22, jawY: 203, chinY: 218 },
  long: { tw: 46, cw: 48, jw: 38, chw: 14, jawY: 204, chinY: 226 },
  heart: { tw: 53, cw: 52, jw: 35, chw: 9, jawY: 193, chinY: 214 },
  diamond: { tw: 45, cw: 55, jw: 37, chw: 11, jawY: 197, chinY: 218 },
};

const EYE_SHAPES = {
  almond: { ew: 13.6, eh: 6.8, tilt: 1.8, lid: 0.86 },
  round: { ew: 13, eh: 8, tilt: 0.3, lid: 0.92 },
  hooded: { ew: 14, eh: 6.3, tilt: 0.6, lid: 0.74 },
  narrow: { ew: 14, eh: 5.4, tilt: 1.4, lid: 0.8 },
  down: { ew: 13.6, eh: 6.6, tilt: -1.8, lid: 0.82 },
  cat: { ew: 14.2, eh: 6.4, tilt: 3.2, lid: 0.84 },
};

const NOSES = {
  straight: { w: 9, tip: 178, r: 5.5, bump: 0, skew: 0 },
  button: { w: 8.2, tip: 175, r: 6.3, bump: -1, skew: 0 },
  snub: { w: 8.8, tip: 174, r: 6.6, bump: -2, skew: 0 },
  roman: { w: 9.6, tip: 180, r: 5.4, bump: 2.6, skew: 0 },
  wide: { w: 12.6, tip: 177, r: 7.2, bump: 0, skew: 0 },
  aquiline: { w: 9, tip: 182, r: 4.8, bump: 3.2, skew: 0 },
  bulb: { w: 11, tip: 179, r: 8.2, bump: 0.6, skew: 0 },
  broken: { w: 10.5, tip: 179, r: 6.4, bump: 1.8, skew: 2.6 },
};

/** Derive the face geometry from traits. */
export function faceGeom(t) {
  const s = { ...(FACE_SHAPES[t.face] || FACE_SHAPES.oval) };
  s.jw = Math.min(s.jw * (t.jaw || 1), s.cw - 4);
  s.top = 84;
  const e = { ...(EYE_SHAPES[t.eyes] || EYE_SHAPES.almond) };
  e.ew *= (t.eyeSize || 1) * 1.07;
  e.eh *= (t.eyeSize || 1) * 1.1;
  const n = { ...(NOSES[t.nose] || NOSES.straight) };
  n.w *= t.noseW || 1;
  const spacing = t.eyeGap || 24.5;
  const mouthY = 198 + (s.chinY - 217) * 0.35;
  return { ...s, eye: e, nose: n, spacing, mouthY, mouthW: 17.5 * (t.mouthW || 1) };
}

export function facePath(g) {
  const { tw, cw, jw, chw, jawY, chinY, top } = g;
  const R = (dx) => f(HX + dx), L = (dx) => f(HX - dx);
  return (
    `M${HX},${top}C${R(tw * 0.62)},${top},${R(tw)},${top + 22},${R(tw)},122` +
    `C${R(tw)},138,${R(cw)},146,${R(cw)},160` +
    `C${R(cw)},177,${R(jw + 4)},${jawY - 10},${R(jw)},${jawY}` +
    `C${R(jw - 6)},${jawY + 10},${R(chw + 7)},${chinY},${HX},${chinY}` +
    `C${L(chw + 7)},${chinY},${L(jw - 6)},${jawY + 10},${L(jw)},${jawY}` +
    `C${L(jw + 4)},${jawY - 10},${L(cw)},177,${L(cw)},160` +
    `C${L(cw)},146,${L(tw)},138,${L(tw)},122` +
    `C${L(tw)},${top + 22},${L(tw * 0.62)},${top},${HX},${top}Z`
  );
}

// ---- eyes ------------------------------------------------------------------------

/** Geometry of one eye; side = -1 (screen left) or +1 (screen right). */
export function eyeGeom(g, side) {
  const e = g.eye;
  const ex = HX + side * g.spacing;
  const inner = [ex - side * e.ew, EYE_Y + 0.7];
  const outer = [ex + side * e.ew, EYE_Y - e.tilt];
  return { ex, ey: EYE_Y, ew: e.ew, eh: e.eh, inner, outer, side, ir: e.eh * 0.95 + 2.5 };
}
const xAt = (eg, k) => eg.inner[0] + (eg.outer[0] - eg.inner[0]) * k;

export function eyeShapePath(eg) {
  const { inner: a, outer: b, ey, eh } = eg;
  return (
    `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.3))},${f(ey - eh * 1.42)},${f(xAt(eg, 0.76))},${f(ey - eh * 1.46)},${f(b[0])},${f(b[1])}` +
    `C${f(xAt(eg, 0.72))},${f(ey + eh * 1.06)},${f(xAt(eg, 0.25))},${f(ey + eh)},${f(a[0])},${f(a[1])}Z`
  );
}

const lidY = (eg, o) => eg.ey - eg.eh * 1.45 + eg.eh * 2.5 * (1 - o);

/** Upper eyelid (skin) for openness o (1 open, 0 closed). */
export function lidPath(eg, o) {
  const { inner: a, outer: b, ey, eh, side } = eg;
  const yc = lidY(eg, o);
  return (
    `M${f(a[0] - side * 1.6)},${f(a[1] + 0.6)}C${f(xAt(eg, 0.3))},${f(ey - eh * 1.42 - 3.5)},${f(xAt(eg, 0.76))},${f(ey - eh * 1.46 - 3.5)},${f(b[0] + side * 1.6)},${f(b[1])}` +
    `C${f(xAt(eg, 0.76))},${f(yc)},${f(xAt(eg, 0.3))},${f(yc - 0.4)},${f(a[0] - side * 1.6)},${f(a[1] + 0.6)}Z`
  );
}

/** Lash line along the lid edge (plus an eyeliner wing for made-up eyes). */
export function lashPath(eg, o, style = 0) {
  const { inner: a, outer: b, side } = eg;
  const yc = lidY(eg, o);
  let d = `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.3))},${f(yc - 0.4)},${f(xAt(eg, 0.76))},${f(yc)},${f(b[0])},${f(b[1])}`;
  if (style >= 2) {
    d += `M${f(b[0] - side * 2)},${f(b[1] - 0.6)}l${f(side * (style === 3 ? 7 : 4.5))},${f(-(style === 3 ? 3.6 : 2.4) * Math.max(0.3, o))}`;
  }
  return d;
}

/** Individual lashes (count/length from style: 1 light, 2 full, 3 dramatic). */
export function lashHairPath(eg, o, style = 0) {
  const { inner: a, outer: b, side } = eg;
  const yc = lidY(eg, o);
  let d = '';
  if (style > 0) {
    // individual lashes sprouting from the curve, longer towards the outer corner
    const n = style === 1 ? 5 : style === 2 ? 9 : 12;
    const up = Math.max(-0.4, 1 - (1 - o) * 1.7);
    for (let i = 1; i <= n; i++) {
      const k = 0.35 + (i / n) * 0.65;
      // point on the bezier lid edge
      const u = k, v = 1 - u;
      const x = v * v * v * a[0] + 3 * v * v * u * xAt(eg, 0.3) + 3 * v * u * u * xAt(eg, 0.76) + u * u * u * b[0];
      const y = v * v * v * a[1] + 3 * v * v * u * (yc - 0.4) + 3 * v * u * u * yc + u * u * u * b[1];
      const len = (1.8 + k * k * (style === 3 ? 6 : style === 2 ? 4.2 : 2.6)) * (0.9 + (i % 2) * 0.15);
      d += `M${f(x)},${f(y)}q${f(side * len * 0.2)},${f(-len * 0.6 * up)},${f(side * len * 0.8)},${f(-len * 0.75 * up)}`;
    }
  }
  return d || 'M0,0';
}

/** Lower lid; squint q 0..1 pushes it up (smiles, anger, suspicion). */
export function lowerLidPath(eg, q) {
  const { inner: a, outer: b, ey, eh, side } = eg;
  const yc = ey + eh * 1.06 - eh * 0.95 * q;
  return (
    `M${f(a[0] - side)},${f(a[1])}C${f(xAt(eg, 0.25))},${f(yc)},${f(xAt(eg, 0.72))},${f(yc + 0.3)},${f(b[0] + side)},${f(b[1])}` +
    `C${f(xAt(eg, 0.72))},${f(ey + eh * 1.06 + 3.4)},${f(xAt(eg, 0.25))},${f(ey + eh + 3.4)},${f(a[0] - side)},${f(a[1])}Z`
  );
}
export function lowerLidEdge(eg, q) {
  const { inner: a, outer: b, ey, eh } = eg;
  const yc = ey + eh * 1.06 - eh * 0.95 * q;
  return `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.25))},${f(yc)},${f(xAt(eg, 0.72))},${f(yc + 0.3)},${f(b[0])},${f(b[1])}`;
}

function irisFibres(eg, n, r0, r1, jitter) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 3) * jitter;
    const ra = r0 + (i % 2) * 0.4, rb = r1 - (i % 4) * 0.35;
    d += `M${f(eg.ex + Math.cos(a) * ra)},${f(EYE_Y + Math.sin(a) * ra)}L${f(eg.ex + Math.cos(a + 0.08) * rb)},${f(EYE_Y + Math.sin(a + 0.08) * rb)}`;
  }
  return d;
}

// ---- brows ---------------------------------------------------------------------------

function browPts(eg, raiseIn, raiseOut, arch) {
  const { ex, ey, side } = eg;
  const ix = ex - side * (eg.ew - 1.5), ox = ex + side * (eg.ew + 4.5), mx = ex + side * 3;
  const iy = ey - eg.eh * 1.45 - 9.5 - raiseIn, oy = ey - eg.eh * 1.1 - 9 - raiseOut;
  const my = (iy + oy) / 2 - 3.2 - arch - (raiseIn + raiseOut) * 0.1;
  const cx = 2 * mx - (ix + ox) / 2, cy = 2 * my - (iy + oy) / 2;
  return { ix, iy, ox, oy, cx, cy, side };
}

/** Filled, tapered eyebrow. raiseIn/raiseOut in px (positive = up). */
export function browPath(eg, raiseIn, raiseOut, thk, arch = 2) {
  const { ix, iy, ox, oy, cx, cy, side } = browPts(eg, raiseIn, raiseOut, arch);
  const ti = 4.4 * thk, tm = 3.5 * thk, to = 1.3 * thk;
  return (
    `M${f(ix)},${f(iy + ti / 2)}C${f(ix - side * 1.6)},${f(iy + ti / 2)},${f(ix - side * 1.8)},${f(iy - ti / 2)},${f(ix)},${f(iy - ti / 2)}` +
    `Q${f(cx)},${f(cy - tm / 2)},${f(ox)},${f(oy - to / 2)}` +
    `Q${f(ox + side * 1.5)},${f(oy)},${f(ox)},${f(oy + to / 2)}` +
    `Q${f(cx)},${f(cy + tm * 0.7)},${f(ix)},${f(iy + ti / 2)}Z`
  );
}
/** Centre line of the brow; stroked with a dash pattern it reads as individual hairs. */
export function browLine(eg, raiseIn, raiseOut, arch = 2) {
  const { ix, iy, ox, oy, cx, cy } = browPts(eg, raiseIn, raiseOut, arch);
  return `M${f(ix)},${f(iy)}Q${f(cx)},${f(cy)},${f(ox)},${f(oy)}`;
}

// ---- mouth ---------------------------------------------------------------------------

/**
 * Lip and mouth-opening paths. m: {open 0..1, smL, smR -1..1, w width mult}.
 * Returns path strings plus offsets for teeth/tongue/highlight.
 */
export function mouthShapes(g, t, m) {
  const mx = HX, my = g.mouthY;
  const ut = 3.6 * (t.lipFull || 1), lt = 5.2 * (t.lipFull || 1);
  const sm = (m.smL + m.smR) / 2;
  const w = g.mouthW * m.w + Math.max(0, sm) * 2.8 - Math.max(0, -sm) * 0.8;
  const oh = m.open * 15;
  const Ly = my - m.smL * 4.8 + oh * 0.12, Ry = my - m.smR * 4.8 + oh * 0.12;
  const Lx = mx - w, Rx = mx + w;
  const curv = Math.max(0, sm) * 2.3 - Math.max(0, -sm) * 1.3;
  const uy = my + 1 - oh * 0.28 + curv;
  const ly = my + 1 + oh + curv * 1.3;
  const round = Math.max(0, 1 - m.w) * 1.8;
  const k = 0.62 - round * 0.12;
  const upperTop =
    `M${f(Lx)},${f(Ly)}C${f(Lx + w * 0.38)},${f(Ly - ut * 0.55)},${f(mx - 9)},${f(my - ut - 1.4)},${f(mx - 4.6)},${f(my - ut - 1.2)}` +
    `Q${f(mx - 1.6)},${f(my - ut - 1.1)},${mx},${f(my - ut + 0.5)}Q${f(mx + 1.6)},${f(my - ut - 1.1)},${f(mx + 4.6)},${f(my - ut - 1.2)}` +
    `C${f(mx + 9)},${f(my - ut - 1.4)},${f(Rx - w * 0.38)},${f(Ry - ut * 0.55)},${f(Rx)},${f(Ry)}`;
  const upperEdgeBack = `C${f(mx + w * k)},${f(uy)},${f(mx - w * k)},${f(uy)},${f(Lx)},${f(Ly)}`;
  const lowerEdge = `M${f(Lx)},${f(Ly)}C${f(mx - w * k)},${f(ly)},${f(mx + w * k)},${f(ly)},${f(Rx)},${f(Ry)}`;
  const lowerBack = `C${f(mx + w * 0.52)},${f(ly + lt * 1.4)},${f(mx - w * 0.52)},${f(ly + lt * 1.4)},${f(Lx)},${f(Ly)}`;
  const cy = (Ly + Ry) / 2;
  const uyc = cy + (uy - cy) * 0.75, lyc = cy + (ly - cy) * 0.75;
  return {
    upper: upperTop + upperEdgeBack + 'Z',
    lower: lowerEdge + lowerBack + 'Z',
    inner: `M${f(Lx)},${f(Ly)}C${f(mx - w * k)},${f(uy)},${f(mx + w * k)},${f(uy)},${f(Rx)},${f(Ry)}C${f(mx + w * k)},${f(ly)},${f(mx - w * k)},${f(ly)},${f(Lx)},${f(Ly)}Z`,
    line: `M${f(Lx - 0.6)},${f(Ly)}C${f(mx - w * k)},${f(uy)},${f(mx + w * k)},${f(uy)},${f(Rx + 0.6)},${f(Ry)}`,
    dimples: `M${f(Lx - 2.4)},${f(Ly - 3)}q-1.4,3,0.4,6M${f(Rx + 2.4)},${f(Ry - 3)}q1.4,3,-0.4,6`,
    teethDy: uyc - (my + 1),
    lowTeethDy: lyc - (my + 1),
    hiDy: lyc - (my + 1) + lt * 0.55,
    corners: [Lx, Ly, Rx, Ry],
    w,
  };
}

// ---- static head markup -----------------------------------------------------------------

/**
 * Build the head: returns { ears, face, features, jaw } markup strings.
 * Animated sub-parts carry data-p attributes picked up by the rig.
 * col: resolved colours; u: id prefix; m0: initial expression values.
 */
export function buildFace(t, g, col, u, m0) {
  const R = rng(t.seed * 7 + 3);
  const skin = col.skin;
  const out = {};
  const url = (n) => `url(#${u}${n})`;
  const age = t.age || 0;

  // ---- ears (behind the face edge), with helix, antihelix and lobe ----
  const ear = (side) => {
    const x = HX + side * (g.cw - 2.5);
    const s = side;
    const pth = `M${x},138C${x + s * 9},128,${x + s * 16},144,${x + s * 13},160C${x + s * 11},171,${x + s * 7},180,${x - s * 1},177Z`;
    const helix = `M${x + s * 2},140C${x + s * 9},134,${x + s * 13},146,${x + s * 11},158C${x + s * 9.5},167,${x + s * 6},173,${x + s * 2},175`;
    const inner = `M${x + s * 2},146C${x + s * 7},142,${x + s * 9},150,${x + s * 7.5},157C${x + s * 6},163,${x + s * 3.5},164,${x + s * 2},167`;
    let ring = '';
    const SD = s < 0 ? 'L' : 'R';
    if (t.earrings === 'hoop') {
      ring = `<g data-p="earring${SD}"><circle cx="${x + s * 4}" cy="185" r="7.5" fill="none" stroke="${url('gold')}" stroke-width="2.3"/><circle cx="${x + s * 1.5}" cy="181" r="1.1" fill="#fff8d0" opacity=".85"/></g>`;
    } else if (t.earrings === 'pearl') {
      ring = `<g data-p="earring${SD}"><path d="M${x + s * 4},176v6" stroke="${url('gold')}" stroke-width="1.2"/><circle cx="${x + s * 4}" cy="186" r="4.4" fill="${url('pearl')}"/><circle cx="${x + s * 3}" cy="184.6" r="1.2" fill="#fff"/></g>`;
    } else if (t.earrings === 'drop') {
      ring = `<g data-p="earring${SD}"><path d="M${x + s * 4},176v5" stroke="${col.metal}" stroke-width="1.2"/><path d="M${x + s * 4},181l4,7l-4,9l-4,-9Z" fill="${col.gem}" stroke="${shade(col.gem, -0.4)}" stroke-width=".6"/><path d="M${x + s * 4},182l2,6l-2,2Z" fill="#fff" opacity=".6"/></g>`;
    } else if (t.earrings === 'stud') {
      ring = `<circle cx="${x + s * 4}" cy="174" r="2.2" fill="${col.gem || url('gold')}"/><circle cx="${x + s * 3.4}" cy="173.4" r=".7" fill="#fff"/>`;
    } else if (t.earrings === 'gauge') {
      ring = `<circle cx="${x + s * 4}" cy="173" r="3.4" fill="#1a1412" stroke="#555" stroke-width="1"/>`;
    }
    return `<path d="${pth}" fill="${url('skinS')}" stroke="${col.skinLine}" stroke-width="1"/>` +
      `<path d="${helix}" fill="none" stroke="${col.skinD}" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>` +
      `<path d="${inner}" fill="none" stroke="${col.skinD}" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>` +
      `<ellipse cx="${x + s * 4}" cy="155" rx="2.6" ry="4" fill="${col.skinD}" opacity=".28"/>` +
      `<path d="M${x + s * 3},172q${s * 4},3,${s * 6},-1" stroke="${col.skinL}" stroke-width="1.4" fill="none" opacity=".5"/>` + ring;
  };
  out.ears = ear(-1) + ear(1);

  // ---- face skin with layered shading ----
  const fp = facePath(g);
  let face = `<path d="${fp}" fill="${url('skin')}" stroke="${col.skinLine}" stroke-width="1.1"/>`;
  face += `<path d="${fp}" fill="${url('faceShade')}"/>`;
  face += `<path d="${fp}" fill="${url('sideShade')}"/>`;
  face += `<path d="${fp}" fill="none" stroke="${url('rim')}" stroke-width="2" opacity=".55"/>`;
  // temple / cheekbone hollows
  for (const s of [-1, 1]) {
    face += `<ellipse cx="${HX + s * (g.cw - 13)}" cy="183" rx="13" ry="17" fill="${url('hollow')}"/>`;
    face += `<ellipse cx="${HX + s * (g.tw - 6)}" cy="128" rx="9" ry="14" fill="${url('hollow')}" opacity=".6"/>`;
  }
  // cheekbone highlight + forehead sheen + nose bridge light
  face += `<ellipse cx="${HX - 31}" cy="164" rx="15" ry="9" fill="${url('soft')}" opacity=".75"/>`;
  face += `<ellipse cx="${HX + 33}" cy="165" rx="12" ry="7" fill="${url('soft')}" opacity=".35"/>`;
  face += `<ellipse cx="${HX - 8}" cy="112" rx="27" ry="13" fill="${url('soft')}" opacity=".6"/>`;
  // jaw underside shadow
  face += `<path d="M${HX - g.jw + 2},${g.jawY - 4}C${HX - 20},${g.chinY + 2},${HX + 20},${g.chinY + 2},${HX + g.jw - 2},${g.jawY - 4}" stroke="${col.skinD}" stroke-width="5" fill="none" opacity=".13"/>`;
  // blush (animated opacity)
  face += `<g data-p="blush" opacity="${f(t.blush ?? 0.3)}"><ellipse cx="${HX - 33}" cy="175" rx="14" ry="8.5" fill="${url('blush')}"/><ellipse cx="${HX + 33}" cy="175" rx="14" ry="8.5" fill="${url('blush')}"/></g>`;
  // chin
  face += `<path d="M${HX - 9},${g.chinY - 7}Q${HX},${g.chinY - 3},${HX + 9},${g.chinY - 7}" fill="none" stroke="${col.skinD}" stroke-width="1.4" opacity=".28" stroke-linecap="round"/>`;
  if (t.cleft) face += `<path d="M${HX},${g.chinY - 10}l0,5" stroke="${col.skinD}" stroke-width="1.3" opacity=".42" stroke-linecap="round"/>`;
  face += `<ellipse cx="${HX + 1}" cy="${g.chinY - 11}" rx="11" ry="5" fill="${url('soft')}" opacity=".5"/>`;
  if (t.foundation) face += `<path d="${fp}" fill="${t.foundation}" opacity=".12"/>`;
  out.face = face;

  // ---- features: translated for head yaw ----
  let fe = '';
  if (age > 0.4) {
    const a = f((age - 0.35) * 0.75);
    fe += `<g fill="none" stroke="${col.skinD}" stroke-linecap="round" opacity="${a}" stroke-width="1.1">` +
      `<path d="M${HX - 24},112Q${HX - 4},107,${HX + 22},112"/><path d="M${HX - 18},120Q${HX},116,${HX + 17},120"/>` +
      (age > 0.7 ? `<path d="M${HX - 14},104Q${HX},100,${HX + 15},104"/>` : '') + `</g>`;
    fe += `<path d="M${HX - 4},131l1,6M${HX + 4},131l-1,6" stroke="${col.skinD}" stroke-width="1" opacity="${f(age * 0.35)}" stroke-linecap="round"/>`;
  }
  for (const side of [-1, 1]) {
    const eg = eyeGeom(g, side);
    const S = side < 0 ? 'L' : 'R';
    const ep = eyeShapePath(eg);
    // socket shadow + make-up
    fe += `<ellipse cx="${f(eg.ex + side * 1)}" cy="${EYE_Y - 3}" rx="${f(eg.ew + 5.5)}" ry="${f(eg.eh + 6.5)}" fill="${url('socket')}"/>`;
    if (col.eyeshadow) fe += `<ellipse cx="${f(eg.ex + side * 2.5)}" cy="${EYE_Y - eg.eh - 1}" rx="${f(eg.ew + 4)}" ry="${f(eg.eh + 2.5)}" fill="${url('shadowLid')}"/>`;
    // crease
    fe += `<path d="M${f(eg.inner[0] + side * 1)},${f(EYE_Y - eg.eh - 3.5)}Q${f(eg.ex)},${f(EYE_Y - eg.eh * 2.35 - 3.5)},${f(eg.outer[0] + side * 1.5)},${f(eg.outer[1] - eg.eh * 0.9)}" fill="none" stroke="${col.skinD}" stroke-width="1.2" opacity=".45" stroke-linecap="round"/>`;
    // brow-bone highlight
    fe += `<path d="M${f(eg.ex - side * 4)},${f(EYE_Y - eg.eh * 2.2 - 6)}q${f(side * 8)},-3,${f(side * 15)},2" stroke="#fff" stroke-width="2.4" opacity=".14" fill="none" stroke-linecap="round"/>`;
    if (age > 0.3) {
      fe += `<path d="M${f(eg.inner[0])},${f(EYE_Y + eg.eh + 3.5)}Q${f(eg.ex)},${f(EYE_Y + eg.eh + 7.5)},${f(eg.outer[0])},${f(eg.outer[1] + eg.eh + 2)}" fill="none" stroke="${col.skinD}" stroke-width="1" opacity="${f(age * 0.45)}"/>`;
      const ox = eg.outer[0] + side * 3.5, oy = eg.outer[1];
      fe += `<g stroke="${col.skinD}" stroke-width=".9" fill="none" stroke-linecap="round" opacity="${f(age * 0.55)}"><path d="M${ox},${oy - 1}l${side * 5},-3"/><path d="M${ox + side},${oy + 2}l${side * 6},.5"/><path d="M${ox},${oy + 5}l${side * 5},3"/></g>`;
    }
    // eyeball
    fe += `<clipPath id="${u}clip${S}"><path d="${ep}"/></clipPath>`;
    fe += `<path d="${ep}" fill="${url('sclera')}"/>`;
    const ir = eg.ir;
    fe += `<g clip-path="url(#${u}clip${S})">` +
      // caruncle (pink inner corner)
      `<ellipse cx="${f(eg.inner[0] + side * 1.8)}" cy="${f(eg.inner[1])}" rx="2.6" ry="2" fill="#e8a1a0" opacity=".75"/>` +
      `<g data-p="iris${S}">` +
      `<circle cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(ir)}" fill="${url('iris')}"/>` +
      `<path d="${irisFibres(eg, 22, eg.eh * 0.42 + 1.4, ir - 0.6, 0.07)}" stroke="${col.irisLight}" stroke-width=".55" opacity=".55" fill="none"/>` +
      `<path d="${irisFibres(eg, 14, eg.eh * 0.42 + 2, ir - 1.2, 0.21)}" stroke="${col.irisDark}" stroke-width=".5" opacity=".5" fill="none"/>` +
      `<circle cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(eg.eh * 0.42 + 2.2)}" fill="none" stroke="${col.irisLight}" stroke-width=".9" opacity=".45"/>` +
      `<circle cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(ir - 0.4)}" fill="none" stroke="${col.irisDark}" stroke-width="1.3" opacity=".8"/>` +
      `<circle data-p="pupil${S}" cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(eg.eh * 0.4 + 0.9)}" fill="${col.pupil}"/>` +
      (t.glowEyes ? `<circle data-p="eyeglow" cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(ir + 1)}" fill="${url('eyeGlow')}" opacity="0"/>` : '') +
      `<ellipse cx="${f(eg.ex - 2.6)}" cy="${EYE_Y - 2.8}" rx="2.1" ry="1.8" fill="#fff" opacity=".95"/>` +
      `<circle cx="${f(eg.ex + 2.6)}" cy="${EYE_Y + 2.3}" r=".9" fill="#fff" opacity=".7"/>` +
      `<path d="M${f(eg.ex - ir * 0.7)},${f(EYE_Y + ir * 0.35)}a${f(ir * 0.8)},${f(ir * 0.8)} 0 0 0 ${f(ir * 1.4)},0" stroke="#fff" stroke-width=".8" opacity=".25" fill="none"/>` +
      `</g>` +
      // shadow cast by the upper lid onto the eyeball
      `<ellipse cx="${f(eg.ex)}" cy="${f(EYE_Y - eg.eh * 1.15)}" rx="${f(eg.ew + 2)}" ry="${f(eg.eh * 0.85)}" fill="#2a120a" opacity=".26"/>` +
      `</g>`;
    fe += `<path d="${ep}" fill="none" stroke="${col.skinD}" stroke-width=".7" opacity=".5"/>`;
    // lower lid with waterline
    fe += `<path data-p="llid${S}" d="${lowerLidPath(eg, m0.sq)}" fill="${col.lid}"/>`;
    fe += `<path data-p="lledge${S}" d="${lowerLidEdge(eg, m0.sq)}" fill="none" stroke="${col.lowerLash}" stroke-width="${t.lashes >= 2 ? 1.2 : 0.9}" opacity=".7" stroke-linecap="round"/>`;
    // upper lid + lashes
    fe += `<path data-p="lid${S}" d="${lidPath(eg, g.eye.lid + m0.lid)}" fill="${col.eyeshadow ? url('shadowLid') : url('lidG')}"/>`;
    fe += `<path data-p="lash${S}" d="${lashPath(eg, g.eye.lid + m0.lid, t.lashes || 0)}" fill="none" stroke="${col.lash}" stroke-width="${t.lashes >= 2 ? 2.4 : 1.7}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (t.lashes) fe += `<path data-p="lashh${S}" d="${lashHairPath(eg, g.eye.lid + m0.lid, t.lashes)}" fill="none" stroke="${col.lash}" stroke-width="${t.lashes >= 3 ? 1.1 : 0.85}" stroke-linecap="round"/>`;
    // brow: shape + hair texture
    const bi = side < 0 ? m0.bInL : m0.bInR, bo = side < 0 ? m0.bOutL : m0.bOutR;
    fe += `<path data-p="brow${S}" d="${browPath(eg, bi, bo, t.brow || 1, t.arch ?? 2)}" fill="${url('brow')}"/>`;
    fe += `<path data-p="browh${S}" d="${browLine(eg, bi, bo, t.arch ?? 2)}" fill="none" stroke="${col.browHair}" stroke-width="${f(2.2 * (t.brow || 1))}" stroke-dasharray=".5 1.1" opacity=".45"/>`;
  }

  // ---- nose ----
  const n = g.nose;
  const nx = HX + n.skew, ty = n.tip;
  fe += `<path d="M${HX + 5},140C${HX + 6 + n.bump},152,${f(nx + 7 + n.bump * 0.6)},${f(ty - 12)},${f(nx + n.w * 0.7)},${f(ty - 2)}C${f(nx + n.w * 0.4)},${f(ty - 6)},${HX + 3},152,${HX + 1},140Z" fill="${url('noseSh')}" opacity=".95"/>`;
  fe += `<path d="M${HX - 6},138C${HX - 7},150,${f(nx - 8)},${f(ty - 10)},${f(nx - n.w * 0.6)},${f(ty - 2)}" stroke="${col.skinD}" stroke-width="2" fill="none" opacity=".07"/>`;
  fe += `<path d="M${HX - 2},140Q${f(HX - 2 + n.bump * 0.5)},${f((140 + ty) / 2)},${f(nx - 1.5)},${f(ty - 5)}" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".12"/>`;
  if (n.bump > 1.5) fe += `<ellipse cx="${f(HX + n.bump * 0.4)}" cy="${f(156)}" rx="2.4" ry="3.6" fill="#fff" opacity=".12"/>`;
  fe += `<ellipse cx="${f(nx)}" cy="${f(ty + 7)}" rx="${f(n.w + 1.5)}" ry="2.8" fill="${col.skinD}" opacity=".22"/>`;
  fe += `<ellipse cx="${f(nx)}" cy="${f(ty)}" rx="${f(n.r)}" ry="${f(n.r * 0.86)}" fill="${url('noseTip')}"/>`;
  for (const s of [-1, 1]) {
    const wx = nx + s * n.w;
    fe += `<path d="M${f(wx - s * 2.5)},${f(ty - 2.5)}C${f(wx + s * 2.6)},${f(ty - 4)},${f(wx + s * 2.7)},${f(ty + 4.6)},${f(wx - s * 2.6)},${f(ty + 4.7)}" fill="none" stroke="${col.skinD}" stroke-width="1.4" stroke-linecap="round" opacity=".42"/>`;
    fe += `<ellipse cx="${f(nx + s * n.w * 0.46)}" cy="${f(ty + 4.4)}" rx="2.7" ry="1.4" transform="rotate(${s * 18} ${f(nx + s * n.w * 0.46)} ${f(ty + 4.4)})" fill="${col.nostril}" opacity=".85"/>`;
  }
  fe += `<ellipse cx="${f(nx - 1.8)}" cy="${f(ty - 2.3)}" rx="2.6" ry="1.6" fill="#fff" opacity=".35"/>`;
  // philtrum
  fe += `<path d="M${HX - 2.6},${f(ty + 8)}L${HX - 3.4},${f(g.mouthY - 5)}M${HX + 2.6},${f(ty + 8)}L${HX + 3.4},${f(g.mouthY - 5)}" stroke="${col.skinD}" stroke-width="1" opacity=".22" fill="none"/>`;
  fe += `<path d="M${HX},${f(ty + 9)}L${HX},${f(g.mouthY - 5)}" stroke="#fff" stroke-width="2" opacity=".08"/>`;
  // nasolabial folds (stronger with age and smiles)
  const fl = 0.35 + age * 0.65; // fold length grows with age
  fe += `<g data-p="folds" opacity="${f(0.08 + age * 0.45)}" fill="none" stroke="${col.skinD}" stroke-width="1.3" stroke-linecap="round">` +
    `<path d="M${f(nx - n.w - 2)},${f(ty + 1)}Q${f(HX - g.mouthW - 9)},${f(ty + 1 + (g.mouthY - ty) * 0.5 * fl)},${f(HX - g.mouthW - 6 + 3 * (1 - fl))},${f(ty + 1 + (g.mouthY + 4 - ty) * fl)}"/>` +
    `<path d="M${f(nx + n.w + 2)},${f(ty + 1)}Q${f(HX + g.mouthW + 9)},${f(ty + 1 + (g.mouthY - ty) * 0.5 * fl)},${f(HX + g.mouthW + 6 - 3 * (1 - fl))},${f(ty + 1 + (g.mouthY + 4 - ty) * fl)}"/></g>`;
  if (age > 0.6) {
    fe += `<path d="M${HX - g.mouthW - 4},${g.mouthY + 6}q-2,8,1,14M${HX + g.mouthW + 4},${g.mouthY + 6}q2,8,-1,14" stroke="${col.skinD}" stroke-width="1" fill="none" opacity="${f(age * 0.3)}"/>`;
  }

  // freckles / mole / scar
  if (t.freckles) {
    let dots = '';
    for (let i = 0; i < 46; i++) {
      const side = i % 2 ? 1 : -1;
      const x = HX + side * (6 + R() * 32), y = 156 + R() * 20 - Math.abs(x - HX) * 0.08;
      dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.55 + R() * 0.85)}"/>`;
    }
    fe += `<g fill="${shade(skin, -0.38)}" opacity=".6">${dots}</g>`;
  }
  if (t.mole) {
    const [mx, my] = t.mole === true ? [HX + 22, g.mouthY - 7] : t.mole;
    fe += `<circle cx="${mx}" cy="${my}" r="1.7" fill="${shade(skin, -0.65)}"/>`;
  }
  if (t.scar) {
    fe += `<path d="M${HX + 31},124l-5,40" stroke="${shade(skin, -0.3)}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>` +
      `<path d="M${HX + 31},124l-5,40" stroke="#fff" stroke-width=".8" opacity=".3"/>` +
      `<path d="M${HX + 26},133l9,2M${HX + 25},143l9,2M${HX + 24},153l9,2" stroke="${shade(skin, -0.3)}" stroke-width="1.2" opacity=".5"/>`;
  }
  if (t.beautyMark) fe += `<circle cx="${HX - 30}" cy="184" r="1.6" fill="#2a1410"/>`;

  // facial hair: beards under the mouth, moustaches over it
  const fh = facialHair(t, g, col, u);
  fe += fh.under;

  // ---- mouth ----
  const ms = mouthShapes(g, t, { open: m0.mo, smL: m0.smL, smR: m0.smR, w: m0.mw });
  const my = g.mouthY;
  fe += `<g data-p="mouth">` +
    `<clipPath id="${u}mclip"><path data-p="mclip" d="${ms.inner}"/></clipPath>` +
    `<path data-p="minner" d="${ms.inner}" fill="${url('mouthIn')}"/>` +
    `<g clip-path="url(#${u}mclip)">` +
    `<g data-p="tongue" transform="translate(0 ${f(ms.lowTeethDy)})"><ellipse cx="${HX}" cy="${my + 7}" rx="${f(g.mouthW * 0.62)}" ry="5.5" fill="${url('tongue')}"/><path d="M${HX},${my + 3}v5" stroke="#8a2a2e" stroke-width=".8" opacity=".5"/></g>` +
    `<g data-p="lteeth" transform="translate(0 ${f(ms.lowTeethDy)})"><rect x="${f(HX - g.mouthW * 0.7)}" y="${my - 3}" width="${f(g.mouthW * 1.4)}" height="5" rx="2" fill="${url('teeth')}"/></g>` +
    `<g data-p="teeth" transform="translate(0 ${f(ms.teethDy)})"><rect x="${f(HX - g.mouthW * 0.92)}" y="${my - 2}" width="${f(g.mouthW * 1.84)}" height="7.5" rx="2.2" fill="${url('teeth')}"/>` +
    `<path d="M${HX},${my - 1}v6.5M${HX - 5},${my - 1}v5.8M${HX + 5},${my - 1}v5.8M${HX - 9.5},${my}v4.4M${HX + 9.5},${my}v4.4M${HX - 13},${my + 0.5}v3.5M${HX + 13},${my + 0.5}v3.5" stroke="#b4a493" stroke-width=".6" opacity=".7"/>` +
    (t.goldTooth ? `<rect x="${HX + 5.3}" y="${my - 1.5}" width="4" height="6.6" rx="1" fill="${url('gold')}"/>` : '') +
    (t.fangs ? `<path d="M${HX - 10},${my + 4}l1.4,3.6l1.4,-3.6M${HX + 7.2},${my + 4}l1.4,3.6l1.4,-3.6" fill="#fffdf6"/>` : '') +
    `</g></g>` +
    `<path data-p="lupper" d="${ms.upper}" fill="${url('lipU')}"/>` +
    `<path data-p="llower" d="${ms.lower}" fill="${url('lipL')}"/>` +
    `<path data-p="mline" d="${ms.line}" fill="none" stroke="${col.mouthLine}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>` +
    `<path data-p="dimples" d="${ms.dimples}" fill="none" stroke="${col.skinD}" stroke-width="1" stroke-linecap="round" opacity=".35"/>` +
    `<g data-p="lhi" transform="translate(0 ${f(ms.hiDy - 2.6)})"><ellipse cx="${HX + 3}" cy="${f(my + 3.6)}" rx="${f(g.mouthW * 0.34)}" ry="1.4" fill="#fff" opacity="${t.gloss ? 0.55 : 0.22}"/></g>` +
    `<ellipse cx="${HX}" cy="${f(my + 13)}" rx="8" ry="2.4" fill="${col.skinD}" opacity=".16"/>` +
    `</g>`;
  fe += fh.over;
  out.features = fe;
  out.jaw = fh.jaw;
  out.mouthInit = ms;
  return out;
}

// ---- facial hair ------------------------------------------------------------------------

function hairStrands(R, n, x0, x1, y0, y1, len, colr, op, w = 0.8, slant = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
    d += `M${f(x)},${f(y)}q${f(slant * 0.5 + (R() - 0.5))},${f(len * 0.5)},${f(slant + (R() - 0.5) * 1.5)},${f(len * (0.6 + R() * 0.6))}`;
  }
  return `<path d="${d}" stroke="${colr}" stroke-width="${w}" opacity="${op}" stroke-linecap="round" fill="none"/>`;
}

function facialHair(t, g, col, u) {
  const R = rng(t.seed * 13 + 5);
  const my = g.mouthY, mw = g.mouthW;
  const hc = col.beard, hd = shade(hc, -0.38), hl = shade(hc, 0.35);
  const G = `url(#${u}beardG)`;
  let under = '', over = '', jaw = '';
  const stache = (thick, droop, curl, wide = 5) => {
    const y = my - 5;
    const d = `M${HX},${y - 4.5 - thick * 0.3}` +
      `C${HX + 8},${y - 7 - thick * 0.6},${HX + mw + 4},${y - 4},${HX + mw + wide + curl},${y + droop}` +
      (curl ? `c${curl * 0.9},-1,${curl * 1.1},-7,${curl * 0.2},-10c-1,3,-2,5,-4,5` : '') +
      `C${HX + mw - 2},${y + 1 + thick * 0.2},${HX + 8},${y + 0.5},${HX},${y + 1.5}` +
      `C${HX - 8},${y + 0.5},${HX - mw + 2},${y + 1 + thick * 0.2},${HX - mw - wide - curl},${y + droop}` +
      (curl ? `c${-curl * 0.9},-1,${-curl * 1.1},-7,${-curl * 0.2},-10c1,3,2,5,4,5` : '') +
      `C${HX - mw - 4},${y - 4},${HX - 8},${y - 7 - thick * 0.6},${HX},${y - 4.5 - thick * 0.3}Z`;
    let s = '';
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1, k = R();
      const x0 = HX + side * (1 + k * (mw + wide - 2));
      s += `M${f(x0)},${f(y - 5 - thick * 0.3 + k * 2)}q${f(side * 2)},${f(3 + thick * 0.4)},${f(side * (3 + k * 3))},${f(5 + droop * k * 0.6)}`;
    }
    return `<path d="${d}" fill="${G}" stroke="${hd}" stroke-width=".6"/>` +
      `<path d="${s}" stroke="${hl}" stroke-width=".7" opacity=".45" fill="none" stroke-linecap="round"/>` +
      `<path d="${s}" stroke="${hd}" stroke-width=".6" opacity=".35" fill="none" transform="translate(1 1)"/>`;
  };
  const fullBeard = (len, w) => {
    const d =
      `M${HX - g.cw + 2},148C${HX - g.cw + 1},175,${HX - g.jw - 5},${g.jawY - 2},${HX - g.jw - 1},${g.jawY + 6}` +
      `C${HX - g.jw + 2},${g.chinY + len * 0.6},${HX - w},${g.chinY + len},${HX},${g.chinY + len + 3}` +
      `C${HX + w},${g.chinY + len},${HX + g.jw - 2},${g.chinY + len * 0.6},${HX + g.jw + 1},${g.jawY + 6}` +
      `C${HX + g.jw + 5},${g.jawY - 2},${HX + g.cw - 1},175,${HX + g.cw - 2},148` +
      `L${HX + g.cw - 7},150C${HX + g.cw - 10},170,${HX + mw + 12},${my - 8},${HX + mw + 3},${my - 2}` +
      `C${HX + mw + 5},${my + 10},${HX + 8},${my + 12},${HX},${my + 12}C${HX - 8},${my + 12},${HX - mw - 5},${my + 10},${HX - mw - 3},${my - 2}` +
      `C${HX - mw - 12},${my - 8},${HX - g.cw + 10},170,${HX - g.cw + 7},150Z`;
    return `<path d="${d}" fill="${G}" stroke="${hd}" stroke-width=".7"/>` +
      hairStrands(R, 110, HX - g.jw, HX + g.jw, 178, g.chinY + len - 4, 5, hl, 0.32, 0.8) +
      hairStrands(R, 70, HX - g.jw, HX + g.jw, 182, g.chinY + len - 2, 5, hd, 0.45, 0.8) +
      `<path d="M${HX - 10},${g.chinY + len - 4}q10,6,20,0" stroke="${hl}" stroke-width="2" fill="none" opacity=".25"/>`;
  };
  switch (t.facial) {
    case 'stubble': {
      let d = '';
      for (let i = 0; i < 1100; i++) {
        const x = HX + (R() * 2 - 1) * g.cw, y = 152 + R() * (g.chinY - 150);
        const k = (y - 150) / (g.chinY - 150);
        if (R() > k * k * 1.7) continue;
        const half = y < g.jawY ? g.cw - (y - 150) * ((g.cw - g.jw) / (g.jawY - 150)) : g.jw - (y - g.jawY) * ((g.jw - g.chw) / (g.chinY - g.jawY + 1));
        if (Math.abs(x - HX) > half - 2) continue;
        if (y < my + 9 && y > my - 9 && Math.abs(x - HX) < mw + 1) continue;
        if (y < g.nose.tip + 6 && Math.abs(x - HX) < g.nose.w + 6) continue;
        d += `M${f(x)},${f(y)}h.01`;
      }
      under += `<path d="${d}" stroke="${hd}" stroke-width="1" stroke-linecap="round" opacity=".42"/>`;
      break;
    }
    case 'walrus':
      over += stache(5, 7, 0, 7);
      break;
    case 'handlebar':
      over += stache(2.2, -1, 7, 4);
      break;
    case 'muttonchops': {
      // big side whiskers joined to a moustache, chin shaved
      for (const s of [-1, 1]) {
        const x0 = HX + s * (g.cw - 1);
        const d = `M${x0},128C${x0 + s * 6},150,${x0 + s * 7},176,${HX + s * (g.jw + 6)},${g.jawY + 8}` +
          `C${HX + s * (g.jw - 2)},${g.jawY + 16},${HX + s * (mw + 12)},${my + 10},${HX + s * (mw + 6)},${my - 2}` +
          `C${HX + s * (mw + 14)},${my - 10},${HX + s * (g.cw - 10)},170,${HX + s * (g.cw - 8)},132Z`;
        under += `<path d="${d}" fill="${G}" stroke="${hd}" stroke-width=".7"/>`;
        let st = '';
        for (let i = 0; i < 40; i++) {
          const k = R();
          const x = HX + s * (g.cw - 6 - k * 14 + R() * 6), y = 136 + k * 66;
          st += `M${f(x)},${f(y)}q${f(s * 3)},5,${f(s * (1 + R() * 4))},${f(9 + R() * 4)}`;
        }
        under += `<path d="${st}" stroke="${hl}" stroke-width=".8" opacity=".55" fill="none"/>`;
        under += `<path d="${st}" stroke="${hd}" stroke-width=".7" opacity=".3" fill="none" transform="translate(${s * 1.5} 1)"/>`;
      }
      over += stache(4, 4, 2, 8);
      break;
    }
    case 'goatee':
      over += stache(1.6, 5, 0);
      jaw += `<path d="M${HX - 11},${my + 8}C${HX - 13},${g.chinY},${HX - 7},${g.chinY + 11},${HX},${g.chinY + 13}C${HX + 7},${g.chinY + 11},${HX + 13},${g.chinY},${HX + 11},${my + 8}C${HX + 6},${my + 12},${HX - 6},${my + 12},${HX - 11},${my + 8}Z" fill="${G}"/>` +
        hairStrands(R, 30, HX - 10, HX + 10, my + 10, g.chinY + 8, 4, hl, 0.35, 0.8);
      break;
    case 'beard':
      under += fullBeard(16, 26);
      over += stache(3, 6, 0);
      break;
    case 'bigbeard':
      under += fullBeard(34, 34);
      over += stache(4, 7, 0, 6);
      break;
    default:
  }
  return { under, over, jaw };
}

export { mix };
