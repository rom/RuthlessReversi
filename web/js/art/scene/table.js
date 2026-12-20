// The table in front of the player: the surface from tableTop to the bottom of
// the screen, in perspective, with a venue-specific material and a few props
// placed around (never under) the board.
//
// Style options (venue definition `table`):
//   shape: 'rect' | 'round'
//   color, color2       base colours (near / far)
//   tex: 'grain'|'marble'|'leather'|'weave'|'fine'|'planks', texAlpha, tileM
//   gloss: 0..1         mirror reflection of the room
//   edge: '#hex'        colour of the far edge highlight
//   inlay: { color, tex, margin, line }   inset panel (leather, felt ...)
//   led: '#hex'         glowing edge strip (game room)
//   rings: n            beer / glass rings
//   gold: bool          gold trim line
//   mosaic: bool        tiled top (garden)
//   slats: bool         teak slats (garden)
//   light: '#hex', lightA   pool of light on the table
//   props: [names]      'discbox','teacup','espresso','mug','pint','brandy','martini','champagne',
//                       'soda','candle','vase','chessclock','ashtray','croissant','books','controller','whisky'

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, roundRect, poly, clamp, makeCanvas, blurred,
  TEX, mapFloor, makeRng, drawFlame, shadowBlob, drawBlossom, makeLayer, tintLayer,
} from './kit.js';

export function tableGeom(env, cam, style = {}) {
  const { W, H, layout } = env;
  const tt = layout.tableTop;
  const b = layout.boardRect;
  let hz = cam.hz;
  if (hz > tt - H * 0.05) hz = tt - H * 0.05;
  const vx = W / 2;
  const shape = style.shape || 'rect';
  const geom = { shape, tableTop: tt, hz, vx, W, H, style, b, anims: [], props: [] };
  const far = Math.min(Math.max(b.w * 0.66, W * 0.4, 260 * env.s), W * 0.62);
  if (shape === 'round') {
    geom.cx = vx;
    geom.ry = Math.max((H - tt) * 1.25, H * 0.3);
    geom.cy = tt + geom.ry;
    geom.rx = Math.max(far * 1.25, b.w * 0.75);
  } else {
    geom.xl = vx - far;
    geom.xr = vx + far;
    const k = (H + 2 - hz) / (tt - hz);
    geom.xlN = vx + (geom.xl - vx) * k;
    geom.xrN = vx + (geom.xr - vx) * k;
  }
  // px per cm at a screen row, anchored to the board size (a board is ~42 cm)
  const ref = Math.max(tt + (H - tt) * 0.5, hz + 20);
  const base = clamp(b.w / 60, 2, H / 85);
  geom.ppc = (y) => base * clamp((y - hz) / (ref - hz), 0.6, 1.3);
  // foreshortening of round things lying on the table
  geom.er = (y) => Math.sin(Math.atan(Math.max(0.08, (y - hz) / cam.f) * 1.4));
  placeProps(env, geom, style.props || []);
  return geom;
}

/** Adds the table outline to the current path (no beginPath). */
export function tablePath(g, geom) {
  const { tableTop: tt, H } = geom;
  if (geom.shape === 'round') {
    g.moveTo(geom.cx + geom.rx, geom.cy);
    g.ellipse(geom.cx, geom.cy, geom.rx, geom.ry, 0, 0, Math.PI * 2);
  } else {
    const r = Math.min(18, (geom.xr - geom.xl) * 0.02);
    g.moveTo(geom.xl + r, tt);
    g.lineTo(geom.xr - r, tt);
    g.quadraticCurveTo(geom.xr, tt, geom.xr + (geom.xrN - geom.xr) * (r * 1.5 / (H - tt)), tt + r * 1.5);
    g.lineTo(geom.xrN, H + 2);
    g.lineTo(geom.xlN, H + 2);
    g.lineTo(geom.xl - (geom.xl - geom.xlN) * (r * 1.5 / (H - tt)), tt + r * 1.5);
    g.quadraticCurveTo(geom.xl, tt, geom.xl + r, tt);
    g.closePath();
  }
}

function insetPath(g, geom, m) {
  // m: inset in px at the far edge (grows towards the viewer)
  const { tableTop: tt, H, hz } = geom;
  g.beginPath();
  if (geom.shape === 'round') {
    g.ellipse(geom.cx, geom.cy + m * 0.6, geom.rx - m * 2.2, geom.ry - m * 0.6, 0, 0, Math.PI * 2);
  } else {
    const k = (H - hz) / (tt - hz);
    const y0 = tt + m;
    const kk = (y0 - hz) / (tt - hz);
    const xl = geom.vx + (geom.xl - geom.vx) * kk + m * 1.8 * kk;
    const xr = geom.vx + (geom.xr - geom.vx) * kk - m * 1.8 * kk;
    const xlN = geom.vx + (geom.xl - geom.vx) * k + m * 1.8 * k;
    const xrN = geom.vx + (geom.xr - geom.vx) * k - m * 1.8 * k;
    g.moveTo(xl, y0);
    g.lineTo(xr, y0);
    g.lineTo(xrN, H + 4);
    g.lineTo(xlN, H + 4);
    g.closePath();
  }
}

// ---------------------------------------------------------------------------

export function bakeTable(g, env, cam, style = {}, geom, layer, tint) {
  const { W, H, s } = env;
  const tt = geom.tableTop;
  const b = geom.b;
  const col = style.color ?? '#6a4428';
  const col2 = style.color2 ?? lighten(col, 0.1);

  // grab the room just above the table for reflections before we paint over it
  let refl = null;
  if (style.gloss) {
    const R = Math.min(tt, (H - tt) * 1.1);
    const dpr = env.dpr;
    const src = makeCanvas(W * dpr, R * dpr);
    const sg = src.getContext('2d');
    sg.translate(0, R * dpr);
    sg.scale(1, -1);
    sg.drawImage(layer.canvas, 0, (tt - R) * dpr, W * dpr, R * dpr, 0, 0, W * dpr, R * dpr);
    refl = { c: blurred(src, 3 + style.gloss * 3), R };
  }

  // contact shadow of the table on the floor beside it
  g.save();
  g.beginPath();
  tablePath(g, geom);
  g.shadowColor = 'rgba(0,0,0,0.65)';
  g.shadowBlur = 40 * s * env.dpr;
  g.shadowOffsetY = 18 * s * env.dpr;
  g.fillStyle = css(darken(col, 0.6));
  g.fill();
  g.restore();

  g.save();
  g.beginPath();
  tablePath(g, geom);
  g.clip();
  // base colour: lighter far away (catching the room light), darker near
  g.fillStyle = linear(g, 0, tt, 0, H, [[0, col2], [0.5, col], [1, darken(col, 0.25)]]);
  g.fillRect(0, tt - 2, W, H - tt + 4);

  // material
  const surfY = cam.EH - 0.5;
  const tcam = { ...cam, hz: geom.hz, zAtRow: (y, Y) => (cam.f * (cam.EH - Y)) / (y - geom.hz) };
  if (style.slats) drawSlats(g, env, geom, style, tcam, surfY);
  else if (style.mosaic) drawMosaic(g, env, geom, style);
  else if (style.tex) {
    const tex = TEX[style.tex]();
    mapFloor(g, tcam, tex, { y0: tt - 2, y1: H + 2, Y: surfY, tileM: style.tileM ?? 0.6, alpha: style.texAlpha ?? 0.55, W, xoff: style.xoff ?? 0.13 });
  }

  if (style.boards) seams(g, env, geom, style.boards, style.seamA ?? 0.4);

  // inlay panel
  if (style.inlay) {
    const m = (style.inlay.margin ?? 0.06) * (H - tt);
    insetPath(g, geom, m);
    g.save();
    g.fillStyle = linear(g, 0, tt, 0, H, [[0, lighten(style.inlay.color, 0.08)], [1, darken(style.inlay.color, 0.2)]]);
    g.fill();
    g.clip();
    if (style.inlay.tex) mapFloor(g, tcam, TEX[style.inlay.tex](), { y0: tt, y1: H + 2, Y: surfY, tileM: 0.25, alpha: 0.5, W });
    // tooled border just inside the inlay
    if (style.inlay.line) {
      insetPath(g, geom, m + 6 * s);
      g.strokeStyle = css(style.inlay.line, 0.7);
      g.lineWidth = 1.6 * s;
      g.stroke();
    }
    g.restore();
    insetPath(g, geom, m);
    g.strokeStyle = css('#000000', 0.45);
    g.lineWidth = 2.5 * s;
    g.stroke();
    g.strokeStyle = css(style.inlay.edge ?? '#e8c070', 0.35);
    g.lineWidth = 1 * s;
    g.stroke();
  }

  // mirror reflection of the room
  if (refl) {
    const tmp = makeCanvas(W * env.dpr, refl.R * env.dpr);
    const tg = tmp.getContext('2d');
    tg.drawImage(refl.c, 0, 0, tmp.width, tmp.height);
    tg.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
    tg.globalCompositeOperation = 'destination-in';
    tg.fillStyle = linear(tg, 0, 0, 0, refl.R, [[0, '#000000', 1], [0.35, '#000000', 0.45], [1, '#000000', 0]]);
    tg.fillRect(0, 0, W, refl.R);
    g.save();
    g.globalAlpha = 0.18 + style.gloss * 0.42;
    g.globalCompositeOperation = 'screen';
    // the reflection is compressed vertically by perspective
    g.drawImage(tmp, 0, tt, W, refl.R * 0.85);
    g.restore();
  }

  // beer / glass rings
  if (style.rings) {
    const r = makeRng(77);
    for (let i = 0; i < style.rings; i++) {
      const y = tt + (H - tt) * r.range(0.1, 0.95);
      let x = r() < 0.5 ? r.range(0, b.x) : r.range(b.x + b.w, W);
      if (b.x < 40) x = r.range(0, W);
      const p = geom.ppc(y), e = geom.er(y);
      const rr = p * r.range(3.5, 4.5);
      g.strokeStyle = css('#1a0c04', r.range(0.12, 0.28));
      g.lineWidth = p * r.range(0.25, 0.5);
      g.beginPath();
      g.ellipse(x, y, rr, rr * e, 0, r.range(0, 1), r.range(4, 6.3));
      g.stroke();
      g.strokeStyle = css('#e8c890', 0.06);
      g.lineWidth = p * 0.15;
      g.beginPath();
      g.ellipse(x, y - p * 0.2, rr * 0.92, rr * e * 0.92, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // time-of-day / mood tint of the table surface
  if (tint) {
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = css(tint);
    g.fillRect(0, tt - 2, W, H - tt + 4);
    g.restore();
  }

  // pool of light around the board, darker corners
  const lc = style.light ?? '#ffd8a0';
  const bx = b.x + b.w / 2, by = clamp(b.y + b.h * 0.6, tt, H);
  glowEllipse(g, bx, by, Math.max(b.w, W * 0.3) * 1.1, (H - tt) * 0.9, lc, style.lightA ?? 0.22);
  g.fillStyle = linear(g, 0, tt, 0, H, [[0, '#000000', 0.0], [0.55, '#000000', 0.12], [1, '#000000', 0.45]]);
  g.fillRect(0, tt, W, H - tt);
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#000000', 0.35], [0.25, '#000000', 0], [0.75, '#000000', 0], [1, '#000000', 0.35]]);
  g.fillRect(0, tt, W, H - tt);

  // LED strip along the far edge (game room)
  if (style.led) {
    g.fillStyle = linear(g, 0, tt, 0, tt + 14 * s, [[0, style.led, 0.5], [1, style.led, 0]]);
    g.fillRect(0, tt, W, 14 * s);
  }
  g.restore();

  // far edge: bevel highlight + shadow line
  const edge = style.edge ?? lighten(col, 0.4);
  g.save();
  g.beginPath();
  tablePath(g, geom);
  g.clip();
  g.strokeStyle = css(edge, 0.85);
  g.lineWidth = Math.max(1, 2.2 * s);
  g.beginPath();
  tablePath(g, geom);
  g.stroke();
  g.strokeStyle = css('#000000', 0.35);
  g.lineWidth = Math.max(1, 1.5 * s);
  g.translate(0, 3 * s);
  g.beginPath();
  tablePath(g, geom);
  g.stroke();
  g.restore();
  if (style.gold) {
    g.save();
    g.beginPath();
    tablePath(g, geom);
    g.clip();
    insetPath(g, geom, 10 * s);
    g.strokeStyle = linear(g, 0, 0, W, 0, [[0, '#8a6a20'], [0.3, '#f8e08a'], [0.5, '#c8a040'], [0.7, '#fff0b0'], [1, '#8a6a20']]);
    g.lineWidth = 2.5 * s;
    g.stroke();
    g.restore();
  }
  if (style.led) {
    g.save();
    g.strokeStyle = css(lighten(style.led, 0.6));
    g.lineWidth = 2.5 * s;
    g.beginPath();
    tablePath(g, geom);
    g.stroke();
    g.restore();
    glowEllipse(g, W / 2, tt, W * 0.6, 22 * s, style.led, 0.7);
  }

  // props on their own layer so the mood tint keeps their alpha
  if (geom.props.length) {
    const pl = makeLayer(W, H, env.dpr);
    for (const p of geom.props) drawProp(pl.g, env, geom, p);
    if (tint) tintLayer(pl, mix(tint, '#ffffff', 0.2));
    g.drawImage(pl.canvas, 0, 0, W, H);
  }
}

function drawSlats(g, env, geom, style, tcam, surfY) {
  const { W, H } = env;
  const tt = geom.tableTop;
  const tex = TEX.grain();
  mapFloor(g, tcam, tex, { y0: tt, y1: H + 2, Y: surfY, tileM: 0.5, alpha: 0.6, W, xoff: 0.1 });
  seams(g, env, geom, 13, 0.75);
  void style;
}

function seams(g, env, geom, n, alpha) {
  const { H } = env;
  const tt = geom.tableTop;
  const half = geom.shape === 'round' ? geom.rx : geom.xr - geom.vx;
  g.strokeStyle = css('#1a0e06', alpha);
  for (let i = -n; i <= n; i++) {
    const xf = geom.vx + (i / n) * half * 1.05;
    const k = (H - geom.hz) / (tt - geom.hz);
    const xn = geom.vx + (xf - geom.vx) * k;
    g.lineWidth = Math.max(1, 2.5 * env.s);
    g.beginPath();
    g.moveTo(xf, tt);
    g.lineTo(xn, H);
    g.stroke();
    g.strokeStyle = css('#ffe0b0', alpha * 0.15);
    g.beginPath();
    g.moveTo(xf + 1.5 * env.s, tt);
    g.lineTo(xn + 1.5 * env.s * ((H - geom.hz) / (tt - geom.hz)), H);
    g.stroke();
    g.strokeStyle = css('#1a0e06', alpha);
  }
}

function drawMosaic(g, env, geom, style) {
  const { W, H } = env;
  const tt = geom.tableTop;
  const r = makeRng(31);
  const pal = style.palette ?? ['#2f6f8f', '#e8e0c8', '#c8603a', '#3f8a5a', '#e8b84a', '#1f4a6a'];
  // tiles in perspective rows
  const hz = geom.hz;
  for (let y = tt; y < H;) {
    const p = geom.ppc(y);
    const th = Math.max(2, p * 2.2 * geom.er(y) * 1.6);
    const tw = p * 2.2;
    for (let x = -tw + ((y * 7) % tw); x < W + tw; x += tw) {
      const d = Math.hypot((x - W / 2) / W, (y - (tt + H) / 2) / H);
      const c = d < 0.12 ? pal[0] : r.pick(pal);
      g.fillStyle = css(mix(c, '#000000', r.range(0, 0.2)));
      g.fillRect(x + 0.6, y + 0.4, tw - 1.2, th - 0.8);
    }
    y += th;
    void hz;
  }
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

const PROP_SIZE = {
  // [width cm, height cm]
  discbox: [22, 7], teacup: [14, 8], espresso: [12, 7], mug: [11, 11], pint: [9, 17], brandy: [10, 14],
  martini: [10, 16], champagne: [6, 22], soda: [7, 12], candle: [8, 16], vase: [12, 26], chessclock: [17, 11],
  ashtray: [13, 5], croissant: [18, 5], books: [20, 9], controller: [15, 5], whisky: [9, 9], lantern: [11, 24],
  popcorn: [16, 12], scorepad: [14, 3],
};

function placeProps(env, geom, list) {
  const { W, H } = env;
  const tt = geom.tableTop;
  const b = geom.b;
  const pad = 10 * env.s;
  const slots = [];
  const yBottomBand = H - (H - tt) * 0.16;
  // beside the board
  const sideTop = Math.max(tt + (H - tt) * 0.25, b.y + b.h * 0.25);
  if (b.x > 40) {
    slots.push({ x0: pad, x1: b.x - pad, y0: sideTop, y1: H - pad, name: 'left' });
    slots.push({ x0: b.x + b.w + pad, x1: W - pad, y0: sideTop, y1: H - pad, name: 'right' });
  }
  // below the board
  const below = H - (b.y + b.h);
  if (below > 30) {
    slots.push({ x0: pad, x1: W * 0.48, y0: Math.max(tt, b.y + b.h + pad), y1: H - pad, name: 'belowL' });
    slots.push({ x0: W * 0.52, x1: W - pad, y0: Math.max(tt, b.y + b.h + pad), y1: H - pad, name: 'belowR' });
  }
  // far corners of the table (next to the opponent)
  if (b.x > 40 && b.y + b.h * 0.2 > tt) {
    slots.push({ x0: pad, x1: b.x - pad, y0: tt + 4, y1: b.y + b.h * 0.2, name: 'farL' });
    slots.push({ x0: b.x + b.w + pad, x1: W - pad, y0: tt + 4, y1: b.y + b.h * 0.2, name: 'farR' });
  }
  const used = new Set();
  const placed = [];
  let i = 0;
  for (const name of list) {
    const sz = PROP_SIZE[name] || [10, 10];
    // alternate sides: first prop left, second right ...
    const order = slots.slice().sort((a, c) => pref(a, i) - pref(c, i));
    for (const sl of order) {
      if (used.has(sl.name)) continue;
      // choose y: lower part of the slot, but the prop must fit
      let y = Math.min(sl.y1 - (sl.y1 - sl.y0) * 0.18, yBottomBand);
      y = Math.max(y, sl.y0 + 4);
      const p = geom.ppc(y);
      const w = sz[0] * p, h = sz[1] * p;
      if (w > (sl.x1 - sl.x0) * 0.95) continue;
      if (h * 0.85 > sl.y1 - sl.y0 && sl.y1 - sl.y0 < 40) continue;
      if (y - h < tt - (H - tt) * 0.8) continue;
      const cxs = (sl.x0 + sl.x1) / 2;
      // nudge towards the outer edge for a natural spread
      const out = sl.name.endsWith('L') || sl.name === 'left' ? -1 : 1;
      const cands = [
        clamp(cxs + out * (sl.x1 - sl.x0 - w) * 0.25, sl.x0 + w / 2, sl.x1 - w / 2),
        clamp(cxs - out * (sl.x1 - sl.x0 - w) * 0.3, sl.x0 + w / 2, sl.x1 - w / 2),
        clamp(cxs, sl.x0 + w / 2, sl.x1 - w / 2),
      ];
      // never overlap a prop already placed (slots can share space)
      const x = cands.find((cx) => !placed.some((r) => cx - w / 2 < r[2] + pad && cx + w / 2 > r[0] - pad && y - h < r[3] + pad && y > r[1] - pad));
      if (x === undefined) continue;
      placed.push([x - w / 2, y - h, x + w / 2, y]);
      geom.props.push({ name, x, y, p, e: geom.er(y), seed: i * 17 + 3 });
      used.add(sl.name);
      break;
    }
    i++;
  }
  // further from the viewer first so overlapping is natural
  geom.props.sort((a, c) => a.y - c.y);
}
function pref(sl, i) {
  const left = sl.name === 'left' || sl.name.endsWith('L');
  const rank = { left: 0, right: 0, belowL: 1, belowR: 1, farL: 2, farR: 2 }[sl.name] ?? 3;
  return rank * 2 + ((i % 2 === 0) === left ? 0 : 1);
}

function ell(g, x, y, rx, ry) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
}

/** Glass body: vertical profile function prof(t)->half-width (cm), t 0 bottom .. 1 top. */
function glassShape(g, x, y, p, e, hcm, prof, o = {}) {
  const n = 18;
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = prof(t) * p;
    L.push([x - w, y - t * hcm * p]);
    R.push([x + w, y - t * hcm * p]);
  }
  // liquid
  if (o.fill) {
    const lt = o.level ?? 0.6;
    const k = Math.round(lt * n);
    g.beginPath();
    g.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= k; i++) g.lineTo(L[i][0], L[i][1]);
    for (let i = k; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
    g.closePath();
    g.fillStyle = linear(g, x - prof(lt) * p, 0, x + prof(lt) * p, 0, [[0, darken(o.fill, 0.4)], [0.35, lighten(o.fill, 0.15)], [0.7, o.fill], [1, darken(o.fill, 0.5)]]);
    g.globalAlpha = o.fillA ?? 0.92;
    g.fill();
    g.globalAlpha = 1;
    const ww = prof(lt) * p;
    g.fillStyle = css(o.top ?? lighten(o.fill, 0.3), 0.9);
    ell(g, x, L[k][1], ww, ww * e);
    g.fill();
  }
  // glass walls
  g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (const q of L) g.lineTo(q[0], q[1]);
  for (let i = n; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  g.fillStyle = css('#ffffff', 0.06);
  g.fill();
  g.strokeStyle = css('#ffffff', 0.35);
  g.lineWidth = Math.max(0.6, p * 0.12);
  g.stroke();
  // rim
  const tw = prof(1) * p;
  g.strokeStyle = css('#ffffff', 0.55);
  ell(g, x, y - hcm * p, tw, tw * e);
  g.stroke();
  // highlight streak
  g.strokeStyle = css('#ffffff', 0.55);
  g.lineWidth = Math.max(0.6, p * 0.35);
  g.beginPath();
  for (let i = 3; i < n - 2; i++) {
    const q = L[i];
    const w = prof(i / n) * p;
    if (i === 3) g.moveTo(q[0] + w * 0.35, q[1]);
    else g.lineTo(q[0] + w * 0.35, q[1]);
  }
  g.stroke();
}

function drawProp(g, env, geom, pr) {
  const { x, y, p, e, name } = pr;
  // contact shadow
  const sz = PROP_SIZE[name] || [10, 10];
  shadowBlob(g, x + p * 1.5, y + p * 0.4, sz[0] * p * 0.62, sz[0] * p * 0.62 * e + p, 0.45);
  const r = makeRng(pr.seed + 99);
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  switch (name) {
    case 'discbox': drawDiscBox(g, x, y, p, e, r); break;
    case 'teacup': drawCup(g, x, y, p, e, { porcelain: true }); geom.anims.push({ type: 'steam', x, y: y - 6.2 * p, p, seed: pr.seed }); break;
    case 'espresso': drawCup(g, x, y, p, e, { small: true }); geom.anims.push({ type: 'steam', x, y: y - 5.6 * p, p: p * 0.8, seed: pr.seed }); break;
    case 'mug': drawMug(g, x, y, p, e); geom.anims.push({ type: 'steam', x, y: y - 10.5 * p, p, seed: pr.seed }); break;
    case 'pint':
      glassShape(g, x, y, p, e, 16, (t) => 3.2 + t * 1.0, { fill: '#c8861a', level: 0.86, top: '#f8eed8' });
      g.fillStyle = css('#f6ecd4');
      ell(g, x, y - 16 * p * 0.9, 4.1 * p, 4.1 * p * e + p * 0.6);
      g.fill();
      // condensation beads
      for (let i = 0; i < 40; i++) {
        g.fillStyle = css('#ffffff', r.range(0.15, 0.4));
        g.fillRect(x + r.range(-3, 3.6) * p, y - r.range(1, 13) * p, p * 0.25, p * 0.3);
      }
      geom.anims.push({ type: 'bubbles', x, y: y - p, w: 3 * p, h: 12 * p, p, seed: pr.seed });
      break;
    case 'whisky':
      glassShape(g, x, y, p, e, 8.5, () => 3.8, { fill: '#b8681a', level: 0.4 });
      g.fillStyle = css('#e8f4ff', 0.5);
      g.fillRect(x - 1.8 * p, y - 5.2 * p, 2.6 * p, 2.4 * p);
      break;
    case 'brandy':
      glassShape(g, x, y - 1.2 * p, p, e, 2.2, () => 0.35);
      g.fillStyle = css('#ffffff', 0.25);
      ell(g, x, y, 3 * p, 3 * p * e);
      g.fill();
      glassShape(g, x, y - 3.2 * p, p, e, 10, (t) => 1.8 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 3.2 - t * 1.0, { fill: '#9a4a12', level: 0.3 });
      break;
    case 'martini':
      glassShape(g, x, y - 0.1 * p, p, e, 8.5, () => 0.3);
      g.fillStyle = css('#ffffff', 0.25);
      ell(g, x, y, 3.2 * p, 3.2 * p * e);
      g.fill();
      glassShape(g, x, y - 8.5 * p, p, e, 7, (t) => 0.3 + t * 4.8, { fill: '#cfe8d8', level: 0.85, fillA: 0.5 });
      g.fillStyle = css('#4a7a2a');
      ell(g, x + 1.2 * p, y - 12.5 * p, 1 * p, 0.8 * p);
      g.fill();
      g.strokeStyle = css('#2a2010');
      g.lineWidth = p * 0.2;
      g.beginPath();
      g.moveTo(x - 2.5 * p, y - 15.5 * p);
      g.lineTo(x + 2 * p, y - 11.5 * p);
      g.stroke();
      break;
    case 'champagne':
      glassShape(g, x, y - 0.1 * p, p, e, 8, () => 0.28);
      g.fillStyle = css('#ffffff', 0.25);
      ell(g, x, y, 3 * p, 3 * p * e);
      g.fill();
      glassShape(g, x, y - 8 * p, p, e, 13, (t) => 0.4 + Math.sin(t * 1.4) * 2.1, { fill: '#f0d070', level: 0.82, fillA: 0.75 });
      geom.anims.push({ type: 'bubbles', x, y: y - 8.5 * p, w: 1.4 * p, h: 10 * p, p, seed: pr.seed, fine: true });
      break;
    case 'soda': drawSoda(g, x, y, p, e); break;
    case 'candle':
      drawCandleHolder(g, x, y, p, e);
      geom.anims.push({ type: 'flame', x, y: y - 13.5 * p, p, seed: pr.seed });
      break;
    case 'lantern':
      drawLantern(g, x, y, p, e);
      geom.anims.push({ type: 'flame', x, y: y - 8 * p, p: p * 0.8, seed: pr.seed, inLantern: true });
      break;
    case 'vase': drawVase(g, x, y, p, e, r); break;
    case 'chessclock': drawChessClock(g, x, y, p, e); geom.anims.push({ type: 'clock', x, y, p, e }); break;
    case 'ashtray':
      drawAshtray(g, x, y, p, e);
      geom.anims.push({ type: 'smoke', x: x + 4.5 * p, y: y - 2.5 * p, p, seed: pr.seed });
      break;
    case 'croissant': drawCroissantPlate(g, x, y, p, e); break;
    case 'books': drawBookStack(g, x, y, p, e, r); break;
    case 'controller': drawController(g, x, y, p, e); break;
    case 'popcorn': drawPopcorn(g, x, y, p, e, r); break;
    default: break;
  }
  g.restore();
}

function drawDiscStack(g, x, y, p, e, n, up) {
  const r = 1.7 * p, th = 0.42 * p;
  const dn = up === 'b' ? '#efece4' : '#161616';
  const tp = up === 'b' ? '#161616' : '#efece4';
  for (let i = 0; i < n; i++) {
    const yb = y - i * th;
    // side band: lower half bottom colour, upper half top colour
    g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, darken(dn, 0.35)], [0.35, lighten(dn, 0.1)], [1, darken(dn, 0.45)]]);
    g.beginPath();
    g.ellipse(x, yb, r, r * e, 0, 0, Math.PI);
    g.lineTo(x - r, yb - th / 2);
    g.lineTo(x + r, yb - th / 2);
    g.closePath();
    g.fill();
    g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, darken(tp, 0.35)], [0.35, lighten(tp, 0.12)], [1, darken(tp, 0.45)]]);
    g.beginPath();
    g.ellipse(x, yb - th / 2, r, r * e, 0, 0, Math.PI);
    g.lineTo(x - r, yb - th);
    g.lineTo(x + r, yb - th);
    g.closePath();
    g.fill();
  }
  const yt = y - n * th;
  g.fillStyle = radial(g, x - r * 0.35, yt - r * e * 0.4, 0, r * 1.3, [[0, lighten(tp, up === 'b' ? 0.28 : 0.05)], [1, up === 'b' ? tp : darken(tp, 0.12)]]);
  ell(g, x, yt, r, r * e);
  g.fill();
  g.strokeStyle = css(up === 'b' ? '#ffffff' : '#000000', 0.12);
  g.lineWidth = Math.max(0.5, p * 0.1);
  ell(g, x, yt, r * 0.8, r * e * 0.8);
  g.stroke();
}

function drawDiscBox(g, x, y, p, e, r) {
  const w = 13 * p, d = Math.max(3 * p, 8 * p * e), h = 2.2 * p;
  const x0 = x - w / 2;
  const wood = '#5a3018';
  // inner floor + walls of the open tray
  g.fillStyle = css(lighten(wood, 0.28));
  g.fillRect(x0, y - h - d, w, d);
  const wall = p * 0.7;
  g.fillStyle = linear(g, 0, y - h - d, 0, y - h, [[0, '#120804'], [1, '#2a160a']]);
  g.fillRect(x0 + wall, y - h - d + wall * e, w - wall * 2, d - wall * e * 1.5);
  // stacks inside (behind the front wall)
  drawDiscStack(g, x - w * 0.24, y - h - d * 0.45, p, e, 9, 'b');
  drawDiscStack(g, x + w * 0.24, y - h - d * 0.45, p, e, 8, 'w');
  // front face
  g.fillStyle = linear(g, 0, y - h, 0, y, [[0, lighten(wood, 0.18)], [1, darken(wood, 0.4)]]);
  g.fillRect(x0, y - h, w, h);
  g.strokeStyle = css('#000000', 0.2);
  g.lineWidth = Math.max(0.5, p * 0.1);
  for (let i = 1; i < 3; i++) {
    g.beginPath();
    g.moveTo(x0, y - h + (h * i) / 3);
    g.bezierCurveTo(x0 + w * 0.3, y - h + (h * i) / 3 + r.range(-1, 1) * p * 0.3, x0 + w * 0.7, y - h + (h * i) / 3 + r.range(-1, 1) * p * 0.3, x0 + w, y - h + (h * i) / 3);
    g.stroke();
  }
  g.fillStyle = css('#ffd8a0', 0.25);
  g.fillRect(x0, y - h, w, Math.max(1, p * 0.18));
  // brass name plate
  g.fillStyle = linear(g, x - 2 * p, 0, x + 2 * p, 0, [[0, '#8a6a20'], [0.5, '#f0d080'], [1, '#8a6a20']]);
  g.fillRect(x - 1.8 * p, y - h * 0.7, 3.6 * p, h * 0.4);
  // loose discs on the table
  for (const [dx, dy, up] of [[w * 0.66, p * 0.6, 'b'], [w * 0.86, -p * 0.9, 'w']]) {
    shadowBlob(g, x + dx + p * 0.3, y + dy + p * 0.2, 2 * p, 2 * p * e + p * 0.3, 0.35);
    drawDiscStack(g, x + dx, y + dy, p, e, 1, up);
  }
}

function drawCup(g, x, y, p, e, o) {
  const k = o.small ? 0.75 : 1;
  // saucer
  const sr = 7 * p * k;
  g.fillStyle = css('#000000', 0.25);
  ell(g, x, y + p * 0.3, sr, sr * e);
  g.fill();
  g.fillStyle = radial(g, x - sr * 0.3, y - sr * e * 0.4, 0, sr * 1.3, [[0, '#ffffff'], [0.7, '#e8e4dc'], [1, '#b8b0a4']]);
  ell(g, x, y - p * 0.3, sr, sr * e);
  g.fill();
  g.strokeStyle = css(o.porcelain ? '#3a6aa8' : '#8a6a4a', 0.6);
  g.lineWidth = Math.max(0.5, p * 0.2);
  ell(g, x, y - p * 0.3, sr * 0.88, sr * e * 0.88);
  g.stroke();
  // cup body
  const cw = 4 * p * k, ch = 5 * p * k;
  const top = y - p * 0.6 - ch;
  g.fillStyle = linear(g, x - cw, 0, x + cw, 0, [[0, '#c8c0b4'], [0.3, '#ffffff'], [0.6, '#f0ece4'], [1, '#9a9288']]);
  g.beginPath();
  g.moveTo(x - cw, top);
  g.bezierCurveTo(x - cw, top + ch * 0.8, x - cw * 0.6, top + ch, x, top + ch);
  g.bezierCurveTo(x + cw * 0.6, top + ch, x + cw, top + ch * 0.8, x + cw, top);
  g.closePath();
  g.fill();
  if (o.porcelain) {
    g.strokeStyle = css('#3a6aa8', 0.8);
    g.lineWidth = Math.max(0.5, p * 0.25);
    g.beginPath();
    g.moveTo(x - cw * 0.98, top + ch * 0.25);
    g.quadraticCurveTo(x, top + ch * 0.25 + cw * e * 0.9, x + cw * 0.98, top + ch * 0.25);
    g.stroke();
    for (let i = -2; i <= 2; i++) {
      g.fillStyle = css('#3a6aa8', 0.7);
      ell(g, x + i * cw * 0.35, top + ch * 0.5 + Math.abs(i) * -p * 0.2, p * 0.5, p * 0.4);
      g.fill();
    }
  }
  // handle
  g.strokeStyle = css('#e8e4dc');
  g.lineWidth = p * 0.7 * k;
  g.beginPath();
  g.ellipse(x + cw * 1.05, top + ch * 0.4, cw * 0.38, ch * 0.28, 0, -Math.PI / 2, Math.PI / 2);
  g.stroke();
  // coffee/tea surface
  g.fillStyle = css('#f4f0e8');
  ell(g, x, top, cw, cw * e);
  g.fill();
  g.fillStyle = radial(g, x, top, 0, cw, [[0, o.porcelain ? '#b06a2a' : '#c8905a'], [0.6, o.porcelain ? '#7a3a12' : '#5a2a10'], [1, '#2a1006']]);
  ell(g, x, top + p * 0.1, cw * 0.86, cw * e * 0.86);
  g.fill();
  if (!o.porcelain) { // crema heart
    g.fillStyle = css('#e8c89a', 0.8);
    ell(g, x, top + p * 0.1, cw * 0.4, cw * e * 0.35);
    g.fill();
  }
}

function drawMug(g, x, y, p, e) {
  const cw = 4.2 * p, ch = 9.5 * p;
  const top = y - ch;
  const c = '#c8502a';
  g.fillStyle = linear(g, x - cw, 0, x + cw, 0, [[0, darken(c, 0.45)], [0.3, lighten(c, 0.2)], [0.65, c], [1, darken(c, 0.5)]]);
  g.beginPath();
  g.moveTo(x - cw, top);
  g.lineTo(x - cw, y - cw * e);
  g.ellipse(x, y - cw * e, cw, cw * e, 0, Math.PI, 0, true);
  g.lineTo(x + cw, top);
  g.closePath();
  g.fill();
  // white band pattern (scandi)
  g.fillStyle = css('#f4ece0', 0.9);
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.moveTo(x + i * cw * 0.28, top + ch * 0.35);
    g.lineTo(x + i * cw * 0.28 + p * 0.6, top + ch * 0.48);
    g.lineTo(x + i * cw * 0.28, top + ch * 0.61);
    g.lineTo(x + i * cw * 0.28 - p * 0.6, top + ch * 0.48);
    g.fill();
  }
  g.strokeStyle = css(c);
  g.lineWidth = p * 0.9;
  g.beginPath();
  g.ellipse(x - cw * 1.05, top + ch * 0.45, cw * 0.4, ch * 0.25, 0, Math.PI / 2, Math.PI * 1.5);
  g.stroke();
  g.fillStyle = css(lighten(c, 0.3));
  ell(g, x, top, cw, cw * e);
  g.fill();
  g.fillStyle = radial(g, x, top, 0, cw, [[0, '#8a5a3a'], [1, '#3a1a0a']]);
  ell(g, x, top + p * 0.15, cw * 0.86, cw * e * 0.86);
  g.fill();
}

function drawSoda(g, x, y, p, e) {
  const cw = 3.3 * p, ch = 12 * p, top = y - ch;
  g.fillStyle = linear(g, x - cw, 0, x + cw, 0, [[0, '#5a0a2a'], [0.25, '#ff4a8a'], [0.45, '#ffd0e0'], [0.6, '#e02a6a'], [1, '#3a0618']]);
  g.fillRect(x - cw, top + p, cw * 2, ch - p);
  g.fillStyle = css('#2ad0ff');
  g.fillRect(x - cw, top + ch * 0.42, cw * 2, ch * 0.16);
  g.fillStyle = css('#ffffff', 0.9);
  g.font = `900 ${p * 2}px sans-serif`;
  g.textAlign = 'center';
  g.fillText('ZAP!', x, top + ch * 0.55);
  g.fillStyle = linear(g, x - cw, 0, x + cw, 0, [[0, '#6a6a70'], [0.4, '#f0f0f4'], [1, '#5a5a60']]);
  ell(g, x, top + p, cw * 0.96, cw * e * 0.96);
  g.fill();
  g.fillStyle = css('#4a4a50');
  ell(g, x + cw * 0.25, top + p, cw * 0.3, cw * e * 0.2);
  g.fill();
  ell(g, x, y, cw, cw * e);
  g.fillStyle = css('#3a0618');
  g.fill();
}

function drawCandleHolder(g, x, y, p, e) {
  // brass holder + red candle
  const br = '#c8a050';
  g.fillStyle = radial(g, x - 2 * p, y - 1 * p, 0, 6 * p, [[0, lighten(br, 0.5)], [1, darken(br, 0.4)]]);
  ell(g, x, y - p * 0.5, 5 * p, 5 * p * e);
  g.fill();
  g.fillStyle = linear(g, x - 1.5 * p, 0, x + 1.5 * p, 0, [[0, darken(br, 0.4)], [0.4, lighten(br, 0.4)], [1, darken(br, 0.5)]]);
  g.fillRect(x - 1 * p, y - 3.5 * p, 2 * p, 3 * p);
  ell(g, x, y - 3.6 * p, 2.2 * p, 2.2 * p * e);
  g.fill();
  const cw = 1.3 * p;
  g.fillStyle = linear(g, x - cw, 0, x + cw, 0, [[0, '#6a0a0a'], [0.35, '#d83a2a'], [1, '#4a0606']]);
  g.fillRect(x - cw, y - 13 * p, cw * 2, 9.5 * p);
  // drips
  g.fillStyle = css('#e84a3a');
  g.fillRect(x - cw * 0.6, y - 13 * p, cw * 0.35, 3 * p);
  g.fillRect(x + cw * 0.3, y - 13 * p, cw * 0.3, 1.8 * p);
  ell(g, x, y - 13 * p, cw, cw * e);
  g.fillStyle = css('#ff7a5a');
  g.fill();
  g.strokeStyle = css('#1a1a1a');
  g.lineWidth = p * 0.2;
  g.beginPath();
  g.moveTo(x, y - 13 * p);
  g.lineTo(x, y - 13.7 * p);
  g.stroke();
}

function drawLantern(g, x, y, p, e) {
  const w = 5 * p, h = 14 * p;
  g.fillStyle = css('#1a1a1a');
  g.fillRect(x - w * 1.1, y - 1.2 * p, w * 2.2, 1.2 * p);
  g.fillStyle = css('#ffc870', 0.18);
  g.fillRect(x - w, y - h, w * 2, h - 1.2 * p);
  g.strokeStyle = css('#1a1a1a');
  g.lineWidth = p * 0.7;
  g.strokeRect(x - w, y - h, w * 2, h - 1.2 * p);
  g.beginPath();
  g.moveTo(x, y - h);
  g.lineTo(x, y - 1.2 * p);
  g.stroke();
  g.fillStyle = css('#1a1a1a');
  g.beginPath();
  g.moveTo(x - w * 1.2, y - h);
  g.lineTo(x, y - h - 4 * p);
  g.lineTo(x + w * 1.2, y - h);
  g.fill();
  g.strokeStyle = css('#1a1a1a');
  g.lineWidth = p * 0.5;
  g.beginPath();
  g.arc(x, y - h - 5.5 * p, 1.6 * p, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = css('#f4ecd8');
  g.fillRect(x - p * 1.2, y - 7.5 * p, p * 2.4, 5 * p);
  void e;
}

function drawVase(g, x, y, p, e, r) {
  // flowers first (behind the vase mouth)
  const top = y - 11 * p;
  const cols = ['#e8507a', '#f4a0b8', '#fff0f4', '#c83a6a', '#f8d040', '#9a6ad8'];
  g.strokeStyle = css('#3a6a2a');
  g.lineWidth = p * 0.3;
  const heads = [];
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI / 2 + r.range(-0.75, 0.75);
    const L = r.range(9, 15) * p;
    const hx = x + Math.cos(a) * L, hy = top + Math.sin(a) * L;
    g.beginPath();
    g.moveTo(x + r.range(-1, 1) * p, top + p);
    g.quadraticCurveTo(x + Math.cos(a) * L * 0.3, top - L * 0.4, hx, hy);
    g.stroke();
    heads.push([hx, hy]);
  }
  for (let i = 0; i < 9; i++) {
    g.fillStyle = css(r.pick(['#3f7a3a', '#5a9a4a', '#2a5a2a']));
    g.beginPath();
    g.ellipse(x + r.range(-6, 6) * p, top - r.range(1, 8) * p, 2.4 * p, 0.9 * p, r.range(-1, 1), 0, Math.PI * 2);
    g.fill();
  }
  for (const [hx, hy] of heads) drawBlossom(g, hx, hy, r.range(1.6, 2.6) * p, r.pick(cols), r, r() < 0.5 ? 5 : 6);
  // vase: glazed ceramic
  const c = '#3a6a8a';
  g.fillStyle = linear(g, x - 5 * p, 0, x + 5 * p, 0, [[0, darken(c, 0.5)], [0.3, lighten(c, 0.35)], [0.55, c], [1, darken(c, 0.6)]]);
  g.beginPath();
  g.moveTo(x - 2.2 * p, top);
  g.bezierCurveTo(x - 2.2 * p, top + 3 * p, x - 5.5 * p, top + 4 * p, x - 5 * p, y - 3 * p);
  g.quadraticCurveTo(x - 4.5 * p, y, x, y);
  g.quadraticCurveTo(x + 4.5 * p, y, x + 5 * p, y - 3 * p);
  g.bezierCurveTo(x + 5.5 * p, top + 4 * p, x + 2.2 * p, top + 3 * p, x + 2.2 * p, top);
  g.closePath();
  g.fill();
  g.fillStyle = css('#ffffff', 0.35);
  g.beginPath();
  g.ellipse(x - 2.4 * p, y - 5 * p, 0.6 * p, 2.4 * p, 0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(darken(c, 0.4));
  ell(g, x, top, 2.2 * p, 2.2 * p * e);
  g.fill();
}

function drawChessClock(g, x, y, p, e) {
  const w = 17 * p, h = 8 * p, d = 7 * p * e;
  const wood = '#5a2e14';
  // top face (slanted)
  g.fillStyle = linear(g, 0, y - h - d, 0, y - h, [[0, lighten(wood, 0.2)], [1, wood]]);
  g.beginPath();
  g.moveTo(x - w / 2, y - h);
  g.lineTo(x - w / 2 + p, y - h - d);
  g.lineTo(x + w / 2 - p, y - h - d);
  g.lineTo(x + w / 2, y - h);
  g.fill();
  g.fillStyle = linear(g, 0, y - h, 0, y, [[0, wood], [1, darken(wood, 0.45)]]);
  g.fillRect(x - w / 2, y - h, w, h);
  // two dials
  for (const side of [-1, 1]) {
    const cx = x + side * w * 0.24, cy = y - h * 0.52, rr = h * 0.36;
    g.fillStyle = css('#c8a050');
    g.beginPath();
    g.arc(cx, cy, rr * 1.12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = radial(g, cx - rr * 0.3, cy - rr * 0.3, 0, rr, [[0, '#fffaf0'], [1, '#d8d0c0']]);
    g.beginPath();
    g.arc(cx, cy, rr, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#2a2a2a');
    g.lineWidth = Math.max(0.5, p * 0.12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * rr * 0.82, cy + Math.sin(a) * rr * 0.82);
      g.lineTo(cx + Math.cos(a) * rr * 0.95, cy + Math.sin(a) * rr * 0.95);
      g.stroke();
    }
    // flag
    g.fillStyle = css('#c82a2a');
    g.fillRect(cx + rr * 0.1, cy - rr * 0.9, rr * 0.2, rr * 0.3);
  }
  // buttons
  g.fillStyle = css('#2a2a2a');
  g.fillRect(x - w * 0.3, y - h - d * 0.6 - 1.6 * p, 2 * p, 1.6 * p);
  g.fillRect(x + w * 0.2, y - h - d * 0.6 - 0.8 * p, 2 * p, 0.8 * p);
}

function drawAshtray(g, x, y, p, e) {
  const rr = 6 * p;
  g.fillStyle = radial(g, x - rr * 0.3, y - rr * e, 0, rr * 1.2, [[0, '#d8e4ec'], [0.7, '#8a9aa8'], [1, '#4a5a68']]);
  ell(g, x, y - 1.5 * p, rr, rr * e + 1.5 * p);
  g.fill();
  g.fillStyle = css('#3a4048');
  ell(g, x, y - 2.5 * p, rr * 0.7, rr * e * 0.7);
  g.fill();
  g.fillStyle = css('#8a8a88', 0.8);
  ell(g, x - p, y - 2.4 * p, rr * 0.4, rr * e * 0.35);
  g.fill();
  // cigar resting on the rim
  g.save();
  g.translate(x + rr * 0.2, y - 2.6 * p);
  g.rotate(-0.12);
  g.fillStyle = linear(g, 0, -0.9 * p, 0, 0.9 * p, [[0, '#8a5a30'], [0.5, '#5a3418'], [1, '#2a1608']]);
  roundRect(g, -2 * p, -0.9 * p, 7 * p, 1.8 * p, 0.9 * p);
  g.fill();
  g.fillStyle = css('#c8a050');
  g.fillRect(-0.5 * p, -0.9 * p, 1.2 * p, 1.8 * p);
  g.fillStyle = css('#8a8a8a');
  g.fillRect(4.4 * p, -0.85 * p, 0.6 * p, 1.7 * p);
  g.restore();
}

function drawCroissantPlate(g, x, y, p, e) {
  const rr = 9 * p;
  g.fillStyle = radial(g, x - rr * 0.3, y - rr * e * 0.4, 0, rr * 1.3, [[0, '#ffffff'], [0.75, '#ece8e0'], [1, '#b8b0a4']]);
  ell(g, x, y - p * 0.4, rr, rr * e);
  g.fill();
  g.strokeStyle = css('#c8a050', 0.7);
  g.lineWidth = Math.max(0.5, p * 0.2);
  ell(g, x, y - p * 0.4, rr * 0.9, rr * e * 0.9);
  g.stroke();
  // croissant: segments
  const cy = y - p * 2.2;
  for (let i = -3; i <= 3; i++) {
    const t = i / 3;
    const sx = x + t * 6 * p;
    const sy = cy - (1 - t * t) * 1.6 * p;
    const sw = (2.4 - Math.abs(t) * 1.1) * p;
    g.fillStyle = radial(g, sx - sw * 0.3, sy - sw * 0.5, 0, sw * 1.4, [[0, '#f8c878'], [0.6, '#c87a2a'], [1, '#7a3a10']]);
    g.beginPath();
    g.ellipse(sx, sy, sw * 0.75, sw, t * 0.5, 0, Math.PI * 2);
    g.fill();
  }
  // crumbs
  g.fillStyle = css('#c8903a');
  for (let i = 0; i < 6; i++) g.fillRect(x + (i * 2.3 - 6) * p, y + ((i % 3) - 1) * p * e * 3, p * 0.4, p * 0.3);
}

function drawBookStack(g, x, y, p, e, r) {
  const cols = ['#6a2a2a', '#2a4a6a', '#3a5a3a', '#8a6a3a'];
  let yy = y;
  for (let i = 0; i < 3; i++) {
    const w = r.range(15, 19) * p, d = r.range(10, 12) * p * e, h = r.range(2.2, 3.2) * p;
    const ox = r.range(-1.5, 1.5) * p;
    const c = cols[i];
    g.fillStyle = css('#f0e8d4');
    g.fillRect(x - w / 2 + ox + p * 0.3, yy - h, w - p * 0.6, h);
    g.fillStyle = linear(g, 0, yy - h, 0, yy, [[0, lighten(c, 0.2)], [1, darken(c, 0.3)]]);
    g.fillRect(x - w / 2 + ox, yy - h, p * 0.9, h);
    g.fillRect(x - w / 2 + ox, yy - p * 0.4, w, p * 0.4);
    g.fillStyle = css(c);
    g.fillRect(x - w / 2 + ox, yy - h - d, w, d);
    g.fillStyle = css('#e8c060', 0.7);
    g.fillRect(x - w * 0.2 + ox, yy - h - d * 0.7, w * 0.4, d * 0.15);
    yy -= h;
  }
  // reading glasses on top
  g.strokeStyle = css('#2a1a10');
  g.lineWidth = p * 0.35;
  ell(g, x - 2 * p, yy - 3 * p * e, 1.8 * p, 1.6 * p * e + p * 0.4);
  g.stroke();
  ell(g, x + 2 * p, yy - 3 * p * e, 1.8 * p, 1.6 * p * e + p * 0.4);
  g.stroke();
}

function drawController(g, x, y, p, e) {
  const w = 15 * p, h = 6 * p * Math.max(0.5, e * 1.5);
  g.fillStyle = linear(g, 0, y - h, 0, y, [[0, '#4a4a58'], [1, '#18181e']]);
  g.beginPath();
  g.ellipse(x - w * 0.3, y - h * 0.45, w * 0.25, h * 0.55, 0, 0, Math.PI * 2);
  g.ellipse(x + w * 0.3, y - h * 0.45, w * 0.25, h * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - w * 0.3, y - h * 0.95, w * 0.6, h * 0.8);
  g.fillStyle = css('#0a0a0e');
  g.fillRect(x - w * 0.38, y - h * 0.58, w * 0.12, h * 0.08 + p * 0.4);
  g.fillRect(x - w * 0.34, y - h * 0.7, w * 0.04, h * 0.3);
  const cols = ['#ff4a6a', '#4aff8a', '#4ab8ff', '#ffd84a'];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.fillStyle = css(cols[i]);
    ell(g, x + w * 0.3 + Math.cos(a) * w * 0.06, y - h * 0.5 + Math.sin(a) * h * 0.16, p * 0.7, p * 0.55);
    g.fill();
  }
  // cable
  g.strokeStyle = css('#111116');
  g.lineWidth = p * 0.4;
  g.beginPath();
  g.moveTo(x, y - h * 0.95);
  g.bezierCurveTo(x + 2 * p, y - h * 2, x - 6 * p, y - h * 1.5, x - 10 * p, y - h * 2.2);
  g.stroke();
}

function drawPopcorn(g, x, y, p, e, r) {
  const rr = 8 * p;
  const top = y - 7 * p;
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rr * 0.9;
    g.fillStyle = css(r.pick(['#fff4d0', '#ffe8a0', '#f8f0e0']));
    g.beginPath();
    g.arc(x + Math.cos(a) * d, top - Math.abs(Math.sin(a)) * rr * e * 0.4 - r() * 2 * p, r.range(1, 1.6) * p, 0, Math.PI * 2);
    g.fill();
  }
  // striped tub
  g.save();
  g.beginPath();
  g.moveTo(x - rr, top);
  g.lineTo(x - rr * 0.78, y);
  g.lineTo(x + rr * 0.78, y);
  g.lineTo(x + rr, top);
  g.closePath();
  g.clip();
  for (let i = -5; i <= 5; i++) {
    g.fillStyle = css(i % 2 ? '#e8243a' : '#f8f4ec');
    g.beginPath();
    g.moveTo(x + i * rr * 0.2, top);
    g.lineTo(x + (i + 1) * rr * 0.2, top);
    g.lineTo(x + (i + 1) * rr * 0.16, y);
    g.lineTo(x + i * rr * 0.16, y);
    g.fill();
  }
  g.fillStyle = linear(g, x - rr, 0, x + rr, 0, [[0, '#000000', 0.4], [0.4, '#000000', 0], [1, '#000000', 0.5]]);
  g.fillRect(x - rr, top, rr * 2, y - top);
  g.restore();
}

// ---------------------------------------------------------------------------
// Animated table bits
// ---------------------------------------------------------------------------

export function drawTableAnim(g, env, geom) {
  if (!geom || !geom.anims.length) return;
  const t = env.t;
  for (const a of geom.anims) {
    if (a.type === 'steam' || a.type === 'smoke') {
      const smoke = a.type === 'smoke';
      const n = 7;
      for (let i = 0; i < n; i++) {
        const life = ((t * (smoke ? 0.18 : 0.28) + i / n + a.seed * 0.13) % 1);
        const yy = a.y - life * (smoke ? 26 : 16) * a.p;
        const xx = a.x + Math.sin(life * 5 + t * 0.9 + i * 1.7 + a.seed) * a.p * (1 + life * (smoke ? 4 : 2.5));
        const r = a.p * (1 + life * (smoke ? 5 : 3.5));
        const al = Math.sin(life * Math.PI) * (smoke ? 0.08 : 0.1);
        g.fillStyle = radial(g, xx, yy, 0, r, [[0, smoke ? '#c8ccd8' : '#ffffff', al], [1, '#ffffff', 0]]);
        g.fillRect(xx - r, yy - r, r * 2, r * 2);
      }
      if (smoke) glow(g, a.x - a.p * 0.1, a.y + a.p * 0.1, a.p * (1.2 + 0.3 * Math.sin(t * 2.3)), '#ff6a20', 0.7);
    } else if (a.type === 'flame') {
      const k = drawFlame(g, a.x, a.y, a.p * 3.2, t, a.seed);
      glow(g, a.x, a.y - a.p * 1.5, a.p * (a.inLantern ? 14 : 20) * k, '#ffa040', 0.42);
      glow(g, a.x, a.y - a.p * 1.2, a.p * 3.5, '#fff0c0', 0.5);
    } else if (a.type === 'bubbles') {
      for (let i = 0; i < (a.fine ? 7 : 9); i++) {
        const life = ((t * (a.fine ? 0.6 : 0.35) + hashF(i * 7 + a.seed)) % 1);
        const xx = a.x + (hashF(i * 13 + a.seed) - 0.5) * a.w * 2;
        const yy = a.y - life * a.h;
        g.fillStyle = css('#fff8e0', 0.55 * Math.sin(life * Math.PI));
        g.fillRect(xx, yy, a.p * 0.35, a.p * 0.35);
      }
    } else if (a.type === 'clock') {
      // seconds hand of the running side
      const cx = a.x - 17 * a.p * 0.24, cy = a.y - 8 * a.p * 0.52, rr = 8 * a.p * 0.36;
      const ang = (Math.floor(t) / 60) * Math.PI * 2 - Math.PI / 2;
      g.strokeStyle = css('#1a1a1a');
      g.lineWidth = Math.max(0.6, a.p * 0.18);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ang) * rr * 0.8, cy + Math.sin(ang) * rr * 0.8);
      g.stroke();
      const ang2 = (t / 3600) * Math.PI * 2 - Math.PI / 2 + 2;
      g.lineWidth = Math.max(0.8, a.p * 0.28);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ang2) * rr * 0.55, cy + Math.sin(ang2) * rr * 0.55);
      g.stroke();
      const cx2 = a.x + 17 * a.p * 0.24;
      g.beginPath();
      g.moveTo(cx2, cy);
      g.lineTo(cx2 + rr * 0.1, cy - rr * 0.75);
      g.moveTo(cx2, cy);
      g.lineTo(cx2 + rr * 0.45, cy + rr * 0.2);
      g.stroke();
    }
  }
}
function hashF(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export { poly };
