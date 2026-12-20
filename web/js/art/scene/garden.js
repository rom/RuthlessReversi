// English cottage garden: stone patio, lawn, box hedges, a tiered fountain,
// a Victorian greenhouse, an old brick wall with climbing roses and a rose
// arch over the gate, flower borders, trees and a church spire beyond.
// Animated: fountain water, butterflies, birds, swaying lavender, dappled
// sunlight, string lights and fireflies at night.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng, makeLayer, tintLayer,
  TEX, texFill, mapFloor, drawFoliage, drawBlossom, drawCloud, drawStars, drawSpike, shadowBlob, lightShaft,
} from './kit.js';

const MOODS = [
  // morning
  { sky: ['#7fb2e0', '#f6e6d2'], sun: [0.78, 0.12], sunC: '#fff2cc', amb: '#eef0ec', light: '#fff2d0', mist: 0.45, clouds: 0.7, butter: 5, birds: 3, dapple: 0.5 },
  // noon
  { sky: ['#3f86d6', '#c4e2f8'], sun: [0.55, -0.05], sunC: '#ffffff', amb: '#ffffff', light: '#fffbea', mist: 0, clouds: 1, butter: 6, birds: 2, dapple: 0.7 },
  // golden hour
  { sky: ['#5a7ab8', '#ffc690'], sun: [0.16, 0.32], sunC: '#ffcf70', amb: '#ffdcb8', light: '#ffb860', mist: 0.25, clouds: 0.6, butter: 3, birds: 4, dapple: 0.55, rays: 1 },
  // dusk with lanterns
  { sky: ['#1f2450', '#e48a6a'], sun: null, amb: '#9a86b0', light: '#ffb070', mist: 0.3, clouds: 0.4, butter: 0, birds: 2, lanterns: 1, dapple: 0 },
  // night with fireflies
  { sky: ['#03061a', '#1a2c50'], sun: null, moon: [0.8, 0.12], amb: '#3c4c78', light: '#8aa4e0', mist: 0.35, clouds: 0.25, butter: 0, birds: 0, lanterns: 0.7, fireflies: 1, dapple: 0, stars: 1 },
];

const ROSES = ['#e8507a', '#f49ab4', '#fff0f0', '#c8304a', '#f8c8d0'];

export default {
  id: 'garden',
  cam: (env) => ({ D: 10, RH: 2.3, EH: 1.2, RW: 60, floorGap: 0.045, ceilY: env.layout.tableTop * 0.4 }),
  dof: 0.6,
  vignette: 0.5,
  table: {
    shape: 'rect', color: '#9a6a3c', color2: '#b88a58', slats: true, edge: '#e8c090', light: '#fff0c8', lightA: 0.15,
    props: ['discbox', 'teacup', 'vase'],
  },

  setup(env, cam) {
    const { W, H, rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.1) };
    const vh = cam.visHalf;
    st.vh = vh;
    st.fountainX = -clamp(vh * 0.62, 1.1, 9);
    st.ghX0 = clamp(vh * 0.42, 0.7, 6);
    st.ghX1 = st.ghX0 + clamp(vh * 0.55, 2.6, 4.5);
    // fountain screen geometry
    const fz = 7.6;
    const [fx, fy] = cam.proj(st.fountainX, 0, fz);
    const fk = cam.k(fz);
    st.fountain = { x: fx, y: fy, k: fk, top: cam.proj(0, 1.55, fz)[1], bowl: cam.proj(0, 1.05, fz)[1], basin: cam.proj(0, 0.45, fz)[1] };
    st.drops = [];
    for (let i = 0; i < 40; i++) st.drops.push({ a: rng() * Math.PI * 2, life: rng(), sp: rng.range(0.7, 1.2), tier: rng() < 0.55 ? 0 : 1 });
    st.ripples = [];
    for (let i = 0; i < 5; i++) st.ripples.push({ a: rng() * 6.28, r: rng.range(0.3, 0.8), life: rng() });
    // butterflies around the borders
    st.butter = [];
    for (let i = 0; i < Math.round(m.butter * Math.min(1.4, env.pm + 0.2)); i++) {
      st.butter.push({
        x: rng.range(0.05, 0.95) * W, y: rng.range(0.45, 0.9) * cam.floorY, tx: 0, ty: 0, ph: rng() * 6, c: rng.pick(['#f4d040', '#f4f0e8', '#ff9a40', '#7ab8ff', '#e870c0']), s: rng.range(0.8, 1.2), t: 0,
      });
    }
    for (const b of st.butter) { b.tx = b.x; b.ty = b.y; }
    st.birds = [];
    for (let i = 0; i < m.birds; i++) st.birds.push({ x: rng() * W, y: rng.range(0.05, 0.6) * cam.ceilY + H * 0.03, v: rng.range(40, 80) * env.s * rng.sign(), ph: rng() * 6, sz: rng.range(8, 14) * env.s });
    st.flies = [];
    if (m.fireflies) for (let i = 0; i < Math.round(36 * env.pm); i++) st.flies.push({ x: rng() * W, y: rng.range(cam.ceilY, H), ph: rng() * 6, sp: rng.range(0.4, 1) });
    st.dapples = [];
    for (let i = 0; i < 16; i++) st.dapples.push({ u: rng(), v: rng(), r: rng.range(0.5, 1.3), ph: rng() * 6 });
    // foreground lavender pots at the screen sides
    st.lav = [];
    for (const sd of [-1, 1]) {
      const z = 3.4;
      const X = sd * cam.visHalf * (z / cam.D) * 0.92;
      const [x, y] = cam.proj(X, 0, z);
      const k = cam.k(z);
      const stems = [];
      for (let i = 0; i < 46; i++) stems.push({ a: rng.range(-0.75, 0.75), L: rng.range(0.4, 0.62), ph: rng() * 6 });
      st.lav.push({ x, y, k, stems, sd });
    }
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(777 + env.variant);
    const P = cam.proj, D = cam.D;
    const wallTop = cam.back.y0, floorY = cam.floorY;

    // ---- sky ----
    g.fillStyle = linear(g, 0, 0, 0, floorY, [[0, m.sky[0]], [0.75, m.sky[1]], [1, lighten(m.sky[1], 0.1)]]);
    g.fillRect(0, 0, W, H);
    if (m.stars) drawStars(g, rng, 0, 0, W, wallTop, Math.round(W * wallTop / 700), 0.9);
    if (m.sun) {
      const sx = W * m.sun[0], sy = wallTop * (0.2 + m.sun[1]);
      glow(g, sx, sy, Math.max(W, H) * 0.5, m.sunC, 0.45);
      glow(g, sx, sy, 60 * s, '#ffffff', 0.9, true);
    }
    if (m.moon) {
      const mx = W * m.moon[0], my = wallTop * 0.35;
      glow(g, mx, my, 220 * s, '#8aa8e0', 0.35);
      g.fillStyle = radial(g, mx - 6 * s, my - 6 * s, 0, 28 * s, [[0, '#fffef4'], [1, '#d8dcc8']]);
      g.beginPath();
      g.arc(mx, my, 24 * s, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css('#b8bca8', 0.4);
      for (const [dx, dy, r] of [[-7, -4, 5], [6, 5, 4], [2, -9, 3]]) {
        g.beginPath();
        g.arc(mx + dx * s, my + dy * s, r * s, 0, Math.PI * 2);
        g.fill();
      }
    }
    // clouds
    const cn = Math.round(6 * m.clouds) + 1;
    for (let i = 0; i < cn; i++) {
      const cw = rng.range(180, 420) * s;
      const night = !m.sun;
      drawCloud(g, rng() * W, wallTop * rng.range(0.25, 0.85), cw, cw * rng.range(0.22, 0.32), rng, {
        light: night ? mix(m.sky[1], '#ffffff', 0.2) : mix('#ffffff', m.sunC ?? '#ffffff', 0.3),
        mid: night ? mix(m.sky[0], m.sky[1], 0.6) : mix('#e8eef8', m.sky[1], 0.4),
        shade: night ? m.sky[0] : mix('#a8b8d0', m.sky[1], 0.5),
        alpha: night ? 0.5 : 0.92,
      });
    }

    // ---- everything else on its own layer so it can be tinted for the time of day ----
    const L = makeLayer(W, H, env.dpr);
    const f = L.g;

    // trees and a church spire beyond the wall
    const treeBase = P(0, 0, 25)[1];
    const tk = cam.k(25);
    const spX = P(st.vh * 0.18 + 2.5, 0, 60)[0];
    const sk = cam.k(60);
    f.fillStyle = css('#8a8a90');
    f.beginPath();
    f.moveTo(spX - 1.2 * sk, P(0, 0, 60)[1]);
    f.lineTo(spX - 1.2 * sk, P(0, 14, 60)[1]);
    f.lineTo(spX, P(0, 26, 60)[1]);
    f.lineTo(spX + 1.2 * sk, P(0, 14, 60)[1]);
    f.lineTo(spX + 1.2 * sk, P(0, 0, 60)[1]);
    f.fill();
    f.fillStyle = css('#6a6a70');
    f.fillRect(spX - 1.8 * sk, P(0, 14, 60)[1], 3.6 * sk, 0.6 * sk);
    const treeCols = { dark: '#1f3a22', mid: '#3a6a34', light: '#7aa84a' };
    const nt = Math.max(4, Math.round(st.vh * 0.9));
    for (let i = 0; i < nt; i++) {
      const X = ((i + 0.5) / nt - 0.5) * st.vh * 2 * 2.6 + rng.range(-3, 3);
      const x = P(X, 0, 25)[0];
      const big = i % 2 === 0;
      const rx = rng.range(2.6, 4.2) * tk * (big ? 1.15 : 0.8), ry = rng.range(2.6, 3.6) * tk * (big ? 1.15 : 0.8);
      const cy = treeBase - rng.range(4, 6) * tk * (big ? 1.2 : 0.85);
      f.fillStyle = css('#3a2a1e');
      f.fillRect(x - 0.25 * tk, cy, 0.5 * tk, treeBase - cy);
      drawFoliage(f, x, cy, rx, ry, rng, i % 3 === 0 ? { dark: '#1a3020', mid: '#2e5a3a', light: '#5a8a52' } : treeCols, { leaf: Math.max(2, rx * 0.09), max: 900, lightX: m.sun && m.sun[0] > 0.5 ? 1 : -1 });
    }
    // misty depth between trees and wall
    if (m.mist) {
      f.fillStyle = linear(f, 0, wallTop - 120 * s, 0, wallTop + 20 * s, [[0, m.sky[1], 0], [1, m.sky[1], m.mist * 0.7]]);
      f.fillRect(0, wallTop - 120 * s, W, 140 * s);
    }

    // brick wall with coping
    const wq = { x: 0, y: wallTop, w: W, h: floorY - wallTop };
    f.save();
    f.beginPath();
    f.rect(wq.x, wq.y, wq.w, wq.h);
    f.fillStyle = linear(f, 0, wallTop, 0, floorY, [[0, '#a8583c'], [1, '#7a3a26']]);
    f.fill();
    const k = cam.k(D);
    texFill(f, TEX.brick(), { x: 0, y: wallTop, w: W, h: floorY - wallTop, scale: (0.9 * k) / 256, alpha: 0.75, ox: cam.vx, oy: floorY });
    // lichen / weathering
    for (let i = 0; i < 40; i++) {
      const x = rng() * W, y = wallTop + rng() * (floorY - wallTop);
      f.fillStyle = css(rng.pick(['#8a9a5a', '#5a4a3a', '#c8b898']), 0.12);
      f.beginPath();
      f.ellipse(x, y, rng.range(10, 40) * s, rng.range(6, 20) * s, 0, 0, Math.PI * 2);
      f.fill();
    }
    f.restore();
    f.fillStyle = linear(f, 0, wallTop - 0.12 * k, 0, wallTop + 0.05 * k, [[0, '#d8ccb4'], [0.6, '#b8a88c'], [1, '#6a5a48']]);
    f.fillRect(0, wallTop - 0.1 * k, W, 0.15 * k);
    f.fillStyle = linear(f, 0, wallTop + 0.05 * k, 0, wallTop + 0.25 * k, [[0, '#000000', 0.35], [1, '#000000', 0]]);
    f.fillRect(0, wallTop + 0.05 * k, W, 0.2 * k);

    // gate with a rose arch at the centre
    const gx = cam.vx;
    const gw = 1.3 * k, gh = 1.9 * k;
    f.fillStyle = css('#2a1a10');
    f.fillRect(gx - gw / 2 - 0.08 * k, floorY - gh - 0.05 * k, gw + 0.16 * k, gh + 0.05 * k);
    for (let i = 0; i < 7; i++) {
      const bx = gx - gw / 2 + (i * gw) / 7;
      f.fillStyle = linear(f, bx, 0, bx + gw / 7, 0, [[0, '#5a7a6a'], [0.5, '#7a9a88'], [1, '#4a6a5a']]);
      f.fillRect(bx + 1, floorY - gh + (i % 2) * 0.02 * k, gw / 7 - 2, gh);
    }
    f.fillStyle = css('#3a5a4a');
    f.fillRect(gx - gw / 2, floorY - gh * 0.8, gw, 0.08 * k);
    f.fillRect(gx - gw / 2, floorY - gh * 0.25, gw, 0.08 * k);
    // arch hoop
    const ar = gw * 0.85;
    const archY = floorY - gh - 0.1 * k;
    f.strokeStyle = css('#2a2a2a');
    f.lineWidth = 0.05 * k;
    f.beginPath();
    f.moveTo(gx - ar, floorY);
    f.lineTo(gx - ar, archY);
    f.arc(gx, archY, ar, Math.PI, 0);
    f.lineTo(gx + ar, floorY);
    f.stroke();
    // roses along the arch
    for (let i = 0; i < 70; i++) {
      const t = rng();
      let x, y;
      if (t < 0.6) { const a = Math.PI + (t / 0.6) * Math.PI; x = gx + Math.cos(a) * ar; y = archY + Math.sin(a) * ar; }
      else { const sd = t < 0.8 ? -1 : 1; x = gx + sd * ar; y = archY + rng() * (floorY - archY); }
      x += rng.range(-0.15, 0.15) * k;
      y += rng.range(-0.12, 0.12) * k;
      f.fillStyle = css(rng.pick(['#2e5a2a', '#3e6e34', '#24461f']));
      f.beginPath();
      f.ellipse(x, y, 0.09 * k, 0.05 * k, rng() * 3, 0, Math.PI * 2);
      f.fill();
      if (rng() < 0.55) drawBlossom(f, x + rng.range(-0.05, 0.05) * k, y, rng.range(0.04, 0.07) * k, rng.pick(ROSES), rng, 5);
    }
    // climbing roses on the wall
    for (let c = 0; c < 6; c++) {
      const X = (c - 2.5) * st.vh * 0.42;
      if (Math.abs(X) < 1.5) continue;
      const cx = P(X, 0, D)[0];
      const ww = rng.range(1.2, 2) * k;
      for (let i = 0; i < 90; i++) {
        const x = cx + rng.range(-ww, ww) * (0.4 + 0.6 * rng());
        const y = wallTop + rng.range(-0.25, 1.3) * k;
        f.fillStyle = css(rng.pick(['#2e5a2a', '#3e6e34', '#24461f', '#4a7a3a']));
        f.beginPath();
        f.ellipse(x, y, 0.08 * k, 0.045 * k, rng() * 3, 0, Math.PI * 2);
        f.fill();
        if (rng() < 0.4) drawBlossom(f, x, y, rng.range(0.035, 0.06) * k, rng.pick(ROSES), rng, 5);
      }
    }

    // greenhouse (right)
    drawGreenhouse(f, env, cam, st, rng);

    // flower border along the wall
    const bz = D - 0.35;
    const bk = cam.k(bz);
    const by = P(0, 0, bz)[1];
    for (let x = -20; x < W + 20; x += rng.range(0.25, 0.45) * bk) {
      if (Math.abs(x - gx) < gw * 0.75) continue;
      const kind = rng();
      if (kind < 0.35) drawFoliage(f, x, by - 0.2 * bk, 0.32 * bk, 0.24 * bk, rng, { dark: '#1e3a1c', mid: '#3a6a30', light: '#6a9a48' }, { leaf: 0.05 * bk, max: 120, flowers: { colors: rng() < 0.5 ? ['#f4f0e8', '#f8e070'] : ['#b888e0', '#f4a0c8'], density: 0.3, size: 0.9 } });
      else if (kind < 0.7) drawSpike(f, x, by, rng.range(0.8, 1.4) * bk, rng.pick(['#4a6ad8', '#6a4ac8', '#8a9af0', '#3a5ac0']), rng, rng.range(-0.1, 0.1) * bk);
      else if (kind < 0.85) drawSpike(f, x, by, rng.range(0.9, 1.5) * bk, rng.pick(['#e870a8', '#f4b0d0', '#f8f0f4', '#c850a0']), rng, rng.range(-0.1, 0.1) * bk, 'fox');
      else drawFoliage(f, x, by - 0.3 * bk, 0.25 * bk, 0.3 * bk, rng, { dark: '#24401e', mid: '#3a6a30', light: '#6a9a48' }, { leaf: 0.05 * bk, max: 100, flowers: { colors: ROSES, density: 0.3, size: 1.2 } });
    }

    // lawn
    const lawnZ0 = 7.0;
    const lawnY = P(0, 0, lawnZ0)[1];
    f.save();
    f.beginPath();
    f.rect(0, by, W, lawnY - by);
    f.fillStyle = linear(f, 0, by, 0, lawnY, [[0, '#4a7a34'], [1, '#6a9a44']]);
    f.fill();
    f.clip();
    mapFloor(f, cam, TEX.grass(), { y0: by, y1: lawnY + 1, Y: 0, tileM: 1.2, alpha: 0.7, W });
    // mowing stripes
    for (let i = 0; i < 6; i++) {
      const z0 = lawnZ0 + i * 0.5, z1 = z0 + 0.25;
      f.fillStyle = css('#ffffff', 0.05);
      f.fillRect(0, P(0, 0, z1)[1], W, P(0, 0, z0)[1] - P(0, 0, z1)[1]);
    }
    f.restore();
    f.fillStyle = linear(f, 0, by, 0, by + 12 * s, [[0, '#000000', 0.35], [1, '#000000', 0]]);
    f.fillRect(0, by, W, 12 * s);

    // fountain
    drawFountain(f, env, cam, st);

    // box hedge along the lawn edge, with a gap in the middle
    const hz0 = lawnZ0, hk = cam.k(hz0);
    const hy = P(0, 0, hz0)[1];
    for (const sd of [-1, 1]) {
      const xa = sd < 0 ? -40 : cam.vx + 0.9 * hk, xb = sd < 0 ? cam.vx - 0.9 * hk : W + 40;
      f.fillStyle = linear(f, 0, hy - 0.55 * hk, 0, hy, [[0, '#4a7a3a'], [0.4, '#2e5a28'], [1, '#14280f']]);
      roundRect(f, xa, hy - 0.55 * hk, xb - xa, 0.6 * hk, 0.12 * hk);
      f.fill();
      f.save();
      roundRect(f, xa, hy - 0.55 * hk, xb - xa, 0.6 * hk, 0.12 * hk);
      f.clip();
      for (let i = 0; i < (xb - xa) * 0.6 * hk / 12; i++) {
        const x = xa + rng() * (xb - xa), y = hy - rng() * 0.55 * hk;
        f.fillStyle = css(rng.pick(['#5a8a42', '#2a4a22', '#3a6a2e', '#6a9a4a']), 0.7);
        f.beginPath();
        f.ellipse(x, y, 0.035 * hk, 0.02 * hk, rng() * 3, 0, Math.PI * 2);
        f.fill();
      }
      f.restore();
      // topiary ball in a pot at the gap
      const px = sd < 0 ? xb - 0.25 * hk : xa + 0.25 * hk;
      f.fillStyle = linear(f, px - 0.25 * hk, 0, px + 0.25 * hk, 0, [[0, '#8a4a2a'], [0.4, '#d8885a'], [1, '#6a3a1e']]);
      f.beginPath();
      f.moveTo(px - 0.24 * hk, hy - 0.45 * hk);
      f.lineTo(px + 0.24 * hk, hy - 0.45 * hk);
      f.lineTo(px + 0.18 * hk, hy);
      f.lineTo(px - 0.18 * hk, hy);
      f.fill();
      drawFoliage(f, px, hy - 0.8 * hk, 0.36 * hk, 0.34 * hk, rng, { dark: '#1e3a18', mid: '#3a6a2e', light: '#7aa850' }, { leaf: 0.04 * hk, max: 500 });
    }

    // stone patio
    const py0 = hy;
    f.save();
    f.beginPath();
    f.rect(0, py0, W, H - py0);
    f.fillStyle = linear(f, 0, py0, 0, H, [[0, '#a89a84'], [1, '#c8b8a0']]);
    f.fill();
    f.clip();
    mapFloor(f, cam, TEX.stone(), { y0: py0, y1: H + 2, Y: 0, tileM: 2.4, alpha: 0.85, W, xoff: 0.3 });
    // moss in the joints
    f.globalCompositeOperation = 'multiply';
    f.fillStyle = css('#c8d8a8', 0.35);
    f.fillRect(0, py0, W, H - py0);
    f.restore();
    f.fillStyle = linear(f, 0, py0, 0, py0 + 16 * s, [[0, '#000000', 0.4], [1, '#000000', 0]]);
    f.fillRect(0, py0, W, 16 * s);

    // tint for the time of day, then composite over the sky
    tintLayer(L, m.amb);
    g.drawImage(L.canvas, 0, 0, W, H);

    // ---- light ----
    if (m.sun) {
      const sx = W * m.sun[0];
      glowEllipse(g, sx, wallTop, W * 0.6, (floorY - wallTop) * 1.5, m.light, 0.22);
      if (m.rays) {
        for (let i = 0; i < 5; i++) {
          const x0 = sx + (i - 2) * 60 * s;
          lightShaft(g, [[x0, wallTop * 0.5], [x0 + 30 * s, wallTop * 0.5], [x0 + 400 * s + i * 90 * s, H], [x0 + 260 * s + i * 60 * s, H]], m.light, 0.08, 0);
        }
      }
    }
    if (m.mist) {
      g.fillStyle = linear(g, 0, by - 60 * s, 0, hy, [[0, m.sky[1], 0], [0.6, m.sky[1], m.mist * 0.35], [1, m.sky[1], 0]]);
      g.fillRect(0, by - 60 * s, W, hy - by + 60 * s);
    }
    // greenhouse glow at night
    if (st.gh && !m.sun) {
      glowEllipse(g, st.gh.cx, st.gh.cy, st.gh.w * 0.7, st.gh.h * 0.7, '#ffc878', 0.45);
    }
    // string lights over the patio (dusk / night)
    st.bulbs = [];
    if (m.lanterns) {
      const y0 = Math.max(10 * s, wallTop * 0.25);
      const segs = [[-0.05, y0 + 30 * s, 0.35, y0], [0.35, y0, 0.65, y0 + 10 * s], [0.65, y0 + 10 * s, 1.05, y0 + 40 * s]];
      for (const [a, ya, b, yb] of segs) {
        const xa = W * a, xb = W * b;
        g.strokeStyle = css('#141210', 0.9);
        g.lineWidth = Math.max(1, 1.2 * s);
        g.beginPath();
        const sag = 50 * s;
        for (let i = 0; i <= 30; i++) {
          const t = i / 30;
          const x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + sag * 4 * t * (1 - t);
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
        for (let i = 1; i < 9; i++) {
          const t = i / 9;
          const x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + sag * 4 * t * (1 - t) + 5 * s;
          st.bulbs.push({ x, y, ph: rng() * 6 });
          g.fillStyle = css('#fff0c0');
          g.beginPath();
          g.ellipse(x, y, 3 * s, 4.5 * s, 0, 0, Math.PI * 2);
          g.fill();
          glow(g, x, y, 40 * s, '#ffb050', 0.35 * m.lanterns);
        }
      }
      glowEllipse(g, W / 2, H * 0.55, W * 0.6, H * 0.4, '#ff9a50', 0.12 * m.lanterns);
    }
  },

  update(dt, env, st) {
    const { W, s } = env;
    for (const d of st.drops) { d.life += dt * d.sp * 0.9; if (d.life > 1) { d.life -= 1; d.a = Math.random() * 6.28; } }
    for (const r of st.ripples) { r.life += dt * 0.45; if (r.life > 1) { r.life = 0; r.a = Math.random() * 6.28; r.r = 0.3 + Math.random() * 0.5; } }
    for (const b of st.butter) {
      b.t -= dt;
      if (b.t <= 0) { b.t = 1 + Math.random() * 2.5; b.tx = clamp(b.x + (Math.random() - 0.5) * 300 * s, 0, W); b.ty = clamp(b.y + (Math.random() - 0.5) * 160 * s, env.H * 0.15, env.H * 0.75); }
      b.x += (b.tx - b.x) * dt * 0.8;
      b.y += (b.ty - b.y) * dt * 0.8 + Math.sin(env.t * 3 + b.ph) * 12 * s * dt;
    }
    for (const b of st.birds) {
      b.x += b.v * dt;
      if (b.x > W + 60 * s) b.x = -60 * s;
      if (b.x < -60 * s) b.x = W + 60 * s;
    }
  },

  draw(g, env, cam, st) {
    const { t, s, W, H } = env;
    const m = st.m;
    // dappled sunlight drifting on the patio
    if (m.dapple) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const top = cam.proj(0, 0, 6.8)[1];
      for (const d of st.dapples) {
        const x = (d.u + Math.sin(t * 0.15 + d.ph) * 0.02) * W;
        const y = top + d.v * (H - top);
        const r = d.r * 40 * s * (0.6 + (y - top) / (H - top));
        const a = 0.05 * m.dapple * (0.6 + 0.4 * Math.sin(t * 0.7 + d.ph * 2));
        glowEllipse(g, x, y, r, r * 0.4, m.light, a);
      }
      g.restore();
    }
    drawFountainWater(g, env, st);
    // birds
    for (const b of st.birds) {
      const f = Math.sin(t * 9 + b.ph);
      g.strokeStyle = css('#2a2a34', 0.8);
      g.lineWidth = Math.max(1, b.sz * 0.12);
      g.beginPath();
      g.moveTo(b.x - b.sz, b.y - f * b.sz * 0.4);
      g.quadraticCurveTo(b.x - b.sz * 0.4, b.y - b.sz * 0.3, b.x, b.y);
      g.quadraticCurveTo(b.x + b.sz * 0.4, b.y - b.sz * 0.3, b.x + b.sz, b.y - f * b.sz * 0.4);
      g.stroke();
    }
    // butterflies
    for (const b of st.butter) {
      const flap = Math.abs(Math.sin(t * 14 + b.ph));
      const w = 7 * s * b.s;
      g.fillStyle = css(b.c);
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.ellipse(b.x + sd * w * 0.5 * flap, b.y - w * 0.2, w * 0.55 * flap + 0.5, w * 0.6, sd * 0.4, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(b.x + sd * w * 0.35 * flap, b.y + w * 0.35, w * 0.35 * flap + 0.4, w * 0.4, sd * 0.2, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = css('#1a1410');
      g.fillRect(b.x - 0.6 * s, b.y - w * 0.4, 1.2 * s, w * 0.9);
    }
    // lavender pots in the foreground (swaying)
    for (const p of st.lav) drawLavender(g, p, t, m);
    // fireflies
    if (st.flies.length) {
      for (const fl of st.flies) {
        const x = fl.x + Math.sin(t * 0.3 * fl.sp + fl.ph) * 40 * s;
        const y = fl.y + Math.sin(t * 0.5 * fl.sp + fl.ph * 2) * 25 * s;
        const a = Math.max(0, Math.sin(t * 1.4 * fl.sp + fl.ph * 5));
        glow(g, x, y, 14 * s, '#c8ff70', a * 0.6);
        g.fillStyle = css('#f0ffc0', a);
        g.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
    }
    // twinkling bulbs
    if (st.bulbs) for (const b of st.bulbs) glow(g, b.x, b.y, 10 * s, '#fff0c0', 0.25 + 0.15 * Math.sin(t * 2 + b.ph));
  },
};

function drawGreenhouse(f, env, cam, st, rng) {
  const P = cam.proj;
  const Z0 = 8.2, Z1 = 9.6;
  const X0 = st.ghX0, X1 = st.ghX1;
  const Hw = 2.0, Hr = 2.9;
  const frame = '#f4f2ec';
  const m = st.m;
  const night = !m.sun;
  // front face (gable) at Z0 and the side visible towards the centre
  const fr = [P(X0, 0, Z0), P(X1, 0, Z0), P(X1, Hw, Z0), P((X0 + X1) / 2, Hr, Z0), P(X0, Hw, Z0)];
  const side = [P(X0, 0, Z0), P(X0, Hw, Z0), P(X0, Hw, Z1), P(X0, 0, Z1)];
  const roof = [P(X0, Hw, Z0), P((X0 + X1) / 2, Hr, Z0), P((X0 + X1) / 2, Hr, Z1), P(X0, Hw, Z1)];
  const glassC = night ? '#ffcf80' : mix(m.sky[1], '#b8d8c8', 0.5);
  for (const q of [side, roof]) {
    poly(f, q);
    f.fillStyle = css(glassC, night ? 0.55 : 0.5);
    f.fill();
  }
  poly(f, fr);
  f.fillStyle = css(glassC, night ? 0.6 : 0.55);
  f.fill();
  // plants inside (seen through the glass)
  f.save();
  poly(f, fr);
  f.clip();
  const k = cam.k(Z0);
  for (let i = 0; i < 26; i++) {
    const X = X0 + rng() * (X1 - X0);
    const [x, y] = P(X, 0.9, Z0 + 0.6);
    drawFoliage(f, x, y - rng.range(0, 0.5) * k, rng.range(0.15, 0.35) * k, rng.range(0.15, 0.4) * k, rng, { dark: '#1e3a18', mid: '#3e6e2e', light: '#7aaa4a' }, { leaf: 0.04 * k, max: 80, flowers: rng() < 0.3 ? { colors: ['#e84a4a', '#f8d040', '#f4f0e8'], density: 0.2 } : undefined });
  }
  // potting bench
  const [bx0, by0] = P(X0 + 0.2, 0.85, Z0 + 0.5);
  const [bx1] = P(X1 - 0.2, 0.85, Z0 + 0.5);
  f.fillStyle = css('#6a4a2a');
  f.fillRect(bx0, by0, bx1 - bx0, 0.06 * k);
  f.restore();
  // glass reflections
  f.save();
  poly(f, fr);
  f.clip();
  f.globalCompositeOperation = 'screen';
  const [ax, ay] = fr[4];
  for (let i = 0; i < 3; i++) {
    f.fillStyle = css('#ffffff', 0.12);
    f.beginPath();
    f.moveTo(ax + (i * 0.6 + 0.2) * k, ay - 0.6 * k);
    f.lineTo(ax + (i * 0.6 + 0.5) * k, ay - 0.6 * k);
    f.lineTo(ax + (i * 0.6 - 0.4) * k, fr[0][1]);
    f.lineTo(ax + (i * 0.6 - 0.7) * k, fr[0][1]);
    f.fill();
  }
  f.restore();
  // white glazing bars
  f.strokeStyle = css(frame);
  f.lineWidth = Math.max(1, 0.04 * k);
  poly(f, fr);
  f.stroke();
  poly(f, side);
  f.stroke();
  poly(f, roof);
  f.stroke();
  const nb = 6;
  f.beginPath();
  for (let i = 1; i < nb; i++) {
    const X = X0 + ((X1 - X0) * i) / nb;
    const ytop = X < (X0 + X1) / 2 ? Hw + (Hr - Hw) * ((X - X0) / ((X1 - X0) / 2)) : Hw + (Hr - Hw) * ((X1 - X) / ((X1 - X0) / 2));
    const a = P(X, 0, Z0), b = P(X, ytop, Z0);
    f.moveTo(a[0], a[1]);
    f.lineTo(b[0], b[1]);
  }
  for (const Y of [0.8, 1.4]) {
    const a = P(X0, Y, Z0), b = P(X1, Y, Z0);
    f.moveTo(a[0], a[1]);
    f.lineTo(b[0], b[1]);
  }
  for (let i = 1; i < 4; i++) {
    const Z = Z0 + ((Z1 - Z0) * i) / 4;
    const a = P(X0, 0, Z), b = P(X0, Hw, Z), c = P((X0 + X1) / 2, Hr, Z);
    f.moveTo(a[0], a[1]);
    f.lineTo(b[0], b[1]);
    f.lineTo(c[0], c[1]);
  }
  f.stroke();
  // brick base wall
  const base = [P(X0, 0, Z0), P(X1, 0, Z0), P(X1, 0.45, Z0), P(X0, 0.45, Z0)];
  poly(f, base);
  f.fillStyle = css('#9a4a30');
  f.fill();
  f.save();
  f.clip();
  texFill(f, TEX.brick(), { x: base[3][0], y: base[3][1], w: base[1][0] - base[0][0], h: base[0][1] - base[3][1], scale: (0.8 * k) / 256, alpha: 0.7 });
  f.restore();
  // finial
  const fin = P((X0 + X1) / 2, Hr, Z0);
  f.fillStyle = css(frame);
  f.beginPath();
  f.arc(fin[0], fin[1] - 0.06 * k, 0.05 * k, 0, Math.PI * 2);
  f.fill();
  const cx = (fr[0][0] + fr[1][0]) / 2;
  st.gh = { cx, cy: (fr[0][1] + fr[3][1]) / 2, w: fr[1][0] - fr[0][0], h: fr[0][1] - fr[3][1] };
  void env;
}

function drawFountain(f, env, cam, st) {
  const { x, y, k, bowl, basin } = st.fountain;
  const stone = '#c8bca4', dark = '#7a6e5a';
  // lower basin
  const br = 1.0 * k, bh = y - basin;
  f.fillStyle = linear(f, x - br, 0, x + br, 0, [[0, dark], [0.35, lighten(stone, 0.15)], [0.7, stone], [1, darken(dark, 0.2)]]);
  f.beginPath();
  f.ellipse(x, y, br, br * 0.12, 0, 0, Math.PI);
  f.lineTo(x - br, basin);
  f.ellipse(x, basin, br, br * 0.12, 0, Math.PI, 0, true);
  f.closePath();
  f.fill();
  // water surface
  f.fillStyle = linear(f, 0, basin - br * 0.12, 0, basin + br * 0.12, [[0, '#6a8aa0'], [1, '#2a4a5a']]);
  f.beginPath();
  f.ellipse(x, basin, br * 0.93, br * 0.1, 0, 0, Math.PI * 2);
  f.fill();
  f.strokeStyle = css(lighten(stone, 0.3));
  f.lineWidth = Math.max(1, 0.05 * k);
  f.beginPath();
  f.ellipse(x, basin, br, br * 0.12, 0, 0, Math.PI * 2);
  f.stroke();
  // pedestal
  const pw = 0.14 * k;
  f.fillStyle = linear(f, x - pw, 0, x + pw, 0, [[0, dark], [0.4, lighten(stone, 0.2)], [1, dark]]);
  f.beginPath();
  f.moveTo(x - pw * 1.4, basin);
  f.quadraticCurveTo(x - pw * 0.6, (basin + bowl) / 2, x - pw * 0.8, bowl);
  f.lineTo(x + pw * 0.8, bowl);
  f.quadraticCurveTo(x + pw * 0.6, (basin + bowl) / 2, x + pw * 1.4, basin);
  f.fill();
  // upper bowl
  const ur = 0.48 * k;
  f.fillStyle = linear(f, x - ur, 0, x + ur, 0, [[0, dark], [0.35, lighten(stone, 0.2)], [1, darken(dark, 0.1)]]);
  f.beginPath();
  f.moveTo(x - ur, bowl - 0.05 * k);
  f.quadraticCurveTo(x - ur * 0.6, bowl + 0.18 * k, x, bowl + 0.2 * k);
  f.quadraticCurveTo(x + ur * 0.6, bowl + 0.18 * k, x + ur, bowl - 0.05 * k);
  f.fill();
  f.fillStyle = css('#5a7a90');
  f.beginPath();
  f.ellipse(x, bowl - 0.05 * k, ur * 0.94, ur * 0.08, 0, 0, Math.PI * 2);
  f.fill();
  // finial spout
  f.fillStyle = linear(f, x - 0.06 * k, 0, x + 0.06 * k, 0, [[0, dark], [0.5, lighten(stone, 0.2)], [1, dark]]);
  f.fillRect(x - 0.04 * k, st.fountain.top + 0.05 * k, 0.08 * k, bowl - st.fountain.top - 0.05 * k);
  f.beginPath();
  f.arc(x, st.fountain.top + 0.05 * k, 0.07 * k, 0, Math.PI * 2);
  f.fill();
  void env; void cam;
}

function drawFountainWater(g, env, st) {
  const { x, y, k, bowl, basin, top } = st.fountain;
  const t = env.t;
  void y;
  g.save();
  // jets: falling curtain from the upper bowl rim and the top spout
  const ur = 0.48 * k;
  // translucent water curtain falling from the bowl rim
  const by0 = bowl - 0.04 * k;
  for (const sd of [-1, 1]) {
    const sh = Math.sin(t * 5 + sd) * 0.008 * k;
    g.fillStyle = linear(g, 0, by0, 0, basin, [[0, '#ffffff', 0.32], [0.5, '#d8ecff', 0.14], [1, '#ffffff', 0.3]]);
    g.beginPath();
    g.moveTo(x + sd * ur * 0.97, by0);
    g.quadraticCurveTo(x + sd * (ur + 0.1 * k) + sh, by0 + 0.08 * k, x + sd * (ur + 0.14 * k), basin);
    g.lineTo(x + sd * (ur + 0.05 * k), basin);
    g.quadraticCurveTo(x + sd * (ur + 0.02 * k) + sh, by0 + 0.1 * k, x + sd * ur * 0.85, by0 + 0.03 * k);
    g.closePath();
    g.fill();
  }
  g.fillStyle = linear(g, 0, by0, 0, basin, [[0, '#ffffff', 0.12], [1, '#ffffff', 0.05]]);
  g.fillRect(x - ur * 0.85, by0 + 0.03 * k, ur * 1.7, basin - by0 - 0.03 * k);
  // the top jet: a soft plume
  g.strokeStyle = css('#f4faff', 0.45);
  g.lineWidth = Math.max(1, 0.018 * k);
  g.beginPath();
  for (const sd of [-1, 1]) {
    const h = (0.24 + 0.015 * Math.sin(t * 7 + sd)) * k;
    g.moveTo(x, top + 0.02 * k);
    g.quadraticCurveTo(x + sd * 0.12 * k, top - h, x + sd * 0.3 * k, bowl - 0.05 * k);
  }
  g.stroke();
  glow(g, x, top - 0.12 * k, 0.12 * k, '#ffffff', 0.25);
  // droplets
  for (const d of st.drops) {
    const L = d.life;
    const r0 = d.tier ? ur : 0.05 * k;
    const y0 = d.tier ? bowl : top;
    const dx = Math.cos(d.a) * (r0 + L * 0.25 * k);
    const dy = y0 - (d.tier ? 0 : 0.2 * k * Math.sin(L * Math.PI)) + L * L * ((d.tier ? basin : bowl) - y0);
    g.fillStyle = css('#ffffff', 0.6 * (1 - L));
    g.fillRect(x + dx, dy, Math.max(1, 0.012 * k), Math.max(1, 0.02 * k));
  }
  // ripples
  for (const r of st.ripples) {
    const rr = r.life * 0.35 * k;
    g.strokeStyle = css('#e8f4ff', 0.35 * (1 - r.life));
    g.lineWidth = Math.max(0.6, 0.008 * k);
    g.beginPath();
    g.ellipse(x + Math.cos(r.a) * r.r * 0.8 * k, basin + Math.sin(r.a) * r.r * 0.06 * k, rr, rr * 0.12, 0, 0, Math.PI * 2);
    g.stroke();
  }
  glowEllipse(g, x, basin, 0.9 * k, 0.08 * k, '#ffffff', 0.12 + 0.05 * Math.sin(t * 3));
  g.restore();
}

function drawLavender(g, p, t, m) {
  const { x, y, k } = p;
  const potH = 0.45 * k, potW = 0.55 * k;
  // pot
  g.fillStyle = linear(g, x - potW / 2, 0, x + potW / 2, 0, [[0, '#7a3a1e'], [0.35, '#d8885a'], [0.7, '#b86a40'], [1, '#5a2a14']]);
  g.beginPath();
  g.moveTo(x - potW / 2, y - potH);
  g.lineTo(x + potW / 2, y - potH);
  g.lineTo(x + potW * 0.38, y);
  g.lineTo(x - potW * 0.38, y);
  g.fill();
  g.fillStyle = css('#e09a6a');
  g.fillRect(x - potW * 0.55, y - potH - 0.05 * k, potW * 1.1, 0.08 * k);
  // foliage mound
  g.fillStyle = css(mix('#6a8a6a', m.amb, 0.3));
  g.beginPath();
  g.ellipse(x, y - potH - 0.02 * k, potW * 0.55, 0.12 * k, 0, Math.PI, 0);
  g.fill();
  // swaying stems with flower heads
  const wind = Math.sin(t * 0.9) * 0.06 + Math.sin(t * 2.1) * 0.02;
  const amb = m.amb;
  g.lineCap = 'round';
  for (const st of p.stems) {
    const a = st.a + wind + Math.sin(t * 1.7 + st.ph) * 0.03;
    const L = st.L * k;
    const bx = x + st.a * potW * 0.3, by = y - potH;
    const ex = bx + Math.sin(a) * L, ey = by - Math.cos(a) * L;
    g.strokeStyle = css(mul2('#7a9a6a', amb));
    g.lineWidth = Math.max(0.6, 0.006 * k);
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + Math.sin(a) * L * 0.3, by - L * 0.5, ex, ey);
    g.stroke();
    g.strokeStyle = css(mul2('#8a6ad0', amb));
    g.lineWidth = Math.max(1.2, 0.022 * k);
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(ex - Math.sin(a) * 0.12 * k, ey + Math.cos(a) * 0.12 * k);
    g.stroke();
  }
}
function mul2(a, b) {
  const x = a.match(/\w\w/g).map((h) => parseInt(h, 16));
  const y = b.match(/\w\w/g).map((h) => parseInt(h, 16));
  return [x[0] * y[0] / 255, x[1] * y[1] / 255, x[2] * y[2] / 255];
}

export { shadowBlob };
