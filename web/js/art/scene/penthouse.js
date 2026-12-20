// "The Ruthless Tower": a penthouse at the top of a skyscraper. A wall of
// floor-to-ceiling glass looks down on the night city (streets with moving
// traffic, towers, a distant lightning storm). Inside: polished white marble
// with black inlay, black lacquer and gold, a giant Othello-disc sculpture,
// cove lighting and a ring chandelier.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, clamp, makeRng, makeCanvas,
  drawSkyline, drawStars, drawCloud, drawPatron, mapFloor, TEX,
} from './kit.js';
import {
  paintShell, shellAO, ambient, falloff, makeWindow, panesPath, makeWeather, updateWeather, drawWeather, glassDrops, drawSofa,
} from './common.js';

const MOODS = [
  { amb: '#8a90b0', sky: ['#02040e', '#141a38'], lit: 0.5, storm: 0.35, rain: 0, gold: 1, cloud: '#1a1e30' },
  { amb: '#6a7090', sky: ['#04060c', '#1a2030'], lit: 0.45, storm: 1, rain: 1, gold: 0.8, cloud: '#20242e' },
  { amb: '#a890a8', sky: ['#1a1a4a', '#ff8a5a'], lit: 0.38, storm: 0.25, rain: 0, gold: 0.7, dusk: 1, cloud: '#5a3a5a' },
  { amb: '#a08a80', sky: ['#02030a', '#1a1428'], lit: 0.6, storm: 0.3, rain: 0, gold: 1.3, crowd: 5, cloud: '#1a1624' },
  { amb: '#8a6a74', sky: ['#060208', '#2a0a14'], lit: 0.4, storm: 0.7, rain: 0, gold: 0.9, red: 1, cloud: '#2a1018' },
];

export default {
  id: 'penthouse',
  cam: () => ({ RH: 3.6, D: 7.2, EH: 1.25, RWfrac: 0.92, RWmin: 6, floorGap: 0.06, ceilFrac: 0.015 }),
  dof: 0.45,
  vignette: 0.75,
  table: {
    shape: 'rect', color: '#e4e0dc', color2: '#ffffff', tex: 'marble', tileM: 0.9, texAlpha: 0.6, gloss: 0.45, gold: true, edge: '#f4dc90',
    inlay: { color: '#26262c', tex: 'marble', line: '#d4af37', edge: '#f4dc90', margin: 0.1 },
    light: '#fff0d8', lightA: 0.16, props: ['discbox', 'champagne', 'whisky'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.35) };
    const RW = cam.RW;
    const cols = Math.max(3, Math.round(RW / 1.6));
    st.win = makeWindow(cam, -RW / 2 + 0.05, RW / 2 - 0.05, 0.02, cam.RH - 0.12, cols, 1, { depth: 0.08, frame: 0.03, bar: 0.05 });
    if (m.rain) st.weather = makeWeather('rain', st.win.glass, Math.round(120 * env.pm) + 4, 23);
    st.cars = [];
    st.flash = { next: 2 + rng() * 4, t: -10, bolt: null, x: 0.5 };
    st.blink = [];
    st.rng = makeRng(4242 + env.variant);
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(1301 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;

    paintShell(g, cam, env, {
      back: { color: '#101014', tex: 'marble', tileM: 1.5, alpha: 0.4 },
      left: { color: '#18181c', tex: 'marble', tileM: 1.6, alpha: 0.5 },
      floor: { color: '#e8e4e0', tex: 'marble', tileM: 1.4, alpha: 0.7 },
      ceil: { color: '#0c0c10', tex: 'fine', tileM: 1.5, alpha: 0.3 },
    });

    // ---- the city ----
    drawCity(g, env, cam, st, rng);
    // window mullions (thin black steel, gold caps)
    const w = st.win;
    for (let i = 0; i <= w.cols; i++) {
      const X = w.X0 + (i / w.cols) * (w.X1 - w.X0);
      const [x0, y0] = P(X, RH, D);
      const y1 = P(X, 0, D)[1];
      const mw = Math.max(2, 0.05 * cam.k(D));
      g.fillStyle = linear(g, x0 - mw, 0, x0 + mw, 0, [[0, '#050506'], [0.5, '#2a2a30'], [1, '#050506']]);
      g.fillRect(x0 - mw / 2, y0, mw, y1 - y0);
      g.fillStyle = css('#d4af37', 0.8);
      g.fillRect(x0 - mw / 2, y1 - mw * 1.5, mw, mw * 1.5);
    }
    // ceiling cove + floor channel
    const b = cam.back;
    g.fillStyle = css('#08080a');
    g.fillRect(b.x0, b.y0, b.x1 - b.x0, cam.sy(RH - 0.12, D) - b.y0);
    g.fillStyle = css('#08080a');
    g.fillRect(b.x0, cam.sy(0.02, D), b.x1 - b.x0, b.y1 - cam.sy(0.02, D));

    // reflections of the window in the polished floor
    reflectWindow(g, env, cam, st);
    // black marble inlay border + checker medallion on the floor
    drawFloorInlay(g, env, cam);

    // side walls: gold pin-stripes
    for (const sd of [-1, 1]) {
      for (let Z = 1.2; Z < D; Z += 0.9) {
        const [ax, ay] = P((sd * RW) / 2, RH - 0.2, Z), [bx, by] = P((sd * RW) / 2, 0.1, Z);
        g.strokeStyle = css('#d4af37', 0.45);
        g.lineWidth = Math.max(1, 0.012 * cam.k(Z));
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
      }
    }

    // ---- furniture & decor ----
    const vh = cam.visHalf;
    // low black sofa + gold arc lamp on the left
    const sX = -clamp(vh * 0.68, 1.3, RW / 2 - 1.2);
    const sZ = D - 1.4;
    const sk = cam.k(sZ);
    const [sx, sy] = P(sX, 0, sZ);
    drawSofa(g, sx, sy, 2.2 * sk, '#141216', { cushions: 3, hRatio: 0.34, legs: '#d4af37', pillow: ['#f0ece4', '#d4af37'] });
    arcLamp(g, cam, sX - 1.25, sZ + 0.1, st);
    // giant Othello disc sculpture on the right
    discSculpture(g, env, cam, clamp(vh * 0.66, 1.2, RW / 2 - 0.9), D - 1.6, st);
    // gala guests
    if (m.crowd) {
      const pts = [];
      for (let i = 0; i < Math.min(m.crowd, Math.round(vh * 1.6)); i++) pts.push([(i % 2 ? 1 : -1) * rng.range(0.7, Math.min(vh * 0.9, RW / 2 - 0.5)), D - rng.range(1.0, 2.6)]);
      pts.sort((a, c) => c[1] - a[1]);
      for (const [X, Z] of pts) {
        const [px, py] = P(X, 0.95, Z);
        const pk = cam.k(Z);
        drawPatron(g, px, py, 0.85 * pk, '#060608', { turn: rng.range(-1, 1), hair: rng() < 0.4 ? '#1a1410' : null, long: rng() < 0.5, rim: '#9ab0ff', rimA: 0.5 });
        g.fillStyle = css('#060608');
        g.beginPath();
        g.moveTo(px - 0.17 * pk, py - 2);
        g.lineTo(px + 0.17 * pk, py - 2);
        g.lineTo(px + (rng() < 0.5 ? 0.25 : 0.12) * pk, P(0, 0, Z)[1]);
        g.lineTo(px - 0.2 * pk, P(0, 0, Z)[1]);
        g.fill();
        if (rng() < 0.6) { // champagne flute
          g.strokeStyle = css('#f0d890', 0.7);
          g.lineWidth = Math.max(1, 0.01 * pk);
          g.beginPath();
          g.moveTo(px + 0.22 * pk, py - 0.15 * pk);
          g.lineTo(px + 0.22 * pk, py - 0.32 * pk);
          g.stroke();
        }
      }
    }

    shellAO(g, cam, env, 1.0);

    // ---- lighting ----
    const holes = [w.glass];
    ambient(g, W, H, m.amb, holes);
    falloff(g, env, cam, 0.35, holes);
    // cove light along the ceiling edge of the glass and the side walls
    const cy = cam.sy(RH - 0.12, D);
    g.fillStyle = linear(g, 0, cy - 2 * s, 0, cy + 30 * s, [[0, m.red ? '#ff5a4a' : '#ffe0a0', 0.6 * m.gold], [1, '#ffe0a0', 0]]);
    g.fillRect(b.x0, cy - 2 * s, b.x1 - b.x0, 32 * s);
    for (const sd of [-1, 1]) {
      const X = (sd * RW) / 2;
      const q = [P(X, RH - 0.1, 0.8), P(X, RH - 0.1, D), P(X, RH - 0.7, D), P(X, RH - 0.7, 0.8)];
      poly(g, q);
      g.fillStyle = linear(g, 0, q[0][1], 0, q[3][1], [[0, m.red ? '#ff5a4a' : '#ffd890', 0.25 * m.gold], [1, '#ffd890', 0]]);
      g.fill();
    }
    // recessed downlights → pools on the floor
    for (const X of [-RW * 0.32, RW * 0.32, 0]) {
      for (const Z of [D - 1.5, D - 3.2]) {
        const [x, y] = P(X, RH, Z);
        const pk = cam.k(Z);
        glow(g, x, y + 2, 0.12 * pk, '#ffffff', 0.8, true);
        const fy = P(X, 0, Z)[1];
        glowEllipse(g, x, fy, 0.9 * pk, 0.18 * pk, '#fff0d0', 0.18 * m.gold);
      }
    }
    if (m.red) glowEllipse(g, W / 2, cam.floorY - 40 * s, W * 0.6, 180 * s, '#ff2a3a', 0.12);
    drawRingChandelier(g, env, cam, st);
    // city glow spilling into the room
    glowEllipse(g, W / 2, cam.floorY - 20 * s, W * 0.55, 160 * s, mix(m.sky[1], '#8090ff', 0.5), 0.12);
  },

  update(dt, env, st) {
    if (st.weather) updateWeather(st.weather, dt, env.t);
    const f = st.flash;
    if (!env.reduced && env.t > f.next) {
      f.t = env.t;
      f.next = env.t + (3 + st.rng() * 9) / Math.max(0.3, st.m.storm);
      f.x = st.rng();
      f.bolt = st.rng() < 0.6 ? boltPath(st.rng) : null;
      f.double = st.rng() < 0.4;
    }
  },

  draw(g, env, cam, st) {
    const { t, s } = env;
    const m = st.m;
    const w = st.win;
    const gl = w.glass;
    g.save();
    g.beginPath();
    panesPath(g, w);
    g.clip();
    // traffic
    const c = st.city;
    if (c) {
      for (const car of c.cars) {
        let u = (car.u + t * car.sp) % 1;
        if (car.dir < 0) u = 1 - u;
        // depth: u 0 = far (horizon) .. 1 = near
        const z = 1 / (0.04 + u * 0.96);
        const f = 1 / z;
        const x = c.vpx + (car.bx - c.vpx) * f;
        const y = c.hy + (c.by - c.hy) * f;
        if (y > gl.y + gl.h) continue;
        const r = Math.max(0.8, 3 * s * f);
        g.fillStyle = car.dir > 0 ? css('#fff4d8', 0.9) : css('#ff3a2a', 0.9);
        g.fillRect(x - r, y - r * 0.5, r * 2, r);
        if (r > 1.2) glow(g, x, y, r * 4, car.dir > 0 ? '#fff0c0' : '#ff3020', 0.35);
      }
      for (const bl of st.blink) {
        if ((t * 0.7 + bl.ph) % 1 < 0.1) glow(g, bl.x, bl.y, bl.r * 4, '#ff2a1a', 0.9, true);
      }
    }
    // lightning
    const fl = st.flash;
    const age = t - fl.t;
    if (age >= 0 && age < 0.6) {
      let a = Math.exp(-age * 9);
      if (fl.double && age > 0.15) a = Math.max(a, Math.exp(-(age - 0.15) * 9) * 0.8);
      const fx = gl.x + fl.x * gl.w, fy = gl.y + gl.h * 0.18;
      glowEllipse(g, fx, fy, gl.w * 0.35, gl.h * 0.25, '#c8d0ff', a * 0.6 * m.storm);
      if (fl.bolt && age < 0.3) {
        g.strokeStyle = css('#f0f4ff', a);
        g.lineWidth = Math.max(1, 1.5 * s);
        g.shadowColor = css('#a8b8ff', a);
        g.shadowBlur = 8 * s;
        g.beginPath();
        const bh = c ? c.hy - fy : gl.h * 0.4;
        fl.bolt.forEach(([bx, by], i) => {
          const px = fx + bx * bh * 0.4, py = fy + by * bh;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        });
        g.stroke();
        g.shadowBlur = 0;
      }
    }
    if (st.weather) drawWeather(g, st.weather, s, 0.55);
    g.restore();
    // flash lights the room a little
    if (age >= 0 && age < 0.5) {
      const a = Math.exp(-age * 9) * 0.12 * m.storm;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = css('#9aa8ff', a);
      g.fillRect(0, 0, env.W, cam.floorY + 40 * s);
      g.restore();
    }
    // sculpture sheen sweeping slowly
    const sc = st.sculpt;
    if (sc) {
      const a = Math.pow(Math.max(0, Math.sin(t * 0.5)), 12);
      if (a > 0.02) glow(g, sc.x + sc.r * 0.4 * Math.cos(t * 0.5), sc.y - sc.r * 0.3, sc.r * 0.5, '#ffffff', a * 0.6, true);
    }
  },
};

// ---------------------------------------------------------------------------

function boltPath(rng) {
  const pts = [[0, 0]];
  let x = 0, y = 0;
  while (y < 1) {
    y += rng.range(0.06, 0.14);
    x += rng.range(-0.25, 0.25);
    pts.push([x, Math.min(1, y)]);
  }
  return pts;
}

function drawCity(g, env, cam, st, rng) {
  const m = st.m;
  const { s } = env;
  const w = st.win;
  const gl = { x: w.gx, y: w.gy, w: w.gw, h: w.gh };
  g.save();
  g.beginPath();
  g.rect(gl.x, gl.y, gl.w, gl.h);
  g.clip();
  // the horizon is far below the eye: we are 300 m up
  const hy = gl.y + gl.h * 0.42;
  g.fillStyle = linear(g, 0, gl.y, 0, hy, [[0, m.sky[0]], [1, m.sky[1]]]);
  g.fillRect(gl.x, gl.y, gl.w, hy - gl.y);
  if (!m.dusk) drawStars(g, rng, gl.x, gl.y, gl.w, (hy - gl.y) * 0.6, Math.round(gl.w * 0.15), 0.6);
  // storm clouds on one side
  for (let i = 0; i < 7; i++) {
    const cx = gl.x + gl.w * (0.05 + rng() * 0.9), cy = gl.y + (hy - gl.y) * rng.range(0.1, 0.55);
    drawCloud(g, cx, cy, gl.w * rng.range(0.15, 0.3), (hy - gl.y) * rng.range(0.15, 0.3), rng, { light: lighten(m.cloud, 0.18), mid: m.cloud, shade: darken(m.cloud, 0.4), alpha: 0.85 });
  }
  if (m.dusk) glow(g, gl.x + gl.w * 0.25, hy - 4 * s, gl.h * 0.3, '#ffb070', 0.6);
  // ground plane: dark with a carpet of lights and a street grid
  g.fillStyle = linear(g, 0, hy, 0, gl.y + gl.h, [[0, mix(m.sky[1], '#000000', m.dusk ? 0.6 : 0.5)], [0.12, '#08070e'], [1, '#020206']]);
  g.fillRect(gl.x, hy, gl.w, gl.y + gl.h - hy);
  const vpx = cam.vx + (rng() - 0.5) * gl.w * 0.2;
  const by = gl.y + gl.h * 2.4; // virtual "near" row (off-screen) for the perspective
  // cross streets (horizontal bands)
  for (let i = 1; i < 40; i++) {
    const f = 1 / (1 + i * 0.9);
    const y = hy + (by - hy) * f;
    if (y > gl.y + gl.h) continue;
    g.fillStyle = css('#ffb860', 0.12 + 0.25 * f);
    g.fillRect(gl.x, y, gl.w, Math.max(0.6, 2 * s * f));
  }
  // avenues converging to the vanishing point
  const aves = [];
  for (let i = -9; i <= 9; i++) {
    const bx = vpx + i * gl.w * 0.35;
    aves.push(bx);
    g.strokeStyle = css('#ffc880', 0.25);
    g.lineWidth = Math.max(0.6, 1.2 * s);
    g.beginPath();
    g.moveTo(vpx, hy);
    g.lineTo(bx, by);
    g.stroke();
  }
  // lit windows / streetlights scattered in blocks
  for (let i = 0; i < 2400 * env.pm + 300; i++) {
    const f = Math.pow(rng(), 1.8);
    const y = hy + (by - hy) * f * 0.5;
    if (y > gl.y + gl.h) continue;
    const x = vpx + (rng() - 0.5) * gl.w * 6 * f + (rng() - 0.5) * gl.w * 0.15;
    const r = Math.max(0.5, 1.6 * s * f * 3);
    g.fillStyle = css(rng.pick(['#ffd890', '#fff0c8', '#a8c8ff', '#ffb060']), rng.range(0.3, 0.9) * Math.max(0.5, m.lit * 1.6));
    g.fillRect(x, y, r, r);
  }
  // towers on the horizon
  g.save();
  g.beginPath();
  g.rect(gl.x, gl.y, gl.w, hy + 1 - gl.y);
  g.clip();
  const sk = drawSkyline(g, rng, gl.x, hy - gl.h * 0.3, gl.w, gl.h * 0.32, {
    horizon: 0.98, lit: m.lit, layers: 2, far: m.dusk ? '#4a3a5a' : '#141a30', near: m.dusk ? '#2a1a2a' : '#080a14', haze: m.sky[1],
  });
  g.restore();
  for (const [x, y] of sk.tops.slice().sort((a, b) => a[1] - b[1]).slice(0, 5)) st.blink.push({ x, y: y - 2, r: 1.4 * s, ph: rng() });
  // a couple of nearer towers rising from below at the sides
  for (const sd of [-1, 1]) {
    const tx = gl.x + gl.w * (sd < 0 ? 0.04 : 0.84), tw = gl.w * 0.12;
    const top = hy - gl.h * 0.05;
    g.fillStyle = linear(g, tx, 0, tx + tw, 0, [[0, '#0a0c16'], [1, '#04050a']]);
    g.fillRect(tx, top, tw, gl.y + gl.h - top);
    for (let yy = top + 6 * s; yy < gl.y + gl.h; yy += 7 * s) {
      for (let xx = tx + 3 * s; xx < tx + tw - 4 * s; xx += 6 * s) {
        if (rng() < m.lit * 0.6) {
          g.fillStyle = css(rng.pick(['#ffd890', '#fff0c8', '#a8c8ff']), rng.range(0.3, 0.8));
          g.fillRect(xx, yy, 3 * s, 3.5 * s);
        }
      }
    }
    st.blink.push({ x: tx + tw / 2, y: top - 2, r: 1.8 * s, ph: rng() });
  }
  g.restore();
  // moving traffic along avenues (drawn per frame)
  const cars = [];
  const n = Math.round(70 * env.pm) + 16;
  for (let i = 0; i < n; i++) {
    const bx = rng.pick(aves.slice(5, 14)) + (rng() < 0.5 ? -1 : 1) * 3 * s;
    cars.push({ bx, by, u: rng(), sp: rng.range(0.01, 0.03), dir: rng() < 0.5 ? 1 : -1 });
  }
  st.city = { cars, vpx, hy, by };
  if (m.rain) glassDrops(g, w.glass, rng, 80, s);
}

function reflectWindow(g, env, cam, st) {
  const { dpr } = env;
  const w = st.win;
  const gl = w.glass;
  const fy = cam.floorY;
  const R = Math.min(gl.h, (env.H - fy));
  const src = g.canvas;
  const tmp = makeCanvas(Math.max(1, Math.round(env.W * dpr)), Math.max(1, Math.round(R * dpr)));
  const tg = tmp.getContext('2d');
  tg.translate(0, R * dpr);
  tg.scale(1, -1);
  tg.drawImage(src, 0, (fy - R) * dpr, env.W * dpr, R * dpr, 0, 0, env.W * dpr, R * dpr);
  g.save();
  const D = cam.D, RW = cam.RW;
  poly(g, [cam.proj(-RW / 2, 0, D), cam.proj(RW / 2, 0, D), cam.proj(RW / 2, 0, 0.3), cam.proj(-RW / 2, 0, 0.3)]);
  g.clip();
  g.globalAlpha = 0.28;
  g.globalCompositeOperation = 'screen';
  g.drawImage(tmp, 0, fy, env.W, R);
  g.restore();
}

function drawFloorInlay(g, env, cam) {
  const P = cam.proj, D = cam.D, RW = cam.RW;
  const { W } = env;
  // border band
  const Xi = RW / 2 - 0.5;
  for (const [x0, x1, z0, z1] of [[-Xi - 0.18, -Xi, 0.6, D - 0.4], [Xi, Xi + 0.18, 0.6, D - 0.4], [-Xi - 0.18, Xi + 0.18, D - 0.58, D - 0.4]]) {
    poly(g, [P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)]);
    g.fillStyle = css('#0e0e10', 0.9);
    g.fill();
  }
  // gold fillet
  g.strokeStyle = css('#d4af37', 0.6);
  g.lineWidth = Math.max(1, env.s * 1.2);
  poly(g, [P(-Xi + 0.08, 0, D - 0.66), P(Xi - 0.08, 0, D - 0.66), P(Xi - 0.08, 0, 0.6), P(-Xi + 0.08, 0, 0.6)]);
  g.stroke();
  // checkerboard medallion in the middle of the room
  const n = 8, cs = 0.32;
  const Zc = D - 2.6;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i + j) % 2) continue;
    const X = (i - n / 2) * cs, Z = Zc + (j - n / 2) * cs * 0.6;
    poly(g, [P(X, 0, Z + cs * 0.6), P(X + cs, 0, Z + cs * 0.6), P(X + cs, 0, Z), P(X, 0, Z)]);
    g.fillStyle = css('#0e0e10', 0.85);
    g.fill();
  }
  void W;
  void mapFloor;
  void TEX;
}

function arcLamp(g, cam, X, Z, st) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [bx, by] = P(X, 0, Z);
  const tx = bx + 0.9 * k, ty = by - 1.95 * k;
  g.strokeStyle = linear(g, bx, 0, tx, 0, [[0, '#8a6a20'], [0.5, '#f8e08a'], [1, '#a88430']]);
  g.lineWidth = Math.max(1.5, 0.03 * k);
  g.beginPath();
  g.moveTo(bx, by - 0.05 * k);
  g.quadraticCurveTo(bx - 0.1 * k, ty - 0.3 * k, tx, ty);
  g.stroke();
  g.fillStyle = css('#e8e4e0');
  g.beginPath();
  g.ellipse(bx, by - 0.04 * k, 0.16 * k, 0.04 * k, 0, 0, Math.PI * 2);
  g.fill();
  // dome shade
  g.fillStyle = linear(g, tx - 0.2 * k, 0, tx + 0.2 * k, 0, [[0, '#6a5018'], [0.5, '#f8e090'], [1, '#6a5018']]);
  g.beginPath();
  g.arc(tx, ty + 0.12 * k, 0.2 * k, Math.PI, 0);
  g.fill();
  st.arc = { x: tx, y: ty + 0.12 * k, r: 0.2 * k };
  glowEllipse(g, tx, P(0, 0, Z)[1], 0.8 * k, 0.15 * k, '#ffe0a0', 0.25);
  glow(g, tx, ty + 0.14 * k, 0.5 * k, '#ffe0a0', 0.5);
}

function discSculpture(g, env, cam, X, Z, st) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, yb] = P(X, 0, Z);
  // black plinth
  const pw = 0.5 * k, ph = 0.7 * k;
  g.fillStyle = linear(g, x - pw, 0, x + pw, 0, [[0, '#050506'], [0.4, '#2a2a30'], [1, '#050506']]);
  g.fillRect(x - pw / 2, yb - ph, pw, ph);
  g.fillStyle = css('#d4af37');
  g.fillRect(x - pw / 2, yb - ph, pw, Math.max(1, 0.015 * k));
  // a pair of huge Othello discs balanced on edge: a black one behind, a
  // white one in front showing its black underside at the rim
  const r = 0.5 * k;
  const cy = yb - ph - r * 0.98;
  const disc = (dx, dy, face, under, rot) => {
    g.save();
    g.translate(x + dx, cy + dy);
    g.rotate(rot);
    const th = r * 0.16;
    g.fillStyle = linear(g, -r, 0, r, 0, [[0, darken(under, 0.5)], [0.5, lighten(under, 0.15)], [1, darken(under, 0.6)]]);
    g.beginPath();
    g.ellipse(th, 0, r * 0.8, r, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(0, -r, th, r * 2);
    g.fillStyle = radial(g, -r * 0.3, -r * 0.4, 0, r * 1.2, [[0, lighten(face, 0.4)], [0.6, face], [1, darken(face, 0.45)]]);
    g.beginPath();
    g.ellipse(0, 0, r * 0.8, r, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#d4af37', 0.85);
    g.lineWidth = Math.max(1, 0.012 * k);
    g.beginPath();
    g.ellipse(0, 0, r * 0.7, r * 0.88, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  };
  disc(r * 0.45, -r * 0.12, '#1a1a1e', '#f0ece4', 0.12);
  disc(-r * 0.15, 0, '#f4f0ea', '#141416', -0.08);
  // smaller black disc leaning against the plinth
  const r2 = 0.22 * k;
  g.fillStyle = radial(g, x + pw * 0.9, yb - r2, 0, r2, [[0, '#2a2a30'], [1, '#050506']]);
  g.beginPath();
  g.ellipse(x + pw * 0.75, yb - r2, r2 * 0.4, r2, 0.15, 0, Math.PI * 2);
  g.fill();
  st.sculpt = { x, y: cy, r };
  void env;
}

function drawRingChandelier(g, env, cam, st) {
  const P = cam.proj;
  const Z = cam.D - 2.6;
  const k = cam.k(Z);
  const m = st.m;
  const [x, ceil] = P(0, cam.RH, Z);
  const y = P(0, cam.RH - 0.9, Z)[1];
  const R = 0.9 * k;
  g.strokeStyle = css('#d4af37', 0.6);
  g.lineWidth = Math.max(0.6, 0.006 * k);
  for (const dx of [-0.6, 0.6]) {
    g.beginPath();
    g.moveTo(x + dx * R, ceil);
    g.lineTo(x + dx * R, y);
    g.stroke();
  }
  for (const [rr, yy] of [[1, 0], [0.7, 0.18 * k]]) {
    g.strokeStyle = linear(g, x - R, 0, x + R, 0, [[0, '#8a6a20'], [0.5, '#fff0b0'], [1, '#8a6a20']]);
    g.lineWidth = Math.max(1.5, 0.035 * k);
    g.beginPath();
    g.ellipse(x, y + yy, R * rr, R * rr * 0.16, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = css('#fff8e0', 0.9);
    g.lineWidth = Math.max(1, 0.012 * k);
    g.beginPath();
    g.ellipse(x, y + yy + 0.02 * k, R * rr, R * rr * 0.16, 0, 0.1, Math.PI - 0.1);
    g.stroke();
    glowEllipse(g, x, y + yy + 0.03 * k, R * rr * 1.2, R * rr * 0.35, '#ffe0a0', 0.35 * m.gold);
  }
  glowEllipse(g, x, P(0, 0, Z)[1], R * 1.8, R * 0.35, '#ffe8c0', 0.12 * m.gold);
  void env;
}
