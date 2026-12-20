// The 2D board: a top-down Canvas 2D renderer with a wooden frame, felt,
// glossy disc sprites and animated placement and flips.
//
// The canvas covers the whole viewport (transparent outside the board), so
// particles may fly over the frame. The static board is pre-rendered to an
// offscreen canvas whenever the size, theme or game geometry changes.

import { paintDiscFace, rgba, shade } from './skins.js';

const TAU = Math.PI * 2;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class Board2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rect = { x: 0, y: 0, w: 100, h: 100 };
    this.theme = null;
    this.skin = null;
    this.showCoords = true;
    this.g = null;
    this.size = 8;
    this.discs = []; // per cell: { color, from, t0, dur, dir:[dx,dy], drop }
    this.markers = { legal: [], hint: -1, preview: [], last: -1, cursor: -1, hover: -1, toMove: 1 };
    this.particles = [];
    this.sprites = new Map();
    this.base = null;
    this.dirty = true;
    this.running = false;
    this.time = 0;
    this.speed = 1;
    this.reducedMotion = false;
    this.onFlip = null; // (n) => void : sound hook
    this._frame = this._frame.bind(this);
  }

  // ---- configuration --------------------------------------------------------

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const scale = Math.min(dpr, 3840 / Math.max(1, w));
    this.dpr = scale;
    this.canvas.width = Math.round(w * scale);
    this.canvas.height = Math.round(h * scale);
    this.sprites.clear();
    this.base = null;
  }

  setRect(rect) {
    this.rect = { ...rect };
    this.base = null;
    this.sprites.clear();
  }

  setStyle({ theme, skin, showCoords }) {
    if (theme) this.theme = theme;
    if (skin) this.skin = skin;
    if (showCoords !== undefined) this.showCoords = showCoords;
    this.base = null;
    this.sprites.clear();
  }

  setGame(g) {
    this.g = g;
    this.size = g.size;
    this.discs = Array.from(g.cells, (c) => ({ color: c === 1 || c === 2 ? c : 0, from: 0, t0: -1, dur: 0, dir: [1, 0], drop: 0 }));
    this.particles = [];
    this.base = null;
    this.sprites.clear();
  }

  /** Brings displayed discs in line with the game without animation (after undo). */
  sync() {
    if (!this.g) return;
    this.g.cells.forEach((c, i) => {
      const d = this.discs[i];
      d.color = c === 1 || c === 2 ? c : 0;
      d.t0 = -1; d.drop = 0;
    });
  }

  setMarkers(m) { Object.assign(this.markers, m); }

  // ---- geometry -------------------------------------------------------------

  get frameW() { return this.rect.w * (this.size >= 10 ? 0.05 : 0.06); }
  get cell() { return (this.rect.w - 2 * this.frameW) / this.size; }
  cellCentre(i) {
    const s = this.size, c = this.cell, f = this.frameW;
    return [this.rect.x + f + (i % s + 0.5) * c, this.rect.y + f + (((i / s) | 0) + 0.5) * c];
  }

  /** Cell index under a client point, or -1. */
  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const x = clientX - r.left - this.rect.x - this.frameW, y = clientY - r.top - this.rect.y - this.frameW;
    const c = this.cell;
    const cx = Math.floor(x / c), cy = Math.floor(y / c);
    if (cx < 0 || cy < 0 || cx >= this.size || cy >= this.size) return -1;
    return cy * this.size + cx;
  }

  /** Screen point of a cell centre (for speech bubbles and effects). */
  screenOf(i) { return this.cellCentre(i); }

  // ---- animation --------------------------------------------------------------

  /** Animates a move; resolves when every flip has landed. */
  animateMove(mv) {
    const now = performance.now();
    const sp = this.reducedMotion ? 3 : this.speed;
    const s = this.size;
    const d = this.discs[mv.idx];
    d.color = mv.color; d.from = 0; d.t0 = now; d.dur = 260 / sp; d.drop = 1;
    this.puff(mv.idx, mv.color);
    const px = mv.idx % s, py = (mv.idx / s) | 0;
    let last = now + 260 / sp;
    mv.flips.forEach((f) => {
      const fx = f % s, fy = (f / s) | 0;
      const dist = Math.max(Math.abs(fx - px), Math.abs(fy - py));
      const t0 = now + (180 + dist * 90) / sp;
      const disc = this.discs[f];
      disc.from = disc.color || 3 - mv.color;
      disc.color = mv.color;
      disc.t0 = t0; disc.dur = 420 / sp; disc.drop = 0;
      const len = Math.hypot(fx - px, fy - py) || 1;
      disc.dir = [(fx - px) / len, (fy - py) / len];
      last = Math.max(last, t0 + disc.dur);
    });
    if (this.onFlip) {
      const order = [...mv.flips].sort((a, b) => cheb(a, mv.idx, s) - cheb(b, mv.idx, s));
      order.forEach((f, k) => setTimeout(() => this.onFlip(k, f), (180 + cheb(f, mv.idx, s) * 90) / sp + 120 / sp));
    }
    return new Promise((res) => setTimeout(res, last - now + 40));
  }

  puff(i, color) {
    if (this.reducedMotion) return;
    const [x, y] = this.cellCentre(i);
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * TAU;
      this.particles.push({ x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, life: 0.5, max: 0.5, size: this.cell * 0.05, color: 'rgba(255,255,255,.5)', kind: 'dust' });
    }
  }

  /** Celebration burst, e.g. on a corner capture or the winning move. */
  burst(i, color, amount = 1) {
    if (this.reducedMotion) return;
    const [x, y] = this.cellCentre(i);
    const cols = color === 1 ? ['#ffd36b', '#ffffff', '#ff8f6b'] : ['#ffffff', '#ffd36b', '#8fd3ff'];
    for (let k = 0; k < 40 * amount; k++) {
      const a = Math.random() * TAU, v = 120 + Math.random() * 380;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1.2, max: 1.2, size: this.cell * (0.03 + Math.random() * 0.05), color: cols[k % 3], kind: 'spark' });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() { this.running = false; }

  _frame(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.draw(now, dt);
    requestAnimationFrame(this._frame);
  }

  // ---- drawing --------------------------------------------------------------

  sprite(color, rPx) {
    const key = color + ':' + rPx;
    let c = this.sprites.get(key);
    if (c) return c;
    const pad = Math.ceil(rPx * 0.1);
    c = document.createElement('canvas');
    c.width = c.height = (rPx + pad) * 2;
    const x = c.getContext('2d');
    x.translate(rPx + pad, rPx + pad);
    paintDiscFace(x, rPx, this.skin[color], color * 17 + rPx);
    this.sprites.set(key, c);
    return c;
  }

  buildBase() {
    const { theme } = this;
    const c = document.createElement('canvas');
    const k = this.dpr;
    const { w } = this.rect;
    const pad = Math.ceil(w * 0.06);
    c.width = Math.ceil((w + pad * 2) * k);
    c.height = c.width;
    const x = c.getContext('2d');
    x.scale(k, k);
    x.translate(pad, pad);
    const f = this.frameW, s = this.size, cell = this.cell;
    const rad = w * 0.03;

    // drop shadow of the whole board
    x.save();
    x.shadowColor = 'rgba(0,0,0,.6)';
    x.shadowBlur = w * 0.05;
    x.shadowOffsetY = w * 0.02;
    roundRect(x, 0, 0, w, w, rad);
    x.fillStyle = theme.frameDark;
    x.fill();
    x.restore();

    // wooden frame with grain
    const fg = x.createLinearGradient(0, 0, w, w);
    fg.addColorStop(0, shade(theme.frame, 0.18));
    fg.addColorStop(0.5, theme.frame);
    fg.addColorStop(1, shade(theme.frame, -0.35));
    roundRect(x, 0, 0, w, w, rad);
    x.fillStyle = fg;
    x.fill();
    x.save();
    roundRect(x, 0, 0, w, w, rad);
    x.clip();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k2 = 0; k2 < 140; k2++) {
      x.strokeStyle = rnd() < 0.5 ? rgba(theme.frameDark, 0.18) : 'rgba(255,255,255,.05)';
      x.lineWidth = 0.5 + rnd() * 1.5;
      x.beginPath();
      const yy = rnd() * w;
      x.moveTo(0, yy);
      x.bezierCurveTo(w * 0.3, yy + (rnd() - 0.5) * 10, w * 0.6, yy + (rnd() - 0.5) * 10, w, yy + (rnd() - 0.5) * 6);
      x.stroke();
    }
    x.restore();
    // bevels
    x.lineWidth = Math.max(1, w * 0.004);
    x.strokeStyle = 'rgba(255,255,255,.25)';
    roundRect(x, 1, 1, w - 2, w - 2, rad); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.5)';
    x.strokeRect(f - 1, f - 1, w - 2 * f + 2, w - 2 * f + 2);

    // felt
    const inner = w - 2 * f;
    const felt = x.createRadialGradient(f + inner / 2, f + inner / 2, inner * 0.1, f + inner / 2, f + inner / 2, inner * 0.75);
    felt.addColorStop(0, shade(theme.felt, 0.12));
    felt.addColorStop(1, theme.feltDark);
    x.fillStyle = felt;
    x.fillRect(f, f, inner, inner);
    // felt fibres
    for (let k2 = 0; k2 < inner * 6; k2++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
      x.fillRect(f + rnd() * inner, f + rnd() * inner, 1, 1 + rnd() * 2);
    }
    // inner shadow
    const ish = x.createLinearGradient(0, f, 0, f + cell * 0.5);
    ish.addColorStop(0, 'rgba(0,0,0,.45)'); ish.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = ish; x.fillRect(f, f, inner, cell * 0.5);

    // grid
    x.strokeStyle = rgba(theme.grid, 0.85);
    x.lineWidth = Math.max(1, cell * 0.035);
    for (let i = 0; i <= s; i++) {
      x.beginPath(); x.moveTo(f + i * cell, f); x.lineTo(f + i * cell, f + inner); x.stroke();
      x.beginPath(); x.moveTo(f, f + i * cell); x.lineTo(f + inner, f + i * cell); x.stroke();
    }
    // star points
    if (s >= 8) {
      x.fillStyle = theme.star;
      const q = s === 8 ? 2 : s === 10 ? 3 : 3;
      for (const [a, b] of [[q, q], [s - q, q], [q, s - q], [s - q, s - q]]) {
        x.beginPath(); x.arc(f + a * cell, f + b * cell, cell * 0.08, 0, TAU); x.fill();
      }
    }
    // blocked squares: inlaid ebony with a carved ring
    if (this.g) {
      this.g.cells.forEach((v, i) => {
        if (v !== 3) return;
        const cx = f + (i % s) * cell, cy = f + ((i / s) | 0) * cell;
        if (this.g.rules.shape === 'octagon' && this.g.geo.roles[i] === 'blocked' && isEdgeCut(i, s)) {
          // octagon cut: the frame continues over the cut corner
          x.fillStyle = fg;
          x.fillRect(cx - 0.5, cy - 0.5, cell + 1, cell + 1);
          x.fillStyle = rgba(theme.frameDark, 0.25);
          x.fillRect(cx, cy, cell, cell);
        } else {
          x.fillStyle = 'rgba(0,0,0,.35)';
          x.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
        }
      });
    }
    // coordinates on the frame
    if (this.showCoords && f > 10) {
      x.fillStyle = 'rgba(255,240,210,.75)';
      x.font = `600 ${Math.round(f * 0.5)}px Georgia, serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      for (let i = 0; i < s; i++) {
        const l = String.fromCharCode(97 + i);
        x.fillText(l, f + (i + 0.5) * cell, f / 2);
        x.fillText(l, f + (i + 0.5) * cell, w - f / 2);
        x.fillText(String(i + 1), f / 2, f + (i + 0.5) * cell);
        x.fillText(String(i + 1), w - f / 2, f + (i + 0.5) * cell);
      }
    }
    this.base = { canvas: c, pad };
  }

  draw(now, dt) {
    const ctx = this.ctx, k = this.dpr || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.g || !this.theme || !this.skin) return;
    if (!this.base) this.buildBase();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const { x: bx, y: by } = this.rect;
    ctx.drawImage(this.base.canvas, bx - this.base.pad, by - this.base.pad, this.base.canvas.width / k, this.base.canvas.height / k);

    const s = this.size, cell = this.cell, r = cell * 0.41, m = this.markers;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);

    // black holes swirl
    this.g.cells.forEach((v, i) => {
      if (v !== 3) return;
      if (this.g.rules.shape === 'octagon' && isEdgeCut(i, s)) return;
      const [cx, cy] = this.cellCentre(i);
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.48);
      gr.addColorStop(0, '#000');
      gr.addColorStop(0.55, 'rgba(20,0,40,.95)');
      gr.addColorStop(0.8, 'rgba(120,60,200,.35)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.48, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * 1.5);
      ctx.strokeStyle = 'rgba(190,140,255,.45)';
      ctx.lineWidth = cell * 0.025;
      for (let a = 0; a < 3; a++) {
        ctx.beginPath();
        for (let q = 0; q < 30; q++) {
          const ang = a * TAU / 3 + q * 0.18, rr = cell * 0.42 * (1 - q / 30);
          ctx[q ? 'lineTo' : 'moveTo'](Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.stroke();
      }
      ctx.restore();
    });

    // cursor (keyboard / gamepad)
    if (m.cursor >= 0) {
      const cx = bx + this.frameW + (m.cursor % s) * cell, cy = by + this.frameW + ((m.cursor / s) | 0) * cell;
      ctx.save();
      ctx.shadowColor = this.theme.accent;
      ctx.shadowBlur = cell * 0.3;
      ctx.strokeStyle = rgba(this.theme.accent, 0.6 + 0.4 * pulse);
      ctx.lineWidth = cell * 0.06;
      roundRect(ctx, cx + cell * 0.05, cy + cell * 0.05, cell * 0.9, cell * 0.9, cell * 0.12);
      ctx.stroke();
      ctx.restore();
    }

    // legal move markers
    if (m.legal.length) {
      for (const i of m.legal) {
        const [cx, cy] = this.cellCentre(i);
        ctx.fillStyle = m.toMove === 1 ? `rgba(0,0,0,${0.22 + 0.1 * pulse})` : `rgba(255,255,255,${0.28 + 0.12 * pulse})`;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.28, 0, TAU); ctx.fill();
        ctx.strokeStyle = m.toMove === 1 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    // hint
    if (m.hint >= 0) {
      const [cx, cy] = this.cellCentre(m.hint);
      ctx.save();
      ctx.strokeStyle = '#ffd34d';
      ctx.shadowColor = '#ffd34d';
      ctx.shadowBlur = cell * 0.4;
      ctx.lineWidth = cell * 0.06;
      ctx.beginPath(); ctx.arc(cx, cy, r * (0.9 + 0.12 * pulse), 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // discs
    const shadowCol = 'rgba(0,0,0,.45)';
    for (let i = 0; i < this.discs.length; i++) {
      const d = this.discs[i];
      if (!d.color) continue;
      const [cx, cy] = this.cellCentre(i);
      let p = d.t0 < 0 ? 1 : (now - d.t0) / d.dur;
      if (p < 0) { this.drawDisc(ctx, cx, cy, r, d.from || d.color, 1, 0, 0, shadowCol); continue; }
      if (p >= 1) { d.t0 = -1; p = 1; }
      if (d.drop) {
        // placement: falls from above with a little bounce
        const e = easeOut(Math.min(1, p));
        const lift = (1 - e) * 0.35 + (p < 1 ? Math.sin(p * Math.PI) * 0.04 : 0);
        this.drawDisc(ctx, cx, cy, r * (1 + lift), d.color, 1, lift, 0, shadowCol, 1 - 0.6 * (1 - e));
      } else {
        const e = easeInOut(p);
        const theta = e * Math.PI;
        const lift = Math.sin(theta) * 0.22;
        const col = e < 0.5 ? d.from : d.color;
        this.drawDisc(ctx, cx, cy, r * (1 + lift), col, Math.abs(Math.cos(theta)), lift, Math.atan2(d.dir[1], d.dir[0]), shadowCol, 1, theta);
      }
    }

    // flip preview: rings on the discs that the hovered move would flip
    if (m.preview.length) {
      ctx.strokeStyle = rgba(this.theme.accent, 0.5 + 0.4 * pulse);
      ctx.lineWidth = cell * 0.045;
      for (const i of m.preview) {
        const [cx, cy] = this.cellCentre(i);
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, 0, TAU); ctx.stroke();
      }
    }
    // hover ghost
    if (m.hover >= 0 && !this.discs[m.hover].color) {
      const [cx, cy] = this.cellCentre(m.hover);
      ctx.globalAlpha = 0.55;
      this.drawDisc(ctx, cx, cy, r, m.toMove, 1, 0.05, 0, 'rgba(0,0,0,.2)');
      ctx.globalAlpha = 1;
    }
    // last move
    if (m.last >= 0 && this.discs[m.last]?.color) {
      const [cx, cy] = this.cellCentre(m.last);
      ctx.fillStyle = '#ff4d4d';
      ctx.shadowColor = '#ff4d4d';
      ctx.shadowBlur = cell * 0.2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.13, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 500 * dt; else { p.vx *= 0.9; p.vy *= 0.9; }
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawDisc(ctx, cx, cy, r, color, squash, lift, angle, shadowCol, alpha = 1, theta = 0) {
    const k = this.dpr || 1;
    const rPx = Math.max(4, Math.round(r / (1 + lift) * k));
    const spr = this.sprite(color, rPx);
    const size = spr.width / k * (r / (rPx / k));
    // shadow
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = shadowCol;
    ctx.translate(cx + r * (0.06 + lift * 0.5), cy + r * (0.1 + lift * 0.7));
    ctx.rotate(angle);
    ctx.scale(Math.max(0.25, squash), 1);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, TAU); ctx.fill();
    ctx.restore();
    // edge band while flipping
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (squash < 0.98) {
      const thick = r * 0.22 * Math.sin(theta);
      ctx.fillStyle = this.skin[color].rim;
      ctx.beginPath();
      ctx.ellipse(thick * (Math.cos(theta) > 0 ? 1 : -1) * 0.5, 0, Math.max(0.5, r * squash), r, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = shade(this.skin[3 - color].rim, -0.1);
      ctx.fillRect(-Math.abs(thick) / 2, -r, Math.abs(thick), 2 * r);
    } else {
      // resting edge: a thin darker crescent under the face
      ctx.fillStyle = shade(this.skin[color].rim, -0.35);
      ctx.beginPath(); ctx.arc(0, r * 0.06, r, 0, TAU); ctx.fill();
    }
    ctx.scale(Math.max(0.02, squash), 1);
    ctx.rotate(-angle);
    ctx.drawImage(spr, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  destroy() { this.stop(); this.sprites.clear(); }
}

function cheb(a, b, s) {
  return Math.max(Math.abs((a % s) - (b % s)), Math.abs(((a / s) | 0) - ((b / s) | 0)));
}

function isEdgeCut(i, s) {
  const x = i % s, y = (i / s) | 0;
  const dx = Math.min(x, s - 1 - x), dy = Math.min(y, s - 1 - y);
  return dx + dy < (s >= 10 ? 3 : 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
