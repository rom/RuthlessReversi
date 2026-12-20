// Scandinavian living room: white-painted brick fireplace with a live fire,
// bookcase, a window onto a snowy forest with a red cottage, sofa with a
// sleeping cat, PH pendant, floor lamp, oak floor and ceiling beams.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  TEX, texFill, box, drawFramed, drawPlant, drawStars, makeSprite, drawSprite, drawFlame, lightShaft, aoBand,
} from './kit.js';
import {
  falloff, paintShell, shellAO, skirting, makeWindow, panesPath, drawWindowFrame, makeWeather, updateWeather, drawWeather,
  drawCurtain, drawRod, drawSofa, drawPendant, backBookcase, ambient, makeMotes, drawMotes, stringLights,
} from './common.js';

const MOODS = [
  { sky: ['#a9b9cc', '#dfe6ee'], amb: '#f4f0ea', fire: 0.8, lamps: 0.25, snow: 0.7, ground: '#e8eef4', forest: '#3a4a52', cottage: 0.2 },
  { sky: ['#14204a', '#5a6aa0'], amb: '#8a90b4', fire: 1, lamps: 1, snow: 0.9, ground: '#8a9ac0', forest: '#141c30', cottage: 1 },
  { sky: ['#03050c', '#141c34'], amb: '#4a4868', fire: 1.15, lamps: 0.85, snow: 1.5, ground: '#4a5470', forest: '#070a14', cottage: 1, candles: 1, stars: 1 },
  { sky: ['#6aa4e0', '#e4eef8'], amb: '#fff6e8', fire: 0.45, lamps: 0, snow: 0.12, ground: '#fbfdff', forest: '#2e4a3e', cottage: 0, sun: 1 },
  { sky: ['#070c22', '#283462'], amb: '#58547a', fire: 1.2, lamps: 0.6, snow: 1, ground: '#5a6488', forest: '#0a0e1c', cottage: 1, candles: 1, xmas: 1 },
];

const WALL = '#e7e0d4';
const OAK = '#c49a6c';

export default {
  id: 'livingroom',
  cam: () => ({ RH: 2.7, D: 5.6, EH: 1.15, RWfrac: 0.82, RWmin: 5.2, floorGap: 0.06, ceilFrac: 0.025 }),
  dof: 0.55,
  vignette: 0.6,
  table: {
    shape: 'rect', color: '#a87a4e', color2: '#c89a68', tex: 'grain', tileM: 1.4, texAlpha: 0.38, boards: 5, edge: '#f0c890',
    light: '#ffc890', lightA: 0.18, gloss: 0.15, props: ['discbox', 'mug', 'candle', 'books'],
  },

  setup(env, cam) {
    const { W, rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.25) };
    const vh = cam.visHalf;
    const RW = cam.RW;
    const wide = W / env.H > 1.15;
    st.wide = wide;
    st.fireX = -clamp(vh * (wide ? 0.62 : 0.55), 0.95, RW / 2 - 0.95);
    st.winX = clamp(vh * (wide ? 0.6 : 0.55), 0.95, RW / 2 - 1.0);
    st.winW = wide ? 1.4 : 1.3;
    const win = makeWindow(cam, st.winX - st.winW / 2, st.winX + st.winW / 2, 0.85, 2.3, 2, 3, { depth: 0.28 });
    st.win = win;
    st.weather = makeWeather('snow', win.glass, Math.round(140 * m.snow * env.pm) + 4, 11);
    // fire geometry (front face of the chimney breast)
    const Zf = cam.D - 0.4;
    st.Zf = Zf;
    const [fx0, fy1] = cam.proj(st.fireX - 0.4, 0.14, Zf);
    const [fx1, fy0] = cam.proj(st.fireX + 0.4, 0.78, Zf);
    st.firebox = { x: fx0, y: fy0, w: fx1 - fx0, h: fy1 - fy0 };
    st.fireBase = { x: (fx0 + fx1) / 2, y: fy1 - (fy1 - fy0) * 0.14 };
    st.tongues = [];
    for (let i = 0; i < 9; i++) st.tongues.push({ u: (i + 0.5) / 9 - 0.5 + rng.range(-0.04, 0.04), ph: rng() * 6.28, sp: rng.range(0.8, 1.4), h: rng.range(0.55, 1) });
    st.sparks = [];
    for (let i = 0; i < 14; i++) st.sparks.push({ life: rng(), x: rng.range(-0.3, 0.3), sp: rng.range(0.3, 0.8), ph: rng() * 6 });
    st.motes = makeMotes(rng, Math.round(60 * env.pm));
    st.twinkle = [];
    st.candles = [];
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(4242);
    const P = cam.proj;
    const D = cam.D, RH = cam.RH, RW = cam.RW;

    paintShell(g, cam, env, {
      back: { color: WALL, color2: darken(WALL, 0.06), tex: 'plaster', tileM: 1.6, alpha: 0.35 },
      left: { color: darken(WALL, 0.1), tex: 'plaster', tileM: 1.6, alpha: 0.35 },
      floor: { color: OAK, color2: lighten(OAK, 0.06), tex: 'planks', tileM: 0.9, alpha: 0.75 },
      ceil: { color: '#f2eee8', tex: 'plaster', tileM: 2, alpha: 0.25 },
    });
    // ceiling beams running into the room
    for (let i = -2; i <= 2; i++) {
      const X = (i / 2.2) * (RW / 2) * 0.85;
      const bw = 0.16, bh = 0.18;
      const q = [P(X - bw / 2, RH - bh, 0.4), P(X + bw / 2, RH - bh, 0.4), P(X + bw / 2, RH - bh, D), P(X - bw / 2, RH - bh, D)];
      // side face
      const sx = X > 0 ? X - bw / 2 : X + bw / 2;
      poly(g, [P(sx, RH, 0.4), P(sx, RH, D), P(sx, RH - bh, D), P(sx, RH - bh, 0.4)]);
      g.fillStyle = css(darken('#a88460', 0.35));
      g.fill();
      g.save();
      poly(g, q);
      g.fillStyle = linear(g, 0, 0, 0, cam.back.y0, [[0, '#6a5034'], [1, '#b08a5e']]);
      g.fill();
      g.clip();
      texFill(g, TEX.grain(), { x: 0, y: 0, w: W, h: cam.back.y0 + 5, scale: 0.6 * s, alpha: 0.35, rot: Math.PI / 2 });
      g.restore();
      const [ex, ey] = P(X - bw / 2, RH - bh, D);
      g.fillStyle = css('#8a6a48');
      g.fillRect(ex, cam.back.y0, (bw * cam.k(D)), ey - cam.back.y0);
    }
    skirting(g, cam, env, 0.1, '#efe9de');

    // rug in front of the fireplace
    drawRug(g, cam, env, st);

    // bookcase between the fireplace and the window if there is room
    const gap0 = st.fireX + 0.95 + 0.2, gap1 = st.winX - st.winW / 2 - 0.25;
    if (gap1 - gap0 > 1.0) {
      const bw = Math.min(gap1 - gap0, 3.4);
      const bx = (gap0 + gap1) / 2;
      backBookcase(g, cam, env, rng, bx - bw / 2, bx + bw / 2, 0, 2.25, 6, {
        wood: '#e9e3d8', depth: 0.32, objects: ['vase', 'plant', 'frame', 'box'],
        books: ['#c84a3a', '#2f5a7a', '#e8c860', '#4a6a4a', '#f0ece4', '#2a2a2a', '#d88a6a', '#8aa8b8'],
      });
    }

    drawChimney(g, env, cam, st, rng);

    // the view through the window (excluded from the ambient pass)
    drawSnowyView(g, env, st.win, m, rng);

    // window, curtains and sofa with the cat
    drawWindowFrame(g, cam, env, st.win, { color: '#f4f1ea', wall: WALL, sillColor: '#efe9de' });
    const win = st.win;
    const k = cam.k(D);
    drawRod(g, win.x - 0.35 * k, win.x + win.w + 0.35 * k, win.y - 0.12 * k, 0.018 * k, '#2a2620');
    const cw = 0.42 * k;
    drawCurtain(g, win.x - 0.33 * k, win.y - 0.12 * k, cw, (2.3 + 0.12 - 0.05) * k, '#d8cbb4', rng, { tie: 0.55, side: -1, tieColor: '#a89070' });
    drawCurtain(g, win.x + win.w + 0.33 * k - cw, win.y - 0.12 * k, cw, (2.3 + 0.12 - 0.05) * k, '#d8cbb4', rng, { tie: 0.55, side: 1, tieColor: '#a89070' });
    // sill plants
    drawPlant(g, rng, win.x + win.w * 0.12, P(0, 0.85, D - 0.12)[1], 0.3 * k, { leaf: '#4a8a3a', pot: '#e8e0d4', n: 12 });
    // sofa under the window
    const sofaZ = D - 0.5;
    const [sx] = P(st.winX, 0, sofaZ);
    const sk = cam.k(sofaZ);
    const sofa = drawSofa(g, sx, P(0, 0, sofaZ)[1], 2.1 * sk, '#7d8a8c', { cushions: 3, pillow: ['#d8a24a', '#c86a4a'], hRatio: 0.4 });
    // knitted throw
    g.fillStyle = linear(g, 0, sofa.seatY - 0.3 * sk, 0, sofa.seatY + 0.3 * sk, [[0, '#f0e6d4'], [1, '#c8b89a']]);
    g.beginPath();
    g.moveTo(sx + 0.55 * sk, sofa.seatY - 0.32 * sk);
    g.quadraticCurveTo(sx + 0.75 * sk, sofa.seatY - 0.05 * sk, sx + 0.95 * sk, sofa.seatY - 0.3 * sk);
    g.lineTo(sx + 1.0 * sk, sofa.seatY + 0.3 * sk);
    g.lineTo(sx + 0.6 * sk, sofa.seatY + 0.32 * sk);
    g.fill();
    g.strokeStyle = css('#b8a888', 0.6);
    g.lineWidth = Math.max(0.5, 0.008 * sk);
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(sx + (0.6 + i * 0.07) * sk, sofa.seatY - 0.25 * sk);
      g.lineTo(sx + (0.62 + i * 0.07) * sk, sofa.seatY + 0.3 * sk);
      g.stroke();
    }
    st.cat = { x: sx - 0.45 * sk, y: sofa.seatY + 0.02 * sk, k: sk };
    drawCat(g, st.cat.x, st.cat.y, sk);

    // floor lamp in the far right corner + plant on the left
    const lampX = Math.min(RW / 2 - 0.35, st.winX + st.winW / 2 + 0.55);
    st.lamp = drawFloorLamp(g, cam, lampX, D - 0.4, m.lamps > 0);
    const plX = Math.max(-RW / 2 + 0.4, st.fireX - 1.25);
    const plZ = D - 0.45;
    if (!m.xmas) drawPlant(g, rng, P(plX, 0, plZ)[0], P(0, 0, plZ)[1], 1.5 * cam.k(plZ), { leaf: '#3e7a3c', pot: '#d8d0c4', n: 30 });

    // gallery on the left side wall
    if (cam.back.x0 > 40 * s) {
      for (const [z0, z1, y0, y1] of [[2.6, 3.4, 1.35, 2.0], [3.7, 4.6, 1.2, 2.1], [4.9, 5.6, 1.4, 1.9]]) sidePicture(g, cam, -RW / 2, z0, z1, y0, y1, rng);
    }

    shellAO(g, cam, env, 1.2);

    // pendant lamp (PH style) hanging in the middle of the room
    const pz = 3.4;
    const [px, py] = P(0, 2.05, pz);
    const pr = 0.28 * cam.k(pz);
    st.pendant = drawPendant(g, px, P(0, RH, pz)[1], py, pr, 'ph', '#f0ece4');

    // christmas tree in variant 4 (replaces the plant)
    if (m.xmas) st.tree = drawTree(g, cam, env, plX, plZ, rng);

    // ---- lighting ----
    ambient(g, W, H, m.amb, [st.win.glass]);
    falloff(g, env, cam, m.lamps ? 0.35 : 0.2, [st.win.glass]);
    // daylight from the window
    if (!m.lamps || m.sun) {
      glowEllipse(g, win.x + win.w / 2, win.y + win.h * 0.6, win.w * 1.6, win.h * 1.2, m.sun ? '#fff0d0' : '#dfe8f4', m.sun ? 0.35 : 0.22);
    }
    if (m.sun) {
      const gl = win.glass;
      const fl = P(st.winX - 1.6, 0, D - 2.6), fr = P(st.winX - 0.2, 0, D - 2.6);
      st.shaft = [[gl.x, gl.y], [gl.x + gl.w, gl.y], [fr[0], fr[1]], [fl[0], fl[1]]];
      lightShaft(g, st.shaft, '#fff2d0', 0.16, 0.02);
      glowEllipse(g, (fl[0] + fr[0]) / 2, fl[1], (fr[0] - fl[0]) * 0.9, 30 * s, '#fff2d0', 0.35);
    }
    // fire light
    const fb = st.fireBase;
    glowEllipse(g, fb.x, fb.y, st.firebox.w * 4, st.firebox.w * 2.6, '#ff8a3a', 0.35 * m.fire);
    glowEllipse(g, fb.x, P(0, 0, D - 1.2)[1], st.firebox.w * 3, st.firebox.w * 0.8, '#ff9a4a', 0.3 * m.fire);
    // lamps
    if (m.lamps) {
      const pl = st.pendant;
      glowEllipse(g, pl.lx, pl.ly + pr * 2.5, pr * 9, pr * 6, '#ffc888', 0.5 * m.lamps);
      glow(g, pl.lx, pl.ly, pr * 2.5, '#fff0c8', 0.7 * m.lamps);
      const L = st.lamp;
      glowEllipse(g, L.x, L.y - L.r * 2, L.r * 9, L.r * 12, '#ffbf70', 0.45 * m.lamps);
      glowEllipse(g, L.x, L.y + L.r * 2, L.r * 6, L.r * 6, '#ffd8a0', 0.5 * m.lamps);
      glow(g, L.x, L.y, L.r * 1.6, '#fff0d0', 0.6 * m.lamps);
      // warm bounce light on the bookcase and sofa
      glowEllipse(g, W / 2, cam.floorY - (cam.floorY - cam.back.y0) * 0.45, W * 0.35, (cam.floorY - cam.back.y0) * 0.6, '#ffb070', 0.12 * m.lamps);
    }
    // candles on the mantel get their light here, flames are animated
    if (m.candles) for (const c of st.candles) glow(g, c.x, c.y, 60 * s * c.k, '#ffb060', 0.35);
    // window frost/condensation at the bottom of each pane at night
    if (m.snow > 0.5) {
      for (const p of win.panes) {
        g.fillStyle = linear(g, 0, p.y + p.h * 0.7, 0, p.y + p.h, [[0, '#ffffff', 0], [1, '#ffffff', 0.25]]);
        g.fillRect(p.x, p.y + p.h * 0.7, p.w, p.h * 0.3);
      }
    }
  },

  update(dt, env, st) {
    updateWeather(st.weather, dt, env.t);
    for (const sp of st.sparks) {
      sp.life += dt * sp.sp * 0.6;
      if (sp.life > 1) { sp.life = 0; sp.x = (Math.random() - 0.5) * 0.6; }
    }
  },

  draw(g, env, cam, st) {
    const { s, t } = env;
    const m = st.m;
    // snowfall in the window
    g.save();
    g.beginPath();
    panesPath(g, st.win);
    g.clip();
    drawWeather(g, st.weather, s * (st.win.k / 160), 1);
    g.restore();
    // fire
    drawFire(g, env, st, m.fire);
    // flicker of the fire light on the room
    const fl = 0.5 + 0.3 * Math.sin(t * 7.3) + 0.2 * Math.sin(t * 13.1 + 1);
    const fb = st.fireBase;
    glowEllipse(g, fb.x, fb.y - st.firebox.h, st.firebox.w * 3.2, st.firebox.w * 2.4, '#ff8030', 0.07 * fl * m.fire);
    // candles
    if (m.candles) for (const c of st.candles) {
      const k = drawFlame(g, c.x, c.y, 9 * s * c.k, t, c.seed);
      glow(g, c.x, c.y - 5 * s * c.k, 26 * s * c.k * k, '#ffb050', 0.45);
    }
    // cat tail flick
    if (st.cat) {
      const c = st.cat, k = c.k;
      const w = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 2.3) * 0.15;
      g.strokeStyle = css(mix('#3a3430', m.amb, 0.2));
      g.lineWidth = 0.045 * k;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(c.x + 0.2 * k, c.y - 0.04 * k);
      g.quadraticCurveTo(c.x + 0.34 * k, c.y - 0.02 * k, c.x + 0.36 * k + w * 0.03 * k, c.y - (0.1 + w * 0.06) * k);
      g.stroke();
    }
    // christmas lights twinkle
    if (st.tree) {
      for (const b of st.tree.bulbs) {
        const a = 0.5 + 0.5 * Math.sin(t * b.sp + b.ph);
        glow(g, b.x, b.y, 7 * s * b.k, b.c, 0.35 + 0.5 * a);
      }
      glow(g, st.tree.star[0], st.tree.star[1], 22 * s, '#fff0a0', 0.5 + 0.2 * Math.sin(t * 2));
    }
  },

  drawOver(g, env, cam, st) {
    if (st.shaft) drawMotes(g, st.motes, st.shaft, env.t, env.s, '#fff4d8', 0.8);
  },
};

// ---------------------------------------------------------------------------

function drawSnowyView(g, env, win, m, rng) {
  const { s } = env;
  const x = win.gx, y = win.gy, w = win.gw, h = win.gh;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = linear(g, 0, y, 0, y + h * 0.7, [[0, m.sky[0]], [1, m.sky[1]]]);
  g.fillRect(x, y, w, h);
  if (m.stars) drawStars(g, rng, x, y, w, h * 0.5, Math.round(w * h / 900), 0.8);
  if (m.sun) glow(g, x + w * 0.8, y + h * 0.1, w * 0.5, '#fff8e0', 0.6);
  if (m.amb !== '#f4f0ea' && !m.sun) { // moon
    g.fillStyle = css('#f4f0e0', 0.9);
    g.beginPath();
    g.arc(x + w * 0.25, y + h * 0.16, w * 0.045, 0, Math.PI * 2);
    g.fill();
    glow(g, x + w * 0.25, y + h * 0.16, w * 0.25, '#c8d8ff', 0.3);
  }
  const horizon = y + h * 0.66;
  // far hills
  g.fillStyle = css(mix(m.forest, m.sky[1], 0.55));
  g.beginPath();
  g.moveTo(x, horizon);
  for (let i = 0; i <= 12; i++) g.lineTo(x + (w * i) / 12, horizon - h * (0.06 + 0.04 * Math.sin(i * 1.7)));
  g.lineTo(x + w, horizon + 10);
  g.lineTo(x, horizon + 10);
  g.fill();
  // forest of pines in two layers
  for (let L = 0; L < 2; L++) {
    const base = horizon + L * h * 0.05;
    const c = L ? m.forest : mix(m.forest, m.sky[1], 0.3);
    for (let px = x - 10; px < x + w + 10; px += rng.range(5, 12) * s * (1 + L)) {
      const th = h * rng.range(0.1, 0.22) * (1 + L * 0.5);
      const tw = th * 0.36;
      g.fillStyle = css(c);
      g.beginPath();
      g.moveTo(px, base - th);
      g.lineTo(px + tw / 2, base);
      g.lineTo(px - tw / 2, base);
      g.fill();
      // snow on the branches
      g.fillStyle = css(m.ground, 0.75);
      for (let k = 1; k < 4; k++) {
        const yy = base - th + (th * k) / 4;
        const ww = (tw / 2) * (k / 4);
        g.beginPath();
        g.moveTo(px - ww, yy);
        g.quadraticCurveTo(px, yy - th * 0.06, px + ww, yy);
        g.lineTo(px + ww * 0.6, yy + th * 0.03);
        g.lineTo(px - ww * 0.6, yy + th * 0.03);
        g.fill();
      }
    }
  }
  // red cottage with a lit window
  const cx = x + w * 0.66, cy = horizon + h * 0.08, cwid = w * 0.2;
  g.fillStyle = css(m.cottage ? '#5a1a14' : '#9a2a1e');
  g.fillRect(cx, cy - cwid * 0.42, cwid, cwid * 0.42);
  g.fillStyle = css(m.ground);
  g.beginPath();
  g.moveTo(cx - cwid * 0.1, cy - cwid * 0.4);
  g.lineTo(cx + cwid * 0.5, cy - cwid * 0.75);
  g.lineTo(cx + cwid * 1.1, cy - cwid * 0.4);
  g.fill();
  g.fillStyle = css('#f4f0e8');
  g.fillRect(cx - 1, cy - cwid * 0.42, cwid + 2, Math.max(1, s));
  for (const fx of [0.2, 0.62]) {
    g.fillStyle = css(m.cottage ? '#ffcf70' : '#3a4a5a');
    g.fillRect(cx + cwid * fx, cy - cwid * 0.3, cwid * 0.16, cwid * 0.14);
    if (m.cottage) glow(g, cx + cwid * (fx + 0.08), cy - cwid * 0.23, cwid * 0.4, '#ffb050', 0.5);
  }
  g.fillStyle = css('#3a2a22');
  g.fillRect(cx + cwid * 0.7, cy - cwid * 0.85, cwid * 0.08, cwid * 0.2);
  // snowy ground
  g.fillStyle = linear(g, 0, horizon, 0, y + h, [[0, mix(m.ground, m.sky[1], 0.2)], [1, m.ground]]);
  g.beginPath();
  g.moveTo(x, horizon + h * 0.04);
  g.quadraticCurveTo(x + w * 0.4, horizon - h * 0.01, x + w, horizon + h * 0.06);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.fill();
  // snowdrift on the outer sill
  g.fillStyle = css(lighten(m.ground, 0.2));
  g.beginPath();
  g.moveTo(x, y + h);
  for (let i = 0; i <= 10; i++) g.lineTo(x + (w * i) / 10, y + h - h * (0.035 + 0.02 * Math.sin(i * 2.1)));
  g.lineTo(x + w, y + h);
  g.fill();
  g.restore();
}

function drawRug(g, cam, env, st) {
  const P = cam.proj;
  const D = cam.D;
  const X0 = st.fireX - 1.4, X1 = st.winX + 0.6, Z0 = D - 3.2, Z1 = D - 0.9;
  const q = [P(X0, 0, Z1), P(X1, 0, Z1), P(X1, 0, Z0), P(X0, 0, Z0)];
  g.save();
  poly(g, q);
  g.fillStyle = css('#e8e0d0');
  g.fill();
  g.clip();
  // geometric pattern: stripes in perspective
  const n = 14;
  for (let i = 0; i < n; i++) {
    if (i % 3 === 1) continue;
    const z0 = Z0 + ((Z1 - Z0) * i) / n, z1 = Z0 + ((Z1 - Z0) * (i + 0.4)) / n;
    poly(g, [P(X0, 0, z1), P(X1, 0, z1), P(X1, 0, z0), P(X0, 0, z0)]);
    g.fillStyle = css(i % 2 ? '#2a3a4a' : '#c8784a', 0.75);
    g.fill();
  }
  g.restore();
  g.save();
  poly(g, q);
  g.clip();
  texFill(g, TEX.carpet(), { x: 0, y: 0, w: env.W, h: env.H, scale: 0.6, alpha: 0.5 });
  g.restore();
}

function drawChimney(g, env, cam, st, rng) {
  const P = cam.proj;
  const D = cam.D, RH = cam.RH;
  const s = env.s;
  const X = st.fireX, hw = 0.95, Zf = st.Zf;
  const white = '#ece6dc';
  const face = box(g, cam, X - hw, X + hw, 0, RH, Zf, D, white, { sideDark: 0.22 });
  // painted brick texture on the face
  g.save();
  poly(g, face);
  g.clip();
  const k = cam.k(Zf);
  texFill(g, TEX.brick(), { x: face[0][0], y: face[0][1], w: face[1][0] - face[0][0], h: face[2][1] - face[0][1], scale: (0.5 * k) / 256, alpha: 0.32, ox: face[0][0], oy: face[2][1] });
  // soot above the opening
  g.fillStyle = radial(g, st.fireBase.x, st.firebox.y, 0, st.firebox.w * 0.9, [[0, '#2a2018', 0.35], [1, '#2a2018', 0]]);
  g.fillRect(st.firebox.x - st.firebox.w, st.firebox.y - st.firebox.w, st.firebox.w * 3, st.firebox.w * 1.2);
  g.restore();
  // hearth slab
  const hq = [P(X - 0.85, 0.07, Zf - 0.45), P(X + 0.85, 0.07, Zf - 0.45), P(X + 0.85, 0.07, Zf), P(X - 0.85, 0.07, Zf)];
  poly(g, hq);
  g.fillStyle = css('#3a3c40');
  g.fill();
  const [hx0, hy0] = P(X - 0.85, 0.07, Zf - 0.45);
  const [hx1, hy1] = P(X + 0.85, 0, Zf - 0.45);
  g.fillStyle = css('#24262a');
  g.fillRect(hx0, hy0, hx1 - hx0, hy1 - hy0);
  // firebox
  const fb = st.firebox;
  g.save();
  roundRect(g, fb.x, fb.y, fb.w, fb.h, fb.w * 0.08);
  g.fillStyle = linear(g, 0, fb.y, 0, fb.y + fb.h, [[0, '#0c0806'], [0.6, '#24160e'], [1, '#3a2010']]);
  g.fill();
  g.clip();
  // inner brick (sooty) and the angled side walls
  texFill(g, TEX.brick(), { x: fb.x, y: fb.y, w: fb.w, h: fb.h, scale: (0.32 * k) / 256, alpha: 0.4, ox: fb.x, oy: fb.y });
  g.fillStyle = linear(g, fb.x, 0, fb.x + fb.w, 0, [[0, '#000000', 0.7], [0.2, '#000000', 0.2], [0.8, '#000000', 0.2], [1, '#000000', 0.7]]);
  g.fillRect(fb.x, fb.y, fb.w, fb.h);
  // ember bed + logs
  const bx = st.fireBase.x, by = st.fireBase.y;
  glowEllipse(g, bx, by, fb.w * 0.45, fb.h * 0.12, '#ff6a1a', 0.9);
  for (let i = 0; i < 3; i++) {
    g.save();
    g.translate(bx + (i - 1) * fb.w * 0.2, by - fb.h * 0.02 - (i === 1 ? fb.h * 0.06 : 0));
    g.rotate((i - 1) * 0.25);
    g.fillStyle = linear(g, 0, -fb.h * 0.05, 0, fb.h * 0.05, [[0, '#5a3a22'], [0.5, '#2a1a10'], [1, '#120a06']]);
    roundRect(g, -fb.w * 0.2, -fb.h * 0.045, fb.w * 0.4, fb.h * 0.09, fb.h * 0.04);
    g.fill();
    g.fillStyle = css('#ff7a2a', 0.6);
    g.fillRect(-fb.w * 0.15, fb.h * 0.02, fb.w * 0.3, fb.h * 0.015);
    g.restore();
  }
  g.restore();
  // front log + iron grate sprite (drawn over the flames each frame)
  const dpr = env.dpr;
  st.grate = makeSprite(fb.w, fb.h * 0.4, fb.w / 2, fb.h * 0.3, dpr, (sg) => {
    sg.fillStyle = linear(sg, 0, -fb.h * 0.06, 0, fb.h * 0.05, [[0, '#6a4428'], [0.5, '#3a2414'], [1, '#160c06']]);
    roundRect(sg, -fb.w * 0.3, -fb.h * 0.06, fb.w * 0.6, fb.h * 0.11, fb.h * 0.05);
    sg.fill();
    sg.fillStyle = css('#c8a070');
    sg.beginPath();
    sg.ellipse(fb.w * 0.3, -fb.h * 0.005, fb.h * 0.025, fb.h * 0.05, 0, 0, Math.PI * 2);
    sg.fill();
    sg.strokeStyle = css('#a86a3a', 0.6);
    sg.lineWidth = Math.max(0.5, fb.h * 0.006);
    sg.beginPath();
    sg.ellipse(fb.w * 0.3, -fb.h * 0.005, fb.h * 0.013, fb.h * 0.028, 0, 0, Math.PI * 2);
    sg.stroke();
    sg.fillStyle = css('#ff6a1a', 0.7);
    sg.fillRect(-fb.w * 0.22, fb.h * 0.035, fb.w * 0.4, fb.h * 0.012);
    sg.fillStyle = css('#141414');
    for (let i = -3; i <= 3; i++) sg.fillRect(i * fb.w * 0.085 - fb.w * 0.008, fb.h * 0.02, fb.w * 0.016, fb.h * 0.12);
    sg.fillRect(-fb.w * 0.36, fb.h * 0.05, fb.w * 0.72, fb.h * 0.025);
  });
  // mantel shelf (oak beam)
  const mY = 1.12;
  const mq = [P(X - 1.05, mY + 0.1, Zf - 0.16), P(X + 1.05, mY + 0.1, Zf - 0.16), P(X + 1.05, mY + 0.1, Zf), P(X - 1.05, mY + 0.1, Zf)];
  poly(g, mq);
  g.fillStyle = css('#b8895a');
  g.fill();
  const [mx0, my0] = P(X - 1.05, mY + 0.1, Zf - 0.16);
  const [mx1, my1] = P(X + 1.05, mY, Zf - 0.16);
  g.save();
  g.beginPath();
  g.rect(mx0, my0, mx1 - mx0, my1 - my0);
  g.fillStyle = linear(g, 0, my0, 0, my1, [[0, '#a87a4a'], [1, '#6a4a2a']]);
  g.fill();
  g.clip();
  texFill(g, TEX.grain(), { x: mx0, y: my0, w: mx1 - mx0, h: my1 - my0, scale: 0.5 * s, alpha: 0.5 });
  g.restore();
  g.fillStyle = linear(g, 0, my1, 0, my1 + 14 * s, [[0, '#000000', 0.35], [1, '#000000', 0]]);
  g.fillRect(mx0, my1, mx1 - mx0, 14 * s);
  // painting above the mantel
  const pk = cam.k(Zf);
  const [ax, ay] = P(X - 0.5, 2.18, Zf);
  drawFramed(g, rng, ax, ay, 1.0 * pk, 0.68 * pk, 'landscape', { color: '#c8a868', palette: ['#c8d4dc', '#eef0ec'] });
  // mantel items
  const top = P(0, mY + 0.1, Zf - 0.08)[1];
  const mk = cam.k(Zf - 0.08);
  for (const [dx, hh] of [[-0.75, 0.2], [-0.6, 0.14], [0.78, 0.17]]) {
    const cx = P(X + dx, 0, Zf - 0.08)[0];
    g.fillStyle = linear(g, cx - 0.03 * mk, 0, cx + 0.03 * mk, 0, [[0, '#2a2622'], [0.5, '#6a645c'], [1, '#1a1612']]);
    g.fillRect(cx - 0.025 * mk, top - 0.06 * mk, 0.05 * mk, 0.06 * mk);
    g.fillStyle = css('#f4eee0');
    g.fillRect(cx - 0.012 * mk, top - (0.06 + hh) * mk, 0.024 * mk, hh * mk);
    st.candles.push({ x: cx, y: top - (0.06 + hh) * mk, k: mk / 160, seed: dx * 10 });
  }
  // small mantel clock + vase
  const ckx = P(X + 0.35, 0, Zf - 0.08)[0];
  g.fillStyle = css('#3a2a1a');
  roundRect(g, ckx - 0.09 * mk, top - 0.2 * mk, 0.18 * mk, 0.2 * mk, 0.08 * mk);
  g.fill();
  g.fillStyle = css('#f4ecd8');
  g.beginPath();
  g.arc(ckx, top - 0.11 * mk, 0.06 * mk, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#1a1a1a');
  g.lineWidth = Math.max(0.5, 0.006 * mk);
  g.beginPath();
  g.moveTo(ckx, top - 0.11 * mk);
  g.lineTo(ckx + 0.03 * mk, top - 0.13 * mk);
  g.moveTo(ckx, top - 0.11 * mk);
  g.lineTo(ckx, top - 0.155 * mk);
  g.stroke();
  const vx = P(X - 0.25, 0, Zf - 0.08)[0];
  g.fillStyle = linear(g, vx - 0.05 * mk, 0, vx + 0.05 * mk, 0, [[0, '#7a8a8a'], [0.4, '#d8e0e0'], [1, '#5a6a6a']]);
  g.beginPath();
  g.moveTo(vx - 0.02 * mk, top - 0.22 * mk);
  g.quadraticCurveTo(vx - 0.08 * mk, top - 0.08 * mk, vx - 0.04 * mk, top);
  g.lineTo(vx + 0.04 * mk, top);
  g.quadraticCurveTo(vx + 0.08 * mk, top - 0.08 * mk, vx + 0.02 * mk, top - 0.22 * mk);
  g.fill();
  g.strokeStyle = css('#8a7a5a');
  g.lineWidth = Math.max(0.5, 0.005 * mk);
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(vx, top - 0.2 * mk);
    g.quadraticCurveTo(vx + (i - 2.5) * 0.04 * mk, top - 0.3 * mk, vx + (i - 2.5) * 0.06 * mk, top - (0.36 + (i % 2) * 0.05) * mk);
    g.stroke();
  }
  // log basket beside the fire
  const lbx = P(X + 0.62, 0, Zf - 0.3)[0], lby = P(0, 0, Zf - 0.3)[1];
  const lk = cam.k(Zf - 0.3);
  for (let i = 0; i < 6; i++) {
    const r = 0.055 * lk;
    const cx = lbx + ((i % 3) - 1) * r * 2, cy = lby - 0.22 * lk - Math.floor(i / 3) * r * 1.6;
    g.fillStyle = css('#6a4a2a');
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#d8b888');
    g.beginPath();
    g.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#a8885a');
    g.lineWidth = Math.max(0.4, r * 0.08);
    g.beginPath();
    g.arc(cx, cy, r * 0.4, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = linear(g, 0, lby - 0.2 * lk, 0, lby, [[0, '#8a6a42'], [1, '#4a3420']]);
  g.fillRect(lbx - 0.2 * lk, lby - 0.22 * lk, 0.4 * lk, 0.22 * lk);
  g.strokeStyle = css('#3a2a18', 0.6);
  g.lineWidth = Math.max(0.5, 0.008 * lk);
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(lbx - 0.2 * lk, lby - 0.22 * lk + i * 0.044 * lk);
    g.lineTo(lbx + 0.2 * lk, lby - 0.22 * lk + i * 0.044 * lk);
    g.stroke();
  }
  void aoBand;
}

function drawFire(g, env, st, intensity) {
  const { t } = env;
  const fb = st.firebox;
  const bx = st.fireBase.x, by = st.fireBase.y;
  g.save();
  roundRect(g, fb.x, fb.y, fb.w, fb.h, fb.w * 0.08);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  const H = fb.h * 0.75 * (0.7 + 0.3 * intensity);
  for (const tg of st.tongues) {
    const ph = t * 6 * tg.sp + tg.ph;
    const hh = H * tg.h * (0.75 + 0.25 * Math.sin(ph) + 0.12 * Math.sin(ph * 2.7));
    const x = bx + tg.u * fb.w * 0.7;
    const w = fb.w * 0.11 * (1 - Math.abs(tg.u));
    const sway = Math.sin(t * 3 + tg.ph) * w * 0.8;
    g.fillStyle = linear(g, 0, by, 0, by - hh, [[0, '#ffe080', 0.9], [0.3, '#ff9a2a', 0.75], [0.7, '#ff4a10', 0.4], [1, '#ff2000', 0]]);
    g.beginPath();
    g.moveTo(x - w, by);
    g.bezierCurveTo(x - w, by - hh * 0.4, x - w * 0.3 + sway * 0.5, by - hh * 0.7, x + sway, by - hh);
    g.bezierCurveTo(x + w * 0.3 + sway * 0.5, by - hh * 0.7, x + w, by - hh * 0.4, x + w, by);
    g.closePath();
    g.fill();
  }
  // hot cores
  glowEllipse(g, bx, by - fb.h * 0.08, fb.w * 0.32, fb.h * 0.16, '#fff0a0', 0.6 * intensity);
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // sparks rising out of the fire
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const sp of st.sparks) {
    const yy = by - sp.life * fb.h * 1.0;
    const xx = bx + sp.x * fb.w * 0.6 + Math.sin(t * 3 + sp.ph) * fb.w * 0.04;
    g.fillStyle = css('#ffb040', (1 - sp.life) * 0.9);
    g.fillRect(xx, yy, 1.5 * env.s, 1.5 * env.s);
  }
  g.restore();
  if (st.grate) drawSprite(g, st.grate, bx, by + fb.h * 0.02);
  glowEllipse(g, bx, by, fb.w * 0.9, fb.h * 0.5, '#ff7a2a', 0.25 * intensity * (0.85 + 0.15 * Math.sin(t * 9)));
}

function drawCat(g, x, y, k) {
  // curled-up sleeping cat (ginger tabby), seen from the front-side
  const u = k * 0.1;
  const body = '#c87a3a', dark = '#8a4a1e', light = '#f0c08a';
  g.save();
  g.fillStyle = css('#000000', 0.25);
  g.beginPath();
  g.ellipse(x + u * 0.4, y + u * 0.1, u * 2.6, u * 0.35, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = radial(g, x - u * 0.6, y - u * 1.4, 0, u * 3, [[0, light], [0.5, body], [1, dark]]);
  g.beginPath();
  g.ellipse(x + u * 0.4, y - u * 0.8, u * 2.3, u * 1.0, 0, Math.PI, 0);
  g.lineTo(x + u * 2.7, y);
  g.lineTo(x - u * 1.9, y);
  g.fill();
  // stripes
  g.strokeStyle = css(dark, 0.6);
  g.lineWidth = u * 0.18;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(x + u * (1.4 - i * 0.55), y - u * 0.2, u * 1.2, -Math.PI * 0.75, -Math.PI * 0.45);
    g.stroke();
  }
  // head tucked on the paws
  g.fillStyle = radial(g, x - u * 1.7, y - u * 0.9, 0, u * 1.3, [[0, light], [0.6, body], [1, dark]]);
  g.beginPath();
  g.ellipse(x - u * 1.5, y - u * 0.55, u * 0.95, u * 0.72, -0.15, 0, Math.PI * 2);
  g.fill();
  // ears
  g.fillStyle = css(body);
  for (const [ex, ey, a] of [[-2.1, -1.05, -0.5], [-1.25, -1.2, 0.15]]) {
    g.beginPath();
    g.moveTo(x + u * ex - u * 0.25, y + u * ey + u * 0.2);
    g.lineTo(x + u * ex + Math.sin(a) * u * 0.3, y + u * ey - u * 0.4);
    g.lineTo(x + u * ex + u * 0.3, y + u * ey + u * 0.15);
    g.fill();
  }
  // closed eyes
  g.strokeStyle = css('#3a2010');
  g.lineWidth = u * 0.08;
  for (const ex of [-1.85, -1.3]) {
    g.beginPath();
    g.arc(x + u * ex, y - u * 0.6, u * 0.14, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  // white paws in front
  g.fillStyle = css('#f4e8d8');
  g.beginPath();
  g.ellipse(x - u * 0.9, y - u * 0.08, u * 0.4, u * 0.16, 0, 0, Math.PI * 2);
  g.ellipse(x - u * 0.3, y - u * 0.06, u * 0.36, u * 0.15, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawFloorLamp(g, cam, X, Z, on) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, yb] = P(X, 0, Z);
  const top = P(X, 1.55, Z)[1];
  g.fillStyle = css('#1e1e1e');
  g.beginPath();
  g.ellipse(x, yb, 0.16 * k, 0.03 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#2a2a2a');
  g.lineWidth = Math.max(1, 0.02 * k);
  g.beginPath();
  g.moveTo(x, yb);
  g.lineTo(x, top);
  g.stroke();
  // linen drum shade
  const r = 0.22 * k, sh = 0.3 * k;
  g.fillStyle = linear(g, x - r, 0, x + r, 0, on
    ? [[0, '#c89a5a'], [0.4, '#ffe8c0'], [0.7, '#f4d8a8'], [1, '#b8884a']]
    : [[0, '#9a9488'], [0.4, '#e8e2d4'], [1, '#8a8478']]);
  g.beginPath();
  g.moveTo(x - r * 0.85, top - sh);
  g.lineTo(x + r * 0.85, top - sh);
  g.lineTo(x + r, top);
  g.lineTo(x - r, top);
  g.closePath();
  g.fill();
  return { x, y: top - sh / 2, r };
}

function sidePicture(g, cam, Xw, z0, z1, y0, y1, rng) {
  const P = cam.proj;
  const q = [P(Xw, y1, z0), P(Xw, y1, z1), P(Xw, y0, z1), P(Xw, y0, z0)];
  poly(g, q);
  g.fillStyle = css('#1e1c1a');
  g.fill();
  const m = 0.05;
  const iq = [P(Xw, y1 - m, z0 + m), P(Xw, y1 - m, z1 - m), P(Xw, y0 + m, z1 - m), P(Xw, y0 + m, z0 + m)];
  poly(g, iq);
  g.fillStyle = css('#f2ece0');
  g.fill();
  const m2 = 0.12;
  const pq = [P(Xw, y1 - m2, z0 + m2), P(Xw, y1 - m2, z1 - m2), P(Xw, y0 + m2, z1 - m2), P(Xw, y0 + m2, z0 + m2)];
  poly(g, pq);
  g.fillStyle = linear(g, pq[0][0], pq[0][1], pq[2][0], pq[2][1], [[0, rng.pick(['#7a9aa8', '#c8805a', '#5a7a5a'])], [1, rng.pick(['#2a3a4a', '#e8c890', '#3a4a3a'])]]);
  g.fill();
}

function drawTree(g, cam, env, X, Z, rng) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, yb] = P(X, 0, Z);
  const h = 2.0 * k, w = 1.0 * k;
  // pot
  g.fillStyle = css('#8a2a22');
  g.fillRect(x - 0.18 * k, yb - 0.25 * k, 0.36 * k, 0.25 * k);
  const bulbs = [];
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const yy = yb - 0.25 * k - h * (1 - t0) + h * 0.02;
    const ww = w * (0.18 + t0 * 0.82) / 2;
    g.fillStyle = linear(g, x - ww, 0, x + ww, 0, [[0, '#0a2a16'], [0.4, '#1e5a2e'], [1, '#08200f']]);
    g.beginPath();
    g.moveTo(x, yy - h * 0.16);
    g.quadraticCurveTo(x - ww * 0.4, yy - h * 0.05, x - ww, yy + h * 0.04);
    for (let j = 0; j <= 6; j++) g.lineTo(x - ww + (ww * 2 * j) / 6, yy + h * 0.04 + (j % 2) * h * 0.02);
    g.quadraticCurveTo(x + ww * 0.4, yy - h * 0.05, x, yy - h * 0.16);
    g.fill();
    for (let j = 0; j < 3 + i; j++) {
      const bx = x + rng.range(-ww * 0.85, ww * 0.85), by = yy + rng.range(-h * 0.03, h * 0.04);
      const c = rng.pick(['#ffd060', '#ff6040', '#60c0ff', '#ff90e0', '#fff4d0']);
      bulbs.push({ x: bx, y: by, c, ph: rng() * 6, sp: rng.range(1, 3), k: k / 160 });
      g.fillStyle = css(c);
      g.beginPath();
      g.arc(bx, by, 0.012 * k, 0, Math.PI * 2);
      g.fill();
    }
    // baubles
    if (i > 1) {
      const bx = x + rng.range(-ww * 0.6, ww * 0.6), by = yy + h * 0.02;
      g.fillStyle = radial(g, bx - 0.01 * k, by - 0.01 * k, 0, 0.035 * k, [[0, '#ffb0a0'], [1, '#a01a1a']]);
      g.beginPath();
      g.arc(bx, by, 0.03 * k, 0, Math.PI * 2);
      g.fill();
    }
  }
  const star = [x, yb - 0.25 * k - h - h * 0.04];
  g.fillStyle = css('#ffe070');
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = (i % 2 ? 0.03 : 0.07) * k;
    g.lineTo(star[0] + Math.cos(a) * r, star[1] + Math.sin(a) * r);
  }
  g.fill();
  void env;
  return { bulbs, star };
}

export { stringLights };
