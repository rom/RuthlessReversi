// Retro game room: a row of arcade cabinets with live attract-mode screens,
// a pinball machine, neon signs that buzz, colour-cycling LED strips, posters,
// bean bags, a CRT with a console and the classic neon-squiggle carpet.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng, makeSprite, drawSprite,
  TEX, texFill, mapFloor, cachedCanvas, hash1,
} from './kit.js';
import { paintShell, shellAO, ambient, falloff, xFrac } from './common.js';

const MOODS = [
  { amb: '#6a5a8a', neon: ['#ff3fbf', '#30e0ff', '#ffd030'], led: 0.7, crowd: 0, haze: 0.4 },
  { amb: '#4a3a6a', neon: ['#ff3a6a', '#40ff9a', '#30c0ff'], led: 1, crowd: 4, haze: 0.6 },
  { amb: '#2a1e48', neon: ['#b040ff', '#30e0ff', '#ff40c0'], led: 1, crowd: 1, haze: 0.8, uv: 1 },
  { amb: '#7a4a6a', neon: ['#ff7a30', '#ff3fbf', '#ffd030'], led: 0.8, crowd: 2, haze: 0.5, sunset: 1 },
  { amb: '#3a1a28', neon: ['#ff2a2a', '#ffd030', '#ff3fbf'], led: 1, crowd: 3, haze: 0.7, alert: 1 },
];
const GAMES = ['invaders', 'maze', 'blocks', 'pong', 'racer', 'stars'];
const TITLES = { invaders: 'ALIEN RAID', maze: 'MUNCH MAZE', blocks: 'BLOCK DROP', pong: 'PADDLE', racer: 'TURBO RUN', stars: 'STAR WARP' };
const NEON_FONT = '"Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive';

export default {
  id: 'gameroom',
  cam: () => ({ RH: 3.0, D: 6.2, EH: 1.2, RWfrac: 0.84, RWmin: 5, floorGap: 0.06, ceilFrac: 0.02 }),
  dof: 0.5,
  vignette: 0.7,
  table: {
    shape: 'rect', color: '#24203a', color2: '#3a3456', tex: 'fine', tileM: 0.3, texAlpha: 0.5, gloss: 0.3, led: '#ff3fbf',
    edge: '#c8a8ff', light: '#c070ff', lightA: 0.16, props: ['discbox', 'soda', 'controller', 'popcorn'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.55) };
    const RW = cam.RW, D = cam.D;
    // cabinets along the back wall, leaving the middle for the neon sign
    st.cabs = [];
    const cw = 0.78;
    const n = Math.max(4, Math.floor((RW - 0.4) / (cw + 0.12)));
    const total = n * (cw + 0.12);
    for (let i = 0; i < n; i++) {
      const X = -total / 2 + i * (cw + 0.12) + 0.06;
      const Z = D - 0.55;
      const k = cam.k(Z);
      const [sx0, sy0] = cam.proj(X + 0.13, 1.5, Z - 0.02);
      const [sx1, sy1] = cam.proj(X + cw - 0.13, 1.08, Z - 0.02);
      const game = GAMES[i % GAMES.length];
      st.cabs.push({ X, Z, w: cw, k, game, scr: { x: sx0, y: sy0, w: sx1 - sx0, h: sy1 - sy0 }, ph: rng() * 10, col: rng.pick(['#ff3fbf', '#30e0ff', '#ffd030', '#40ff9a', '#ff7a30', '#b040ff']) });
    }
    // neon signs
    st.neon = [];
    const k = cam.k(D);
    const [nx, ny] = cam.proj(0, 2.5, D);
    st.neon.push(makeNeonText(env, 'Game On!', nx, ny, Math.min(2.6 * k, env.W * 0.7), m.neon[0], 0.3));
    const sideX = xFrac(cam, env.W, 0.14);
    if (Math.abs(sideX) > 2.4) {
      const [ax, ay] = cam.proj(sideX, 2.55, D);
      st.neon.push(makeNeonText(env, 'HIGH SCORE', ax, ay, 1.6 * k, m.neon[1], 2.1, '900 ', 'Impact, "Arial Black", sans-serif'));
      const [bx, by] = cam.proj(-sideX, 2.5, D);
      st.neon.push(makeNeonInvader(env, bx, by, 0.55 * k, m.neon[2]));
    }
    st.leds = [];
    st.crowd = [];
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(321 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;
    const k = cam.k(D);

    paintShell(g, cam, env, {
      back: { color: '#2a2238', color2: '#1c1628', tex: 'brick', tileM: 1.0, alpha: 0.35 },
      left: { color: '#241e32', tex: 'brick', tileM: 1.0, alpha: 0.3 },
      floor: { color: '#141018', tex: 'carpet', tileM: 0.8, alpha: 0.4 },
      ceil: { color: '#141018', tex: 'fine', tileM: 1, alpha: 0.2 },
    });
    // arcade carpet: neon shapes on black, mapped onto the floor
    const carpet = cachedCanvas('arcadeCarpet', 256, 256, (cg) => {
      cg.fillStyle = '#0c0a14';
      cg.fillRect(0, 0, 256, 256);
      const r = makeRng(55);
      const cols = ['#ff3fbf', '#30e0ff', '#ffd030', '#40ff9a', '#b040ff'];
      cg.lineWidth = 3;
      for (let i = 0; i < 40; i++) {
        const x = r() * 256, y = r() * 256, c = r.pick(cols);
        cg.strokeStyle = c;
        cg.fillStyle = c;
        const kind = r();
        cg.beginPath();
        if (kind < 0.3) cg.arc(x, y, r.range(5, 12), 0, Math.PI * 2);
        else if (kind < 0.55) { cg.moveTo(x, y); cg.lineTo(x + 12, y + 10); cg.lineTo(x - 6, y + 14); cg.closePath(); }
        else if (kind < 0.8) { cg.moveTo(x, y); for (let j = 1; j < 5; j++) cg.lineTo(x + j * 6, y + (j % 2 ? -6 : 6)); }
        else { cg.arc(x, y, 2.5, 0, Math.PI * 2); cg.fill(); continue; }
        cg.stroke();
      }
      // wrap copy for tileability
      const img = cg.getImageData(0, 0, 256, 256);
      void img;
    });
    g.save();
    poly(g, [P(-RW / 2, 0, D), P(RW / 2, 0, D), P(RW / 2, 0, 0.3), P(-RW / 2, 0, 0.3)]);
    g.clip();
    mapFloor(g, cam, carpet, { y0: cam.floorY - 1, y1: H + 2, Y: 0, tileM: 1.4, alpha: 0.8, op: 'source-over', W });
    g.fillStyle = linear(g, 0, cam.floorY, 0, H, [[0, '#000000', 0.55], [1, '#000000', 0.2]]);
    g.fillRect(0, cam.floorY, W, H);
    g.restore();

    // ceiling: black acoustic tiles with a grid
    g.save();
    poly(g, [P(-RW / 2, RH, 0.3), P(RW / 2, RH, 0.3), P(RW / 2, RH, D), P(-RW / 2, RH, D)]);
    g.clip();
    g.strokeStyle = css('#3a3448', 0.6);
    g.lineWidth = Math.max(1, s);
    for (let X = -RW / 2; X <= RW / 2; X += 0.6) {
      const a = P(X, RH, D), b = P(X, RH, 0.5);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    for (let Z = D; Z > 0.5; Z -= 0.6) {
      const a = P(-RW / 2, RH, Z), b = P(RW / 2, RH, Z);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    g.restore();

    // posters on the side walls
    if (cam.back.x0 > 30 * s) {
      const pal = [['#1a1a4a', '#ff3fbf', '#ffd030'], ['#0a2a2a', '#30e0ff', '#ff7a30'], ['#2a0a2a', '#40ff9a', '#ffffff']];
      let i = 0;
      for (const Xw of [-RW / 2, RW / 2]) {
        for (const [z0, z1] of [[2.4, 3.4], [3.9, 4.9]]) {
          drawSidePoster(g, cam, Xw, z0, z1, 1.25, 2.35, pal[i++ % 3], rng);
        }
      }
    }
    // neon tubes (unlit look; the glow is animated)
    for (const n of st.neon) drawSprite(g, n.tube, n.x, n.y);

    // arcade cabinets
    for (const c of st.cabs) drawCabinet(g, env, cam, c, rng);

    // pinball machine at the left front, CRT + bean bags at the right
    drawPinball(g, env, cam, -RW / 2 + 0.75, D - 2.2, rng, m);
    drawCRT(g, env, cam, RW / 2 - 0.8, D - 2.3, st);
    for (const [X, Z, c] of [[-RW / 2 + 1.0, D - 3.6, '#e8243a'], [RW / 2 - 1.1, D - 3.9, '#2a6ad8'], [RW / 2 - 2.2, D - 3.2, '#ffd030']]) beanBag(g, cam, X, Z, c);

    shellAO(g, cam, env, 1.4);

    // ---- lighting: dark room lit by screens and neon ----
    ambient(g, W, H, m.amb);
    falloff(g, env, cam, 0.35);
    for (const c of st.cabs) {
      glowEllipse(g, c.scr.x + c.scr.w / 2, c.scr.y + c.scr.h / 2, c.scr.w * 2.2, c.scr.h * 2.4, c.col, 0.22);
      glowEllipse(g, c.scr.x + c.scr.w / 2, P(0, 0, c.Z - 0.6)[1], c.scr.w * 2, 30 * s, c.col, 0.25);
    }
    for (const n of st.neon) glowEllipse(g, n.x, n.y, n.w * 0.7, n.h * 1.6, n.color, 0.22);
    // LED strip path along the back wall top and floor edge
    st.leds = [[cam.back.x0, cam.back.y0 + 4 * s, cam.back.x1, cam.back.y0 + 4 * s], [cam.back.x0, cam.back.y1 - 2 * s, cam.back.x1, cam.back.y1 - 2 * s]];
    if (m.uv) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = css('#3a10a0', 0.12);
      g.fillRect(0, 0, W, H);
      g.restore();
    }
    // crowd silhouettes in front of the cabinets
    const nc = m.crowd;
    for (let i = 0; i < nc; i++) {
      const c = st.cabs[(i * 2 + 1) % st.cabs.length];
      c.blocked = true;
      drawScreen(g, c, 3 + i, s);
      const Zp = c.Z - 0.55;
      const pk = cam.k(Zp);
      const [px, py] = P(c.X + c.w / 2, 0, Zp);
      drawGamer(g, px, py, 1.7 * pk * (0.92 + hash1(i) * 0.12), c.col);
    }
  },

  update() {},

  draw(g, env, cam, st) {
    const { t, s } = env;
    const m = st.m;
    for (const c of st.cabs) if (!c.blocked) drawScreen(g, c, t, s);
    // CRT game
    if (st.crt) drawScreen(g, st.crt, t * 0.8, s);
    // LED strips cycling through colours
    const L = st.leds;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [x0, y0, x1] of L) {
      const n = 24;
      for (let i = 0; i < n; i++) {
        const hue = (i / n * 360 + t * 60) % 360;
        const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
        g.fillStyle = `hsla(${hue},100%,60%,${0.55 * m.led})`;
        g.fillRect(x0 + ((x1 - x0) * i) / n, y0 - 1.5 * s, (x1 - x0) / n + 0.5, 3 * s);
        void x;
      }
      g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#ff3fbf', 0.12], [0.5, '#30e0ff', 0.12], [1, '#ffd030', 0.12]]);
      g.fillRect(x0, y0 - 18 * s, x1 - x0, 36 * s);
    }
    g.restore();
    // neon with buzz and an occasional stutter
    for (const n of st.neon) {
      let a = 0.85 + 0.1 * Math.sin(t * 50 + n.flicker * 3) * 0.3;
      const ph = (t * 0.25 + n.flicker) % 7;
      if (ph < 0.25) a *= Math.sin(t * 60) > 0 ? 0.25 : 0.9;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = a;
      drawSprite(g, n.glow, n.x, n.y);
      g.restore();
    }
    // haze drifting through the light
    if (m.haze) {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.31 + t * 0.006 * (i + 1)) % 1.2 - 0.1) * env.W;
        glowEllipse(g, x, cam.back.y0 + (cam.floorY - cam.back.y0) * (0.3 + i * 0.12), 320 * s, 120 * s, m.neon[i % 3], 0.035 * m.haze);
      }
    }
    if (m.alert) {
      const a = Math.max(0, Math.sin(t * 2.2));
      glowEllipse(g, env.W / 2, 0, env.W * 0.5, 160 * s, '#ff2020', 0.12 * a);
    }
  },
};

// ---------------------------------------------------------------------------

function makeNeonText(env, text, x, y, maxW, color, flicker, weight = 'italic 700 ', family = NEON_FONT) {
  const { dpr } = env;
  const probe = document.createElement('canvas').getContext('2d');
  let fs = maxW * 0.3;
  probe.font = `${weight}${fs}px ${family}`;
  const tw = probe.measureText(text).width;
  if (tw > maxW) fs *= maxW / tw;
  const w = maxW + fs * 1.4, h = fs * 2.2;
  const draw = (lit) => (g) => {
    g.font = `${weight}${fs}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (lit) {
      g.shadowColor = css(color);
      g.shadowBlur = fs * 0.45 * dpr;
      g.strokeStyle = css(color);
      g.lineWidth = fs * 0.075;
      g.strokeText(text, 0, 0);
      g.shadowBlur = fs * 0.15 * dpr;
      g.strokeText(text, 0, 0);
      g.shadowBlur = 0;
      g.strokeStyle = css(lighten(color, 0.8));
      g.lineWidth = fs * 0.025;
      g.strokeText(text, 0, 0);
    } else {
      g.strokeStyle = css(darken(color, 0.55));
      g.lineWidth = fs * 0.065;
      g.strokeText(text, 0, 0);
    }
  };
  const tube = makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    g.fillStyle = css('#000000', 0.3);
    roundRect(g, -w / 2 + fs * 0.4, -h / 2 + fs * 0.35, w - fs * 0.8, h - fs * 0.7, fs * 0.15);
    g.fill();
    // mounting rods
    g.fillStyle = css('#8a8a90', 0.6);
    for (const dx of [-0.35, 0.35]) g.fillRect(dx * w - 1, -h / 2 + fs * 0.4, 2, fs * 0.2);
    draw(false)(g);
  });
  const glowSp = makeSprite(w, h, w / 2, h / 2, dpr, draw(true));
  return { tube, glow: glowSp, x, y, w, h, color, flicker };
}

function makeNeonInvader(env, x, y, size, color) {
  const { dpr } = env;
  const px = [
    '..x.....x..', '...x...x...', '..xxxxxxx..', '.xx.xxx.xx.', 'xxxxxxxxxxx', 'x.xxxxxxx.x', 'x.x.....x.x', '...xx.xx...',
  ];
  const cell = size / 11;
  const w = size * 1.6, h = size * 1.3;
  const path = (g) => {
    g.beginPath();
    px.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === 'x') g.rect((i - 5.5) * cell, (j - 4) * cell, cell * 0.9, cell * 0.9);
    }));
  };
  const tube = makeSprite(w, h, w / 2, h / 2, dpr, (g) => { path(g); g.strokeStyle = css(darken(color, 0.55)); g.lineWidth = cell * 0.25; g.stroke(); });
  const glowSp = makeSprite(w, h, w / 2, h / 2, dpr, (g) => {
    path(g);
    g.shadowColor = css(color);
    g.shadowBlur = size * 0.2 * dpr;
    g.strokeStyle = css(color);
    g.lineWidth = cell * 0.28;
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = css(lighten(color, 0.8));
    g.lineWidth = cell * 0.08;
    g.stroke();
  });
  return { tube, glow: glowSp, x, y, w, h, color, flicker: 4.4 };
}

function drawCabinet(g, env, cam, c, rng) {
  const P = cam.proj;
  const { X, Z, w } = c;
  const Hc = 1.85, depth = 0.7;
  const body = '#141018';
  // side panel (visible towards the centre)
  const sideX = X + w / 2 < 0 ? X + w : X;
  poly(g, [P(sideX, Hc, Z), P(sideX, Hc, Z + depth), P(sideX, 0, Z + depth), P(sideX, 0, Z)]);
  g.fillStyle = linear(g, P(sideX, 0, Z)[0], 0, P(sideX, 0, Z + depth)[0], 0, [[0, mix(c.col, '#000000', 0.55)], [1, mix(c.col, '#000000', 0.8)]]);
  g.fill();
  // side art stripe
  poly(g, [P(sideX, 1.2, Z + 0.05), P(sideX, 1.35, Z + depth - 0.1), P(sideX, 1.0, Z + depth - 0.1), P(sideX, 0.85, Z + 0.05)]);
  g.fillStyle = css(c.col, 0.5);
  g.fill();
  // front
  const [x0, y0] = P(X, Hc, Z);
  const [x1, y1] = P(X + w, 0, Z);
  const k = c.k;
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, '#0a080e'], [0.5, '#221c2c'], [1, '#0a080e']]);
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // marquee
  const my1 = P(0, Hc - 0.22, Z)[1];
  g.fillStyle = linear(g, 0, y0, 0, my1, [[0, lighten(c.col, 0.35)], [1, c.col]]);
  g.fillRect(x0 + 0.03 * k, y0 + 0.03 * k, x1 - x0 - 0.06 * k, my1 - y0 - 0.03 * k);
  g.fillStyle = css('#0a0810');
  g.font = `900 ${(my1 - y0) * 0.45}px Impact, "Arial Black", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(TITLES[c.game], (x0 + x1) / 2, (y0 + my1) / 2 + 1);
  c.marquee = { x: (x0 + x1) / 2, y: (y0 + my1) / 2, w: x1 - x0 };
  // screen bezel (angled screen)
  const s0 = c.scr;
  g.fillStyle = css('#050408');
  roundRect(g, s0.x - 0.05 * k, s0.y - 0.05 * k, s0.w + 0.1 * k, s0.h + 0.1 * k, 0.03 * k);
  g.fill();
  g.fillStyle = css('#0a1410');
  g.fillRect(s0.x, s0.y, s0.w, s0.h);
  // control panel
  const cp0 = P(X, 1.0, Z - 0.2), cp1 = P(X + w, 0.9, Z);
  poly(g, [P(X, 0.98, Z - 0.22), P(X + w, 0.98, Z - 0.22), P(X + w, 1.05, Z), P(X, 1.05, Z)]);
  g.fillStyle = css(mix(c.col, '#000000', 0.35));
  g.fill();
  const [jx, jy] = P(X + w * 0.3, 1.0, Z - 0.1);
  g.strokeStyle = css('#141414');
  g.lineWidth = Math.max(1, 0.015 * k);
  g.beginPath();
  g.moveTo(jx, jy);
  g.lineTo(jx, jy - 0.07 * k);
  g.stroke();
  g.fillStyle = css('#e8243a');
  g.beginPath();
  g.arc(jx, jy - 0.08 * k, 0.025 * k, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 3; i++) {
    const [bx, by] = P(X + w * (0.55 + i * 0.12), 1.0, Z - 0.1 + (i % 2) * 0.03);
    g.fillStyle = css(['#ffd030', '#30e0ff', '#40ff9a'][i]);
    g.beginPath();
    g.ellipse(bx, by, 0.022 * k, 0.012 * k, 0, 0, Math.PI * 2);
    g.fill();
  }
  // front panel with coin door
  const [cd0x, cd0y] = P(X + w * 0.3, 0.75, Z - 0.22);
  const [cd1x, cd1y] = P(X + w * 0.7, 0.4, Z - 0.22);
  g.fillStyle = css('#1a1620');
  g.fillRect(P(X, 0, Z - 0.22)[0], P(0, 0.97, Z - 0.22)[1], P(X + w, 0, Z - 0.22)[0] - P(X, 0, Z - 0.22)[0], P(0, 0, Z - 0.22)[1] - P(0, 0.97, Z - 0.22)[1]);
  g.fillStyle = css('#3a3440');
  g.fillRect(cd0x, cd0y, cd1x - cd0x, cd1y - cd0y);
  for (const dx of [0.35, 0.65]) {
    g.fillStyle = css('#ff3030');
    g.fillRect(cd0x + (cd1x - cd0x) * dx - 0.012 * k, cd0y + (cd1y - cd0y) * 0.2, 0.024 * k, 0.05 * k);
  }
  c.coin = [cd0x + (cd1x - cd0x) * 0.5, cd0y + (cd1y - cd0y) * 0.3];
  void cp0; void cp1; void rng; void env;
}

function drawScreen(g, c, t, s) {
  const r = c.scr;
  const T = t + c.ph;
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  g.fillStyle = css('#05060a');
  g.fillRect(r.x, r.y, r.w, r.h);
  const u = r.w / 32;
  switch (c.game) {
    case 'invaders': {
      const off = Math.sin(T * 0.8) * r.w * 0.12;
      const drop = (Math.floor(T * 0.4) % 4) * u;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) {
        g.fillStyle = css(['#ff3fbf', '#30e0ff', '#40ff9a', '#ffd030'][j]);
        const x = r.x + r.w * 0.15 + i * u * 3.4 + off, y = r.y + r.h * 0.12 + j * u * 2.6 + drop;
        const f = Math.floor(T * 2) % 2;
        g.fillRect(x, y, u * 2, u * 1.2);
        g.fillRect(x + (f ? -u * 0.4 : 0), y + u * 1.2, u * 0.5, u * 0.6);
        g.fillRect(x + u * 1.5 + (f ? u * 0.4 : 0), y + u * 1.2, u * 0.5, u * 0.6);
      }
      g.fillStyle = css('#40ff9a');
      const px = r.x + r.w * (0.5 + 0.35 * Math.sin(T * 1.3));
      g.fillRect(px - u * 1.2, r.y + r.h - u * 2.2, u * 2.4, u);
      g.fillRect(px - u * 0.3, r.y + r.h - u * 2.8, u * 0.6, u * 0.6);
      const by = r.y + r.h - ((T * 1.5) % 1) * r.h;
      g.fillStyle = css('#ffffff');
      g.fillRect(px - u * 0.15, by, u * 0.3, u);
      break;
    }
    case 'maze': {
      g.strokeStyle = css('#2a4aff');
      g.lineWidth = Math.max(1, u * 0.4);
      g.strokeRect(r.x + u, r.y + u, r.w - u * 2, r.h - u * 2);
      for (let i = 0; i < 4; i++) g.strokeRect(r.x + u * (4 + i * 6.5), r.y + r.h * 0.3, u * 4, r.h * 0.4);
      g.fillStyle = css('#ffd8a0');
      for (let i = 0; i < 14; i++) g.fillRect(r.x + u * (2.5 + i * 2), r.y + r.h * 0.17, u * 0.4, u * 0.4);
      const p = (T * 0.25) % 1;
      const mx = r.x + u * 2.5 + p * (r.w - u * 5);
      const mouth = Math.abs(Math.sin(T * 10)) * 0.8;
      g.fillStyle = css('#ffe030');
      g.beginPath();
      g.moveTo(mx, r.y + r.h * 0.18);
      g.arc(mx, r.y + r.h * 0.18, u * 1.1, mouth / 2, Math.PI * 2 - mouth / 2);
      g.fill();
      g.fillStyle = css('#ff3a3a');
      const gx = mx - u * 5;
      g.beginPath();
      g.arc(gx, r.y + r.h * 0.17, u, Math.PI, 0);
      g.lineTo(gx + u, r.y + r.h * 0.17 + u);
      g.lineTo(gx - u, r.y + r.h * 0.17 + u);
      g.fill();
      break;
    }
    case 'blocks': {
      const cs = r.h / 12;
      const cols = ['#ff3a3a', '#30e0ff', '#ffd030', '#40ff9a', '#b040ff', '#ff7a30'];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
        if (hash1(i * 7 + j * 31) < 0.25) continue;
        g.fillStyle = css(cols[(i + j) % 6]);
        g.fillRect(r.x + r.w * 0.25 + i * cs, r.y + r.h - (j + 1) * cs, cs - 1, cs - 1);
      }
      const fy = ((T * 0.6) % 1) * (r.h - cs * 5);
      g.fillStyle = css('#b040ff');
      for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, 1]]) g.fillRect(r.x + r.w * 0.25 + (3 + a) * cs, r.y + fy + b * cs, cs - 1, cs - 1);
      break;
    }
    case 'pong': {
      const bx = r.x + r.w * (0.5 + 0.42 * Math.sin(T * 1.7)), by = r.y + r.h * (0.5 + 0.4 * Math.sin(T * 2.3));
      g.fillStyle = css('#e8f4ff');
      g.fillRect(r.x + u, by - u * 2.5 + Math.sin(T * 3) * u, u * 0.8, u * 5);
      g.fillRect(r.x + r.w - u * 1.8, by - u * 2.5 - Math.sin(T * 2.4) * u, u * 0.8, u * 5);
      g.fillRect(bx - u * 0.4, by - u * 0.4, u * 0.8, u * 0.8);
      for (let y = r.y; y < r.y + r.h; y += u * 2) g.fillRect(r.x + r.w / 2 - u * 0.15, y, u * 0.3, u);
      break;
    }
    case 'racer': {
      g.fillStyle = linear(g, 0, r.y, 0, r.y + r.h * 0.4, [[0, '#ff5a8a'], [1, '#ffb060']]);
      g.fillRect(r.x, r.y, r.w, r.h * 0.4);
      g.fillStyle = css('#2a1a3a');
      g.beginPath();
      g.moveTo(r.x + r.w * 0.48, r.y + r.h * 0.4);
      g.lineTo(r.x + r.w * 0.52, r.y + r.h * 0.4);
      g.lineTo(r.x + r.w * 0.95, r.y + r.h);
      g.lineTo(r.x + r.w * 0.05, r.y + r.h);
      g.fill();
      for (let i = 0; i < 6; i++) {
        const p = ((i / 6 + T * 0.8) % 1);
        const yy = r.y + r.h * 0.4 + p * p * r.h * 0.6;
        g.fillStyle = css('#ffffff', 0.8);
        g.fillRect(r.x + r.w / 2 - p * u * 0.6, yy, p * u * 1.2 + 0.5, p * u * 2 + 0.5);
      }
      g.fillStyle = css('#30e0ff');
      const cx = r.x + r.w * (0.5 + 0.15 * Math.sin(T));
      g.fillRect(cx - u * 2, r.y + r.h - u * 3, u * 4, u * 1.6);
      break;
    }
    default: { // star warp
      for (let i = 0; i < 26; i++) {
        const a = hash1(i * 17) * Math.PI * 2;
        const d = ((hash1(i * 31) + T * 0.4) % 1);
        const x = r.x + r.w / 2 + Math.cos(a) * d * d * r.w * 0.7, y = r.y + r.h / 2 + Math.sin(a) * d * d * r.h * 0.7;
        g.fillStyle = css('#ffffff', d);
        g.fillRect(x, y, u * 0.3 + d * u * 0.6, u * 0.3 + d * u * 0.6);
      }
    }
  }
  // scanlines + glass curvature highlight
  const sl = cachedCanvas('scanlines', 4, 4, (cg) => { cg.fillStyle = 'rgba(0,0,0,0.35)'; cg.fillRect(0, 0, 4, 2); });
  g.fillStyle = g.createPattern(sl, 'repeat');
  g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle = radial(g, r.x + r.w * 0.3, r.y + r.h * 0.2, 0, r.w * 0.9, [[0, '#ffffff', 0.12], [0.6, '#ffffff', 0], [1, '#000000', 0.45]]);
  g.fillRect(r.x, r.y, r.w, r.h);
  g.restore();
  glowEllipse(g, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.9, r.h * 0.9, c.col ?? '#30e0ff', 0.12 + 0.04 * Math.sin(T * 3));
  if (c.marquee) glowEllipse(g, c.marquee.x, c.marquee.y, c.marquee.w * 0.7, c.marquee.w * 0.25, c.col, 0.2);
  void s;
}

function drawPinball(g, env, cam, X, Z, rng, m) {
  const P = cam.proj;
  const w = 0.75, L = 1.4;
  // legs
  g.strokeStyle = css('#a8a8b0');
  g.lineWidth = Math.max(1, 0.03 * cam.k(Z));
  for (const [x, z] of [[X - w / 2 + 0.05, Z], [X + w / 2 - 0.05, Z], [X - w / 2 + 0.05, Z + L], [X + w / 2 - 0.05, Z + L]]) {
    const a = P(x, 0, z), b = P(x, 0.75, z);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  // cabinet body
  poly(g, [P(X - w / 2, 0.95, Z), P(X + w / 2, 0.95, Z), P(X + w / 2, 0.75, Z), P(X - w / 2, 0.75, Z)]);
  g.fillStyle = css('#2a1030');
  g.fill();
  const sideX = X + w / 2;
  poly(g, [P(sideX, 0.95, Z), P(sideX, 1.08, Z + L), P(sideX, 0.75, Z + L), P(sideX, 0.75, Z)]);
  g.fillStyle = linear(g, P(sideX, 0, Z)[0], 0, P(sideX, 0, Z + L)[0], 0, [[0, '#6a1a7a'], [1, '#2a0a30']]);
  g.fill();
  // playfield (glass top) seen from above
  const pf = [P(X - w / 2, 1.08, Z + L), P(X + w / 2, 1.08, Z + L), P(X + w / 2, 0.95, Z), P(X - w / 2, 0.95, Z)];
  poly(g, pf);
  g.fillStyle = linear(g, 0, pf[0][1], 0, pf[2][1], [[0, '#1a2a6a'], [1, '#3a1a5a']]);
  g.fill();
  g.save();
  poly(g, pf);
  g.clip();
  for (let i = 0; i < 16; i++) {
    const u = rng(), v = rng();
    const [x, y] = P(X - w / 2 + u * w, 0.95 + v * 0.13, Z + v * L);
    g.fillStyle = css(rng.pick(['#ff3fbf', '#ffd030', '#30e0ff', '#ff7a30']));
    g.beginPath();
    g.arc(x, y, 0.025 * cam.k(Z + v * L), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // backbox with lit backglass
  const bb = [P(X - w / 2, 1.85, Z + L), P(X + w / 2, 1.85, Z + L), P(X + w / 2, 1.08, Z + L), P(X - w / 2, 1.08, Z + L)];
  poly(g, bb);
  g.fillStyle = css('#141018');
  g.fill();
  const kk = cam.k(Z + L);
  const [gx0, gy0] = P(X - w / 2 + 0.05, 1.8, Z + L);
  const [gx1, gy1] = P(X + w / 2 - 0.05, 1.25, Z + L);
  g.fillStyle = linear(g, gx0, gy0, gx1, gy1, [[0, '#ff7a30'], [0.5, '#ff3fbf'], [1, '#6a1aff']]);
  g.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
  g.fillStyle = css('#ffe030');
  g.font = `900 ${0.12 * kk}px Impact, sans-serif`;
  g.textAlign = 'center';
  g.fillText('FLIP', (gx0 + gx1) / 2, gy0 + (gy1 - gy0) * 0.45);
  g.fillText('MASTER', (gx0 + gx1) / 2, gy0 + (gy1 - gy0) * 0.78);
  glowEllipse(g, (gx0 + gx1) / 2, (gy0 + gy1) / 2, (gx1 - gx0), (gy1 - gy0), '#ff5ab0', 0.4);
  void env; void m;
}

function drawCRT(g, env, cam, X, Z, st) {
  const P = cam.proj;
  // low cabinet
  const [c0x, c0y] = P(X - 0.55, 0.55, Z);
  const [c1x, c1y] = P(X + 0.55, 0, Z);
  g.fillStyle = linear(g, 0, c0y, 0, c1y, [[0, '#4a3a2a'], [1, '#1a120a']]);
  g.fillRect(c0x, c0y, c1x - c0x, c1y - c0y);
  // console
  const k = cam.k(Z);
  g.fillStyle = css('#c8c4c0');
  g.fillRect(c0x + (c1x - c0x) * 0.15, c0y + (c1y - c0y) * 0.3, (c1x - c0x) * 0.35, (c1y - c0y) * 0.18);
  g.fillStyle = css('#e8243a');
  g.fillRect(c0x + (c1x - c0x) * 0.18, c0y + (c1y - c0y) * 0.34, 0.03 * k, 0.015 * k);
  // CRT TV
  const [t0x, t0y] = P(X - 0.38, 1.12, Z + 0.1);
  const [t1x, t1y] = P(X + 0.38, 0.55, Z + 0.1);
  g.fillStyle = linear(g, t0x, 0, t1x, 0, [[0, '#2a2a2e'], [0.5, '#4a4a50'], [1, '#1a1a1e']]);
  roundRect(g, t0x, t0y, t1x - t0x, t1y - t0y, 0.05 * k);
  g.fill();
  const sw = (t1x - t0x) * 0.72, sh = (t1y - t0y) * 0.72;
  st.crt = { scr: { x: t0x + (t1x - t0x) * 0.08, y: t0y + (t1y - t0y) * 0.12, w: sw, h: sh }, game: 'maze', ph: 3, col: '#30e0ff' };
  g.fillStyle = css('#3a3a40');
  for (let i = 0; i < 4; i++) g.fillRect(t1x - (t1x - t0x) * 0.13, t0y + (t1y - t0y) * (0.2 + i * 0.1), (t1x - t0x) * 0.07, (t1y - t0y) * 0.04);
  void env;
}

function beanBag(g, cam, X, Z, c) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, y] = P(X, 0, Z);
  const w = 0.9 * k, h = 0.6 * k;
  g.fillStyle = radial(g, x, y, 0, w * 0.6, [[0, '#000000', 0.5], [1, '#000000', 0]]);
  g.fillRect(x - w * 0.6, y - h * 0.15, w * 1.2, h * 0.3);
  g.fillStyle = radial(g, x - w * 0.15, y - h * 0.75, 0, w * 0.8, [[0, lighten(c, 0.35)], [0.5, c], [1, darken(c, 0.6)]]);
  g.beginPath();
  g.moveTo(x - w * 0.5, y);
  g.bezierCurveTo(x - w * 0.62, y - h * 0.6, x - w * 0.25, y - h * 1.05, x, y - h);
  g.bezierCurveTo(x + w * 0.3, y - h * 1.0, x + w * 0.62, y - h * 0.55, x + w * 0.5, y);
  g.closePath();
  g.fill();
  // dimple where someone sat
  g.fillStyle = radial(g, x + w * 0.05, y - h * 0.55, 0, w * 0.25, [[0, '#000000', 0.3], [1, '#000000', 0]]);
  g.fillRect(x - w * 0.25, y - h * 0.8, w * 0.6, h * 0.5);
  g.strokeStyle = css(darken(c, 0.4), 0.6);
  g.lineWidth = Math.max(0.6, 0.008 * k);
  g.beginPath();
  g.moveTo(x - w * 0.1, y - h * 0.98);
  g.quadraticCurveTo(x - w * 0.2, y - h * 0.5, x - w * 0.3, y - h * 0.05);
  g.stroke();
}

function drawSidePoster(g, cam, Xw, z0, z1, y0, y1, pal, rng) {
  const P = cam.proj;
  const q = [P(Xw, y1, z0), P(Xw, y1, z1), P(Xw, y0, z1), P(Xw, y0, z0)];
  poly(g, q);
  g.fillStyle = css(pal[0]);
  g.fill();
  g.save();
  g.clip();
  // sun / planet with grid (synthwave) in perspective
  const cz = (z0 + z1) / 2;
  const c = P(Xw, (y0 + y1) / 2 + 0.15, cz);
  const r = 0.3 * cam.k(cz);
  g.fillStyle = linear(g, 0, c[1] - r, 0, c[1] + r, [[0, pal[2]], [1, pal[1]]]);
  g.beginPath();
  g.ellipse(c[0], c[1], r * Math.abs(q[1][0] - q[0][0]) / (0.7 * cam.k(cz)) * 0.7, r, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css(pal[1], 0.8);
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const Y = y0 + 0.05 + i * 0.07;
    const a = P(Xw, Y, z0), b = P(Xw, Y, z1);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  g.restore();
  poly(g, q);
  g.strokeStyle = css('#e8e8e8', 0.6);
  g.lineWidth = 1.5;
  g.stroke();
  void rng;
}

function drawGamer(g, x, footY, h, col) {
  const u = h / 10;
  const c = '#08060c';
  g.fillStyle = css(c);
  g.strokeStyle = css(c);
  g.lineCap = 'round';
  // legs
  g.lineWidth = u * 0.75;
  g.beginPath();
  g.moveTo(x - u * 0.45, footY - u * 4.7);
  g.lineTo(x - u * 0.55, footY - u * 0.2);
  g.moveTo(x + u * 0.45, footY - u * 4.7);
  g.lineTo(x + u * 0.6, footY - u * 0.2);
  g.stroke();
  // torso with rounded shoulders
  g.beginPath();
  g.moveTo(x - u * 0.95, footY - u * 4.4);
  g.quadraticCurveTo(x - u * 1.25, footY - u * 7.6, x - u * 0.9, footY - u * 8.1);
  g.quadraticCurveTo(x, footY - u * 8.45, x + u * 0.9, footY - u * 8.1);
  g.quadraticCurveTo(x + u * 1.25, footY - u * 7.6, x + u * 0.95, footY - u * 4.4);
  g.closePath();
  g.fill();
  // arms reaching for the controls
  g.lineWidth = u * 0.5;
  g.beginPath();
  g.moveTo(x - u * 1.0, footY - u * 7.6);
  g.quadraticCurveTo(x - u * 1.35, footY - u * 6.2, x - u * 0.7, footY - u * 5.6);
  g.moveTo(x + u * 1.0, footY - u * 7.6);
  g.quadraticCurveTo(x + u * 1.35, footY - u * 6.2, x + u * 0.8, footY - u * 5.7);
  g.stroke();
  // head with a cap
  g.beginPath();
  g.ellipse(x, footY - u * 9.05, u * 0.62, u * 0.74, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(x, footY - u * 9.45, u * 0.68, u * 0.42, 0, Math.PI, 0);
  g.fill();
  // rim light from the screen
  g.strokeStyle = css(col, 0.75);
  g.lineWidth = Math.max(1, u * 0.14);
  g.beginPath();
  g.ellipse(x, footY - u * 9.05, u * 0.62, u * 0.74, 0, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  g.beginPath();
  g.moveTo(x - u * 0.9, footY - u * 8.1);
  g.quadraticCurveTo(x, footY - u * 8.45, x + u * 0.9, footY - u * 8.1);
  g.stroke();
}

export { texFill, TEX, clamp, glow };
