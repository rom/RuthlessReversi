// Jazz lounge: a low stage with a red velvet curtain and a trio under a
// smoky spotlight (grand piano, saxophone, double bass), a floor-to-ceiling
// window over the night skyline, velvet booths, candle-lit cocktail tables
// and globe pendants.

import {
  css, mix, mul, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  drawSkyline, drawStars, lightCone, drawPatron, hash1, makeHaze, drawHaze,
} from './kit.js';
import {
  paintShell, shellAO, ambient, falloff, crown, skirting, makeWindow, drawWindowFrame, drawCurtain,
  makeWeather, updateWeather, drawWeather, glassDrops, panesPath, makeMotes, drawMotes,
} from './common.js';

const MOODS = [
  { amb: '#5a5a8a', spot: '#b8c8ff', wall: '#1a1a3a', sky: ['#04061a', '#1a1a48'], lit: 0.5, crowd: 2, haze: 0.5, band: 3 },
  { amb: '#8a4a5a', spot: '#ffb090', wall: '#3a1020', sky: ['#0a0414', '#3a1a3a'], lit: 0.45, crowd: 3, haze: 0.9, band: 3 },
  { amb: '#4a5a7a', spot: '#c8d8ff', wall: '#141c2e', sky: ['#0a0e18', '#2a3040'], lit: 0.35, crowd: 1, haze: 0.4, band: 1, rain: 1 },
  { amb: '#9a7a7a', spot: '#ffd8a0', wall: '#2a1a28', sky: ['#2a3a7a', '#ff9a5a'], lit: 0.15, crowd: 2, haze: 0.4, band: 2, dusk: 1 },
  { amb: '#7a5a7a', spot: '#ffe0c0', wall: '#241430', sky: ['#04040e', '#201838'], lit: 0.55, crowd: 7, haze: 0.8, band: 3, full: 1 },
];

export default {
  id: 'lounge',
  cam: () => ({ RH: 3.4, D: 6.6, EH: 1.2, RWfrac: 0.88, RWmin: 5.5, floorGap: 0.06, ceilFrac: 0.015 }),
  dof: 0.55,
  vignette: 0.8,
  table: {
    shape: 'round', color: '#0c0a10', color2: '#1c1824', tex: 'fine', tileM: 0.5, texAlpha: 0.25, gloss: 0.55, edge: '#d4af37', gold: true,
    light: '#ffc890', lightA: 0.18, props: ['discbox', 'martini', 'candle'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.3) };
    const vh = cam.visHalf, RW = cam.RW;
    // stage on the left part of the back wall, window on the right
    st.stX0 = -Math.min(vh * 0.98, RW / 2 - 0.05);
    st.stX1 = -clamp(vh * 0.08, 0.1, 0.6);
    const wx0 = clamp(vh * 0.22, 0.4, 1.5);
    const wx1 = Math.min(RW / 2 - 0.15, Math.max(wx0 + 1.2, vh * 1.05));
    st.win = makeWindow(cam, wx0, wx1, 0.1, cam.RH - 0.25, Math.max(2, Math.round((wx1 - wx0) / 0.9)), 1, { depth: 0.12, frame: 0.05, bar: 0.05 });
    if (m.rain) st.weather = makeWeather('rain', st.win.glass, Math.round(90 * env.pm) + 4, 17);
    st.motes = makeMotes(rng, Math.round(50 * env.pm) + 6);
    st.haze = [];
    for (let i = 0; i < 6; i++) st.haze.push({ u: rng(), v: rng.range(0.1, 0.7), r: rng.range(0.25, 0.5), sp: rng.range(0.004, 0.01) * rng.sign(), ph: rng() * 6 });
    st.blink = [];
    st.candles = [];
    st.pend = [];
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(733 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;
    const k = cam.k(D);

    paintShell(g, cam, env, {
      back: { color: m.wall, color2: darken(m.wall, 0.3), tex: 'velvet', tileM: 0.8, alpha: 0.35 },
      left: { color: darken(m.wall, 0.15), tex: 'velvet', tileM: 0.8, alpha: 0.35 },
      floor: { color: '#1a1014', tex: 'planks', tileM: 0.8, alpha: 0.5 },
      ceil: { color: '#0e0a10', tex: 'fine', tileM: 1.5, alpha: 0.3 },
    });
    // gold deco fluting on the back wall
    const b = cam.back;
    for (let X = -RW / 2 + 0.3; X < RW / 2; X += 0.6) {
      const [x0, y0] = P(X, RH - 0.3, D);
      const y1 = P(X, 0.2, D)[1];
      g.fillStyle = linear(g, x0 - 0.02 * k, 0, x0 + 0.02 * k, 0, [[0, '#d4af37', 0], [0.5, '#d4af37', 0.18], [1, '#d4af37', 0]]);
      g.fillRect(x0 - 0.02 * k, y0, 0.04 * k, y1 - y0);
    }
    crown(g, cam, env, 0.15, '#3a2a18');
    skirting(g, cam, env, 0.12, '#0a0608');
    g.fillStyle = linear(g, 0, b.y0, 0, cam.sy(RH - 0.15, D), [[0, '#d4af37', 0.3], [1, '#d4af37', 0.05]]);
    g.fillRect(b.x0, cam.sy(RH - 0.15, D), b.x1 - b.x0, 2 * s);

    // ---- window over the skyline ----
    drawView(g, env, cam, st, rng);
    drawWindowFrame(g, cam, env, st.win, { color: '#141014', wall: m.wall, sillColor: '#0a080a', sillDepth: 0.1, casing: false });
    if (m.rain) glassDrops(g, st.win.glass, rng, 60, s);

    // ---- stage ----
    drawStage(g, env, cam, st, rng);

    // velvet booths along the window
    drawBooths(g, env, cam, st, rng);

    // small cocktail tables with candles in the mid ground
    const Zt = cam.zAtRow(env.layout.tableTop);
    const ZT = Math.min(D - 1.6, Math.max(Zt + 0.5, D - 2.6));
    const nT = Math.max(2, Math.round(cam.visHalf));
    for (let i = 0; i < nT; i++) {
      const X = (i % 2 ? 1 : -1) * (0.9 + Math.floor(i / 2) * 1.3);
      if (Math.abs(X) > RW / 2 - 0.4) continue;
      cocktailTable(g, cam, X, ZT + (i % 3) * 0.12, st);
    }

    // audience silhouettes
    if (m.crowd) {
      const pts = [];
      for (let i = 0; i < m.crowd; i++) {
        const X = (i % 2 ? 1 : -1) * rng.range(0.5, Math.min(cam.visHalf * 0.9, RW / 2 - 0.4));
        pts.push([X, ZT + rng.range(-0.3, 0.4)]);
      }
      pts.sort((a, b2) => b2[1] - a[1]);
      for (const [X, Z] of pts) {
        const [px, py] = P(X, 0.5, Z);
        drawPatron(g, px, py, 0.8 * cam.k(Z), '#08060a', { turn: rng.range(-1, 1), hair: rng() < 0.4 ? '#140c10' : null, long: rng() < 0.4, rim: m.spot, rimA: 0.4 });
      }
    }

    shellAO(g, cam, env, 1.4);

    // ---- lighting ----
    const holes = [st.win.glass];
    ambient(g, W, H, m.amb, holes);
    ambient(g, W, H, '#b0a8b8', holes, 0.6);
    falloff(g, env, cam, 0.45, holes);
    const gl = st.win.glass;
    glowEllipse(g, gl.x + gl.w / 2, gl.y + gl.h * 0.8, gl.w * 0.8, gl.h * 0.5, m.sky[1], 0.25);
    // stage light
    const sg = st.stage;
    if (sg) {
      glowEllipse(g, sg.cx, sg.floorY, sg.w * 0.6, sg.h * 0.35, m.spot, 0.35);
      glowEllipse(g, sg.cx, sg.top + sg.h * 0.5, sg.w * 0.5, sg.h * 0.6, m.spot, 0.2);
    }
    // footlights
    for (const f of st.foot || []) glow(g, f.x, f.y, f.r * 4, '#ffd8a0', 0.4);
    // globe pendants
    const np = Math.max(3, Math.round(cam.visHalf * 1.2));
    for (let i = 0; i < np; i++) {
      const X = ((i + 0.5) / np - 0.5) * Math.min(RW, cam.visHalf * 2) * 0.9;
      const Z = D - 1.8 - (i % 2) * 0.6;
      const pk = cam.k(Z);
      const [x, y] = P(X, RH - 0.9 - (i % 3) * 0.15, Z);
      const top = P(X, RH, Z)[1];
      g.strokeStyle = css('#1a1418');
      g.lineWidth = Math.max(0.6, 0.006 * pk);
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x, y - 0.08 * pk);
      g.stroke();
      g.fillStyle = css('#d4af37');
      g.fillRect(x - 0.025 * pk, y - 0.1 * pk, 0.05 * pk, 0.03 * pk);
      g.fillStyle = radial(g, x - 0.02 * pk, y - 0.02 * pk, 0, 0.08 * pk, [[0, '#fff8e8'], [0.6, '#ffd8a0'], [1, '#c89060']]);
      g.beginPath();
      g.arc(x, y, 0.075 * pk, 0, Math.PI * 2);
      g.fill();
      glow(g, x, y, 0.5 * pk, '#ffb870', 0.4);
      st.pend.push({ x, y, r: 0.075 * pk });
    }
    for (const c of st.candles) {
      glowEllipse(g, c.x, c.y, c.r * 6, c.r * 2.2, '#ff9a40', 0.45);
      glowEllipse(g, c.x, c.y + c.r * 16, c.r * 2.5, c.r * 10, '#ff9a40', 0.12);
    }
    // polished floor picks up the stage and window light
    if (sg) glowEllipse(g, sg.cx, cam.floorY - 10 * s, sg.w * 0.5, 50 * s, m.spot, 0.12);
    glowEllipse(g, gl.x + gl.w / 2, cam.floorY - 10 * s, gl.w * 0.5, 40 * s, m.sky[1], 0.1);
  },

  update(dt, env, st) {
    if (st.weather) updateWeather(st.weather, dt, env.t);
  },

  drawBack(g, env, cam, st) {
    const { t, W } = env;
    const m = st.m;
    // smoke haze: two bands drifting in opposite directions
    if (!st.hazeC) st.hazeC = makeHaze(mix(m.spot, '#c8c0d0', 0.5), 7);
    const hy0 = cam.back.y0, hy1 = cam.floorY;
    drawHaze(g, st.hazeC, W, hy0, hy0 + (hy1 - hy0) * 0.6, t * 0.006, 0.3 * m.haze);
    drawHaze(g, st.hazeC, W, hy0 + (hy1 - hy0) * 0.35, hy1, 0.5 - t * 0.004, 0.3 * 0.8 * m.haze);
  },

  draw(g, env, cam, st) {
    const { t, s, W } = env;
    const m = st.m;
    // aircraft / tower beacons
    for (const bl of st.blink) {
      const on = (t * 0.8 + bl.ph) % 1 < 0.12;
      if (on) glow(g, bl.x, bl.y, bl.r * 4, '#ff3020', 0.9, true);
    }
    if (st.plane) {
      const p = st.plane;
      const u = ((t * 0.012 + p.ph) % 1.2) - 0.1;
      const x = p.x + u * p.w, y = p.y - u * p.w * 0.05;
      if (u > 0 && u < 1) {
        glow(g, x, y, 3 * s, '#ffffff', 0.8, true);
        if ((t * 1.3) % 1 < 0.15) glow(g, x, y, 5 * s, '#ff4040', 0.8, true);
      }
    }
    if (st.weather) {
      g.save();
      g.beginPath();
      panesPath(g, st.win);
      g.clip();
      drawWeather(g, st.weather, s, 0.6);
      g.restore();
    }
    // band
    const sg = st.stage;
    if (sg) {
      for (const p of sg.players) drawPlayer(g, p, t, m);
      // spotlight beam with motes
      g.save();
      lightCone(g, sg.spotX, sg.spotY, Math.atan2(sg.cx - sg.spotX, sg.floorY - sg.spotY) * -1, Math.hypot(sg.cx - sg.spotX, sg.floorY - sg.spotY), 0.22, m.spot, 0.12 + 0.02 * Math.sin(t * 0.7), 6 * s);
      g.restore();
      drawMotes(g, st.motes, sg.beam, t, s, mix(m.spot, '#ffffff', 0.5), 0.5);
      // musical shimmer on cymbal / sax
      for (const p of sg.players) if (p.kind === 'sax') {
        const a = Math.pow(Math.max(0, Math.sin(t * 1.7 + 1)), 20);
        glow(g, p.x + p.u * 0.6, p.y - p.u * 5.6, p.u * 2.5, '#fff0c0', a * 0.9, true);
      }
    }
    // candle flicker
    for (const c of st.candles) {
      const fl = 0.85 + 0.15 * Math.sin(t * 11 + c.x) * Math.sin(t * 6.1 + c.y);
      glow(g, c.x, c.y - c.r, c.r * 4 * fl, '#ffa850', 0.55);
      g.fillStyle = css('#fff2c0', 0.95);
      g.beginPath();
      g.ellipse(c.x, c.y - c.r * 1.2, c.r * 0.35, c.r * 0.9 * fl, 0, 0, Math.PI * 2);
      g.fill();
    }
  },
};

// ---------------------------------------------------------------------------

function drawView(g, env, cam, st, rng) {
  const m = st.m;
  const w = st.win;
  const gl = { x: w.gx, y: w.gy, w: w.gw, h: w.gh };
  g.save();
  g.beginPath();
  g.rect(gl.x, gl.y, gl.w, gl.h);
  g.clip();
  g.fillStyle = linear(g, 0, gl.y, 0, gl.y + gl.h, [[0, m.sky[0]], [0.75, m.sky[1]], [1, mix(m.sky[1], '#000000', 0.3)]]);
  g.fillRect(gl.x, gl.y, gl.w, gl.h);
  if (!m.dusk) drawStars(g, rng, gl.x, gl.y, gl.w, gl.h * 0.45, Math.round(gl.w * gl.h * 0.0015), 0.8);
  else glow(g, gl.x + gl.w * 0.7, gl.y + gl.h * 0.72, gl.h * 0.35, '#ffb070', 0.6);
  // moon
  if (!m.dusk && !m.rain) {
    const mx = gl.x + gl.w * 0.78, my = gl.y + gl.h * 0.16, mr = Math.min(gl.w, gl.h) * 0.035;
    glow(g, mx, my, mr * 6, '#c8d8ff', 0.35);
    g.fillStyle = css('#f0f0e8');
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.fill();
  }
  const sk = drawSkyline(g, rng, gl.x, gl.y + gl.h * 0.2, gl.w, gl.h * 0.75, {
    horizon: 0.92, lit: m.lit, layers: 3, far: m.dusk ? '#4a3a5a' : '#1a2040', near: m.dusk ? '#1a1424' : '#05060c', haze: m.sky[1],
  });
  // river reflection band
  const hy = gl.y + gl.h * 0.2 + sk.horizon - (gl.y + gl.h * 0.2);
  g.fillStyle = linear(g, 0, hy, 0, gl.y + gl.h, [[0, mix(m.sky[1], '#000000', 0.4)], [1, '#020208']]);
  g.fillRect(gl.x, hy, gl.w, gl.y + gl.h - hy);
  for (let i = 0; i < 60; i++) {
    const x = gl.x + rng() * gl.w, y = hy + rng() * (gl.y + gl.h - hy);
    g.fillStyle = css(rng.pick(['#ffd890', '#ffb060', '#a8c8ff']), rng.range(0.2, 0.6));
    g.fillRect(x, y, rng.range(4, 18) * env.s, 1);
  }
  g.restore();
  // beacons on the tallest towers
  const tops = sk.tops.slice().sort((a, b) => a[1] - b[1]).slice(0, 4);
  for (const [x, y] of tops) st.blink.push({ x, y: y - 2, r: 1.5 * env.s, ph: rng() });
  st.plane = { x: gl.x, y: gl.y + gl.h * 0.25, w: gl.w, ph: rng() };
  void cam;
}

function drawStage(g, env, cam, st, rng) {
  const P = cam.proj, D = cam.D;
  const m = st.m;
  const { s } = env;
  const X0 = st.stX0, X1 = st.stX1;
  const Zf = D - 1.3, sh = 0.35;
  // stage platform
  const top = [P(X0, sh, D), P(X1, sh, D), P(X1, sh, Zf), P(X0, sh, Zf)];
  poly(g, top);
  g.fillStyle = linear(g, 0, top[0][1], 0, top[2][1], [[0, '#2a1a14'], [1, '#4a2a1c']]);
  g.fill();
  const front = [P(X0, sh, Zf), P(X1, sh, Zf), P(X1, 0, Zf), P(X0, 0, Zf)];
  poly(g, front);
  g.fillStyle = css('#0a0606');
  g.fill();
  if (X1 < 0) {
    poly(g, [P(X1, sh, Zf), P(X1, sh, D), P(X1, 0, D), P(X1, 0, Zf)]);
    g.fillStyle = css('#140c0a');
    g.fill();
  }
  // stage backdrop: dark curtain
  const [bx0, by0] = P(X0, cam.RH - 0.2, D);
  const [bx1, by1] = P(X1, sh, D);
  drawCurtain(g, bx0, by0, bx1 - bx0, by1 - by0, darken(m.wall, 0.2), rng, { folds: Math.max(8, Math.round((X1 - X0) * 6)) });
  // red velvet drapes swagged at both sides + valance
  const dw = (bx1 - bx0) * 0.16;
  drawCurtain(g, bx0, by0, dw, by1 - by0, '#8a0e1a', rng, { tie: 0.5, side: -1, tieColor: '#d4af37' });
  drawCurtain(g, bx1 - dw, by0, dw, by1 - by0, '#8a0e1a', rng, { tie: 0.5, side: 1, tieColor: '#d4af37' });
  const vh = (by1 - by0) * 0.12;
  g.fillStyle = linear(g, 0, by0, 0, by0 + vh, [[0, '#a8142a'], [1, '#5a0812']]);
  g.beginPath();
  g.moveTo(bx0, by0);
  g.lineTo(bx1, by0);
  g.lineTo(bx1, by0 + vh);
  const nsw = Math.max(3, Math.round((bx1 - bx0) / (vh * 3)));
  for (let i = nsw; i > 0; i--) {
    const xa = bx0 + (i / nsw) * (bx1 - bx0), xb = bx0 + ((i - 1) / nsw) * (bx1 - bx0);
    g.quadraticCurveTo((xa + xb) / 2, by0 + vh * 1.6, xb, by0 + vh);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = css('#d4af37', 0.7);
  g.lineWidth = Math.max(1, 1.5 * s);
  g.stroke();
  // neon script sign on the backdrop
  const cx = (bx0 + bx1) / 2;
  const fs = Math.min((bx1 - bx0) * 0.09, (by1 - by0) * 0.12);
  g.save();
  g.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = css('#4a9aff');
  g.shadowBlur = fs * 0.5 * env.dpr;
  g.fillStyle = css('#d8ecff');
  g.fillText('Blue Note Room', cx, by0 + vh * 2.6);
  g.restore();
  glowEllipse(g, cx, by0 + vh * 2.6, fs * 4.5, fs * 1.2, '#4a9aff', 0.25);
  // footlights
  st.foot = [];
  const nf = Math.max(4, Math.round((X1 - X0) * 2));
  for (let i = 0; i < nf; i++) {
    const X = X0 + ((i + 0.5) / nf) * (X1 - X0);
    const [x, y] = P(X, sh, Zf + 0.05);
    g.fillStyle = css('#2a2016');
    g.fillRect(x - 3 * s, y - 2 * s, 6 * s, 3 * s);
    st.foot.push({ x, y: y - 2 * s, r: 2.5 * s });
  }
  // band members: grand piano (back left), bass, sax (front)
  const players = [];
  const span = X1 - X0;
  const Zm = (D + Zf) / 2;
  const kp = cam.k(Zm);
  // grand piano body
  if (m.band >= 1) {
    const PX = X0 + span * 0.26;
    const [px, py] = P(PX, sh, Zm + 0.2);
    const pk = cam.k(Zm + 0.2);
    const L = 1.6 * pk, Hh = 0.75 * pk;
    g.fillStyle = css('#050406');
    // legs
    for (const lx of [-0.65, 0.05, 0.6]) g.fillRect(px + lx * pk - 0.03 * pk, py - Hh * 0.82, 0.06 * pk, Hh * 0.82);
    // case (side profile curve)
    g.beginPath();
    g.moveTo(px - L * 0.45, py - Hh * 0.82);
    g.lineTo(px - L * 0.45, py - Hh);
    g.lineTo(px + L * 0.15, py - Hh);
    g.bezierCurveTo(px + L * 0.35, py - Hh, px + L * 0.3, py - Hh * 0.9, px + L * 0.5, py - Hh * 0.9);
    g.lineTo(px + L * 0.5, py - Hh * 0.82);
    g.closePath();
    g.fill();
    // raised lid
    g.fillStyle = linear(g, px - L * 0.4, py - Hh * 1.9, px + L * 0.4, py - Hh, [[0, '#1a1820'], [0.5, '#3a3848'], [1, '#08080c']]);
    g.beginPath();
    g.moveTo(px - L * 0.42, py - Hh);
    g.lineTo(px + L * 0.15, py - Hh * 1.95);
    g.lineTo(px + L * 0.4, py - Hh * 1.7);
    g.lineTo(px + L * 0.45, py - Hh);
    g.closePath();
    g.fill();
    g.strokeStyle = css('#000000');
    g.lineWidth = Math.max(1, 0.012 * pk);
    g.beginPath();
    g.moveTo(px + L * 0.15, py - Hh);
    g.lineTo(px + L * 0.15, py - Hh * 1.95);
    g.stroke();
    // keyboard edge
    g.fillStyle = css('#e8e4d8');
    g.fillRect(px - L * 0.52, py - Hh * 0.97, L * 0.08, Hh * 0.05);
    players.push({ kind: 'piano', x: px - L * 0.58, y: py - 0.42 * pk, u: 0.1 * pk, ph: 0.3 });
    // bench
    g.fillStyle = css('#08060a');
    g.fillRect(px - L * 0.68, py - 0.45 * pk, 0.3 * pk, 0.05 * pk);
    g.fillRect(px - L * 0.66, py - 0.45 * pk, 0.03 * pk, 0.45 * pk);
  }
  if (m.band >= 3) players.push({ kind: 'bass', x: P(X0 + span * 0.62, sh, Zm)[0], y: P(0, sh, Zm)[1], u: 0.175 * kp, ph: 1.7 });
  if (m.band >= 2) {
    const sx = P(X0 + span * 0.8, sh, Zm - 0.3)[0];
    const sk = cam.k(Zm - 0.3);
    players.push({ kind: 'sax', x: sx, y: P(0, sh, Zm - 0.3)[1], u: 0.178 * sk, ph: 0.9 });
    // mic stand
    g.strokeStyle = css('#0a0a0a');
    g.lineWidth = Math.max(1, 0.012 * sk);
    g.beginPath();
    g.moveTo(sx + 0.35 * sk, P(0, sh, Zm - 0.3)[1]);
    g.lineTo(sx + 0.35 * sk, P(0, sh + 1.45, Zm - 0.3)[1]);
    g.lineTo(sx + 0.18 * sk, P(0, sh + 1.5, Zm - 0.3)[1]);
    g.stroke();
  } else {
    // empty sax on its stand
    const [sx, sy] = P(X0 + span * 0.8, sh, Zm - 0.3);
    const sk = cam.k(Zm - 0.3);
    drawSax(g, sx, sy - 0.55 * sk, 0.6 * sk, '#d4af37');
    g.strokeStyle = css('#0a0a0a');
    g.lineWidth = Math.max(1, 0.012 * sk);
    g.beginPath();
    g.moveTo(sx - 0.1 * sk, sy);
    g.lineTo(sx, sy - 0.3 * sk);
    g.lineTo(sx + 0.1 * sk, sy);
    g.stroke();
  }
  const spotX = P(X1 + 0.6, cam.RH, D - 2.2)[0], spotY = P(0, cam.RH, D - 2.2)[1];
  const lead = players.find((p) => p.kind === 'sax') || players[0];
  const cxs = lead ? lead.x : (top[0][0] + top[1][0]) / 2;
  const fy = P(0, sh, Zm)[1];
  st.stage = {
    players, cx: cxs, floorY: fy, top: by0, h: by1 - by0, w: bx1 - bx0, spotX, spotY,
    beam: [[spotX - 4 * s, spotY], [spotX + 4 * s, spotY], [cxs + 0.5 * kp, fy], [cxs - 0.5 * kp, fy]],
  };
  // fixture
  g.fillStyle = css('#0a0a0a');
  g.beginPath();
  g.arc(spotX, spotY + 6 * s, 7 * s, 0, Math.PI * 2);
  g.fill();
}

function drawSax(g, x, y, h, col) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = linear(g, x - h * 0.2, 0, x + h * 0.2, 0, [[0, darken(col, 0.4)], [0.5, lighten(col, 0.4)], [1, darken(col, 0.3)]]);
  g.lineWidth = h * 0.08;
  g.beginPath();
  g.moveTo(x - h * 0.05, y - h * 0.45);
  g.lineTo(x + h * 0.02, y + h * 0.3);
  g.quadraticCurveTo(x + h * 0.06, y + h * 0.48, x + h * 0.18, y + h * 0.4);
  g.lineTo(x + h * 0.24, y + h * 0.18);
  g.stroke();
  g.lineWidth = h * 0.03;
  g.beginPath();
  g.moveTo(x - h * 0.05, y - h * 0.45);
  g.quadraticCurveTo(x - h * 0.08, y - h * 0.55, x - h * 0.16, y - h * 0.52);
  g.stroke();
  g.fillStyle = css(darken(col, 0.3));
  g.beginPath();
  g.ellipse(x + h * 0.25, y + h * 0.16, h * 0.07, h * 0.03, -0.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawPlayer(g, p, t, m) {
  const { x, y, u } = p;
  const sway = Math.sin(t * 2.1 + p.ph);
  g.save();
  const dark = '#050406';
  g.fillStyle = css(dark);
  g.strokeStyle = css(m.spot, 0.5);
  g.lineWidth = Math.max(0.6, u * 0.12);
  if (p.kind === 'piano') {
    // seated, bobbing head
    const bob = Math.sin(t * 4.2 + p.ph) * u * 0.12;
    g.beginPath();
    g.moveTo(x - u * 1.4, y);
    g.quadraticCurveTo(x - u * 1.6, y - u * 4, x - u * 0.6, y - u * 4.6);
    g.lineTo(x + u * 0.8, y - u * 4.4);
    g.quadraticCurveTo(x + u * 1.5, y - u * 3.5, x + u * 1.2, y);
    g.closePath();
    g.fill();
    g.beginPath();
    g.ellipse(x + u * 0.2, y - u * 5.4 + bob, u * 0.75, u * 0.9, 0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(x + u * 0.2, y - u * 5.4 + bob, u * 0.75, u * 0.9, 0.2, -1.4, 0.3);
    g.stroke();
    // arms to keys
    g.lineWidth = u * 0.6;
    g.strokeStyle = css(dark);
    g.beginPath();
    g.moveTo(x + u * 0.6, y - u * 3.8);
    g.lineTo(x + u * 2.4 + Math.sin(t * 9) * u * 0.2, y - u * 2.6);
    g.stroke();
  } else {
    // standing
    const lean = p.kind === 'sax' ? sway * 0.08 : sway * 0.03;
    g.translate(x, y);
    g.rotate(lean);
    g.beginPath();
    g.moveTo(-u * 0.6, 0);
    g.lineTo(-u * 0.5, -u * 4.6);
    g.lineTo(u * 0.5, -u * 4.6);
    g.lineTo(u * 0.6, 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-u * 1.1, -u * 4.4);
    g.quadraticCurveTo(-u * 1.3, -u * 7.6, 0, -u * 7.8);
    g.quadraticCurveTo(u * 1.3, -u * 7.6, u * 1.1, -u * 4.4);
    g.closePath();
    g.fill();
    g.beginPath();
    g.ellipse(0, -u * 8.6, u * 0.62, u * 0.78, 0, 0, Math.PI * 2);
    g.fill();
    // hat
    g.fillRect(-u * 0.95, -u * 9.15, u * 1.9, u * 0.18);
    g.fillRect(-u * 0.6, -u * 9.7, u * 1.2, u * 0.6);
    g.beginPath();
    g.moveTo(u * 1.1, -u * 7.5);
    g.quadraticCurveTo(u * 1.3, -u * 5, u * 0.6, 0);
    g.stroke();
    if (p.kind === 'sax') {
      drawSax(g, u * 0.6, -u * 5.2, u * 4.2, mul('#e8c060', mix(m.spot, '#ffffff', 0.4)));
      g.strokeStyle = css(dark);
      g.lineWidth = u * 0.5;
      g.beginPath();
      g.moveTo(-u * 0.8, -u * 7);
      g.lineTo(u * 0.4, -u * 6);
      g.moveTo(u * 0.9, -u * 7);
      g.lineTo(u * 1.1, -u * 4.8);
      g.stroke();
    } else {
      // double bass
      g.rotate(-lean);
      g.translate(-u * 1.2, 0);
      g.fillStyle = linear(g, -u * 1.5, 0, u * 1.5, 0, [[0, '#2a1006'], [0.5, mul('#8a4a1a', mix(m.spot, '#ffffff', 0.3))], [1, '#2a1006']]);
      g.beginPath();
      g.moveTo(0, -u * 0.4);
      g.bezierCurveTo(-u * 1.6, -u * 0.4, -u * 1.4, -u * 2.6, -u * 0.8, -u * 3);
      g.bezierCurveTo(-u * 1.2, -u * 3.6, -u * 1.1, -u * 5.4, 0, -u * 5.4);
      g.bezierCurveTo(u * 1.1, -u * 5.4, u * 1.2, -u * 3.6, u * 0.8, -u * 3);
      g.bezierCurveTo(u * 1.4, -u * 2.6, u * 1.6, -u * 0.4, 0, -u * 0.4);
      g.fill();
      g.fillStyle = css(dark);
      g.fillRect(-u * 0.1, -u * 9.5, u * 0.2, u * 4.2);
      g.strokeStyle = css('#e8e0c8', 0.4);
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(-u * 0.08, -u * 9);
      g.lineTo(-u * 0.08, -u * 1.5);
      g.moveTo(u * 0.08, -u * 9);
      g.lineTo(u * 0.08, -u * 1.5);
      g.stroke();
      g.strokeStyle = css(dark);
      g.lineWidth = u * 0.5;
      g.beginPath();
      g.moveTo(u * 1.2, -u * 7);
      g.lineTo(u * 0.2, -u * 3.2 + Math.sin(t * 7) * u * 0.2);
      g.stroke();
    }
  }
  g.restore();
}

function drawBooths(g, env, cam, st, rng) {
  const P = cam.proj;
  const m = st.m;
  const w = st.win;
  const Z = cam.D - 0.75;
  const k = cam.k(Z);
  const X0 = w.X0 + 0.1, X1 = w.X1 - 0.1;
  const n = Math.max(1, Math.round((X1 - X0) / 1.6));
  const bw = (X1 - X0) / n;
  const vel = mix('#6a0a28', m.wall, 0.2);
  for (let i = 0; i < n; i++) {
    const cxX = X0 + (i + 0.5) * bw;
    const [cx, yb] = P(cxX, 0, Z);
    const hw = bw * 0.46 * k;
    const hh = 1.15 * k;
    // tall rounded booth back
    g.fillStyle = linear(g, 0, yb - hh, 0, yb, [[0, lighten(vel, 0.15)], [0.6, vel], [1, darken(vel, 0.6)]]);
    g.beginPath();
    g.moveTo(cx - hw, yb);
    g.lineTo(cx - hw, yb - hh * 0.75);
    g.quadraticCurveTo(cx - hw, yb - hh, cx - hw * 0.6, yb - hh);
    g.lineTo(cx + hw * 0.6, yb - hh);
    g.quadraticCurveTo(cx + hw, yb - hh, cx + hw, yb - hh * 0.75);
    g.lineTo(cx + hw, yb);
    g.closePath();
    g.fill();
    // channel tufting
    g.strokeStyle = css('#000000', 0.35);
    g.lineWidth = Math.max(1, 0.015 * k);
    for (let j = 1; j < 7; j++) {
      const x = cx - hw + (j / 7) * hw * 2;
      g.beginPath();
      g.moveTo(x, yb - hh * 0.95);
      g.lineTo(x, yb - hh * 0.45);
      g.stroke();
    }
    g.strokeStyle = css('#d4af37', 0.6);
    g.beginPath();
    g.moveTo(cx - hw, yb - hh * 0.75);
    g.quadraticCurveTo(cx - hw, yb - hh, cx - hw * 0.6, yb - hh);
    g.lineTo(cx + hw * 0.6, yb - hh);
    g.quadraticCurveTo(cx + hw, yb - hh, cx + hw, yb - hh * 0.75);
    g.stroke();
    // seat
    g.fillStyle = linear(g, 0, yb - 0.48 * k, 0, yb, [[0, lighten(vel, 0.2)], [0.3, vel], [1, '#0a0206']]);
    g.fillRect(cx - hw, yb - 0.48 * k, hw * 2, 0.48 * k);
    // little table with lamp
    const [tx, ty] = P(cxX, 0.72, Z - 0.35);
    const tk = cam.k(Z - 0.35);
    g.fillStyle = css('#0a080a');
    g.fillRect(tx - 0.03 * tk, ty, 0.06 * tk, P(0, 0, Z - 0.35)[1] - ty);
    g.fillStyle = linear(g, 0, ty - 0.03 * tk, 0, ty + 0.03 * tk, [[0, '#2a2430'], [1, '#08060a']]);
    g.beginPath();
    g.ellipse(tx, ty, 0.35 * tk, 0.06 * tk, 0, 0, Math.PI * 2);
    g.fill();
    st.candles.push({ x: tx + 0.1 * tk, y: ty - 0.02 * tk, r: 0.025 * tk });
    g.fillStyle = css('#8a1a2a', 0.8);
    g.fillRect(tx + 0.1 * tk - 0.03 * tk, ty - 0.08 * tk, 0.06 * tk, 0.08 * tk);
  }
  void rng;
}

function cocktailTable(g, cam, X, Z, st) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, yt] = P(X, 0.7, Z);
  const yb = P(X, 0, Z)[1];
  g.fillStyle = css('#08060a');
  g.fillRect(x - 0.025 * k, yt, 0.05 * k, yb - yt);
  g.beginPath();
  g.ellipse(x, yb, 0.2 * k, 0.04 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, 0, yt - 0.03 * k, 0, yt + 0.03 * k, [[0, '#3a3440'], [1, '#0a080c']]);
  g.beginPath();
  g.ellipse(x, yt, 0.32 * k, 0.06 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#d4af37', 0.6);
  g.lineWidth = Math.max(1, 0.008 * k);
  g.stroke();
  // candle in a red glass
  g.fillStyle = css('#a01a2a', 0.85);
  g.fillRect(x - 0.03 * k, yt - 0.08 * k, 0.06 * k, 0.08 * k);
  st.candles.push({ x, y: yt - 0.08 * k, r: 0.022 * k });
  // martini glass
  const gx = x + 0.15 * k * Math.sign(X || 1);
  g.strokeStyle = css('#ffffff', 0.5);
  g.lineWidth = Math.max(0.6, 0.006 * k);
  g.beginPath();
  g.moveTo(gx - 0.05 * k, yt - 0.16 * k);
  g.lineTo(gx, yt - 0.09 * k);
  g.lineTo(gx + 0.05 * k, yt - 0.16 * k);
  g.moveTo(gx, yt - 0.09 * k);
  g.lineTo(gx, yt);
  g.stroke();
  void hash1;
  void roundRect;
}
