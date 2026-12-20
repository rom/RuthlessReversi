// Room-building helpers shared by the venue scenes: surfaces with textures
// and ambient occlusion, windows with reveals and weather, curtains, lamps,
// shelves, sofas and the lighting passes.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  TEX, mapFloor, mapWall, texFill, aoBand, drawBooks, sideQuad,
} from './kit.js';

/** Back-wall X (metres) for a horizontal screen fraction (0 = left edge, 1 = right edge). */
export function xFrac(cam, W, frac, Z = cam.D) {
  return cam.xAt(W * frac, Z);
}

/** Paint the five room surfaces. spec.{back,floor,ceil,left,right} = {color, color2?, tex?, tileM?, alpha?}. */
export function paintShell(g, cam, env, spec) {
  const { W, H } = env;
  const { RW, RH, D } = cam;
  const P = cam.proj;
  const zn = 0.25;
  const back = cam.back;
  // ceiling
  const ceil = [P(-RW / 2, RH, zn), P(RW / 2, RH, zn), P(RW / 2, RH, D), P(-RW / 2, RH, D)];
  const floor = [P(-RW / 2, 0, D), P(RW / 2, 0, D), P(RW / 2, 0, zn), P(-RW / 2, 0, zn)];
  const left = [P(-RW / 2, RH, zn), P(-RW / 2, RH, D), P(-RW / 2, 0, D), P(-RW / 2, 0, zn)];
  const right = [P(RW / 2, RH, D), P(RW / 2, RH, zn), P(RW / 2, 0, zn), P(RW / 2, 0, D)];

  const s = spec;
  const side = s.left ?? { ...s.back, color: darken(s.back.color, 0.12) };
  const sideR = s.right ?? side;

  // ceiling
  g.save();
  poly(g, ceil);
  g.fillStyle = linear(g, 0, 0, 0, back.y0, [[0, darken(s.ceil.color, 0.35)], [1, s.ceil.color]]);
  g.fill();
  if (s.ceil.tex) {
    g.clip();
    mapFloor(g, cam, TEX[s.ceil.tex](), { y0: -2, y1: back.y0 + 1, Y: RH, tileM: s.ceil.tileM ?? 1, alpha: s.ceil.alpha ?? 0.4, W });
  }
  g.restore();
  // floor
  g.save();
  poly(g, floor);
  g.fillStyle = linear(g, 0, back.y1, 0, H, [[0, darken(s.floor.color, 0.2)], [0.3, s.floor.color], [1, s.floor.color2 ?? lighten(s.floor.color, 0.05)]]);
  g.fill();
  if (s.floor.tex) {
    g.clip();
    mapFloor(g, cam, TEX[s.floor.tex](), { y0: back.y1 - 1, y1: H + 2, Y: 0, tileM: s.floor.tileM ?? 1, alpha: s.floor.alpha ?? 0.6, W, xoff: s.floor.xoff ?? 0 });
  }
  g.restore();
  // side walls
  for (const [quad, sp, x0, x1, Xw] of [[left, side, 0, back.x0, -RW / 2], [right, sideR, back.x1, W, RW / 2]]) {
    if (x1 <= x0) continue;
    g.save();
    poly(g, quad);
    const near = Xw < 0 ? 0 : W;
    g.fillStyle = linear(g, near, 0, Xw < 0 ? x1 : x0, 0, [[0, darken(sp.color, 0.3)], [1, sp.color]]);
    g.fill();
    if (sp.tex) {
      g.clip();
      mapWall(g, cam, TEX[sp.tex](), { x0, x1, Xw, tileM: sp.tileM ?? 1, alpha: sp.alpha ?? 0.5 });
    }
    g.restore();
  }
  // back wall
  g.save();
  g.beginPath();
  g.rect(back.x0, back.y0, back.x1 - back.x0, back.y1 - back.y0);
  g.fillStyle = linear(g, 0, back.y0, 0, back.y1, [[0, s.back.color2 ?? darken(s.back.color, 0.1)], [1, s.back.color]]);
  g.fill();
  if (s.back.tex) {
    const k = cam.k(D);
    const tex = TEX[s.back.tex]();
    texFill(g, tex, { x: back.x0, y: back.y0, w: back.x1 - back.x0, h: back.y1 - back.y0, scale: (k * (s.back.tileM ?? 1)) / tex.width, alpha: s.back.alpha ?? 0.5, ox: cam.vx, oy: back.y1 });
  }
  g.restore();
  return { ceil, floor, left, right };
}

/** Ambient occlusion at the room's edges and corners. */
export function shellAO(g, cam, env, k = 1) {
  const { W, H } = env;
  const b = cam.back;
  const s = env.s;
  const wpx = 60 * s * k;
  // back wall edges
  aoBand(g, b.x0, b.y1, b.x1, b.y1, 0, -1, wpx * 0.9, 0.45);
  aoBand(g, b.x0, b.y0, b.x1, b.y0, 0, 1, wpx * 0.7, 0.35);
  aoBand(g, b.x0, b.y0, b.x0, b.y1, 1, 0, wpx * 0.8, 0.35);
  aoBand(g, b.x1, b.y0, b.x1, b.y1, -1, 0, wpx * 0.8, 0.35);
  // floor along the back wall
  aoBand(g, b.x0, b.y1, b.x1, b.y1, 0, 1, wpx * 0.5, 0.4);
  // ceiling edge
  aoBand(g, b.x0, b.y0, b.x1, b.y0, 0, -1, wpx * 0.5, 0.3);
  // side wall edges at the back corners
  if (b.x0 > 0) {
    aoBand(g, b.x0, b.y0, b.x0, b.y1, -1, 0, wpx * 0.6, 0.3);
    // wall/floor seams on the side walls
    g.strokeStyle = css('#000000', 0.25);
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(b.x0, b.y1);
    g.lineTo(cam.vx + (b.x0 - cam.vx) * 8, cam.hz + (b.y1 - cam.hz) * 8);
    g.moveTo(b.x1, b.y1);
    g.lineTo(cam.vx + (b.x1 - cam.vx) * 8, cam.hz + (b.y1 - cam.hz) * 8);
    g.moveTo(b.x0, b.y0);
    g.lineTo(cam.vx + (b.x0 - cam.vx) * 8, cam.hz + (b.y0 - cam.hz) * 8);
    g.moveTo(b.x1, b.y0);
    g.lineTo(cam.vx + (b.x1 - cam.vx) * 8, cam.hz + (b.y0 - cam.hz) * 8);
    g.stroke();
  }
  void W; void H;
}

/** Skirting board / baseboard along the back wall and side walls. */
export function skirting(g, cam, env, h = 0.12, color = '#f0ece4') {
  const { RW, D } = cam;
  const P = cam.proj;
  const b = cam.back;
  g.fillStyle = css(color);
  const top = cam.sy(h, D);
  g.fillRect(b.x0, top, b.x1 - b.x0, b.y1 - top);
  g.fillStyle = css(lighten(color, 0.3), 0.8);
  g.fillRect(b.x0, top, b.x1 - b.x0, Math.max(1, env.s * 1.5));
  for (const X of [-RW / 2, RW / 2]) {
    poly(g, [P(X, h, 0.3), P(X, h, D), P(X, 0, D), P(X, 0, 0.3)]);
    g.fillStyle = css(darken(color, 0.15));
    g.fill();
  }
}

/** Crown moulding along the ceiling of the back wall and side walls. */
export function crown(g, cam, env, h = 0.12, color = '#f4f0e8') {
  const { RW, RH, D } = cam;
  const P = cam.proj;
  const b = cam.back;
  const y1 = cam.sy(RH - h, D);
  g.fillStyle = linear(g, 0, b.y0, 0, y1, [[0, darken(color, 0.25)], [0.4, lighten(color, 0.1)], [0.7, darken(color, 0.1)], [1, lighten(color, 0.2)]]);
  g.fillRect(b.x0, b.y0, b.x1 - b.x0, y1 - b.y0);
  for (const X of [-RW / 2, RW / 2]) {
    poly(g, [P(X, RH, 0.3), P(X, RH, D), P(X, RH - h, D), P(X, RH - h, 0.3)]);
    g.fillStyle = css(darken(color, 0.2));
    g.fill();
  }
  aoBand(g, b.x0, y1, b.x1, y1, 0, 1, 12 * env.s, 0.25);
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

/**
 * A window in the back wall from X0..X1 and Y0..Y1 (metres) with cols×rows panes.
 * Returns screen-space rectangles for the opening and the panes.
 */
export function makeWindow(cam, X0, X1, Y0, Y1, cols, rows, o = {}) {
  const Z = cam.D;
  const [x0, y1] = cam.proj(X0, Y0, Z);
  const [x1, y0] = cam.proj(X1, Y1, Z);
  const depth = o.depth ?? 0.25;
  const frame = o.frame ?? 0.06;
  const bar = o.bar ?? 0.035;
  const k = cam.k(Z + depth);
  // the glass sits at the back of the reveal
  const [gx0, gy1] = cam.proj(X0, Y0, Z + depth);
  const [gx1, gy0] = cam.proj(X1, Y1, Z + depth);
  const f = frame * k, b = bar * k;
  const iw = gx1 - gx0 - 2 * f, ih = gy1 - gy0 - 2 * f;
  const pw = (iw - (cols - 1) * b) / cols, ph = (ih - (rows - 1) * b) / rows;
  const panes = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      panes.push({ x: gx0 + f + c * (pw + b), y: gy0 + f + r * (ph + b), w: pw, h: ph });
    }
  }
  return {
    X0, X1, Y0, Y1, Z, depth, cols, rows,
    x: x0, y: y0, w: x1 - x0, h: y1 - y0,
    gx: gx0, gy: gy0, gw: gx1 - gx0, gh: gy1 - gy0,
    panes, k,
    glass: { x: gx0 + f, y: gy0 + f, w: iw, h: ih },
  };
}

export function panesPath(g, win) {
  for (const p of win.panes) g.rect(p.x, p.y, p.w, p.h);
}

/** Frame, mullions, reveals and sill of a window. Call after painting the view. */
export function drawWindowFrame(g, cam, env, win, o = {}) {
  const P = cam.proj;
  const { X0, X1, Y0, Y1, Z, depth } = win;
  const col = o.color ?? '#f2eee6';
  const wall = o.wall ?? '#d8d0c4';
  const s = env.s;
  // reveals (inner sides of the opening)
  const Zb = Z + depth;
  const revL = [P(X0, Y1, Z), P(X0, Y1, Zb), P(X0, Y0, Zb), P(X0, Y0, Z)];
  const revR = [P(X1, Y1, Zb), P(X1, Y1, Z), P(X1, Y0, Z), P(X1, Y0, Zb)];
  const revT = [P(X0, Y1, Z), P(X1, Y1, Z), P(X1, Y1, Zb), P(X0, Y1, Zb)];
  const revB = [P(X0, Y0, Zb), P(X1, Y0, Zb), P(X1, Y0, Z), P(X0, Y0, Z)];
  g.fillStyle = css(darken(wall, 0.12));
  poly(g, revT);
  g.fill();
  if (X0 > 0) { poly(g, revL); g.fillStyle = css(darken(wall, 0.25)); g.fill(); }
  if (X1 < 0) { poly(g, revR); g.fillStyle = css(darken(wall, 0.25)); g.fill(); }
  if (Y0 > cam.EH) { poly(g, revB); g.fillStyle = css(darken(wall, 0.35)); g.fill(); }
  else { poly(g, revB); g.fillStyle = css(lighten(wall, 0.05)); g.fill(); }
  // frame and mullions
  const gl = win.glass;
  g.save();
  g.beginPath();
  g.rect(win.gx, win.gy, win.gw, win.gh);
  panesPath(g, win);
  g.fillStyle = linear(g, win.gx, 0, win.gx + win.gw, 0, [[0, darken(col, 0.12)], [0.5, col], [1, darken(col, 0.2)]]);
  g.fill('evenodd');
  g.restore();
  // pane edge shading: inner shadow at the top of each pane, highlight on the frame bottom
  for (const p of win.panes) {
    g.fillStyle = linear(g, 0, p.y, 0, p.y + p.h * 0.12, [[0, '#000000', 0.25], [1, '#000000', 0]]);
    g.fillRect(p.x, p.y, p.w, p.h * 0.12);
    g.fillStyle = css(lighten(col, 0.4), 0.5);
    g.fillRect(p.x, p.y + p.h, p.w, Math.max(1, s));
  }
  // glass reflections (diagonal sheen)
  g.save();
  g.beginPath();
  panesPath(g, win);
  g.clip();
  g.globalCompositeOperation = 'screen';
  g.fillStyle = linear(g, gl.x, gl.y, gl.x + gl.w, gl.y + gl.h, [[0, '#ffffff', 0.1], [0.3, '#ffffff', 0.02], [0.45, '#ffffff', 0.08], [0.5, '#ffffff', 0], [1, '#ffffff', 0.04]]);
  g.fillRect(gl.x, gl.y, gl.w, gl.h);
  g.restore();
  // outer casing/architrave on the wall
  if (o.casing !== false) {
    const cw = (o.casingW ?? 0.07) * cam.k(Z);
    g.fillStyle = css(col);
    g.fillRect(win.x - cw, win.y - cw, win.w + cw * 2, cw);
    g.fillRect(win.x - cw, win.y, cw, win.h);
    g.fillRect(win.x + win.w, win.y, cw, win.h);
    g.fillStyle = css('#000000', 0.2);
    g.fillRect(win.x - cw, win.y - cw + cw, win.w + cw * 2, Math.max(1, s));
    // shadow cast by the casing
    g.fillStyle = linear(g, 0, win.y - cw, 0, win.y + cw, [[0, '#000000', 0], [1, '#000000', 0]]);
  }
  // sill
  if (o.sill !== false) {
    const sd = o.sillDepth ?? 0.18;
    const top = [P(X0 - 0.08, Y0, Z - sd), P(X1 + 0.08, Y0, Z - sd), P(X1 + 0.08, Y0, Z), P(X0 - 0.08, Y0, Z)];
    poly(g, top);
    g.fillStyle = css(o.sillColor ?? lighten(col, 0.05));
    g.fill();
    const fy0 = P(0, Y0, Z - sd)[1];
    const fy1 = P(0, Y0 - 0.05, Z - sd)[1];
    g.fillStyle = css(darken(o.sillColor ?? col, 0.2));
    g.fillRect(P(X0 - 0.08, Y0, Z - sd)[0], fy0, P(X1 + 0.08, Y0, Z - sd)[0] - P(X0 - 0.08, Y0, Z - sd)[0], fy1 - fy0);
    g.fillStyle = linear(g, 0, fy1, 0, fy1 + 20 * s, [[0, '#000000', 0.3], [1, '#000000', 0]]);
    g.fillRect(P(X0 - 0.08, Y0, Z - sd)[0], fy1, P(X1 + 0.08, Y0, Z - sd)[0] - P(X0 - 0.08, Y0, Z - sd)[0], 20 * s);
  }
}

// ---------------------------------------------------------------------------
// Weather in windows
// ---------------------------------------------------------------------------

export function makeWeather(kind, rect, count, seed) {
  const r = makeRng(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    parts.push({ x: r(), y: r(), z: r.range(0.3, 1), ph: r() * 6.28 });
  }
  return { kind, rect, parts, wind: 0 };
}
export function updateWeather(w, dt, t) {
  const snow = w.kind === 'snow';
  w.wind = Math.sin(t * 0.13) * 0.5 + Math.sin(t * 0.41) * 0.3;
  for (const p of w.parts) {
    if (snow) {
      p.y += dt * (0.05 + 0.09 * p.z);
      p.x += dt * (0.02 * w.wind + Math.sin(t * 1.3 + p.ph) * 0.015) * p.z;
    } else {
      p.y += dt * (1.1 + 1.4 * p.z);
      p.x += dt * 0.08 * (1 + w.wind) * p.z;
    }
    if (p.y > 1.02) { p.y -= 1.04; p.x = (p.x + 0.37) % 1; }
    if (p.x > 1) p.x -= 1;
    if (p.x < 0) p.x += 1;
  }
}
export function drawWeather(g, w, s, alpha = 1) {
  const { x, y, w: rw, h: rh } = w.rect;
  if (w.kind === 'snow') {
    g.fillStyle = css('#ffffff', 0.85 * alpha);
    for (const p of w.parts) {
      const r = (0.6 + p.z * 1.8) * s;
      g.globalAlpha = (0.35 + p.z * 0.65) * alpha;
      g.beginPath();
      g.arc(x + p.x * rw, y + p.y * rh, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  } else {
    g.strokeStyle = css('#c8d8f0', 0.35 * alpha);
    g.lineWidth = Math.max(0.6, 0.9 * s);
    g.beginPath();
    for (const p of w.parts) {
      const px = x + p.x * rw, py = y + p.y * rh;
      const L = (8 + 14 * p.z) * s;
      g.moveTo(px, py);
      g.lineTo(px - L * 0.12 * (1 + w.wind), py - L);
    }
    g.stroke();
  }
}

/** Static raindrops / streaks on the glass. */
export function glassDrops(g, rect, rng, n, s) {
  for (let i = 0; i < n; i++) {
    const px = rect.x + rng() * rect.w, py = rect.y + rng() * rect.h;
    const r = rng.range(0.8, 2.6) * s;
    g.fillStyle = radial(g, px - r * 0.3, py - r * 0.3, 0, r, [[0, '#ffffff', 0.45], [0.6, '#a8b8d0', 0.18], [1, '#000000', 0.15]]);
    g.beginPath();
    g.ellipse(px, py, r * 0.8, r, 0, 0, Math.PI * 2);
    g.fill();
    if (rng() < 0.25) {
      g.strokeStyle = css('#d0e0ff', 0.12);
      g.lineWidth = r * 0.6;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + rng.range(-2, 2) * s, py - rng.range(10, 40) * s);
      g.stroke();
    }
  }
}

// ---------------------------------------------------------------------------
// Textiles & furniture
// ---------------------------------------------------------------------------

/** Hanging curtain with vertical folds; drawn in screen space. gather: 0 = flat, 1 = tied back. */
export function drawCurtain(g, x, y, w, h, color, rng, o = {}) {
  const folds = o.folds ?? Math.max(4, Math.round(w / (h * 0.06)));
  const fw = w / folds;
  const tie = o.tie ?? 0; // 0..1 how much the bottom is gathered towards `side`
  const side = o.side ?? -1;
  g.save();
  // silhouette
  const bx = (t) => x + t * w;
  const gather = (t, yy) => {
    if (!tie) return bx(t);
    const k = clamp((yy - y) / h, 0, 1);
    const pinch = tie * Math.sin(Math.min(1, k / 0.62) * Math.PI * 0.5) * (k < 0.62 ? 1 : 1 - (k - 0.62) * 1.2);
    const anchor = side < 0 ? x : x + w;
    return bx(t) + (anchor - bx(t)) * pinch * 0.75;
  };
  const steps = 24;
  for (let i = 0; i < folds; i++) {
    const t0 = i / folds, t1 = (i + 1) / folds;
    const c = i % 2 ? darken(color, 0.25) : lighten(color, 0.08);
    g.beginPath();
    for (let k = 0; k <= steps; k++) {
      const yy = y + (h * k) / steps;
      const xx = gather(t0, yy);
      if (k === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
    }
    for (let k = steps; k >= 0; k--) {
      const yy = y + (h * k) / steps;
      g.lineTo(gather(t1, yy) + 0.6, yy);
    }
    g.closePath();
    const xm = gather((t0 + t1) / 2, y + h * 0.3);
    g.fillStyle = linear(g, xm - fw / 2, 0, xm + fw / 2, 0, [[0, darken(c, 0.35)], [0.45, c], [0.7, lighten(c, 0.12)], [1, darken(c, 0.4)]]);
    g.fill();
  }
  // soft vertical light falloff
  g.fillStyle = linear(g, 0, y, 0, y + h, [[0, '#000000', 0.2], [0.3, '#000000', 0], [1, '#000000', 0.25]]);
  g.beginPath();
  g.moveTo(gather(0, y), y);
  for (let k = 0; k <= steps; k++) g.lineTo(gather(0, y + (h * k) / steps), y + (h * k) / steps);
  for (let k = steps; k >= 0; k--) g.lineTo(gather(1, y + (h * k) / steps), y + (h * k) / steps);
  g.closePath();
  g.fill();
  if (tie) {
    const ty = y + h * 0.62;
    g.fillStyle = css(o.tieColor ?? '#c8a050');
    const xa = gather(0, ty), xb = gather(1, ty);
    g.fillRect(xa - 2, ty - h * 0.012, xb - xa + 4, h * 0.024);
  }
  void rng;
  g.restore();
}

/** Curtain rod with finials. */
export function drawRod(g, x0, x1, y, r, color = '#2a2a2a') {
  g.fillStyle = linear(g, 0, y - r, 0, y + r, [[0, lighten(color, 0.4)], [0.5, color], [1, darken(color, 0.4)]]);
  g.fillRect(x0, y - r, x1 - x0, r * 2);
  for (const x of [x0, x1]) {
    g.beginPath();
    g.arc(x, y, r * 2.2, 0, Math.PI * 2);
    g.fill();
  }
}

/** Upholstered sofa seen from the front, centred at x, floor y, width w (screen px). */
export function drawSofa(g, x, y, w, color, o = {}) {
  const h = w * (o.hRatio ?? 0.42);
  const armW = w * 0.11;
  const seatH = h * 0.42, backH = h;
  const c = color;
  const sh = (cc, a) => darken(cc, a);
  // legs
  g.fillStyle = css(o.legs ?? '#3a2a1a');
  for (const lx of [x - w / 2 + armW * 0.4, x + w / 2 - armW * 0.4]) g.fillRect(lx - w * 0.008, y - h * 0.06, w * 0.016, h * 0.06);
  const base = y - h * 0.06;
  // back
  roundRect(g, x - w / 2 + armW * 0.6, base - backH, w - armW * 1.2, backH * 0.75, w * 0.03);
  g.fillStyle = linear(g, 0, base - backH, 0, base - backH * 0.25, [[0, lighten(c, 0.08)], [1, sh(c, 0.3)]]);
  g.fill();
  // back cushions
  const nb = o.cushions ?? 3;
  const cw = (w - armW * 2) / nb;
  for (let i = 0; i < nb; i++) {
    const cx = x - w / 2 + armW + i * cw;
    roundRect(g, cx + w * 0.004, base - backH * 0.86, cw - w * 0.008, backH * 0.5, w * 0.03);
    g.fillStyle = linear(g, 0, base - backH * 0.86, 0, base - backH * 0.36, [[0, lighten(c, 0.12)], [0.6, c], [1, sh(c, 0.35)]]);
    g.fill();
    if (o.tufted) {
      g.fillStyle = css(sh(c, 0.5));
      for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.arc(cx + cw * (0.25 + j * 0.25), base - backH * (0.75 - k * 0.2), w * 0.004, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // seat
  roundRect(g, x - w / 2 + armW * 0.8, base - seatH, w - armW * 1.6, seatH, w * 0.02);
  g.fillStyle = linear(g, 0, base - seatH, 0, base, [[0, lighten(c, 0.15)], [0.25, c], [1, sh(c, 0.45)]]);
  g.fill();
  g.strokeStyle = css(sh(c, 0.4), 0.6);
  g.lineWidth = Math.max(0.6, w * 0.003);
  for (let i = 1; i < nb; i++) {
    g.beginPath();
    g.moveTo(x - w / 2 + armW + i * cw, base - seatH);
    g.lineTo(x - w / 2 + armW + i * cw, base - seatH * 0.55);
    g.stroke();
  }
  // arms
  for (const side of [-1, 1]) {
    const ax = side < 0 ? x - w / 2 : x + w / 2 - armW;
    roundRect(g, ax, base - h * 0.62, armW, h * 0.62, armW * (o.roll ? 0.5 : 0.25));
    g.fillStyle = linear(g, ax, 0, ax + armW, 0, side < 0 ? [[0, sh(c, 0.35)], [0.6, lighten(c, 0.05)], [1, sh(c, 0.15)]] : [[0, sh(c, 0.15)], [0.4, lighten(c, 0.05)], [1, sh(c, 0.45)]]);
    g.fill();
    if (o.tufted) {
      g.fillStyle = css(sh(c, 0.5));
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.arc(ax + armW / 2, base - h * (0.5 - j * 0.13), w * 0.004, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // throw / cushions accents
  if (o.pillow) {
    for (const [px, pc] of [[x - w * 0.3, o.pillow[0]], [x + w * 0.3, o.pillow[1] ?? o.pillow[0]]]) {
      g.save();
      g.translate(px, base - seatH - h * 0.15);
      g.rotate(px < x ? -0.12 : 0.1);
      roundRect(g, -w * 0.08, -h * 0.17, w * 0.16, h * 0.32, w * 0.03);
      g.fillStyle = linear(g, 0, -h * 0.17, 0, h * 0.15, [[0, lighten(pc, 0.15)], [1, darken(pc, 0.35)]]);
      g.fill();
      g.restore();
    }
  }
  // contact shadow
  g.fillStyle = radial(g, x, y, 0, w * 0.6, [[0, '#000000', 0.35], [1, '#000000', 0]]);
  g.save();
  g.translate(x, y);
  g.scale(1, 0.08);
  g.beginPath();
  g.arc(0, 0, w * 0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
  return { seatY: base - seatH, h };
}

/** Pendant lamp: cord from the ceiling to (x,y), shade of radius r. kind: 'dome'|'globe'|'edison'|'ph'|'cone' */
export function drawPendant(g, x, ceilY, y, r, kind, color, o = {}) {
  g.strokeStyle = css(o.cord ?? '#1a1a1a');
  g.lineWidth = Math.max(0.6, r * 0.04);
  g.beginPath();
  g.moveTo(x, ceilY);
  g.lineTo(x, y);
  g.stroke();
  g.fillStyle = css(o.cord ?? '#1a1a1a');
  g.fillRect(x - r * 0.18, ceilY, r * 0.36, r * 0.08);
  if (kind === 'edison') {
    g.fillStyle = css('#3a3020');
    g.fillRect(x - r * 0.12, y, r * 0.24, r * 0.3);
    g.fillStyle = radial(g, x, y + r * 0.8, 0, r * 0.55, [[0, '#fff8d0'], [0.5, '#ffd27a', 0.9], [1, '#c88a3a', 0.4]]);
    g.beginPath();
    g.ellipse(x, y + r * 0.8, r * 0.38, r * 0.52, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#ffefb0', 0.95);
    g.lineWidth = Math.max(0.5, r * 0.035);
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      g.moveTo(x - r * 0.15, y + r * (0.55 + i * 0.09));
      g.lineTo(x + r * 0.15, y + r * (0.6 + i * 0.09));
    }
    g.stroke();
    return { lx: x, ly: y + r * 0.8 };
  }
  if (kind === 'globe') {
    g.fillStyle = radial(g, x - r * 0.3, y + r * 0.7, 0, r * 1.1, [[0, '#fffaf0'], [0.6, color], [1, darken(color, 0.3)]]);
    g.beginPath();
    g.arc(x, y + r, r, 0, Math.PI * 2);
    g.fill();
    return { lx: x, ly: y + r };
  }
  if (kind === 'ph') {
    // three stacked shades (Scandinavian classic)
    const tiers = [[0.55, 0.0], [0.85, 0.3], [1.15, 0.62]];
    for (const [rr, dy] of tiers) {
      g.fillStyle = linear(g, x - r * rr, 0, x + r * rr, 0, [[0, darken(color, 0.25)], [0.4, lighten(color, 0.2)], [1, darken(color, 0.35)]]);
      g.beginPath();
      g.moveTo(x - r * rr * 0.35, y + r * dy);
      g.quadraticCurveTo(x - r * rr * 0.8, y + r * dy + r * 0.05, x - r * rr, y + r * dy + r * 0.32);
      g.lineTo(x + r * rr, y + r * dy + r * 0.32);
      g.quadraticCurveTo(x + r * rr * 0.8, y + r * dy + r * 0.05, x + r * rr * 0.35, y + r * dy);
      g.closePath();
      g.fill();
      g.fillStyle = css('#fff4d8', 0.9);
      g.beginPath();
      g.ellipse(x, y + r * dy + r * 0.32, r * rr, r * 0.05, 0, 0, Math.PI);
      g.fill();
    }
    return { lx: x, ly: y + r * 0.95 };
  }
  if (kind === 'cone') {
    g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, darken(color, 0.4)], [0.35, lighten(color, 0.25)], [1, darken(color, 0.5)]]);
    g.beginPath();
    g.moveTo(x - r * 0.15, y);
    g.lineTo(x + r * 0.15, y);
    g.lineTo(x + r, y + r * 0.9);
    g.lineTo(x - r, y + r * 0.9);
    g.closePath();
    g.fill();
    g.fillStyle = css('#fff2c8');
    g.beginPath();
    g.ellipse(x, y + r * 0.9, r, r * 0.12, 0, 0, Math.PI);
    g.fill();
    return { lx: x, ly: y + r * 0.92 };
  }
  // dome
  g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, darken(color, 0.45)], [0.35, lighten(color, 0.25)], [0.6, color], [1, darken(color, 0.5)]]);
  g.beginPath();
  g.moveTo(x - r, y + r * 0.7);
  g.bezierCurveTo(x - r, y + r * 0.05, x - r * 0.3, y, x, y);
  g.bezierCurveTo(x + r * 0.3, y, x + r, y + r * 0.05, x + r, y + r * 0.7);
  g.closePath();
  g.fill();
  g.fillStyle = css('#fff2c8');
  g.beginPath();
  g.ellipse(x, y + r * 0.7, r, r * 0.12, 0, 0, Math.PI);
  g.fill();
  return { lx: x, ly: y + r * 0.72 };
}

/** Bookcase on the back wall: frame X0..X1 metres, Y0..Y1, n shelves. */
export function backBookcase(g, cam, env, rng, X0, X1, Y0, Y1, n, o = {}) {
  const P = cam.proj;
  const Z = cam.D - (o.depth ?? 0.35);
  const wood = o.wood ?? '#6a4a2a';
  const [x0, y1] = P(X0, Y0, Z);
  const [x1, y0] = P(X1, Y1, Z);
  const k = cam.k(Z);
  const t = 0.04 * k;
  // inside back panel
  g.fillStyle = linear(g, 0, y0, 0, y1, [[0, darken(wood, 0.55)], [1, darken(wood, 0.45)]]);
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const pal = o.books ?? ['#7a2a24', '#2a4a6a', '#3a5a3a', '#8a6a3a', '#5a3a5a', '#c8a060', '#2a2a2a', '#9a8a70'];
  const sh = (y1 - y0 - t) / n;
  for (let i = 0; i < n; i++) {
    const sy = y0 + t + sh * (i + 1) - t;
    // books / objects
    const bx0 = x0 + t * 1.5, bx1 = x1 - t * 1.5;
    g.save();
    g.beginPath();
    g.rect(bx0, sy - sh + t, bx1 - bx0, sh - t);
    g.clip();
    if (o.objects && rng() < 0.35) {
      const ox = bx0 + rng() * (bx1 - bx0) * 0.6;
      drawBooks(g, rng, bx0, ox, sy, sh * 0.8, pal, env.s);
      drawShelfObject(g, rng, ox + (bx1 - ox) * 0.35, sy, sh * 0.6, o.objects);
      drawBooks(g, rng, ox + (bx1 - ox) * 0.65, bx1, sy, sh * 0.8, pal, env.s);
    } else {
      drawBooks(g, rng, bx0, bx1, sy, sh * 0.82, pal, env.s);
    }
    // shadow under the shelf above
    g.fillStyle = linear(g, 0, sy - sh + t, 0, sy - sh + t + sh * 0.35, [[0, '#000000', 0.55], [1, '#000000', 0]]);
    g.fillRect(bx0, sy - sh + t, bx1 - bx0, sh * 0.35);
    g.restore();
    // shelf board front edge
    g.fillStyle = linear(g, 0, sy, 0, sy + t, [[0, lighten(wood, 0.25)], [1, darken(wood, 0.2)]]);
    g.fillRect(x0, sy, x1 - x0, t);
  }
  // sides of the case
  g.fillStyle = css(wood);
  g.fillRect(x0, y0, t * 1.5, y1 - y0);
  g.fillRect(x1 - t * 1.5, y0, t * 1.5, y1 - y0);
  g.fillStyle = linear(g, 0, y0, 0, y0 + t * 1.5, [[0, lighten(wood, 0.2)], [1, wood]]);
  g.fillRect(x0 - t * 0.5, y0 - t * 0.5, x1 - x0 + t, t * 1.8);
  // the side faces in perspective
  const Zf = Z, Zb = cam.D;
  if (X0 > 0) { poly(g, [P(X0, Y1, Zf), P(X0, Y1, Zb), P(X0, Y0, Zb), P(X0, Y0, Zf)]); g.fillStyle = css(darken(wood, 0.35)); g.fill(); }
  if (X1 < 0) { poly(g, [P(X1, Y1, Zb), P(X1, Y1, Zf), P(X1, Y0, Zf), P(X1, Y0, Zb)]); g.fillStyle = css(darken(wood, 0.35)); g.fill(); }
  if (Y1 < cam.EH) { poly(g, [P(X0, Y1, Zb), P(X1, Y1, Zb), P(X1, Y1, Zf), P(X0, Y1, Zf)]); g.fillStyle = css(lighten(wood, 0.15)); g.fill(); }
  return { x0, y0, x1, y1 };
}

function drawShelfObject(g, rng, x, y, h, kinds) {
  const kind = rng.pick(kinds);
  if (kind === 'vase') {
    g.fillStyle = linear(g, x - h * 0.2, 0, x + h * 0.2, 0, [[0, '#5a6a7a'], [0.4, '#c8d4dc'], [1, '#3a4a5a']]);
    g.beginPath();
    g.moveTo(x - h * 0.08, y - h);
    g.quadraticCurveTo(x - h * 0.3, y - h * 0.4, x - h * 0.12, y);
    g.lineTo(x + h * 0.12, y);
    g.quadraticCurveTo(x + h * 0.3, y - h * 0.4, x + h * 0.08, y - h);
    g.fill();
  } else if (kind === 'globe') {
    g.fillStyle = radial(g, x - h * 0.12, y - h * 0.62, 0, h * 0.35, [[0, '#c8b87a'], [1, '#5a4a2a']]);
    g.beginPath();
    g.arc(x, y - h * 0.55, h * 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#3a2a1a');
    g.fillRect(x - h * 0.15, y - h * 0.12, h * 0.3, h * 0.12);
  } else if (kind === 'trophy') {
    g.fillStyle = linear(g, x - h * 0.2, 0, x + h * 0.2, 0, [[0, '#8a6a20'], [0.4, '#f8e08a'], [1, '#8a6a20']]);
    g.beginPath();
    g.moveTo(x - h * 0.22, y - h * 0.95);
    g.lineTo(x + h * 0.22, y - h * 0.95);
    g.quadraticCurveTo(x + h * 0.2, y - h * 0.5, x, y - h * 0.45);
    g.quadraticCurveTo(x - h * 0.2, y - h * 0.5, x - h * 0.22, y - h * 0.95);
    g.fill();
    g.fillRect(x - h * 0.04, y - h * 0.45, h * 0.08, h * 0.3);
    g.fillRect(x - h * 0.15, y - h * 0.15, h * 0.3, h * 0.15);
  } else if (kind === 'plant') {
    g.fillStyle = css('#e8e0d4');
    g.fillRect(x - h * 0.16, y - h * 0.3, h * 0.32, h * 0.3);
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + rng.range(-1.4, 1.4);
      g.strokeStyle = css(rng.pick(['#3f7a3a', '#5a9a4a', '#2a5a2a']));
      g.lineWidth = Math.max(1, h * 0.06);
      g.beginPath();
      g.moveTo(x, y - h * 0.3);
      g.quadraticCurveTo(x + Math.cos(a) * h * 0.3, y - h * 0.5, x + Math.cos(a) * h * 0.5, y - h * 0.3 + Math.sin(a) * h * 0.25 + h * 0.4);
      g.stroke();
    }
  } else if (kind === 'frame') {
    g.fillStyle = css('#2a2a2a');
    g.fillRect(x - h * 0.3, y - h * 0.8, h * 0.6, h * 0.8);
    g.fillStyle = css('#e8dcc8');
    g.fillRect(x - h * 0.24, y - h * 0.74, h * 0.48, h * 0.68);
    g.fillStyle = css('#7a8a9a');
    g.fillRect(x - h * 0.18, y - h * 0.66, h * 0.36, h * 0.4);
  } else { // box
    g.fillStyle = css('#8a3a2a');
    g.fillRect(x - h * 0.35, y - h * 0.35, h * 0.7, h * 0.35);
    g.fillStyle = css('#c8a050');
    g.fillRect(x - h * 0.35, y - h * 0.3, h * 0.7, h * 0.04);
  }
}

/** Multiply an ambient tint over the whole layer except `holes` (rects that stay unlit, e.g. window views). */
export function ambient(g, W, H, color, holes = [], alpha = 1) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = alpha;
  g.fillStyle = css(color);
  g.beginPath();
  g.rect(0, 0, W, H);
  for (const h of holes) g.rect(h.x, h.y, h.w, h.h);
  g.fill('evenodd');
  g.restore();
}

/** Darken towards the ceiling and the screen sides (multiply), keeping `holes` untouched. */
export function falloff(g, env, cam, k = 0.3, holes = []) {
  const { W, H } = env;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  for (const h of holes) g.rect(h.x, h.y, h.w, h.h);
  g.clip('evenodd');
  g.fillStyle = linear(g, 0, 0, 0, cam.floorY, [[0, '#000000', k], [0.45, '#000000', k * 0.25], [1, '#000000', 0]]);
  g.fillRect(0, 0, W, cam.floorY);
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#000000', k * 0.8], [0.22, '#000000', 0], [0.78, '#000000', 0], [1, '#000000', k * 0.8]]);
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Light pool from a lamp onto a wall/floor (additive). */
export function lampLight(g, x, y, r, color, a = 0.5) {
  glow(g, x, y, r, color, a);
}

/** Warm string lights along a catenary between two points; returns bulb positions. */
export function stringLights(g, x0, y0, x1, y1, sag, n, s, color = '#ffd27a') {
  const pts = [];
  g.strokeStyle = css('#1a1612', 0.8);
  g.lineWidth = Math.max(0.6, s);
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
    pts.push([x, y + 3 * s]);
    g.fillStyle = css(lighten(color, 0.4));
    g.beginPath();
    g.ellipse(x, y + 3 * s, 1.6 * s, 2.4 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  void color;
  return pts;
}

/** Dust motes drifting inside a light beam quad (animated, additive). */
export function makeMotes(rng, n) {
  const m = [];
  for (let i = 0; i < n; i++) m.push({ u: rng(), v: rng(), ph: rng() * 6.28, r: rng.range(0.5, 1.6), sp: rng.range(0.4, 1) });
  return m;
}
export function drawMotes(g, motes, quad, t, s, color = '#fff4d8', alpha = 0.7) {
  const [a, b, c, d] = quad;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const m of motes) {
    const u = (m.u + Math.sin(t * 0.07 * m.sp + m.ph) * 0.05 + 1) % 1;
    const v = (m.v + t * 0.008 * m.sp) % 1;
    // bilinear in the quad
    const x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v;
    const y = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.7 * m.sp + m.ph * 3);
    g.fillStyle = css(color, alpha * tw * Math.sin(v * Math.PI));
    g.fillRect(x, y, m.r * s * 1.4, m.r * s * 1.4);
  }
  g.restore();
}

export { sideQuad, glowEllipse, radial, roundRect };
