// Cosy European café: big shop window onto a Parisian street with
// passers-by, mirrored gold lettering on the glass, dark wood counter with an
// espresso machine (steam), pastry display, chalkboard menu, shelves of cups
// and jars, black-and-white checker floor and hanging Edison bulbs.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  TEX, texFill, mapFloor, box, drawWalker, drawPlant, lightShaft, genTex, hash1,
} from './kit.js';
import {
  falloff, paintShell, shellAO, makeWindow, panesPath, drawWindowFrame, makeWeather, updateWeather, drawWeather,
  ambient, glassDrops, makeMotes, drawMotes, crown,
} from './common.js';

const MOODS = [
  // sunny morning
  { sky: ['#7ab0e0', '#d8ecf8'], amb: '#fff4e4', facade: '#e8dcc4', lit: 0.05, walkers: 5, rain: 0, sun: 1, bulbs: 0.45, patrons: 1 },
  // rainy afternoon
  { sky: ['#8a96a4', '#c4ccd4'], amb: '#d4d4dc', facade: '#bcb4a4', lit: 0.25, walkers: 4, rain: 1, umbrellas: 1, bulbs: 0.8, patrons: 2 },
  // evening
  { sky: ['#1e2a5a', '#d88a6a'], amb: '#9a8c9c', facade: '#7a6a6a', lit: 0.6, walkers: 4, rain: 0, bulbs: 1, lamps: 1, patrons: 2 },
  // busy lunchtime
  { sky: ['#5a9ad8', '#e8f0f8'], amb: '#fff8ec', facade: '#efe2c8', lit: 0.05, walkers: 9, rain: 0, bulbs: 0.5, patrons: 4 },
  // late night, rain, closing time
  { sky: ['#05070f', '#1a2034'], amb: '#5a4c5c', facade: '#3a3440', lit: 0.45, walkers: 2, rain: 1.2, umbrellas: 1, bulbs: 1, lamps: 1, neon: 1, patrons: 0 },
];

const CHALK_FONT = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive';

export default {
  id: 'cafe',
  cam: () => ({ RH: 3.3, D: 6, EH: 1.2, RWfrac: 0.86, RWmin: 5, floorGap: 0.06, ceilFrac: 0.02 }),
  dof: 0.55,
  vignette: 0.6,
  table: {
    shape: 'round', color: '#d8d2c8', color2: '#ece8e0', tex: 'marble', tileM: 0.8, texAlpha: 0.55, gloss: 0.35, edge: '#ffffff',
    light: '#ffe0b0', lightA: 0.16, props: ['discbox', 'espresso', 'croissant'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.15) };
    const vh = cam.visHalf, RW = cam.RW;
    const wx0 = -clamp(vh * 0.93, 1.3, RW / 2 - 0.25);
    const wx1 = wx0 + clamp(vh * 0.5, 1.1, 3.4);
    st.win = makeWindow(cam, wx0, wx1, 0.75, 2.9, 3, 1, { depth: 0.18, frame: 0.08, bar: 0.06 });
    st.counterX0 = clamp(vh * 0.32, 0.4, RW / 2 - 2);
    st.weather = makeWeather('rain', st.win.glass, Math.round(110 * m.rain * env.pm) + 1, 5);
    const gl = st.win.glass;
    st.walkers = [];
    for (let i = 0; i < m.walkers; i++) st.walkers.push(newWalker(rng, gl, m, true));
    // Edison bulbs hanging across the room
    st.bulbs = [];
    const nb = Math.max(4, Math.round(vh * 1.3));
    for (let i = 0; i < nb; i++) {
      const X = ((i + 0.5) / nb - 0.5) * Math.min(RW, vh * 2) * 0.92;
      const Z = cam.D - rng.range(1.6, 3.2);
      const drop = rng.range(0.5, 1.1);
      const [x, y0] = cam.proj(X, cam.RH, Z);
      const y1 = cam.proj(X, cam.RH - drop, Z)[1];
      st.bulbs.push({ x, y0, y1, k: cam.k(Z), ph: rng() * 6.28 });
    }
    st.steam = { x: 0, y: 0, k: 1 };
    st.motes = makeMotes(rng, Math.round(50 * env.pm));
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(901 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;
    const k = cam.k(D);

    paintShell(g, cam, env, {
      back: { color: '#d8b884', color2: '#c8a470', tex: 'plaster', tileM: 1.4, alpha: 0.45 },
      left: { color: '#c8a470', tex: 'plaster', tileM: 1.4, alpha: 0.45 },
      floor: { color: '#d8d0c0', tex: 'tiles', tileM: 0.6, alpha: 0.4 },
      ceil: { color: '#3a2a20', tex: 'grain', tileM: 1.2, alpha: 0.5 },
    });
    // checkerboard floor overlay
    g.save();
    poly(g, [P(-RW / 2, 0, D), P(RW / 2, 0, D), P(RW / 2, 0, 0.3), P(-RW / 2, 0, 0.3)]);
    g.clip();
    const tile = 0.3;
    for (let zi = 0; zi < D / tile; zi++) {
      const z0 = D - zi * tile, z1 = z0 - tile;
      if (z1 < 0.4) break;
      for (let xi = -Math.ceil(RW / 2 / tile); xi < RW / 2 / tile; xi++) {
        if ((xi + zi) % 2 === 0) continue;
        poly(g, [P(xi * tile, 0, z0), P((xi + 1) * tile, 0, z0), P((xi + 1) * tile, 0, z1), P(xi * tile, 0, z1)]);
        g.fillStyle = css('#1e1c1c', 0.85);
        g.fill();
      }
    }
    g.restore();
    // wainscot: dark wood panels on the lower walls
    const wsH = 1.1;
    const wy = cam.sy(wsH, D);
    const b = cam.back;
    g.save();
    g.beginPath();
    g.rect(b.x0, wy, b.x1 - b.x0, b.y1 - wy);
    g.fillStyle = linear(g, 0, wy, 0, b.y1, [[0, '#4a2a18'], [1, '#2a160c']]);
    g.fill();
    g.clip();
    texFill(g, TEX.grain(), { x: b.x0, y: wy, w: b.x1 - b.x0, h: b.y1 - wy, scale: 0.6 * s, alpha: 0.5 });
    for (let X = -RW / 2 + 0.1; X < RW / 2; X += 0.7) {
      const [px0, py0] = P(X + 0.06, wsH - 0.12, D);
      const [px1, py1] = P(X + 0.64, 0.18, D);
      g.strokeStyle = css('#000000', 0.45);
      g.lineWidth = Math.max(1, 0.02 * k);
      g.strokeRect(px0, py0, px1 - px0, py1 - py0);
      g.strokeStyle = css('#c8905a', 0.25);
      g.strokeRect(px0 + 1.5, py0 + 1.5, px1 - px0, py1 - py0);
    }
    g.restore();
    g.fillStyle = linear(g, 0, wy - 0.05 * k, 0, wy + 0.02 * k, [[0, '#7a4a2a'], [1, '#2a160c']]);
    g.fillRect(b.x0, wy - 0.05 * k, b.x1 - b.x0, 0.07 * k);
    for (const X of [-RW / 2, RW / 2]) {
      poly(g, [P(X, wsH, 0.3), P(X, wsH, D), P(X, 0, D), P(X, 0, 0.3)]);
      g.fillStyle = css('#24140a');
      g.fill();
    }
    crown(g, cam, env, 0.16, '#e8d4a8');

    // street view & window
    drawStreet(g, env, st, rng);
    st.streetDone = true;
    drawWindowFrame(g, cam, env, st.win, { color: '#2a1a10', wall: '#c8a470', sillColor: '#3a2416', sillDepth: 0.22, casingW: 0.1 });
    // mirrored gold lettering on the glass
    const gl = st.win.glass;
    g.save();
    g.beginPath();
    panesPath(g, st.win);
    g.clip();
    g.translate(gl.x + gl.w / 2, gl.y + gl.h * 0.3);
    g.scale(-1, 1);
    const fs = Math.min(gl.w * 0.11, gl.h * 0.11);
    g.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = css('#000000', 0.25);
    g.fillText('Café Noir', 1.5, 1.5);
    g.fillStyle = linear(g, 0, -fs / 2, 0, fs / 2, [[0, '#fff0b0'], [0.5, '#d4a040'], [1, '#8a6020']]);
    g.fillText('Café Noir', 0, 0);
    g.font = `600 ${fs * 0.32}px Georgia, serif`;
    g.fillText('— DEPUIS 1926 —', 0, fs * 0.75);
    g.restore();
    if (m.rain) glassDrops(g, gl, rng, Math.round(gl.w * gl.h / 900), s);
    // plant on the window sill
    drawPlant(g, rng, gl.x + gl.w * 0.92, P(0, 0.75, D - 0.15)[1], 0.45 * k, { leaf: '#3e7a3c', pot: '#c8603a', n: 14 });

    // Parisian station clock and two vintage posters on the wall
    {
      const cX = (st.win.X1 + st.counterX0) / 2;
      const [ccx, ccy] = P(cX, 2.55, D);
      const r = 0.34 * k;
      g.fillStyle = css('#000000', 0.3);
      g.beginPath();
      g.arc(ccx + r * 0.08, ccy + r * 0.12, r * 1.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = linear(g, ccx - r, ccy - r, ccx + r, ccy + r, [[0, '#f8e08a'], [0.5, '#b8892f'], [1, '#6a5020']]);
      g.beginPath();
      g.arc(ccx, ccy, r * 1.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = radial(g, ccx - r * 0.3, ccy - r * 0.3, 0, r * 1.2, [[0, '#fffdf4'], [1, '#e0d8c4']]);
      g.beginPath();
      g.arc(ccx, ccy, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css('#1a1a1a');
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
        const r0 = r * (big ? 0.8 : 0.88);
        g.save();
        g.translate(ccx + Math.cos(a) * (r0 + r * 0.05), ccy + Math.sin(a) * (r0 + r * 0.05));
        g.rotate(a);
        g.fillRect(-r * (big ? 0.07 : 0.03), -r * (big ? 0.018 : 0.008), r * (big ? 0.14 : 0.06), r * (big ? 0.036 : 0.016));
        g.restore();
      }
      st.clock = { x: ccx, y: ccy, r };
      g.font = `600 ${r * 0.13}px Georgia, serif`;
      g.textAlign = 'center';
      g.fillText('PARIS', ccx, ccy + r * 0.42);
      // posters either side when visible
      for (const [dx, pal, title] of [[-0.95, ['#e8c060', '#c8402a', '#1a2a4a'], 'ABSINTHE'], [0.95, ['#2a4a6a', '#e8e0c8', '#c83a2a'], 'LE CHAT']]) {
        const pX = cX + dx;
        if (pX - 0.3 < st.win.X1 + 0.1 || pX + 0.3 > st.counterX0 - 0.05) continue;
        const [px0, py0] = P(pX - 0.3, 2.35, D);
        const [px1, py1] = P(pX + 0.3, 1.5, D);
        g.fillStyle = css('#000000', 0.35);
        g.fillRect(px0 + 4 * s, py0 + 5 * s, px1 - px0, py1 - py0);
        g.fillStyle = css('#1a1208');
        g.fillRect(px0, py0, px1 - px0, py1 - py0);
        const m2 = 0.03 * k;
        g.fillStyle = linear(g, 0, py0, 0, py1, [[0, pal[0]], [1, mix(pal[0], '#000000', 0.25)]]);
        g.fillRect(px0 + m2, py0 + m2, px1 - px0 - m2 * 2, py1 - py0 - m2 * 2);
        g.fillStyle = css(pal[1]);
        g.beginPath();
        g.arc((px0 + px1) / 2, py0 + (py1 - py0) * 0.42, (px1 - px0) * 0.28, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = css(pal[2]);
        g.beginPath();
        g.ellipse((px0 + px1) / 2, py0 + (py1 - py0) * 0.5, (px1 - px0) * 0.16, (py1 - py0) * 0.2, 0.3, 0, Math.PI * 2);
        g.fill();
        g.font = `700 ${(px1 - px0) * 0.13}px Georgia, serif`;
        g.fillText(title, (px0 + px1) / 2, py0 + (py1 - py0) * 0.86);
      }
    }

    // shelves behind the counter
    const cx0 = st.counterX0, cx1 = RW / 2 + 0.2;
    drawBackShelves(g, env, cam, cx0, cx1, rng);
    // chalkboard menu
    drawChalkboard(g, env, cam, st, rng);
    // counter with espresso machine and pastry case
    drawCounter(g, env, cam, st, rng, m);

    // café tables with bentwood chairs near the window
    const tz = D - 1.6;
    for (const X of [st.win.X0 + 0.7, st.win.X1 - 0.3]) bistroSet(g, cam, X, tz, env);

    shellAO(g, cam, env, 1.0);

    // ---- light ----
    ambient(g, W, H, m.amb, [st.win.glass]);
    falloff(g, env, cam, 0.3, [st.win.glass]);
    const wc = gl.x + gl.w / 2;
    glowEllipse(g, wc, gl.y + gl.h * 0.6, gl.w * 1.1, gl.h * 0.9, m.sun ? '#fff0d0' : mix(m.sky[1], '#ffffff', 0.3), m.sun ? 0.28 : 0.15);
    if (m.sun) {
      const f0 = P(st.win.X0 + 0.9, 0, D - 2.4), f1 = P(st.win.X1 + 1.6, 0, D - 2.4);
      st.shaft = [[gl.x, gl.y], [gl.x + gl.w, gl.y], [f1[0], f1[1]], [f0[0], f0[1]]];
      lightShaft(g, st.shaft, '#fff0d0', 0.14, 0.03);
    }
    // warm pools under the bulbs (the bulbs themselves are animated)
    for (const bl of st.bulbs) glowEllipse(g, bl.x, bl.y1 + 60 * s, 160 * s * bl.k / 140, 120 * s * bl.k / 140, '#ffb860', 0.14 * m.bulbs);
    glowEllipse(g, W / 2, cam.floorY - 200 * s, W * 0.45, 260 * s, '#ffb060', 0.1 * m.bulbs);
    // counter under-glow and pastry case light
    if (st.case) glowEllipse(g, st.case.x, st.case.y, st.case.w * 0.8, st.case.h * 1.2, '#fff4d8', 0.35);
  },

  update(dt, env, st) {
    if (st.m.rain) updateWeather(st.weather, dt, env.t);
    const gl = st.win.glass;
    for (let i = 0; i < st.walkers.length; i++) {
      const w = st.walkers[i];
      w.x += w.v * dt;
      w.ph += dt * Math.abs(w.v) / (w.h * 0.18);
      if ((w.v > 0 && w.x > gl.x + gl.w + w.h) || (w.v < 0 && w.x < gl.x - w.h)) st.walkers[i] = newWalker(Math.random, gl, st.m, false);
    }
  },

  draw(g, env, cam, st) {
    const { t, s } = env;
    const m = st.m;
    const gl = st.win.glass;
    g.save();
    g.beginPath();
    panesPath(g, st.win);
    g.clip();
    // passers-by on the far pavement
    for (const w of st.walkers) drawWalker(g, w.x, w.y, w.h, w.ph, w.look);
    if (m.rain) drawWeather(g, st.weather, s * 0.8, 0.9);
    g.restore();
    // clock hands (real time)
    if (st.clock) {
      const c = st.clock;
      const d = new Date();
      const hh = ((d.getHours() % 12) + d.getMinutes() / 60) / 12, mm = (d.getMinutes() + d.getSeconds() / 60) / 60, ss = d.getSeconds() / 60;
      g.strokeStyle = css('#141414');
      g.lineCap = 'round';
      for (const [v, L, w] of [[hh, 0.5, 0.06], [mm, 0.75, 0.04]]) {
        const a = v * Math.PI * 2 - Math.PI / 2;
        g.lineWidth = c.r * w;
        g.beginPath();
        g.moveTo(c.x, c.y);
        g.lineTo(c.x + Math.cos(a) * c.r * L, c.y + Math.sin(a) * c.r * L);
        g.stroke();
      }
      const a = ss * Math.PI * 2 - Math.PI / 2;
      g.strokeStyle = css('#b8202a');
      g.lineWidth = c.r * 0.015;
      g.beginPath();
      g.moveTo(c.x - Math.cos(a) * c.r * 0.15, c.y - Math.sin(a) * c.r * 0.15);
      g.lineTo(c.x + Math.cos(a) * c.r * 0.8, c.y + Math.sin(a) * c.r * 0.8);
      g.stroke();
    }
    // espresso machine steam
    const sm = st.steam;
    for (let i = 0; i < 8; i++) {
      const life = (t * 0.35 + i / 8) % 1;
      const yy = sm.y - life * 0.5 * sm.k;
      const xx = sm.x + Math.sin(life * 5 + t + i) * 0.03 * sm.k * (1 + life * 2);
      const r = (0.03 + life * 0.12) * sm.k;
      const a = Math.sin(life * Math.PI) * 0.12;
      g.fillStyle = radial(g, xx, yy, 0, r, [[0, '#ffffff', a], [1, '#ffffff', 0]]);
      g.fillRect(xx - r, yy - r, r * 2, r * 2);
    }
    // Edison bulbs with a slow sway and gentle flicker
    for (const bl of st.bulbs) {
      const sw = Math.sin(t * 0.6 + bl.ph) * 0.012 * (bl.y1 - bl.y0);
      const x1 = bl.x + sw, y1 = bl.y1;
      g.strokeStyle = css('#141010');
      g.lineWidth = Math.max(0.8, 0.008 * bl.k);
      g.beginPath();
      g.moveTo(bl.x, bl.y0);
      g.lineTo(x1, y1);
      g.stroke();
      const r = 0.06 * bl.k;
      g.fillStyle = css('#3a3020');
      g.fillRect(x1 - r * 0.35, y1, r * 0.7, r * 0.6);
      const fl = 0.92 + 0.08 * Math.sin(t * 11 + bl.ph * 7) * Math.sin(t * 3.3 + bl.ph);
      g.fillStyle = radial(g, x1, y1 + r * 1.5, 0, r, [[0, '#fff8d8'], [0.6, '#ffc870', 0.9], [1, '#c88a3a', 0.5]]);
      g.beginPath();
      g.ellipse(x1, y1 + r * 1.5, r * 0.7, r * 0.95, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = css('#fff4c0');
      g.lineWidth = Math.max(0.5, r * 0.06);
      g.beginPath();
      g.moveTo(x1 - r * 0.25, y1 + r * 1.2);
      g.lineTo(x1 + r * 0.25, y1 + r * 1.25);
      g.moveTo(x1 - r * 0.25, y1 + r * 1.45);
      g.lineTo(x1 + r * 0.25, y1 + r * 1.5);
      g.stroke();
      glow(g, x1, y1 + r * 1.5, r * 7, '#ffb050', 0.35 * m.bulbs * fl);
      glow(g, x1, y1 + r * 1.5, r * 2, '#fff0c0', 0.5 * m.bulbs * fl);
    }
    if (m.neon) {
      const a = Math.sin(t * 0.8) > 0.96 ? 0.3 : 1;
      glow(g, st.neonPos[0], st.neonPos[1], 60 * s, '#ff3060', 0.25 * a);
    }
  },

  drawOver(g, env, cam, st) {
    if (st.shaft) drawMotes(g, st.motes, st.shaft, env.t, env.s, '#fff4d8', 0.7);
  },
};

function newWalker(rng, gl, m, initial) {
  const r = typeof rng === 'function' ? rng : Math.random;
  const dir = r() < 0.5 ? 1 : -1;
  const near = r() < 0.5;
  const h = gl.h * (near ? 0.36 : 0.26) * (0.9 + r() * 0.2);
  const y = gl.y + gl.h * (near ? 0.97 : 0.86);
  const night = m.lit > 0.4;
  const base = night ? '#14121a' : ['#2a2a3a', '#5a3a2a', '#3a4a5a', '#6a2a2a', '#2a3a2a', '#c8a070'][Math.floor(r() * 6)];
  return {
    x: initial ? gl.x + r() * gl.w : dir > 0 ? gl.x - h : gl.x + gl.w + h,
    y, h, v: dir * h * (0.45 + r() * 0.2), ph: r() * 6,
    look: {
      dir, body: base, legs: night ? '#0c0a10' : '#1e1e26', skin: night ? '#1a1418' : '#d8a888', coat: r() < 0.6,
      hat: r() < 0.25 ? (night ? '#0c0a10' : '#2a2a2a') : null,
      umbrella: m.umbrellas && r() < 0.7 ? (night ? '#1a1420' : ['#c83a3a', '#2a2a3a', '#3a6aa8', '#e8c040'][Math.floor(r() * 4)]) : null,
    },
  };
}

function drawStreet(g, env, st, rng) {
  const { s } = env;
  const m = st.m;
  const win = st.win;
  const x = win.gx, y = win.gy, w = win.gw, h = win.gh;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = linear(g, 0, y, 0, y + h * 0.4, [[0, m.sky[0]], [1, m.sky[1]]]);
  g.fillRect(x, y, w, h);
  const kerb = y + h * 0.88;
  // facades across the street: Haussmann stone with balconies
  let bx = x - rng.range(0, 60) * s;
  const night = m.lit > 0.4;
  while (bx < x + w) {
    const bw = rng.range(0.3, 0.5) * h;
    const top = y + h * rng.range(-0.05, 0.08);
    const c = mix(m.facade, '#000000', rng.range(0, 0.15));
    g.fillStyle = linear(g, 0, top, 0, kerb, [[0, lighten(c, 0.05)], [1, darken(c, 0.15)]]);
    g.fillRect(bx, top, bw, kerb - top);
    // mansard roof
    g.fillStyle = css(mix('#4a5460', m.sky[0], 0.3));
    g.fillRect(bx, top - h * 0.06, bw, h * 0.06);
    const cols = 3, rows = 4;
    for (let r = 0; r < rows; r++) {
      const wy = top + h * 0.06 + r * h * 0.15;
      if (wy > kerb - h * 0.22) break;
      for (let c2 = 0; c2 < cols; c2++) {
        const wx = bx + bw * (0.12 + c2 * 0.29);
        const ww = bw * 0.18, wh = h * 0.1;
        const lit = rng() < m.lit;
        g.fillStyle = css(lit ? rng.pick(['#ffd890', '#ffc870', '#fff0c0']) : mix('#2a3440', m.sky[1], 0.35));
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = css(darken(c, 0.3));
        g.fillRect(wx + ww / 2 - 0.5, wy, 1, wh);
        // shutters
        g.fillStyle = css(mix('#3a4a5a', c, 0.4));
        g.fillRect(wx - ww * 0.25, wy, ww * 0.22, wh);
        g.fillRect(wx + ww * 1.03, wy, ww * 0.22, wh);
        // wrought iron balcony
        if (r === 1 || r === 3) {
          g.strokeStyle = css('#1a1a1a', 0.8);
          g.lineWidth = Math.max(0.6, s * 0.8);
          g.strokeRect(wx - ww * 0.15, wy + wh * 0.72, ww * 1.3, wh * 0.3);
          for (let i = 0; i < 6; i++) {
            g.beginPath();
            g.moveTo(wx - ww * 0.15 + (i * ww * 1.3) / 6, wy + wh * 0.72);
            g.lineTo(wx - ww * 0.15 + (i * ww * 1.3) / 6, wy + wh);
            g.stroke();
          }
        }
        if (lit && night) glow(g, wx + ww / 2, wy + wh / 2, ww * 1.4, '#ffb050', 0.35);
      }
    }
    // shop front at street level with a striped awning
    const sy = kerb - h * 0.2;
    g.fillStyle = css(rng.pick(['#2a4a3a', '#5a1a1a', '#1a2a4a', '#3a2a1a']));
    g.fillRect(bx + bw * 0.05, sy, bw * 0.9, h * 0.2);
    g.fillStyle = css(night ? '#ffcf80' : '#a8b8c0', night ? 0.9 : 0.6);
    g.fillRect(bx + bw * 0.12, sy + h * 0.05, bw * 0.5, h * 0.13);
    if (night) glow(g, bx + bw * 0.37, sy + h * 0.1, bw * 0.4, '#ffb050', 0.4);
    const ac = rng.pick([['#c83a3a', '#f4ece0'], ['#2a6a4a', '#f4ece0'], ['#2a3a6a', '#f4ece0']]);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = css(mix(ac[i % 2], '#000000', night ? 0.5 : 0));
      g.beginPath();
      g.moveTo(bx + bw * 0.05 + (i * bw * 0.9) / 8, sy);
      g.lineTo(bx + bw * 0.05 + ((i + 1) * bw * 0.9) / 8, sy);
      g.lineTo(bx + bw * 0.02 + ((i + 1) * bw * 0.96) / 8, sy + h * 0.05);
      g.lineTo(bx + bw * 0.02 + (i * bw * 0.96) / 8, sy + h * 0.05);
      g.fill();
    }
    bx += bw;
  }
  // pavement, kerb and the road in front
  g.fillStyle = css(mix('#9a948a', m.sky[0], 0.25));
  g.fillRect(x, kerb, w, h * 0.04);
  g.fillStyle = linear(g, 0, kerb + h * 0.04, 0, y + h, [[0, mix('#5a5a60', m.sky[0], 0.3)], [1, mix('#3a3a40', m.sky[0], 0.3)]]);
  g.fillRect(x, kerb + h * 0.04, w, h);
  if (m.rain) { // wet reflections
    g.fillStyle = linear(g, 0, kerb, 0, y + h, [[0, '#ffffff', 0.12], [1, '#ffffff', 0]]);
    g.fillRect(x, kerb, w, h * 0.12);
  }
  // street lamp
  const lx = x + w * 0.72;
  g.fillStyle = css('#141418');
  g.fillRect(lx - 2 * s, y + h * 0.35, 4 * s, kerb - y - h * 0.35);
  g.fillRect(lx - 7 * s, y + h * 0.33, 14 * s, 8 * s);
  if (m.lamps) {
    glow(g, lx, y + h * 0.36, h * 0.25, '#ffc878', 0.6);
    glowEllipse(g, lx, kerb + h * 0.03, h * 0.25, h * 0.03, '#ffc878', 0.5);
  }
  // neon sign on a shop opposite
  if (m.neon) {
    const nx = x + w * 0.3, ny = y + h * 0.6;
    g.font = `700 ${h * 0.05}px sans-serif`;
    g.textAlign = 'center';
    g.shadowColor = '#ff3060';
    g.shadowBlur = 12 * s * env.dpr;
    g.fillStyle = css('#ff6080');
    g.fillText('OUVERT', nx, ny);
    g.shadowBlur = 0;
    st.neonPos = [nx, ny - h * 0.02];
  }
  // a blur of the far scene: it is out of focus through the glass
  g.restore();
}

function drawBackShelves(g, env, cam, X0, X1, rng) {
  const P = cam.proj, D = cam.D;
  const k = cam.k(D);
  // mirror panel with shelves
  const [mx0, my0] = P(X0, 2.32, D);
  const [mx1, my1] = P(X1, 1.15, D);
  g.fillStyle = linear(g, 0, my0, 0, my1, [[0, '#3a3430'], [1, '#2a2420']]);
  g.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
  g.fillStyle = linear(g, mx0, my0, mx1, my1, [[0, '#ffffff', 0.08], [0.5, '#ffffff', 0.02], [1, '#ffffff', 0.1]]);
  g.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
  for (const Y of [1.5, 1.9]) {
    const sy = P(0, Y, D)[1];
    g.fillStyle = css('#5a3420');
    g.fillRect(mx0, sy, mx1 - mx0, 0.035 * k);
    g.fillStyle = css('#c8a050');
    g.fillRect(mx0, sy + 0.035 * k, mx1 - mx0, 0.008 * k);
    // cups, jars, syrup bottles
    let x = mx0 + 0.05 * k;
    while (x < mx1 - 0.15 * k) {
      const r = rng();
      if (r < 0.35) { // stack of cups
        for (let i = 0; i < 3; i++) {
          g.fillStyle = linear(g, x, 0, x + 0.09 * k, 0, [[0, '#c8c0b4'], [0.4, '#ffffff'], [1, '#a8a098']]);
          g.fillRect(x, sy - (i + 1) * 0.055 * k, 0.09 * k, 0.05 * k);
        }
        x += 0.13 * k;
      } else if (r < 0.65) { // syrup bottles
        const c = rng.pick(['#a83a2a', '#e8a030', '#6a3a1a', '#3a7a3a', '#c8c060']);
        g.fillStyle = linear(g, x, 0, x + 0.06 * k, 0, [[0, darken(c, 0.4)], [0.4, lighten(c, 0.2)], [1, darken(c, 0.5)]]);
        g.fillRect(x, sy - 0.22 * k, 0.06 * k, 0.22 * k);
        g.fillRect(x + 0.018 * k, sy - 0.3 * k, 0.024 * k, 0.09 * k);
        g.fillStyle = css('#f0e8d8', 0.85);
        g.fillRect(x + 0.005 * k, sy - 0.15 * k, 0.05 * k, 0.06 * k);
        x += 0.085 * k;
      } else { // glass jar with beans / biscotti
        g.fillStyle = css(rng.pick(['#4a2a14', '#c89a5a', '#6a3a1a']));
        g.fillRect(x, sy - 0.16 * k, 0.12 * k, 0.14 * k);
        g.fillStyle = css('#ffffff', 0.18);
        g.fillRect(x, sy - 0.2 * k, 0.12 * k, 0.2 * k);
        g.fillStyle = css('#c8a050');
        g.fillRect(x - 0.005 * k, sy - 0.22 * k, 0.13 * k, 0.025 * k);
        x += 0.16 * k;
      }
    }
  }
}

function drawChalkboard(g, env, cam, st, rng) {
  const P = cam.proj, D = cam.D;
  const k = cam.k(D);
  const X0 = st.counterX0 + 0.25;
  const X1 = Math.min(cam.RW / 2 - 0.3, X0 + 2.2);
  const [x0, y0] = P(X0, 3.2, D - 0.02);
  const [x1, y1] = P(X1, 2.42, D - 0.02);
  // the board hangs above the shelves
  const by0 = y0;
  const bh = y1 - y0;
  const fw = 0.05 * k;
  g.fillStyle = css('#000000', 0.35);
  g.fillRect(x0 + fw * 0.6, by0 + fw, x1 - x0, bh);
  g.fillStyle = linear(g, x0, by0, x1, by0 + bh, [[0, '#6a4428'], [0.5, '#4a2c18'], [1, '#7a5030']]);
  g.fillRect(x0, by0, x1 - x0, bh);
  g.fillStyle = linear(g, 0, by0, 0, by0 + bh, [[0, '#262a28'], [1, '#1a1e1c']]);
  g.fillRect(x0 + fw, by0 + fw, x1 - x0 - fw * 2, bh - fw * 2);
  // chalk dust smudges
  for (let i = 0; i < 12; i++) {
    g.fillStyle = css('#ffffff', 0.025);
    g.beginPath();
    g.ellipse(x0 + rng() * (x1 - x0), by0 + rng() * bh, rng.range(20, 60) * env.s, rng.range(6, 16) * env.s, rng(), 0, Math.PI * 2);
    g.fill();
  }
  const fs = Math.min(bh * 0.17, (x1 - x0) * 0.07);
  g.textBaseline = 'middle';
  g.fillStyle = css('#f4f0e8', 0.9);
  g.font = `700 ${fs * 1.2}px ${CHALK_FONT}`;
  g.textAlign = 'center';
  g.fillText('Menu', (x0 + x1) / 2, by0 + bh * 0.16);
  const items = [['Espresso', '2,50'], ['Cappuccino', '3,80'], ['Café au lait', '3,50'], ['Croissant', '2,20'], ['Tarte Tatin', '4,90']];
  g.font = `${fs * 0.8}px ${CHALK_FONT}`;
  items.forEach(([n, p], i) => {
    const yy = by0 + bh * (0.32 + i * 0.13);
    if (yy > by0 + bh - fw * 2) return;
    g.textAlign = 'left';
    g.fillStyle = css('#f4f0e8', 0.85);
    g.fillText(n, x0 + fw * 2.5, yy);
    g.textAlign = 'right';
    g.fillStyle = css(i % 2 ? '#f8c8a0' : '#c8e8f8', 0.85);
    g.fillText(p, x1 - fw * 2.5, yy);
  });
  // chalk doodle: a coffee cup
  const cx = x1 - (x1 - x0) * 0.12, cy = by0 + bh * 0.16;
  g.strokeStyle = css('#f4f0e8', 0.7);
  g.lineWidth = Math.max(1, fs * 0.08);
  g.beginPath();
  g.moveTo(cx - fs * 0.5, cy - fs * 0.3);
  g.lineTo(cx - fs * 0.4, cy + fs * 0.35);
  g.lineTo(cx + fs * 0.4, cy + fs * 0.35);
  g.lineTo(cx + fs * 0.5, cy - fs * 0.3);
  g.stroke();
  void st;
}

function drawCounter(g, env, cam, st, rng, m) {
  const P = cam.proj, D = cam.D, RW = cam.RW;
  const s = env.s;
  const X0 = st.counterX0, X1 = RW / 2 + 0.5;
  const Zf = D - 1.0, Zb = D - 0.35, Hc = 1.05;
  // patrons standing at the counter (behind it would be odd: in front)
  // counter body
  const face = box(g, cam, X0, X1, 0, Hc, Zf, Zb, '#3a2014', { sideDark: 0.3, topLight: 0.2 });
  g.save();
  poly(g, face);
  g.clip();
  const k = cam.k(Zf);
  texFill(g, TEX.grain(), { x: face[0][0], y: face[0][1], w: face[1][0] - face[0][0], h: face[2][1] - face[0][1], scale: 0.7 * s, alpha: 0.5 });
  // panels
  for (let X = X0 + 0.08; X < X1 - 0.3; X += 0.6) {
    const [a0, b0] = P(X + 0.05, Hc - 0.15, Zf);
    const [a1, b1] = P(X + 0.53, 0.15, Zf);
    g.strokeStyle = css('#000000', 0.5);
    g.lineWidth = Math.max(1, 0.015 * k);
    g.strokeRect(a0, b0, a1 - a0, b1 - b0);
    g.strokeStyle = css('#c8905a', 0.2);
    g.strokeRect(a0 + 1.5, b0 + 1.5, a1 - a0, b1 - b0);
  }
  g.restore();
  // marble top
  const top = [P(X0 - 0.05, Hc, Zb), P(X1, Hc, Zb), P(X1, Hc, Zf - 0.05), P(X0 - 0.05, Hc, Zf - 0.05)];
  poly(g, top);
  g.fillStyle = css('#e8e4dc');
  g.fill();
  const ty0 = P(0, Hc, Zf - 0.05)[1];
  g.fillStyle = linear(g, 0, ty0, 0, ty0 + 0.05 * k, [[0, '#f4f0e8'], [1, '#a8a49c']]);
  g.fillRect(P(X0 - 0.05, 0, Zf - 0.05)[0], ty0, P(X1, 0, Zf)[0] - P(X0 - 0.05, 0, Zf)[0], 0.05 * k);
  // brass foot rail
  const ry = P(0, 0.18, Zf - 0.15)[1];
  g.fillStyle = linear(g, 0, ry - 0.02 * k, 0, ry + 0.02 * k, [[0, '#fff0a0'], [0.5, '#c8a040'], [1, '#6a5020']]);
  g.fillRect(P(X0, 0, Zf - 0.15)[0], ry - 0.02 * k, P(X1, 0, Zf)[0] - P(X0, 0, Zf)[0], 0.04 * k);
  // espresso machine
  const mX = X0 + 0.55, mZ = (Zf + Zb) / 2;
  const mk = cam.k(mZ);
  const [mx, my] = P(mX, Hc, mZ);
  const mw = 0.75 * mk, mh = 0.48 * mk;
  g.fillStyle = linear(g, mx - mw / 2, 0, mx + mw / 2, 0, [[0, '#6a6a70'], [0.2, '#f4f4f8'], [0.45, '#a8a8b0'], [0.7, '#e8e8f0'], [1, '#4a4a50']]);
  roundRect(g, mx - mw / 2, my - mh, mw, mh * 0.85, mw * 0.04);
  g.fill();
  g.fillStyle = css('#8a2a1a');
  g.fillRect(mx - mw / 2, my - mh * 0.55, mw, mh * 0.2);
  g.fillStyle = css('#e8c060');
  g.font = `700 ${mh * 0.12}px Georgia, serif`;
  g.textAlign = 'center';
  g.fillText('LA NOIRE', mx, my - mh * 0.41);
  // eagle / dome on top
  g.fillStyle = linear(g, mx - mw * 0.2, 0, mx + mw * 0.2, 0, [[0, '#8a6a20'], [0.5, '#f8e08a'], [1, '#8a6a20']]);
  g.beginPath();
  g.ellipse(mx, my - mh, mw * 0.18, mh * 0.18, 0, Math.PI, 0);
  g.fill();
  g.fillRect(mx - mw * 0.02, my - mh * 1.25, mw * 0.04, mh * 0.1);
  // gauges
  for (const dx of [-0.3, 0.3]) {
    g.fillStyle = css('#f4f0e8');
    g.beginPath();
    g.arc(mx + dx * mw, my - mh * 0.75, mh * 0.07, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#2a2a2a');
    g.lineWidth = Math.max(0.5, mh * 0.01);
    g.stroke();
  }
  // group heads + portafilters
  for (const dx of [-0.22, 0.22]) {
    const gx = mx + dx * mw;
    g.fillStyle = css('#2a2a2e');
    g.fillRect(gx - mw * 0.06, my - mh * 0.15, mw * 0.12, mh * 0.08);
    g.fillStyle = css('#141414');
    g.fillRect(gx + mw * 0.05, my - mh * 0.13, mw * 0.15, mh * 0.03);
    g.fillStyle = css('#f4f0e8');
    g.fillRect(gx - mw * 0.04, my - mh * 0.06, mw * 0.08, mh * 0.06);
  }
  // steam wand
  g.strokeStyle = css('#c8c8d0');
  g.lineWidth = Math.max(1, mw * 0.015);
  g.beginPath();
  g.moveTo(mx + mw * 0.46, my - mh * 0.6);
  g.lineTo(mx + mw * 0.55, my - mh * 0.15);
  g.stroke();
  st.steam = { x: mx + mw * 0.55, y: my - mh * 0.12, k: mk };
  // grinder
  const gx = P(mX - 0.55, 0, mZ)[0];
  g.fillStyle = css('#2a2a2e');
  g.fillRect(gx - 0.08 * mk, my - 0.35 * mk, 0.16 * mk, 0.35 * mk);
  g.fillStyle = css('#4a2a14', 0.85);
  g.beginPath();
  g.moveTo(gx - 0.1 * mk, my - 0.55 * mk);
  g.lineTo(gx + 0.1 * mk, my - 0.55 * mk);
  g.lineTo(gx + 0.05 * mk, my - 0.35 * mk);
  g.lineTo(gx - 0.05 * mk, my - 0.35 * mk);
  g.fill();
  g.fillStyle = css('#ffffff', 0.25);
  g.fillRect(gx - 0.09 * mk, my - 0.55 * mk, 0.04 * mk, 0.2 * mk);
  // pastry display case
  const cX0 = mX + 0.6, cX1 = Math.min(X1 - 0.2, cX0 + 1.5);
  if (cX1 > cX0 + 0.5) {
    const [c0x, c0y] = P(cX0, Hc + 0.45, Zf + 0.1);
    const [c1x, c1y] = P(cX1, Hc, Zf + 0.1);
    const cw = c1x - c0x, ch = c1y - c0y;
    g.fillStyle = css('#fff8ec', 0.12);
    g.fillRect(c0x, c0y, cw, ch);
    // tiers with pastries
    const pk = cam.k(Zf + 0.1);
    for (const [ty, items] of [[c1y - ch * 0.08, 'low'], [c1y - ch * 0.55, 'high']]) {
      g.fillStyle = css('#f4f0e8', 0.8);
      g.fillRect(c0x + 2, ty, cw - 4, Math.max(1, 0.012 * pk));
      let px = c0x + 0.06 * pk;
      while (px < c1x - 0.12 * pk) {
        const kind = rng();
        if (kind < 0.35) { // croissant
          g.fillStyle = radial(g, px + 0.05 * pk, ty - 0.05 * pk, 0, 0.08 * pk, [[0, '#f8c878'], [1, '#a85a20']]);
          g.beginPath();
          g.ellipse(px + 0.06 * pk, ty - 0.03 * pk, 0.07 * pk, 0.035 * pk, 0, Math.PI, 0);
          g.fill();
          px += 0.15 * pk;
        } else if (kind < 0.6) { // tart
          g.fillStyle = css('#d8a050');
          g.fillRect(px, ty - 0.03 * pk, 0.12 * pk, 0.03 * pk);
          g.fillStyle = css(rng.pick(['#c82a3a', '#e8c040', '#4a2a1a', '#f4e8d0']));
          g.beginPath();
          g.ellipse(px + 0.06 * pk, ty - 0.03 * pk, 0.055 * pk, 0.012 * pk, 0, 0, Math.PI * 2);
          g.fill();
          px += 0.15 * pk;
        } else if (kind < 0.8) { // macarons
          for (let i = 0; i < 3; i++) {
            g.fillStyle = css(rng.pick(['#f4a0b8', '#b8e0a8', '#f8e080', '#c8a8e8', '#8a5a3a']));
            roundRect(g, px + i * 0.035 * pk, ty - 0.03 * pk, 0.032 * pk, 0.03 * pk, 0.01 * pk);
            g.fill();
          }
          px += 0.13 * pk;
        } else { // cake slice
          g.fillStyle = css('#4a2414');
          g.fillRect(px, ty - 0.08 * pk, 0.1 * pk, 0.08 * pk);
          g.fillStyle = css('#f4e8d8');
          g.fillRect(px, ty - 0.055 * pk, 0.1 * pk, 0.012 * pk);
          g.fillRect(px, ty - 0.085 * pk, 0.1 * pk, 0.012 * pk);
          g.fillStyle = css('#c82a3a');
          g.beginPath();
          g.arc(px + 0.05 * pk, ty - 0.095 * pk, 0.012 * pk, 0, Math.PI * 2);
          g.fill();
          px += 0.14 * pk;
        }
      }
    }
    // glass with reflections + brass frame
    g.fillStyle = linear(g, c0x, c0y, c1x, c1y, [[0, '#ffffff', 0.18], [0.35, '#ffffff', 0.03], [0.5, '#ffffff', 0.12], [0.55, '#ffffff', 0.02], [1, '#ffffff', 0.08]]);
    g.fillRect(c0x, c0y, cw, ch);
    g.strokeStyle = css('#c8a050');
    g.lineWidth = Math.max(1, 0.012 * pk);
    g.strokeRect(c0x, c0y, cw, ch);
    st.case = { x: c0x + cw / 2, y: c0y + ch / 2, w: cw, h: ch };
  }
  // patrons leaning on the counter (silhouettes, soft)
  const np = m.patrons;
  for (let i = 0; i < np; i++) {
    const X = X0 + 0.3 + (i + 0.5) * Math.min(1.0, (X1 - X0 - 0.6) / Math.max(1, np));
    if (X > X1 - 0.2) break;
    const Zp = Zf - 0.35;
    const pk = cam.k(Zp);
    const [px, py] = P(X, 0, Zp);
    drawStanding(g, px, py, 1.72 * pk * (0.95 + hash1(i * 7) * 0.1), rng, i);
  }
}

function drawStanding(g, x, footY, h, rng, i) {
  const u = h / 10;
  const coat = rng.pick(['#2a2a34', '#4a2a22', '#2a3a3a', '#5a4a3a', '#3a2a3a']);
  g.fillStyle = css('#1a1a20');
  g.fillRect(x - u * 0.7, footY - u * 4.6, u * 0.55, u * 4.6);
  g.fillRect(x + u * 0.15, footY - u * 4.6, u * 0.55, u * 4.6);
  g.fillStyle = linear(g, x - u, 0, x + u, 0, [[0, darken(coat, 0.3)], [0.5, coat], [1, darken(coat, 0.4)]]);
  g.beginPath();
  g.moveTo(x - u * 1.1, footY - u * 8.1);
  g.quadraticCurveTo(x, footY - u * 8.5, x + u * 1.1, footY - u * 8.1);
  g.lineTo(x + u * 1.15, footY - u * 3.8);
  g.lineTo(x - u * 1.15, footY - u * 3.8);
  g.closePath();
  g.fill();
  const skin = rng.pick(['#e0b090', '#a87050', '#6a4028', '#f0c8a8']);
  g.fillStyle = css(skin);
  g.beginPath();
  g.ellipse(x, footY - u * 9.05, u * 0.62, u * 0.75, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(rng.pick(['#2a1a10', '#5a3a1a', '#1a1a1a', '#a87a4a', '#c8c0b0']));
  g.beginPath();
  g.ellipse(x, footY - u * 9.35, u * 0.66, u * 0.5, 0, Math.PI, 0);
  g.fill();
  if (i % 2) {
    g.beginPath();
    g.ellipse(x - u * 0.2, footY - u * 8.8, u * 0.75, u * 0.9, 0, -0.3, Math.PI * 1.2);
    g.fill();
  }
  // arm resting on the counter
  g.strokeStyle = css(darken(coat, 0.15));
  g.lineWidth = u * 0.55;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + u * 0.9, footY - u * 7.6);
  g.lineTo(x + u * 1.5, footY - u * 5.9);
  g.lineTo(x + u * 2.4, footY - u * 6.0);
  g.stroke();
}

function bistroSet(g, cam, X, Z, env) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, y] = P(X, 0, Z);
  // chair (bentwood) behind
  g.strokeStyle = css('#2a160a');
  g.lineWidth = Math.max(1, 0.025 * k);
  g.lineCap = 'round';
  const cx = x + 0.35 * k;
  g.beginPath();
  g.moveTo(cx - 0.18 * k, y);
  g.lineTo(cx - 0.16 * k, y - 0.45 * k);
  g.moveTo(cx + 0.18 * k, y);
  g.lineTo(cx + 0.16 * k, y - 0.45 * k);
  g.moveTo(cx - 0.16 * k, y - 0.45 * k);
  g.lineTo(cx - 0.15 * k, y - 0.9 * k);
  g.moveTo(cx + 0.16 * k, y - 0.45 * k);
  g.lineTo(cx + 0.15 * k, y - 0.9 * k);
  g.stroke();
  g.beginPath();
  g.ellipse(cx, y - 0.82 * k, 0.15 * k, 0.1 * k, 0, Math.PI, 0);
  g.stroke();
  g.fillStyle = css('#3a2010');
  g.beginPath();
  g.ellipse(cx, y - 0.45 * k, 0.2 * k, 0.05 * k, 0, 0, Math.PI * 2);
  g.fill();
  // round marble table on a cast-iron base
  g.fillStyle = css('#1a1a1a');
  g.fillRect(x - 0.02 * k, y - 0.72 * k, 0.04 * k, 0.72 * k);
  g.beginPath();
  g.ellipse(x, y, 0.22 * k, 0.04 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, x - 0.3 * k, 0, x + 0.3 * k, 0, [[0, '#c8c4bc'], [0.4, '#f8f4ec'], [1, '#a8a49c']]);
  g.beginPath();
  g.ellipse(x, y - 0.74 * k, 0.3 * k, 0.05 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#8a8680');
  g.fillRect(x - 0.3 * k, y - 0.74 * k, 0.6 * k, 0.02 * k);
  // a cup on it
  g.fillStyle = css('#ffffff');
  g.fillRect(x - 0.03 * k, y - 0.8 * k, 0.06 * k, 0.05 * k);
  void env;
}

export { mapFloor, genTex };
