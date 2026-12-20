// Gentlemen's chess club: oak panelling, tall sash windows with heavy
// drapes, gilt-framed portraits, oxblood chesterfields, a crystal
// chandelier, a grandfather clock with a swinging pendulum, a library globe
// that slowly turns and a Persian rug over the parquet.

import {
  css, mix, mul, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  cachedCanvas, drawFramed, drawPatron, drawSkyline, drawStars, mapFloor, lightShaft, drawBooks,
} from './kit.js';
import {
  paintShell, shellAO, ambient, falloff, crown, skirting, makeWindow, drawWindowFrame, drawCurtain,
  drawSofa, makeWeather, updateWeather, drawWeather, panesPath,
} from './common.js';

const MOODS = [
  { amb: '#d8c0a0', sky: ['#9ab8d8', '#e8e0c8'], day: 1, sun: 1, chand: 0.4, crowd: 0, weather: null },
  { amb: '#a88a78', sky: ['#2a3a6a', '#e89a6a'], day: 0.5, sun: 0, chand: 0.8, crowd: 2, weather: null },
  { amb: '#7a6458', sky: ['#060a18', '#1a2440'], day: 0, sun: 0, chand: 1, crowd: 0, weather: 'rain', stars: 0 },
  { amb: '#8a7a80', sky: ['#1a2440', '#4a5a7a'], day: 0.2, sun: 0, chand: 1, crowd: 1, weather: 'snow' },
  { amb: '#8a7060', sky: ['#0a1020', '#2a2a48'], day: 0, sun: 0, chand: 1.2, crowd: 6, weather: null, stars: 1, tourney: 1 },
];

export default {
  id: 'club',
  cam: () => ({ RH: 3.6, D: 6.4, EH: 1.2, RWfrac: 0.86, RWmin: 5.4, floorGap: 0.06, ceilFrac: 0.015 }),
  dof: 0.5,
  vignette: 0.7,
  table: {
    shape: 'rect', color: '#4a2410', color2: '#6a3818', tex: 'grain', tileM: 1.0, texAlpha: 0.45, gloss: 0.18,
    inlay: { color: '#4a161a', tex: 'leather', line: '#d4a850', edge: '#e8c070', margin: 0.07 },
    edge: '#c8905a', light: '#ffd8a0', lightA: 0.16, props: ['discbox', 'chessclock', 'brandy'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.25) };
    const vh = cam.visHalf, RW = cam.RW;
    const ww = clamp(vh * 0.22, 0.75, 1.15);
    const wc = clamp(vh * 0.8, 1.0, RW / 2 - ww / 2 - 0.25);
    st.wins = [-1, 1].map((sd) => makeWindow(cam, sd * wc - ww / 2, sd * wc + ww / 2, 0.85, 3.05, 2, 3, { depth: 0.3, frame: 0.07, bar: 0.035 }));
    st.clockX = -clamp(vh * 0.42, 0.75, wc - ww / 2 - 0.45);
    st.globeX = clamp(vh * 0.44, 0.8, wc - ww / 2 - 0.4);
    if (m.weather) st.weathers = st.wins.map((w, i) => makeWeather(m.weather, w.glass, Math.round(60 * env.pm) + 4, 11 + i));
    st.crystals = [];
    void rng;
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(907 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;
    const k = cam.k(D);

    paintShell(g, cam, env, {
      back: { color: '#5a3418', color2: '#3a200e', tex: 'grain', tileM: 1.2, alpha: 0.5 },
      left: { color: '#4a2a12', tex: 'grain', tileM: 1.2, alpha: 0.5 },
      floor: { color: '#5a3418', tex: 'planks', tileM: 0.6, alpha: 0.7 },
      ceil: { color: '#c8b898', tex: 'plaster', tileM: 1.5, alpha: 0.3 },
    });
    // coffered ceiling beams
    for (let Z = D; Z > 1.2; Z -= 1.1) {
      poly(g, [P(-RW / 2, RH, Z), P(RW / 2, RH, Z), P(RW / 2, RH - 0.12, Z), P(-RW / 2, RH - 0.12, Z)]);
      g.fillStyle = css('#8a7458');
      g.fill();
    }
    for (let X = -RW / 2; X <= RW / 2 + 0.01; X += RW / 4) {
      poly(g, [P(X - 0.06, RH, D), P(X + 0.06, RH, D), P(X + 0.06, RH, 1.2), P(X - 0.06, RH, 1.2)]);
      g.fillStyle = css('#a89474');
      g.fill();
    }

    // raised oak panels over the whole back wall
    const b = cam.back;
    const dado = 1.05, frieze = RH - 0.45;
    panelRow(g, cam, -RW / 2, RW / 2, 0.15, dado - 0.05, 0.62, env);
    panelRow(g, cam, -RW / 2, RW / 2, dado + 0.08, frieze, 0.9, env);
    // dado rail & frieze shelf
    for (const [Y, hh] of [[dado, 0.08], [frieze, 0.1]]) {
      const y0 = cam.sy(Y + hh, D), y1 = cam.sy(Y, D);
      g.fillStyle = linear(g, 0, y0, 0, y1, [[0, '#a8743a'], [0.5, '#5a3216'], [1, '#2a1406']]);
      g.fillRect(b.x0, y0, b.x1 - b.x0, y1 - y0);
    }
    // frieze: shelf of old books and plates above the panelling
    const fy = cam.sy(frieze + 0.1, D);
    drawBooks(g, rng, b.x0 + 4 * s, b.x1 - 4 * s, fy, 0.32 * k, ['#5a1a12', '#1a3a2a', '#2a2448', '#6a4a20', '#3a1a10', '#8a6a3a'], s);
    crown(g, cam, env, 0.12, '#6a3a18');
    skirting(g, cam, env, 0.15, '#2a1408');
    // side walls: darker panelling lines
    for (const sd of [-1, 1]) {
      const X = (sd * RW) / 2;
      for (let Z = 1.0; Z < D; Z += 0.7) {
        g.strokeStyle = css('#000000', 0.25);
        g.lineWidth = Math.max(1, 0.012 * cam.k(Z));
        g.beginPath();
        const [ax, ay] = P(X, frieze, Z), [bx, by] = P(X, 0.15, Z);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
      }
    }

    // Persian rug
    drawRug(g, env, cam, rng);

    // ---- windows ----
    for (const w of st.wins) {
      drawView(g, env, cam, st, w, rng);
      drawWindowFrame(g, cam, env, w, { color: '#e8e0d0', wall: '#4a2a12', sillColor: '#3a200e', sillDepth: 0.2, casingW: 0.1, casing: '#6a3a18' });
    }
    // drapes, pelmet
    for (const w of st.wins) {
      const cw = w.w * 0.36;
      const top = w.y - 0.12 * w.k;
      const bot = cam.sy(0.02, D);
      drawCurtain(g, w.x - cw * 0.75, top, cw, bot - top, '#6a1418', rng, { tie: 0.55, side: -1, tieColor: '#d4a850' });
      drawCurtain(g, w.x + w.w - cw * 0.25, top, cw, bot - top, '#6a1418', rng, { tie: 0.55, side: 1, tieColor: '#d4a850' });
      g.fillStyle = linear(g, 0, top - 0.25 * w.k, 0, top + 0.08 * w.k, [[0, '#8a1a1e'], [0.7, '#5a0e12'], [1, '#2a0608']]);
      g.beginPath();
      const px0 = w.x - cw * 0.85, px1 = w.x + w.w + cw * 0.85;
      g.moveTo(px0, top - 0.25 * w.k);
      g.lineTo(px1, top - 0.25 * w.k);
      g.lineTo(px1, top + 0.08 * w.k);
      for (let i = 4; i >= 0; i--) {
        const x = px0 + (i / 4) * (px1 - px0);
        g.quadraticCurveTo(x + (px1 - px0) / 8, top - 0.04 * w.k, x, top + 0.08 * w.k);
      }
      g.closePath();
      g.fill();
      g.strokeStyle = css('#d4a850', 0.8);
      g.lineWidth = Math.max(1, 0.015 * w.k);
      g.stroke();
    }

    // ---- portraits above the chesterfields ----
    const slots = [];
    const wl = st.wins[0], wr = st.wins[1];
    const xL = cam.xAt(wl.x + wl.w) + 0.55, xR = cam.xAt(wr.x) - 0.55;
    for (const [X, kind] of [[st.clockX - 0.95, 'landscape'], [(st.clockX + st.globeX) / 2, 'portrait'], [st.globeX + 0.9, 'portrait']]) {
      if (X - 0.35 < xL - 0.3 || X + 0.35 > xR + 0.3) continue;
      slots.push([X, kind]);
    }
    for (const [X, kind] of slots) {
      const wide = kind === 'landscape';
      const pw = wide ? 0.95 : 0.62, ph = wide ? 0.66 : 0.82;
      const [px, py] = P(X - pw / 2, 2.55, D);
      drawFramed(g, rng, px, py, pw * k, ph * k, kind, { color: '#c8962f', frame: 0.07 * k });
      // picture light
      g.fillStyle = linear(g, px, 0, px + pw * k, 0, [[0, '#6a5020'], [0.5, '#f0d070'], [1, '#6a5020']]);
      g.fillRect(px + pw * k * 0.3, py - 0.06 * k, pw * k * 0.4, 0.04 * k);
      st.pics = st.pics || [];
      st.pics.push({ x: px + (pw * k) / 2, y: py, w: pw * k, h: ph * k });
    }
    // brass plaque "Ruthless Chess & Draughts Club"
    {
      const [cx, cy] = P(0, 2.85, D);
      const fs = 0.09 * k;
      g.fillStyle = linear(g, 0, cy - fs, 0, cy + fs, [[0, '#f0d080'], [0.5, '#a07828'], [1, '#6a4a14']]);
      roundRect(g, cx - 1.0 * k, cy - fs * 0.9, 2.0 * k, fs * 1.8, fs * 0.3);
      g.fill();
      g.font = `700 ${fs}px Georgia, "Times New Roman", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = css('#2a1a06', 0.85);
      g.fillText('RUTHLESS  ·  CLUB  ·  MDCCCXCII', cx, cy + fs * 0.05);
    }

    // ---- chesterfields ----
    const sofaZ = D - 0.5;
    const sk = cam.k(sofaZ);
    for (const X of [st.clockX - 0.95, st.globeX + 0.95]) {
      if (Math.abs(X) > RW / 2 - 0.8) continue;
      const [sx, sy] = P(X, 0, sofaZ);
      drawSofa(g, sx, sy, 1.9 * sk, '#5a1410', { cushions: 3, tufted: true, roll: true, hRatio: 0.42, legs: '#2a1408' });
    }

    drawClock(g, env, cam, st);
    drawGlobeStand(g, env, cam, st);

    // members
    if (m.crowd) {
      const pts = [];
      for (let i = 0; i < m.crowd; i++) {
        const side = i % 2 ? 1 : -1;
        const X = side * rng.range(0.6, Math.min(cam.visHalf * 0.85, RW / 2 - 0.6));
        const Z = D - rng.range(1.0, 2.2);
        pts.push([X, Z]);
      }
      pts.sort((a, b) => b[1] - a[1]);
      for (const [X, Z] of pts) {
        const [px, py] = P(X, 0.95, Z);
        drawPatron(g, px, py, 0.85 * cam.k(Z), '#0e0a08', { turn: rng.range(-1, 1), hair: rng() < 0.4 ? '#c8c0b0' : null, rim: '#ffd8a0', rimA: 0.35 });
        g.fillStyle = css('#0e0a08');
        g.fillRect(px - 0.16 * cam.k(Z), py - 1, 0.32 * cam.k(Z), P(0, 0, Z)[1] - py);
      }
    }

    shellAO(g, cam, env, 1.2);

    // ---- lighting ----
    const holes = st.wins.map((w) => w.glass);
    ambient(g, W, H, m.amb, holes);
    falloff(g, env, cam, 0.35, holes);
    for (const w of st.wins) {
      const gl = w.glass;
      glowEllipse(g, gl.x + gl.w / 2, gl.y + gl.h * 0.6, gl.w * 1.3, gl.h * 0.8, m.day ? '#fff0d0' : mix(m.sky[1], '#ffffff', 0.3), 0.12 + m.day * 0.2);
      if (m.sun) {
        const fx = w.x + w.w * 0.5, fy = cam.sy(0, D - 2.3);
        lightShaft(g, [[gl.x, gl.y], [gl.x + gl.w, gl.y], [fx + gl.w * 1.4, fy], [fx - gl.w * 0.1, fy]], '#fff0c8', 0.12, 0.02);
      }
    }
    for (const p of st.pics || []) {
      glowEllipse(g, p.x, p.y + p.h * 0.25, p.w * 0.7, p.h * 0.45, '#ffd890', 0.35);
    }
    // wall sconces either side of the plaque
    st.sconces = [];
    for (const sd of [-1, 1]) {
      const [x, y] = P(sd * 1.35, 2.2, D);
      g.fillStyle = linear(g, x - 0.05 * k, 0, x + 0.05 * k, 0, [[0, '#6a4a14'], [0.5, '#f0d070'], [1, '#6a4a14']]);
      g.fillRect(x - 0.02 * k, y, 0.04 * k, 0.2 * k);
      for (const dx of [-0.09, 0.09]) {
        g.fillStyle = css('#f4ecd8');
        g.fillRect(x + dx * k - 0.012 * k, y - 0.08 * k, 0.024 * k, 0.08 * k);
        g.fillStyle = radial(g, x + dx * k, y - 0.13 * k, 0, 0.06 * k, [[0, '#fff8e0'], [1, '#ffd8a0', 0.6]]);
        g.beginPath();
        g.ellipse(x + dx * k, y - 0.12 * k, 0.05 * k, 0.06 * k, 0, 0, Math.PI * 2);
        g.fill();
        st.sconces.push({ x: x + dx * k, y: y - 0.12 * k, r: 0.05 * k });
      }
      glowEllipse(g, x, y, 0.9 * k, 0.7 * k, '#ffc880', 0.35 * m.chand + 0.1);
    }
    drawChandelier(g, env, cam, st, rng);
    glowEllipse(g, W / 2, cam.floorY - 60 * s, W * 0.5, 200 * s, '#ffc070', 0.08 * m.chand);
    if (m.tourney) {
      // spotlight from above on the play area
      glowEllipse(g, W / 2, cam.floorY, W * 0.35, 140 * s, '#fff0d0', 0.12);
    }
  },

  update(dt, env, st) {
    if (st.weathers) for (const w of st.weathers) updateWeather(w, dt, env.t);
  },

  draw(g, env, cam, st) {
    const { t, s } = env;
    const m = st.m;
    // rain/snow outside
    if (st.weathers) {
      st.wins.forEach((w, i) => {
        g.save();
        g.beginPath();
        panesPath(g, w);
        g.clip();
        drawWeather(g, st.weathers[i], s * 0.8, 0.75);
        g.restore();
      });
    }
    // pendulum
    const c = st.clock;
    if (c) {
      g.save();
      g.beginPath();
      g.rect(c.wx, c.wy, c.ww, c.wh);
      g.clip();
      g.fillStyle = css(c.bg);
      g.fillRect(c.wx, c.wy, c.ww, c.wh);
      const a = Math.sin(t * Math.PI) * 0.12;
      const L = c.wh * 0.85;
      const bx = c.px + Math.sin(a) * L, by = c.py + Math.cos(a) * L;
      g.strokeStyle = css(c.brass);
      g.lineWidth = Math.max(1, c.ww * 0.05);
      g.beginPath();
      g.moveTo(c.px, c.py);
      g.lineTo(bx, by);
      g.stroke();
      g.fillStyle = radial(g, bx - c.ww * 0.08, by - c.ww * 0.08, 0, c.ww * 0.28, [[0, lighten(c.brass, 0.6)], [0.5, c.brass], [1, darken(c.brass, 0.5)]]);
      g.beginPath();
      g.arc(bx, by, c.ww * 0.26, 0, Math.PI * 2);
      g.fill();
      g.restore();
      // hands (real time)
      const now = new Date();
      const hr = ((now.getHours() % 12) + now.getMinutes() / 60) / 12, mn = now.getMinutes() / 60;
      g.strokeStyle = css('#141008');
      g.lineCap = 'round';
      for (const [f, L2, w2] of [[hr, 0.5, 0.07], [mn, 0.78, 0.045]]) {
        const ang = f * Math.PI * 2 - Math.PI / 2;
        g.lineWidth = Math.max(1, c.fr * w2);
        g.beginPath();
        g.moveTo(c.fx, c.fy);
        g.lineTo(c.fx + Math.cos(ang) * c.fr * L2, c.fy + Math.sin(ang) * c.fr * L2);
        g.stroke();
      }
      g.lineCap = 'butt';
    }
    // globe turning slowly
    const gb = st.globe;
    if (gb) drawGlobe(g, gb, t);
    // crystals twinkling
    for (const cr of st.crystals) {
      const a = Math.pow(Math.max(0, Math.sin(t * 1.3 + cr.ph)), 24);
      if (a > 0.03) glow(g, cr.x, cr.y, cr.r * 4, '#ffffff', a * 0.9, true);
    }
    // candle-bulb flicker
    for (const sc of st.sconces || []) glow(g, sc.x, sc.y, sc.r * 2.2, '#fff0c8', 0.2 + 0.06 * Math.sin(t * 9 + sc.x));
    void m;
  },
};

// ---------------------------------------------------------------------------

function panelRow(g, cam, X0, X1, Y0, Y1, pw, env) {
  const P = cam.proj, D = cam.D;
  const k = cam.k(D);
  const n = Math.max(1, Math.round((X1 - X0) / pw));
  const w = (X1 - X0) / n;
  const m = 0.07;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = P(X0 + i * w + m, Y1 - m, D);
    const [x1, y1] = P(X0 + (i + 1) * w - m, Y0 + m, D);
    const bw = 0.03 * k;
    // bevelled frame
    g.fillStyle = css('#000000', 0.25);
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    poly(g, [[x0, y0], [x1, y0], [x1 - bw, y0 + bw], [x0 + bw, y0 + bw]]);
    g.fillStyle = css('#e8a860', 0.18);
    g.fill();
    poly(g, [[x0, y0], [x0 + bw, y0 + bw], [x0 + bw, y1 - bw], [x0, y1]]);
    g.fillStyle = css('#e8a860', 0.1);
    g.fill();
    poly(g, [[x0, y1], [x1, y1], [x1 - bw, y1 - bw], [x0 + bw, y1 - bw]]);
    g.fillStyle = css('#000000', 0.3);
    g.fill();
    // raised field with sheen
    g.fillStyle = linear(g, x0, y0, x1, y1, [[0, '#ffffff', 0.06], [0.5, '#ffffff', 0], [1, '#000000', 0.12]]);
    g.fillRect(x0 + bw, y0 + bw, x1 - x0 - 2 * bw, y1 - y0 - 2 * bw);
  }
  void env;
}

function drawRug(g, env, cam, rng) {
  const { W } = env;
  const P = cam.proj, D = cam.D;
  const rugTex = cachedCanvas('persian', 160, 160, (cg, w, h) => {
    cg.fillStyle = '#6a1414';
    cg.fillRect(0, 0, w, h);
    cg.strokeStyle = '#1a2448';
    cg.lineWidth = 6;
    cg.strokeRect(6, 6, w - 12, h - 12);
    cg.strokeStyle = '#c8a050';
    cg.lineWidth = 2;
    cg.strokeRect(12, 12, w - 24, h - 24);
    const cx = w / 2, cy = h / 2;
    cg.fillStyle = '#1a2448';
    cg.beginPath();
    cg.moveTo(cx, cy - 50);
    cg.lineTo(cx + 40, cy);
    cg.lineTo(cx, cy + 50);
    cg.lineTo(cx - 40, cy);
    cg.fill();
    cg.fillStyle = '#c8a050';
    cg.beginPath();
    cg.moveTo(cx, cy - 26);
    cg.lineTo(cx + 20, cy);
    cg.lineTo(cx, cy + 26);
    cg.lineTo(cx - 20, cy);
    cg.fill();
    cg.fillStyle = '#e8dcc0';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      cg.beginPath();
      cg.arc(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58, 6, 0, Math.PI * 2);
      cg.fill();
    }
    for (let i = 0; i < 900; i++) {
      cg.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
      cg.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
  const X0 = -Math.min(2.6, cam.RW / 2 - 0.4), X1 = -X0, Z0 = 1.2, Z1 = D - 1.1;
  const q = [P(X0, 0, Z1), P(X1, 0, Z1), P(X1, 0, Z0), P(X0, 0, Z0)];
  g.save();
  poly(g, q);
  g.fillStyle = css('#5a1212');
  g.fill();
  g.clip();
  mapFloor(g, cam, rugTex, { y0: q[0][1], y1: q[2][1], Y: 0, tileM: 1.6, alpha: 0.9, op: 'source-over', W, xoff: 0.5 });
  g.restore();
  poly(g, q);
  g.strokeStyle = css('#e8dcc0', 0.5);
  g.lineWidth = 2 * env.s;
  g.stroke();
  void rng;
}

function drawView(g, env, cam, st, w, rng) {
  const m = st.m;
  const gl = { x: w.gx, y: w.gy, w: w.gw, h: w.gh };
  g.save();
  g.beginPath();
  g.rect(gl.x, gl.y, gl.w, gl.h);
  g.clip();
  g.fillStyle = linear(g, 0, gl.y, 0, gl.y + gl.h, [[0, m.sky[0]], [1, m.sky[1]]]);
  g.fillRect(gl.x, gl.y, gl.w, gl.h);
  if (m.stars !== undefined || !m.day) drawStars(g, rng, gl.x, gl.y, gl.w, gl.h * 0.5, Math.round(gl.w * gl.h * 0.002), 0.7);
  if (m.day) {
    // trees of the square across the street
    for (let i = 0; i < 4; i++) {
      g.fillStyle = css(mix('#3a5a2a', m.sky[1], 0.35), 0.9);
      g.beginPath();
      g.arc(gl.x + gl.w * (0.1 + i * 0.28), gl.y + gl.h * 0.72, gl.w * 0.22, 0, Math.PI * 2);
      g.fill();
    }
  }
  drawSkyline(g, rng, gl.x, gl.y + gl.h * 0.25, gl.w, gl.h * 0.65, {
    horizon: 0.92, lit: m.day ? 0.02 : 0.4, layers: 2, far: m.day ? '#8a8a98' : '#1a2238', near: m.day ? '#5a5048' : '#0a0c14', haze: m.sky[1],
  });
  // wrought-iron railings + lamp post
  g.fillStyle = css('#0a0a0a');
  g.fillRect(gl.x, gl.y + gl.h * 0.92, gl.w, gl.h * 0.08);
  if (m.weather === 'snow') {
    g.fillStyle = css('#e8eef8', 0.85);
    g.fillRect(gl.x, gl.y + gl.h * 0.93, gl.w, gl.h * 0.07);
  }
  if (!m.day || m.day < 0.6) {
    const lx = gl.x + gl.w * 0.7;
    g.fillStyle = css('#0a0a0a');
    g.fillRect(lx - 1, gl.y + gl.h * 0.55, 2.5 * env.s, gl.h * 0.4);
    glow(g, lx, gl.y + gl.h * 0.55, gl.w * 0.12, '#ffc870', 0.9, true);
  }
  g.restore();
}

function drawClock(g, env, cam, st) {
  const P = cam.proj, D = cam.D - 0.22;
  const k = cam.k(D);
  const X = st.clockX;
  const [x, yb] = P(X, 0, D);
  const w = 0.5 * k, h = 2.15 * k;
  const top = yb - h;
  const wood = (x0, x1) => linear(g, x0, 0, x1, 0, [[0, '#2a1206'], [0.25, '#7a3e1a'], [0.5, '#5a2c10'], [0.85, '#8a4a22'], [1, '#2a1206']]);
  // plinth
  g.fillStyle = wood(x - w * 0.6, x + w * 0.6);
  g.fillRect(x - w * 0.6, yb - h * 0.22, w * 1.2, h * 0.22);
  // trunk
  g.fillStyle = wood(x - w * 0.42, x + w * 0.42);
  g.fillRect(x - w * 0.42, top + h * 0.3, w * 0.84, h * 0.5);
  // hood with broken pediment
  g.fillStyle = wood(x - w * 0.55, x + w * 0.55);
  g.fillRect(x - w * 0.55, top + w * 0.25, w * 1.1, h * 0.3 - w * 0.25);
  g.beginPath();
  g.moveTo(x - w * 0.62, top + w * 0.3);
  g.quadraticCurveTo(x - w * 0.4, top - w * 0.05, x - w * 0.1, top + w * 0.05);
  g.lineTo(x - w * 0.1, top + w * 0.3);
  g.moveTo(x + w * 0.62, top + w * 0.3);
  g.quadraticCurveTo(x + w * 0.4, top - w * 0.05, x + w * 0.1, top + w * 0.05);
  g.lineTo(x + w * 0.1, top + w * 0.3);
  g.fill();
  g.fillStyle = css('#d4a850');
  g.beginPath();
  g.arc(x, top + w * 0.08, w * 0.07, 0, Math.PI * 2);
  g.fill();
  // dial
  const fx = x, fy = top + w * 0.25 + (h * 0.3 - w * 0.25) * 0.5, fr = w * 0.36;
  g.fillStyle = css('#c8962f');
  g.fillRect(x - w * 0.44, fy - fr * 1.15, w * 0.88, fr * 2.3);
  g.fillStyle = radial(g, fx - fr * 0.3, fy - fr * 0.3, 0, fr, [[0, '#fff8e8'], [1, '#d8ccb0']]);
  g.beginPath();
  g.arc(fx, fy, fr, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#2a1a0a');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillRect(fx + Math.cos(a) * fr * 0.82 - fr * 0.03, fy + Math.sin(a) * fr * 0.82 - fr * 0.03, fr * 0.06, fr * 0.06);
  }
  // pendulum window
  const wx = x - w * 0.18, wy = top + h * 0.36, ww = w * 0.36, wh = h * 0.36;
  g.fillStyle = css('#c8962f');
  roundRect(g, wx - w * 0.04, wy - w * 0.04, ww + w * 0.08, wh + w * 0.08, ww * 0.5);
  g.fill();
  const amb = st.m.amb;
  st.clock = { wx, wy, ww, wh, px: x, py: wy - wh * 0.2, fx, fy, fr, bg: mul('#1a0c04', mix(amb, '#ffffff', 0.4)), brass: hexMul('#d4a850', amb) };
  g.fillStyle = css(st.clock.bg);
  g.fillRect(wx, wy, ww, wh);
  void env;
}

function hexMul(c, amb) {
  return mul(c, mix(amb, '#ffffff', 0.35));
}

function drawGlobeStand(g, env, cam, st) {
  const P = cam.proj, D = cam.D - 0.7;
  const k = cam.k(D);
  const [x, yb] = P(st.globeX, 0, D);
  const r = 0.3 * k;
  const cy = yb - 0.95 * k;
  // tripod legs
  g.strokeStyle = css('#3a1c0a');
  g.lineWidth = Math.max(2, 0.04 * k);
  for (const dx of [-0.32, 0, 0.32]) {
    g.beginPath();
    g.moveTo(x, cy + r * 1.2);
    g.quadraticCurveTo(x + dx * k * 0.6, yb - 0.3 * k, x + dx * k, yb);
    g.stroke();
  }
  // horizon ring (wood)
  g.fillStyle = linear(g, x - r * 1.3, 0, x + r * 1.3, 0, [[0, '#3a1c0a'], [0.5, '#8a5028'], [1, '#3a1c0a']]);
  g.beginPath();
  g.ellipse(x, cy + r * 0.15, r * 1.3, r * 0.34, 0, 0, Math.PI * 2);
  g.fill();
  const tint = mix(st.m.amb, '#ffffff', 0.3);
  st.globe = { x, y: cy, r, tint, ocean: mul('#b8a878', tint), land: mul('#7a6a3a', tint), meridian: mul('#c8962f', tint), dark: mul('#2a1a0a', tint) };
  void env;
}

function drawGlobe(g, gb, t) {
  const { x, y, r } = gb;
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = radial(g, x - r * 0.35, y - r * 0.35, 0, r * 1.1, [[0, lighten(gb.ocean, 0.35)], [0.6, gb.ocean], [1, darken(gb.ocean, 0.55)]]);
  g.fill();
  g.clip();
  const rot = t * 0.15;
  // continents as blobs on rotating longitude
  for (let i = 0; i < 7; i++) {
    const lon = rot + i * 0.9 + (i % 3) * 0.3;
    const c = Math.cos(lon);
    if (c < -0.1) continue;
    const lat = Math.sin(i * 2.3) * 0.6;
    const px = x + Math.sin(lon) * Math.cos(lat) * r;
    const py = y + Math.sin(lat) * r * 0.95;
    g.fillStyle = css(gb.land, 0.85 * Math.min(1, c + 0.2));
    g.beginPath();
    g.ellipse(px, py, r * 0.22 * Math.max(0.15, c), r * (0.18 + (i % 2) * 0.1), 0.3 * Math.sin(i), 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = css(gb.dark, 0.35);
  g.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    const lon = rot + (i / 6) * Math.PI;
    const ex = Math.cos(lon) * r;
    g.beginPath();
    g.ellipse(x, y, Math.abs(ex), r, 0, 0, Math.PI * 2);
    g.stroke();
  }
  for (const lat of [-0.5, 0, 0.5]) {
    g.beginPath();
    g.ellipse(x, y + Math.sin(lat) * r, Math.cos(lat) * r, r * 0.12, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // shading
  g.fillStyle = radial(g, x - r * 0.4, y - r * 0.4, r * 0.2, r * 1.2, [[0, '#ffffff', 0.18], [0.5, '#000000', 0], [1, '#000000', 0.5]]);
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
  // brass meridian
  g.strokeStyle = css(gb.meridian);
  g.lineWidth = Math.max(1, r * 0.06);
  g.beginPath();
  g.arc(x, y, r * 1.08, -Math.PI * 0.95, Math.PI * 0.6);
  g.stroke();
}

function drawChandelier(g, env, cam, st, rng) {
  const P = cam.proj;
  const Z = cam.D - 2.4;
  const k = cam.k(Z);
  const m = st.m;
  const [x, ceil] = P(0, cam.RH, Z);
  const y = P(0, cam.RH - 1.05, Z)[1];
  const R = 0.55 * k;
  // chain
  g.strokeStyle = css('#8a6a28');
  g.lineWidth = Math.max(1, 0.015 * k);
  g.setLineDash([0.03 * k, 0.015 * k]);
  g.beginPath();
  g.moveTo(x, ceil);
  g.lineTo(x, y - 0.25 * k);
  g.stroke();
  g.setLineDash([]);
  // ceiling rose
  g.fillStyle = css('#e8dcc0');
  g.beginPath();
  g.ellipse(x, ceil + 0.01 * k, 0.25 * k, 0.04 * k, 0, 0, Math.PI * 2);
  g.fill();
  // central column
  g.fillStyle = linear(g, x - 0.06 * k, 0, x + 0.06 * k, 0, [[0, '#6a4a14'], [0.5, '#f8e090'], [1, '#6a4a14']]);
  g.beginPath();
  g.ellipse(x, y, 0.07 * k, 0.16 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 0.02 * k, y - 0.25 * k, 0.04 * k, 0.12 * k);
  // arms with candle bulbs on an ellipse (back ones first)
  const n = 8;
  const arms = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    arms.push({ a, dx: Math.cos(a) * R, dy: Math.sin(a) * R * 0.22 });
  }
  arms.sort((p, q) => p.dy - q.dy);
  for (const arm of arms) {
    const ax = x + arm.dx, ay = y + arm.dy;
    g.strokeStyle = css('#c8962f');
    g.lineWidth = Math.max(1, 0.02 * k);
    g.beginPath();
    g.moveTo(x, y + 0.05 * k);
    g.quadraticCurveTo(x + arm.dx * 0.6, y + arm.dy + 0.18 * k, ax, ay);
    g.stroke();
    // drip pan + candle
    g.fillStyle = css('#d4a850');
    g.beginPath();
    g.ellipse(ax, ay, 0.05 * k, 0.015 * k, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#f4ecd8');
    g.fillRect(ax - 0.012 * k, ay - 0.1 * k, 0.024 * k, 0.1 * k);
    glow(g, ax, ay - 0.13 * k, 0.15 * k * m.chand, '#ffd890', 0.9);
    glow(g, ax, ay - 0.13 * k, 0.04 * k, '#fffff0', 0.9);
    // crystal drops
    for (let j = 0; j < 3; j++) {
      const cx = x + arm.dx * (0.45 + j * 0.2), cy = y + arm.dy + 0.1 * k + j * 0.03 * k;
      g.fillStyle = css('#ffffff', 0.7);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + 0.008 * k, cy + 0.025 * k);
      g.lineTo(cx, cy + 0.04 * k);
      g.lineTo(cx - 0.008 * k, cy + 0.025 * k);
      g.fill();
      st.crystals.push({ x: cx, y: cy + 0.02 * k, r: 0.008 * k, ph: rng() * 40 });
    }
  }
  glow(g, x, y - 0.05 * k, R * 2.2, '#ffc870', 0.4 * m.chand);
  glowEllipse(g, x, P(0, cam.RH, Z)[1] + 0.1 * k, R * 2.5, 0.3 * k, '#ffd8a0', 0.3 * m.chand);
  void env;
}

