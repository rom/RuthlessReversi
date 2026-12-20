// Dim old pub: Victorian damask walls over dark panelling, a mirrored back
// bar crowded with backlit bottles, beer taps on a mahogany counter, glasses
// in a rack, a dartboard under its own lamp, a glowing jukebox, a leaded
// window and slow drifting smoke haze.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, poly, roundRect, clamp, makeRng,
  TEX, texFill, box, cachedCanvas, drawPatron, lightCone, hash1, makeHaze, drawHaze,
} from './kit.js';
import {
  paintShell, shellAO, ambient, falloff, crown, skirting, makeWeather, updateWeather, drawWeather, glassDrops,
} from './common.js';

const JUKE = ['#ff6040', '#ffb040', '#ff40a0', '#40c0ff', '#80ff60'];

const MOODS = [
  { amb: '#a08870', lamps: 0.8, day: 1, crowd: 1, haze: 0.4, rain: 0, juke: 0.6 },
  { amb: '#7a5a48', lamps: 1, day: 0, crowd: 3, haze: 0.6, rain: 0, juke: 0.8 },
  { amb: '#6a4c40', lamps: 1, day: 0, crowd: 6, haze: 0.9, rain: 0, juke: 1, tv: 1 },
  { amb: '#5a3e34', lamps: 0.7, day: 0, crowd: 1, haze: 0.7, rain: 0, juke: 1, candles: 1 },
  { amb: '#5a4444', lamps: 0.9, day: 0, crowd: 2, haze: 0.6, rain: 1, juke: 1 },
];

export default {
  id: 'bar',
  cam: () => ({ RH: 3.1, D: 6.2, EH: 1.25, RWfrac: 0.84, RWmin: 5, floorGap: 0.06, ceilFrac: 0.02 }),
  dof: 0.55,
  vignette: 0.75,
  table: {
    shape: 'rect', color: '#3a2012', color2: '#5a321c', tex: 'grain', tileM: 1.2, texAlpha: 0.5, boards: 3, rings: 7, gloss: 0.22,
    edge: '#c8905a', light: '#ffb060', lightA: 0.2, props: ['discbox', 'pint', 'whisky'],
  },

  setup(env, cam) {
    const { rng } = env;
    const m = MOODS[env.variant];
    const st = { m, tableTint: mix(m.amb, '#ffffff', 0.3) };
    const vh = cam.visHalf, RW = cam.RW;
    st.barX0 = -Math.min(vh * 0.62, RW / 2 - 1.6);
    st.barX1 = -st.barX0;
    st.dartX = -clamp(vh * 0.86, 1.2, RW / 2 - 0.45);
    st.jukeX = clamp(vh * 0.84, 1.2, RW / 2 - 0.55);
    st.haze = [];
    for (let i = 0; i < 6; i++) st.haze.push({ u: rng(), v: rng.range(0.15, 0.75), r: rng.range(0.25, 0.5), sp: rng.range(0.004, 0.012) * rng.sign(), ph: rng() * 6 });
    st.glints = [];
    st.bulbs = [];
    return st;
  },

  bake(g, env, cam, st) {
    const { W, H, s } = env;
    const m = st.m;
    const rng = makeRng(611 + env.variant);
    const P = cam.proj, D = cam.D, RW = cam.RW, RH = cam.RH;
    const k = cam.k(D);

    paintShell(g, cam, env, {
      back: { color: '#2e4a3a', color2: '#24382c', tex: 'plaster', tileM: 1.2, alpha: 0.3 },
      left: { color: '#264030', tex: 'plaster', tileM: 1.2, alpha: 0.3 },
      floor: { color: '#4a2c1a', tex: 'planks', tileM: 1.0, alpha: 0.8 },
      ceil: { color: '#2a1a12', tex: 'grain', tileM: 1.4, alpha: 0.5 },
    });
    // damask wallpaper over the upper back wall
    const dam = cachedCanvas('damask', 96, 128, (cg, w, h) => {
      cg.fillStyle = '#808080';
      cg.fillRect(0, 0, w, h);
      cg.fillStyle = '#a8a8a8';
      const motif = (cx, cy, sc) => {
        cg.save();
        cg.translate(cx, cy);
        cg.scale(sc, sc);
        for (const sd of [-1, 1]) {
          cg.save();
          cg.scale(sd, 1);
          cg.beginPath();
          cg.moveTo(0, -30);
          cg.bezierCurveTo(14, -24, 18, -8, 6, 0);
          cg.bezierCurveTo(18, 6, 16, 22, 0, 30);
          cg.bezierCurveTo(8, 18, 6, 6, 0, 4);
          cg.bezierCurveTo(6, -4, 8, -18, 0, -30);
          cg.fill();
          cg.beginPath();
          cg.ellipse(14, -14, 4, 7, 0.6, 0, Math.PI * 2);
          cg.ellipse(14, 14, 4, 7, -0.6, 0, Math.PI * 2);
          cg.fill();
          cg.restore();
        }
        cg.beginPath();
        cg.arc(0, 0, 3.5, 0, Math.PI * 2);
        cg.fill();
        cg.restore();
      };
      motif(48, 32, 0.9);
      motif(0, 96, 0.9);
      motif(96, 96, 0.9);
    });
    const b = cam.back;
    const panelTop = cam.sy(1.3, D);
    g.save();
    g.beginPath();
    g.rect(b.x0, b.y0, b.x1 - b.x0, panelTop - b.y0);
    g.clip();
    texFill(g, dam, { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: panelTop - b.y0, scale: (0.55 * k) / 96, alpha: 0.35, op: 'overlay', ox: cam.vx, oy: panelTop });
    g.restore();
    // dark wood panelling below the dado
    g.save();
    g.beginPath();
    g.rect(b.x0, panelTop, b.x1 - b.x0, b.y1 - panelTop);
    g.fillStyle = linear(g, 0, panelTop, 0, b.y1, [[0, '#3a2012'], [1, '#1e100a']]);
    g.fill();
    g.clip();
    texFill(g, TEX.grain(), { x: b.x0, y: panelTop, w: b.x1 - b.x0, h: b.y1 - panelTop, scale: 0.6 * s, alpha: 0.5 });
    for (let X = -RW / 2 + 0.1; X < RW / 2; X += 0.55) {
      const [px0, py0] = P(X + 0.05, 1.18, D);
      const [px1, py1] = P(X + 0.5, 0.15, D);
      g.strokeStyle = css('#000000', 0.5);
      g.lineWidth = Math.max(1, 0.02 * k);
      g.strokeRect(px0, py0, px1 - px0, py1 - py0);
      g.strokeStyle = css('#a87040', 0.25);
      g.strokeRect(px0 + 1.5, py0 + 1.5, px1 - px0, py1 - py0);
    }
    g.restore();
    g.fillStyle = linear(g, 0, panelTop - 0.06 * k, 0, panelTop + 0.03 * k, [[0, '#7a4a28'], [1, '#2a160a']]);
    g.fillRect(b.x0, panelTop - 0.06 * k, b.x1 - b.x0, 0.09 * k);
    for (const X of [-RW / 2, RW / 2]) {
      poly(g, [P(X, 1.3, 0.3), P(X, 1.3, D), P(X, 0, D), P(X, 0, 0.3)]);
      g.fillStyle = css('#1e100a');
      g.fill();
    }
    crown(g, cam, env, 0.18, '#5a3418');
    skirting(g, cam, env, 0.12, '#24140a');
    // ceiling beams across the room
    for (let Z = D - 0.4; Z > 1.5; Z -= 1.4) {
      const q = [P(-RW / 2, RH - 0.22, Z), P(RW / 2, RH - 0.22, Z), P(RW / 2, RH, Z), P(-RW / 2, RH, Z)];
      poly(g, q);
      g.fillStyle = css('#1a0e08');
      g.fill();
      const q2 = [P(-RW / 2, RH - 0.22, Z), P(RW / 2, RH - 0.22, Z), P(RW / 2, RH - 0.22, Z - 0.22), P(-RW / 2, RH - 0.22, Z - 0.22)];
      poly(g, q2);
      g.fillStyle = css('#2a180e');
      g.fill();
    }

    // leaded window on the left side wall
    if (cam.back.x0 > 40 * s) drawSideWindow(g, env, cam, st, rng);

    drawBackBar(g, env, cam, st, rng);
    drawDartboard(g, env, cam, st);
    drawJukebox(g, env, cam, st);

    // patrons on stools at the counter
    const nc = m.crowd;
    for (let i = 0; i < nc; i++) {
      const X = st.barX0 + 0.4 + ((i + 0.5) / nc) * (st.barX1 - st.barX0 - 0.8) + rng.range(-0.15, 0.15);
      const Zp = D - 1.9;
      const pk = cam.k(Zp);
      const [px, py] = P(X, 0.72, Zp);
      drawPatron(g, px, py, 0.82 * pk, '#120a08', { turn: rng.range(-1, 1), hair: rng() < 0.5 ? '#1a0e08' : null, long: rng() < 0.3, rim: '#ffb060', rimA: 0.35 });
      // stool
      g.fillStyle = css('#120a06');
      g.fillRect(px - 0.02 * pk, py, 0.04 * pk, P(0, 0, Zp)[1] - py);
      g.fillStyle = css('#3a140a');
      g.beginPath();
      g.ellipse(px, py + 0.02 * pk, 0.2 * pk, 0.05 * pk, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = css('#8a6a30', 0.6);
      g.lineWidth = Math.max(1, 0.012 * pk);
      g.beginPath();
      g.ellipse(px, py + 0.42 * pk, 0.14 * pk, 0.035 * pk, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // pub tables with stools in the mid ground, either side of the board
    st.tcandles = [];
    for (const sd of [-1, 1]) {
      const X = sd * clamp(cam.visHalf * 0.62, 1.6, cam.RW / 2 - 0.7);
      const Zt = cam.zAtRow(env.layout.tableTop);
      const Z = Math.min(D - 2.05, Math.max(Zt + 0.5, D - 3.2));
      pubTable(g, cam, X, Z, st, rng, m);
    }

    shellAO(g, cam, env, 1.3);

    // ---- lighting ----
    ambient(g, W, H, m.amb, st.win ? [st.win] : []);
    falloff(g, env, cam, 0.45, st.win ? [st.win] : []);
    // pendant lamps over the counter
    st.lamps = [];
    const nl = Math.max(2, Math.round((st.barX1 - st.barX0) / 1.3));
    for (let i = 0; i < nl; i++) {
      const X = st.barX0 + ((i + 0.5) / nl) * (st.barX1 - st.barX0);
      const Z = D - 1.75;
      const [lx, ly] = P(X, 2.15, Z);
      const lk = cam.k(Z);
      g.strokeStyle = css('#0a0604');
      g.lineWidth = Math.max(1, 0.01 * lk);
      g.beginPath();
      g.moveTo(lx, P(0, RH, Z)[1]);
      g.lineTo(lx, ly);
      g.stroke();
      // green glass shade
      const r = 0.2 * lk;
      g.fillStyle = linear(g, lx - r, 0, lx + r, 0, [[0, '#0a2a14'], [0.4, '#3a8a4a'], [0.6, '#2a6a3a'], [1, '#0a200e']]);
      g.beginPath();
      g.moveTo(lx - r * 0.25, ly);
      g.quadraticCurveTo(lx - r, ly + r * 0.15, lx - r, ly + r * 0.55);
      g.lineTo(lx + r, ly + r * 0.55);
      g.quadraticCurveTo(lx + r, ly + r * 0.15, lx + r * 0.25, ly);
      g.fill();
      g.fillStyle = css('#c8a050');
      g.fillRect(lx - r, ly + r * 0.52, r * 2, r * 0.06);
      lightCone(g, lx, ly + r * 0.55, 0, P(0, 1.1, Z)[1] - ly, 0.42, '#ffc070', 0.08 * m.lamps, r * 0.9);
      glowEllipse(g, lx, P(0, 1.12, Z)[1], r * 3, r * 0.6, '#ffc070', 0.45 * m.lamps);
      glow(g, lx, ly + r * 0.6, r * 1.5, '#fff0c0', 0.6 * m.lamps);
      st.lamps.push({ x: lx, y: ly + r * 0.6, r });
    }
    // back bar glow
    if (st.bb) {
      glowEllipse(g, st.bb.cx, st.bb.cy, st.bb.w * 0.6, st.bb.h * 0.7, '#ffb060', 0.25 * m.lamps);
    }
    if (st.dart) {
      lightCone(g, st.dart.x, st.dart.y - st.dart.r * 2.6, 0, st.dart.r * 4.5, 0.5, '#fff0d0', 0.1, st.dart.r * 0.2);
      glow(g, st.dart.x, st.dart.y, st.dart.r * 2.2, '#ffe8c0', 0.3);
    }
    for (const c of st.tcandles) glowEllipse(g, c.x, c.yt, c.r * 1.4, c.r * 0.5, '#ff9a40', 0.5);
    if (st.juke) glowEllipse(g, st.juke.x, st.juke.y, st.juke.w * 1.6, st.juke.h * 0.9, '#ff7a40', 0.25 * m.juke);
    if (m.tv && st.tv) glowEllipse(g, st.tv.x + st.tv.w / 2, st.tv.y + st.tv.h / 2, st.tv.w * 1.6, st.tv.h * 1.6, '#80b8ff', 0.18);
    glowEllipse(g, W / 2, cam.floorY - 100 * s, W * 0.5, 240 * s, '#ff9a40', 0.08);
  },

  update(dt, env, st) {
    if (st.weather) updateWeather(st.weather, dt, env.t);
  },

  drawBack(g, env, cam, st) {
    const { t, W } = env;
    const m = st.m;
    // smoke haze: two bands drifting in opposite directions
    if (!st.hazeC) st.hazeC = makeHaze('#d8c8b0', 7);
    const hy0 = cam.back.y0, hy1 = cam.floorY;
    drawHaze(g, st.hazeC, W, hy0, hy0 + (hy1 - hy0) * 0.6, t * 0.006, 0.25 * m.haze);
    drawHaze(g, st.hazeC, W, hy0 + (hy1 - hy0) * 0.35, hy1, 0.5 - t * 0.004, 0.25 * 0.8 * m.haze);
  },

  draw(g, env, cam, st) {
    const { t, s, W } = env;
    const m = st.m;
    // glints sweeping across the bottles
    for (const gl of st.glints) {
      const a = Math.pow(Math.max(0, Math.sin(t * 0.7 + gl.ph)), 30);
      if (a > 0.02) {
        glow(g, gl.x, gl.y, gl.r * 3, '#ffffff', a * 0.8, true);
      }
    }
    // jukebox lights cycling
    if (st.juke) {
      const j = st.juke;
      for (let i = 0; i < 3; i++) {
        const hue = (t * 40 + i * 120) % 360;
        g.strokeStyle = `hsla(${hue},100%,65%,${0.8 * m.juke})`;
        g.lineWidth = j.w * 0.05;
        g.beginPath();
        g.ellipse(j.x, j.archY, j.w * (0.42 - i * 0.07), j.h * (0.28 - i * 0.04), 0, Math.PI, 0);
        g.stroke();
      }
      // bubble tubes
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const p = (t * 0.25 + i / 6 + (sd > 0 ? 0.5 : 0)) % 1;
          g.fillStyle = css('#fff0d0', 0.8);
          g.beginPath();
          g.arc(j.x + sd * j.w * 0.4, j.y + j.h * 0.4 - p * j.h * 0.55, j.w * 0.015, 0, Math.PI * 2);
          g.fill();
        }
      }
      glowEllipse(g, j.x, j.archY, j.w * 0.7, j.h * 0.4, JUKE[Math.floor(t * 0.4) % JUKE.length], 0.15 * m.juke);
    }
    // TV over the bar (match night)
    if (m.tv && st.tv) {
      const tv = st.tv;
      g.save();
      g.beginPath();
      g.rect(tv.x, tv.y, tv.w, tv.h);
      g.clip();
      g.fillStyle = css('#2a8a3a');
      g.fillRect(tv.x, tv.y, tv.w, tv.h);
      g.strokeStyle = css('#ffffff', 0.7);
      g.lineWidth = 1;
      g.strokeRect(tv.x + tv.w * 0.1, tv.y + tv.h * 0.15, tv.w * 0.8, tv.h * 0.7);
      g.beginPath();
      g.moveTo(tv.x + tv.w / 2, tv.y + tv.h * 0.15);
      g.lineTo(tv.x + tv.w / 2, tv.y + tv.h * 0.85);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        g.fillStyle = css(i % 2 ? '#ff3030' : '#3060ff');
        g.fillRect(tv.x + tv.w * (0.2 + 0.6 * hash1(i * 3 + Math.floor(t * 0.5))) + Math.sin(t + i) * tv.w * 0.05, tv.y + tv.h * (0.25 + 0.5 * hash1(i * 7)), 2 * s, 3 * s);
      }
      g.fillStyle = css('#ffffff');
      g.fillRect(tv.x + tv.w * (0.5 + 0.3 * Math.sin(t * 0.9)), tv.y + tv.h * (0.5 + 0.25 * Math.sin(t * 1.3)), 1.5 * s, 1.5 * s);
      g.restore();
    }
    // rain on the leaded window
    if (st.weather && st.win) {
      g.save();
      g.beginPath();
      g.rect(st.win.x, st.win.y, st.win.w, st.win.h);
      g.clip();
      drawWeather(g, st.weather, s * 0.7, 0.7);
      g.restore();
    }
    for (const c of st.tcandles) {
      const fl = 0.85 + 0.15 * Math.sin(t * 11 + c.x) * Math.sin(t * 7.3);
      glow(g, c.x, c.y - c.h * 0.5, c.h * 2.2 * fl, '#ffb050', 0.55);
      g.fillStyle = css('#fff2c0', 0.95);
      g.beginPath();
      g.ellipse(c.x, c.y - c.h * 0.45, c.h * 0.16, c.h * 0.5 * fl, 0, 0, Math.PI * 2);
      g.fill();
    }
    // lamp flicker
    for (const l of st.lamps || []) glow(g, l.x, l.y, l.r * 1.2, '#fff4d0', 0.15 + 0.05 * Math.sin(t * 13 + l.x));
  },
};

// ---------------------------------------------------------------------------

function drawBackBar(g, env, cam, st, rng) {
  const P = cam.proj, D = cam.D;
  const s = env.s;
  const X0 = st.barX0, X1 = st.barX1;
  const k = cam.k(D - 0.1);
  // carved wooden frame around the mirrored back bar
  const [fx0, fy0] = P(X0 - 0.15, 2.85, D - 0.1);
  const [fx1, fy1] = P(X1 + 0.15, 0.9, D - 0.1);
  g.fillStyle = linear(g, 0, fy0, 0, fy1, [[0, '#5a3018'], [1, '#2a140a']]);
  g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  g.save();
  g.beginPath();
  g.rect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  g.clip();
  texFill(g, TEX.grain(), { x: fx0, y: fy0, w: fx1 - fx0, h: fy1 - fy0, scale: 0.6 * s, alpha: 0.4 });
  g.restore();
  // sign
  const sy1 = P(0, 2.5, D - 0.1)[1];
  g.fillStyle = css('#0e0806');
  g.fillRect(fx0 + 0.08 * k, fy0 + 0.06 * k, fx1 - fx0 - 0.16 * k, sy1 - fy0 - 0.1 * k);
  const fs = Math.min((sy1 - fy0) * 0.5, (fx1 - fx0) * 0.06);
  g.font = `700 ${fs}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = linear(g, 0, fy0, 0, sy1, [[0, '#fff0b0'], [0.5, '#d4a040'], [1, '#8a6020']]);
  g.fillText('THE  BLACK  HORSE', (fx0 + fx1) / 2, (fy0 + sy1) / 2);
  g.font = `italic ${fs * 0.38}px Georgia, serif`;
  g.fillText('· free house · est. 1887 ·', (fx0 + fx1) / 2, (fy0 + sy1) / 2 + fs * 0.62);
  // mirror panels with shelves of bottles
  const my0 = sy1 + 0.04 * k, my1 = fy1 - 0.05 * k;
  const ncols = Math.max(2, Math.round((X1 - X0) / 1.1));
  const colW = (fx1 - fx0 - 0.16 * k) / ncols;
  for (let c = 0; c < ncols; c++) {
    const mx = fx0 + 0.08 * k + c * colW;
    g.fillStyle = linear(g, 0, my0, 0, my1, [[0, '#4a3a30'], [0.5, '#6a5040'], [1, '#3a2a20']]);
    g.fillRect(mx + 0.03 * k, my0, colW - 0.06 * k, my1 - my0);
    g.fillStyle = linear(g, mx, my0, mx + colW, my1, [[0, '#ffffff', 0.1], [0.45, '#ffffff', 0.02], [0.5, '#ffffff', 0.1], [1, '#ffffff', 0.03]]);
    g.fillRect(mx + 0.03 * k, my0, colW - 0.06 * k, my1 - my0);
    // shelves
    for (const Y of [1.95, 1.5]) {
      const sy = P(0, Y, D - 0.1)[1];
      // warm strip light under the shelf above
      g.fillStyle = linear(g, 0, sy - 0.42 * k, 0, sy, [[0, '#ffb060', 0.35], [1, '#ffb060', 0.05]]);
      g.fillRect(mx + 0.03 * k, sy - 0.42 * k, colW - 0.06 * k, 0.42 * k);
      let x = mx + 0.06 * k;
      while (x < mx + colW - 0.1 * k) {
        const bw = rng.range(0.06, 0.09) * k;
        const bh = rng.range(0.24, 0.34) * k;
        const c2 = rng.pick(['#3a6a2a', '#8a3a12', '#c8861a', '#e8e0c8', '#2a1a10', '#5a2a4a', '#1a3a5a', '#c8c050', '#7a1a1a']);
        drawBottle(g, x + bw / 2, sy, bw, bh, c2, rng);
        if (rng() < 0.12) st.glints.push({ x: x + bw * 0.3, y: sy - bh * 0.55, r: bw * 0.25, ph: rng() * 30 });
        x += bw + rng.range(0.008, 0.02) * k;
      }
      g.fillStyle = linear(g, 0, sy, 0, sy + 0.035 * k, [[0, '#8a5a30'], [1, '#2a160a']]);
      g.fillRect(mx, sy, colW, 0.035 * k);
    }
    // pillar between columns
    g.fillStyle = linear(g, mx - 0.03 * k, 0, mx + 0.03 * k, 0, [[0, '#2a140a'], [0.5, '#7a4a28'], [1, '#2a140a']]);
    g.fillRect(mx - 0.02 * k, my0, 0.05 * k, my1 - my0);
  }
  st.bb = { cx: (fx0 + fx1) / 2, cy: (my0 + my1) / 2, w: fx1 - fx0, h: my1 - my0 };
  // TV high in the corner of the back bar
  const [tx, ty] = P(X1 - 0.95, 2.45, D - 0.3);
  const tk = cam.k(D - 0.3);
  if (X1 - X0 < 3.2) st.tv = null;
  else st.tv = { x: tx, y: ty, w: 0.8 * tk, h: 0.45 * tk };
  if (st.tv) g.fillStyle = css('#0a0a0c');
  if (st.tv) {
    g.fillRect(tx - 0.03 * tk, ty - 0.03 * tk, 0.86 * tk, 0.51 * tk);
    g.fillStyle = css('#141820');
    g.fillRect(tx, ty, 0.8 * tk, 0.45 * tk);
  }

  // the counter
  const Zf = D - 1.55, Zb = D - 0.85, Hc = 1.08;
  const face = box(g, cam, X0, X1, 0, Hc, Zf, Zb, '#3a1c0c', { sideDark: 0.4, topLight: 0.15 });
  g.save();
  poly(g, face);
  g.clip();
  const fk = cam.k(Zf);
  texFill(g, TEX.grain(), { x: face[0][0], y: face[0][1], w: face[1][0] - face[0][0], h: face[2][1] - face[0][1], scale: 0.7 * s, alpha: 0.5 });
  for (let X = X0 + 0.06; X < X1 - 0.4; X += 0.6) {
    const [a0, b0] = P(X + 0.06, Hc - 0.18, Zf);
    const [a1, b1] = P(X + 0.54, 0.2, Zf);
    g.fillStyle = linear(g, 0, b0, 0, b1, [[0, '#000000', 0.25], [1, '#000000', 0.05]]);
    roundRect(g, a0, b0, a1 - a0, b1 - b0, 0.02 * fk);
    g.fill();
    g.strokeStyle = css('#b07848', 0.3);
    g.lineWidth = Math.max(1, 0.008 * fk);
    g.stroke();
  }
  g.restore();
  // polished top + brass rail
  const ty0 = P(0, Hc, Zf - 0.06)[1];
  poly(g, [P(X0 - 0.06, Hc, Zb), P(X1 + 0.06, Hc, Zb), P(X1 + 0.06, Hc, Zf - 0.06), P(X0 - 0.06, Hc, Zf - 0.06)]);
  g.fillStyle = linear(g, 0, P(0, Hc, Zb)[1], 0, ty0, [[0, '#6a3a1c'], [1, '#8a5030']]);
  g.fill();
  g.fillStyle = linear(g, 0, ty0, 0, ty0 + 0.06 * fk, [[0, '#c8804a'], [1, '#3a1a0a']]);
  g.fillRect(P(X0 - 0.06, 0, Zf)[0], ty0, P(X1 + 0.06, 0, Zf)[0] - P(X0 - 0.06, 0, Zf)[0], 0.06 * fk);
  const ry = P(0, 0.2, Zf - 0.2)[1];
  g.fillStyle = linear(g, 0, ry - 0.022 * fk, 0, ry + 0.022 * fk, [[0, '#fff0a0'], [0.5, '#c8a040'], [1, '#5a4018']]);
  g.fillRect(P(X0, 0, Zf - 0.2)[0], ry - 0.022 * fk, P(X1, 0, Zf)[0] - P(X0, 0, Zf)[0], 0.044 * fk);
  // beer taps (handles) along the counter
  const nt = Math.max(3, Math.round((X1 - X0) / 0.35));
  for (let i = 0; i < nt; i++) {
    const X = X0 + 0.3 + (i / Math.max(1, nt - 1)) * (X1 - X0 - 0.6);
    const Z = (Zf + Zb) / 2;
    const kk = cam.k(Z);
    const [x, y] = P(X, Hc, Z);
    g.fillStyle = linear(g, x - 0.02 * kk, 0, x + 0.02 * kk, 0, [[0, '#8a8a90'], [0.5, '#f0f0f4'], [1, '#6a6a70']]);
    g.fillRect(x - 0.015 * kk, y - 0.2 * kk, 0.03 * kk, 0.2 * kk);
    const hc = rng.pick(['#e8e0c8', '#1a1a1a', '#8a2a1a', '#2a4a8a', '#c8a050']);
    g.fillStyle = linear(g, x - 0.03 * kk, 0, x + 0.03 * kk, 0, [[0, darken(hc, 0.4)], [0.4, lighten(hc, 0.2)], [1, darken(hc, 0.5)]]);
    roundRect(g, x - 0.025 * kk, y - 0.42 * kk, 0.05 * kk, 0.22 * kk, 0.02 * kk);
    g.fill();
    g.fillStyle = css(rng.pick(['#c83a2a', '#e8c040', '#2a6a3a', '#ffffff']));
    g.fillRect(x - 0.028 * kk, y - 0.36 * kk, 0.056 * kk, 0.05 * kk);
  }
  // glass rack hanging above the counter
  const gy = P(0, 2.55, Zf + 0.2)[1];
  const gk = cam.k(Zf + 0.2);
  g.fillStyle = css('#1a0e06');
  g.fillRect(P(X0, 0, Zf + 0.2)[0], gy - 0.04 * gk, P(X1, 0, Zf + 0.2)[0] - P(X0, 0, Zf + 0.2)[0], 0.06 * gk);
  for (let X = X0 + 0.1; X < X1 - 0.05; X += 0.14) {
    const x = P(X, 0, Zf + 0.2)[0];
    g.strokeStyle = css('#ffffff', 0.35);
    g.lineWidth = Math.max(0.6, 0.006 * gk);
    g.beginPath();
    g.moveTo(x - 0.035 * gk, gy + 0.02 * gk);
    g.lineTo(x - 0.03 * gk, gy + 0.14 * gk);
    g.lineTo(x - 0.004 * gk, gy + 0.17 * gk);
    g.lineTo(x - 0.004 * gk, gy + 0.24 * gk);
    g.moveTo(x + 0.035 * gk, gy + 0.02 * gk);
    g.lineTo(x + 0.03 * gk, gy + 0.14 * gk);
    g.lineTo(x + 0.004 * gk, gy + 0.17 * gk);
    g.lineTo(x + 0.004 * gk, gy + 0.24 * gk);
    g.stroke();
    g.beginPath();
    g.ellipse(x, gy + 0.24 * gk, 0.03 * gk, 0.006 * gk, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

function pubTable(g, cam, X, Z, st, rng, m) {
  const P = cam.proj;
  const k = cam.k(Z);
  const [x, yt] = P(X, 0.74, Z);
  const yb = P(X, 0, Z)[1];
  // stools behind and beside
  for (const dx of [-0.5, 0.5]) {
    const [sx, sy] = P(X + dx, 0.46, Z + 0.25);
    const sk = cam.k(Z + 0.25);
    g.fillStyle = css('#1a0e08');
    for (const lx of [-0.14, 0.14]) g.fillRect(sx + lx * sk - 0.015 * sk, sy, 0.03 * sk, P(0, 0, Z + 0.25)[1] - sy);
    g.fillStyle = linear(g, 0, sy - 0.04 * sk, 0, sy + 0.04 * sk, [[0, '#7a2a1a'], [1, '#3a120a']]);
    g.beginPath();
    g.ellipse(sx, sy, 0.19 * sk, 0.05 * sk, 0, 0, Math.PI * 2);
    g.fill();
  }
  // pedestal + cast foot
  g.fillStyle = linear(g, x - 0.04 * k, 0, x + 0.04 * k, 0, [[0, '#0a0604'], [0.5, '#3a2a1a'], [1, '#0a0604']]);
  g.fillRect(x - 0.035 * k, yt, 0.07 * k, yb - yt);
  g.fillStyle = css('#0a0604');
  g.beginPath();
  g.ellipse(x, yb, 0.28 * k, 0.05 * k, 0, 0, Math.PI * 2);
  g.fill();
  // round top
  g.fillStyle = css('#1e0e06');
  g.beginPath();
  g.ellipse(x, yt + 0.025 * k, 0.36 * k, 0.07 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = radial(g, x, yt - 0.02 * k, 0, 0.36 * k, [[0, '#7a4424'], [1, '#3a1c0c']]);
  g.beginPath();
  g.ellipse(x, yt, 0.36 * k, 0.065 * k, 0, 0, Math.PI * 2);
  g.fill();
  // a half-drunk pint and a beer mat
  const px = x + rng.range(-0.15, 0.15) * k;
  g.fillStyle = css('#e8e0d0', 0.8);
  g.beginPath();
  g.ellipse(px, yt, 0.06 * k, 0.015 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, px - 0.04 * k, 0, px + 0.04 * k, 0, [[0, '#6a3a08', 0.9], [0.4, '#d8901a', 0.9], [1, '#5a3008', 0.9]]);
  g.fillRect(px - 0.035 * k, yt - 0.1 * k, 0.07 * k, 0.1 * k);
  g.fillStyle = css('#f4ecd8', 0.9);
  g.fillRect(px - 0.035 * k, yt - 0.115 * k, 0.07 * k, 0.018 * k);
  g.strokeStyle = css('#ffffff', 0.35);
  g.lineWidth = 1;
  g.strokeRect(px - 0.04 * k, yt - 0.16 * k, 0.08 * k, 0.16 * k);
  if (m.candles || !m.day) {
    const cx = x - 0.12 * k * Math.sign(X);
    g.fillStyle = css('#8a1a1a', 0.85);
    g.fillRect(cx - 0.03 * k, yt - 0.07 * k, 0.06 * k, 0.07 * k);
    st.tcandles.push({ x: cx, y: yt - 0.07 * k, h: 0.05 * k, r: 0.36 * k, yt });
  }
}

function drawBottle(g, x, base, w, h, c, rng) {
  const neck = h * rng.range(0.3, 0.42);
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, darken(c, 0.55)], [0.3, lighten(c, 0.25)], [0.45, c], [1, darken(c, 0.6)]]);
  g.beginPath();
  g.moveTo(x - w / 2, base);
  g.lineTo(x - w / 2, base - h + neck + w * 0.4);
  g.quadraticCurveTo(x - w / 2, base - h + neck, x - w * 0.16, base - h + neck * 0.75);
  g.lineTo(x - w * 0.16, base - h);
  g.lineTo(x + w * 0.16, base - h);
  g.lineTo(x + w * 0.16, base - h + neck * 0.75);
  g.quadraticCurveTo(x + w / 2, base - h + neck, x + w / 2, base - h + neck + w * 0.4);
  g.lineTo(x + w / 2, base);
  g.closePath();
  g.globalAlpha = 0.92;
  g.fill();
  g.globalAlpha = 1;
  // label
  if (rng() < 0.8) {
    g.fillStyle = css(rng.pick(['#f0e8d4', '#1a1a1a', '#c8a050', '#e8d8b0']), 0.9);
    g.fillRect(x - w * 0.42, base - h * 0.48, w * 0.84, h * 0.22);
  }
  // highlight
  g.fillStyle = css('#ffffff', 0.45);
  g.fillRect(x - w * 0.3, base - h + neck + w * 0.4, Math.max(0.6, w * 0.08), h - neck - w * 0.6);
  // cap
  g.fillStyle = css(rng.pick(['#c8a050', '#1a1a1a', '#8a1a1a', '#e8e8e8']));
  g.fillRect(x - w * 0.18, base - h - w * 0.1, w * 0.36, w * 0.18);
}

function drawDartboard(g, env, cam, st) {
  const P = cam.proj, D = cam.D;
  const k = cam.k(D);
  const [x, y] = P(st.dartX, 1.73, D);
  const r = 0.23 * k;
  // cabinet doors open
  g.fillStyle = css('#2a1408');
  g.fillRect(x - r * 2.4, y - r * 1.35, r * 4.8, r * 2.7);
  g.fillStyle = css('#141010');
  g.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
  // chalk scoreboards on the doors
  for (const sd of [-1, 1]) {
    g.fillStyle = css('#1a201c');
    g.fillRect(x + sd * r * 1.85 - r * 0.45, y - r * 1.1, r * 0.9, r * 2.2);
    g.strokeStyle = css('#e8e8e0', 0.6);
    g.lineWidth = Math.max(0.5, r * 0.02);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(x + sd * r * 1.85 - r * 0.3, y - r * 0.8 + i * r * 0.35);
      g.lineTo(x + sd * r * 1.85 + r * (0.1 + (i % 3) * 0.1), y - r * 0.8 + i * r * 0.35);
      g.stroke();
    }
  }
  // board
  g.fillStyle = css('#141414');
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 20; i++) {
    const a0 = ((i - 0.5) / 20) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 0.5) / 20) * Math.PI * 2 - Math.PI / 2;
    for (const [r0, r1, cA, cB] of [[0.1, 0.55, '#1a1a1a', '#e8dcc0'], [0.55, 0.62, '#c82a2a', '#2a8a3a'], [0.62, 0.92, '#1a1a1a', '#e8dcc0'], [0.92, 1.0, '#c82a2a', '#2a8a3a']]) {
      g.fillStyle = css(i % 2 ? cA : cB);
      g.beginPath();
      g.arc(x, y, r * r1 * 0.85, a0, a1);
      g.arc(x, y, r * r0 * 0.85, a1, a0, true);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = css('#2a8a3a');
  g.beginPath();
  g.arc(x, y, r * 0.09, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#c82a2a');
  g.beginPath();
  g.arc(x, y, r * 0.04, 0, Math.PI * 2);
  g.fill();
  // three darts
  for (const [dx, dy, a] of [[0.1, -0.2, -0.3], [-0.25, 0.05, -0.2], [0.3, 0.3, -0.45]]) {
    const px = x + dx * r, py = y + dy * r;
    g.strokeStyle = css('#c8c8d0');
    g.lineWidth = Math.max(1, r * 0.03);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * r * 0.35, py + Math.sin(a) * r * 0.35 + r * 0.05);
    g.stroke();
    g.fillStyle = css('#e8243a');
    g.beginPath();
    g.moveTo(px + Math.cos(a) * r * 0.3, py + Math.sin(a) * r * 0.3);
    g.lineTo(px + Math.cos(a) * r * 0.45, py + Math.sin(a) * r * 0.45 - r * 0.07);
    g.lineTo(px + Math.cos(a) * r * 0.45, py + Math.sin(a) * r * 0.45 + r * 0.07);
    g.fill();
  }
  // brass lamp above
  g.fillStyle = css('#6a5020');
  g.fillRect(x - r * 0.04, y - r * 2.4, r * 0.08, r * 0.8);
  g.fillStyle = linear(g, x - r * 0.4, 0, x + r * 0.4, 0, [[0, '#5a4018'], [0.5, '#e8c060'], [1, '#5a4018']]);
  g.beginPath();
  g.moveTo(x - r * 0.15, y - r * 1.75);
  g.lineTo(x + r * 0.15, y - r * 1.75);
  g.lineTo(x + r * 0.4, y - r * 1.5);
  g.lineTo(x - r * 0.4, y - r * 1.5);
  g.fill();
  st.dart = { x, y, r };
}

function drawJukebox(g, env, cam, st) {
  const P = cam.proj;
  const Z = cam.D - 0.55;
  const k = cam.k(Z);
  const [x, yb] = P(st.jukeX, 0, Z);
  const w = 0.85 * k, h = 1.55 * k;
  const top = yb - h;
  // body with rounded top arch
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, '#3a1a0a'], [0.3, '#8a4a1e'], [0.7, '#6a3416'], [1, '#2a1006']]);
  g.beginPath();
  g.moveTo(x - w / 2, yb);
  g.lineTo(x - w / 2, top + w / 2);
  g.arc(x, top + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w / 2, yb);
  g.closePath();
  g.fill();
  // glowing translucent panels
  g.fillStyle = linear(g, 0, top, 0, yb, [[0, '#ffd070'], [0.4, '#ff8a30'], [1, '#c83a1a']]);
  g.beginPath();
  g.moveTo(x - w * 0.36, yb - h * 0.45);
  g.lineTo(x - w * 0.36, top + w * 0.5);
  g.arc(x, top + w * 0.5, w * 0.36, Math.PI, 0);
  g.lineTo(x + w * 0.36, yb - h * 0.45);
  g.closePath();
  g.fill();
  // record window
  g.fillStyle = css('#1a0e08');
  g.fillRect(x - w * 0.26, top + w * 0.45, w * 0.52, h * 0.22);
  g.fillStyle = css('#141414');
  g.beginPath();
  g.ellipse(x, top + w * 0.45 + h * 0.15, w * 0.18, w * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#e8c060');
  g.beginPath();
  g.ellipse(x, top + w * 0.45 + h * 0.15, w * 0.04, w * 0.012, 0, 0, Math.PI * 2);
  g.fill();
  // selector buttons + chrome grille
  g.fillStyle = css('#f0e8d8');
  for (let i = 0; i < 10; i++) g.fillRect(x - w * 0.3 + i * w * 0.062, yb - h * 0.42, w * 0.045, h * 0.03);
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, '#6a6a70'], [0.5, '#f0f0f4'], [1, '#5a5a60']]);
  g.fillRect(x - w * 0.36, yb - h * 0.34, w * 0.72, h * 0.26);
  g.fillStyle = css('#2a2a30');
  for (let i = 0; i < 9; i++) g.fillRect(x - w * 0.34 + i * w * 0.08, yb - h * 0.32, w * 0.03, h * 0.22);
  st.juke = { x, y: top + h * 0.45, w, h, archY: top + w * 0.5 };
  void env;
}

function drawSideWindow(g, env, cam, st, rng) {
  const P = cam.proj;
  const Xw = -cam.RW / 2;
  const z0 = 2.4, z1 = 3.8, y0 = 1.4, y1 = 2.6;
  const q = [P(Xw, y1, z0), P(Xw, y1, z1), P(Xw, y0, z1), P(Xw, y0, z0)];
  const m = st.m;
  poly(g, q);
  g.fillStyle = linear(g, q[0][0], 0, q[1][0], 0, m.day ? [[0, '#e8d8a0'], [1, '#c8b880']] : [[0, '#1a2440'], [1, '#2a3450']]);
  g.fill();
  g.save();
  poly(g, q);
  g.clip();
  // leaded diamond panes with coloured glass
  const cols = ['#c8a040', '#a83a2a', '#3a6a8a', '#4a8a4a', '#e8d8a0'];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
    const zz = z0 + ((i + (j % 2) * 0.5) / 6) * (z1 - z0), yy = y0 + (j / 6) * (y1 - y0);
    const pts = [P(Xw, yy + 0.1, zz), P(Xw, yy, zz + 0.12), P(Xw, yy - 0.1, zz), P(Xw, yy, zz - 0.12)];
    poly(g, pts);
    g.fillStyle = css(rng.pick(cols), m.day ? 0.45 : 0.25);
    g.fill();
    g.strokeStyle = css('#141010', 0.8);
    g.lineWidth = 1.2;
    g.stroke();
  }
  g.restore();
  poly(g, q);
  g.strokeStyle = css('#1a0e08');
  g.lineWidth = 4 * env.s;
  g.stroke();
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  st.win = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  if (m.rain) {
    st.weather = makeWeather('rain', st.win, 50, 3);
    glassDrops(g, st.win, rng, 30, env.s);
  }
  if (m.day) glowEllipse(g, st.win.x + st.win.w / 2, st.win.y + st.win.h / 2, st.win.w * 1.5, st.win.h, '#ffe0a0', 0.25);
}

