// Shared drawing toolkit for the procedural venue backdrops of Ruthless Reversi.
// Pure Canvas 2D: no images are loaded, everything is generated at runtime.
//
// Conventions
//   * Colours are '#rrggbb' strings or [r,g,b] arrays.
//   * Layers are drawn in CSS pixels; the layer's context carries the dpr scale.
//   * The 3D helpers use metres: X right, Y up (0 = floor), Z into the screen.

// ---------------------------------------------------------------------------
// Random numbers
// ---------------------------------------------------------------------------

/** Seeded PRNG (mulberry32) with helpers attached. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}

/** Deterministic hash of an integer to [0,1). */
export function hash1(n) {
  let h = Math.imul((n | 0) ^ 0x27d4eb2d, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------

const rgbCache = new Map();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = rgbCache.get(c);
  if (!v) {
    const h = c.charAt(0) === '#' ? c.slice(1) : c;
    v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    rgbCache.set(c, v);
  }
  return v;
}
export function css(c, a = 1) {
  const v = rgb(c);
  const r = clamp(v[0] | 0, 0, 255), g = clamp(v[1] | 0, 0, 255), b = clamp(v[2] | 0, 0, 255);
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a <= 0 ? 0 : a.toFixed(3)})`;
}
export function hex(c) {
  const v = rgb(c);
  return '#' + v.map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
}
export function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
}
export const lighten = (c, t) => mix(c, [255, 255, 255], t);
export const darken = (c, t) => mix(c, [0, 0, 0], t);
export function mul(a, b) {
  const x = rgb(a), y = rgb(b);
  return [(x[0] * y[0]) / 255, (x[1] * y[1]) / 255, (x[2] * y[2]) / 255];
}
/** Scale brightness (k > 1 brightens, clamped by css()). */
export function bright(c, k) {
  const v = rgb(c);
  return [v[0] * k, v[1] * k, v[2] * k];
}

export function linear(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops) gr.addColorStop(clamp(s[0], 0, 1), css(s[1], s[2] ?? 1));
  return gr;
}
export function radial(g, x, y, r0, r1, stops, fx = x, fy = y) {
  const gr = g.createRadialGradient(fx, fy, Math.max(0, r0), x, y, Math.max(0.01, r1));
  for (const s of stops) gr.addColorStop(clamp(s[0], 0, 1), css(s[1], s[2] ?? 1));
  return gr;
}

// ---------------------------------------------------------------------------
// Canvases, layers, sprites
// ---------------------------------------------------------------------------

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
export function makeLayer(w, h, dpr) {
  const canvas = makeCanvas(w * dpr, h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, g, w, h, dpr };
}
/** Sprite: draw(g) with origin at (ox, oy) inside a w×h CSS-px box. */
export function makeSprite(w, h, ox, oy, dpr, draw) {
  const canvas = makeCanvas(w * dpr, h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
  draw(g);
  return { canvas, w, h, ox, oy };
}
export function drawSprite(g, sp, x, y, rot = 0, scale = 1, alpha = 1) {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (scale !== 1) g.scale(scale, scale);
  if (alpha !== 1) g.globalAlpha *= alpha;
  g.drawImage(sp.canvas, -sp.ox, -sp.oy, sp.w, sp.h);
  g.restore();
}

/** Cheap separable-ish blur: downsample by k, then draw back up with smoothing. */
export function blurred(src, k) {
  k = Math.max(1, k);
  let c = src;
  // halve repeatedly for a smooth result
  let w = src.width, h = src.height;
  while (k > 1.01) {
    const f = Math.min(2, k);
    w = Math.max(1, Math.round(w / f));
    h = Math.max(1, Math.round(h / f));
    const n = makeCanvas(w, h);
    const ng = n.getContext('2d');
    ng.imageSmoothingEnabled = true;
    ng.imageSmoothingQuality = 'high';
    ng.drawImage(c, 0, 0, w, h);
    c = n;
    k /= f;
  }
  return c;
}

export function roundRect(g, x, y, w, h, r) {
  if (w < 0) { x += w; w = -w; }
  if (h < 0) { y += h; h = -h; }
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
export function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}
export function archPath(g, x, y, w, h) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + r);
  g.arc(x + r, y + r, r, Math.PI, 0);
  g.lineTo(x + w, y + h);
  g.closePath();
}
export function catenary(x0, y0, x1, y1, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)]);
  }
  return pts;
}
export function strokePts(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

// ---------------------------------------------------------------------------
// Light
// ---------------------------------------------------------------------------

const glowCache = new Map();
function glowSprite(color, hard) {
  const key = (Array.isArray(color) ? color.map((v) => v | 0).join(',') : color) + (hard ? 'h' : 's');
  let c = glowCache.get(key);
  if (!c) {
    c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (hard) {
      gr.addColorStop(0, css(lighten(color, 0.8)));
      gr.addColorStop(0.15, css(lighten(color, 0.3), 0.9));
      gr.addColorStop(0.35, css(color, 0.28));
      gr.addColorStop(1, css(color, 0));
    } else {
      // roughly gaussian falloff
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        gr.addColorStop(t, css(color, Math.exp(-t * t * 5) * (1 - t)));
      }
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    glowCache.set(key, c);
  }
  return c;
}
/** Soft additive glow. */
export function glow(g, x, y, r, color, alpha = 1, hard = false) {
  if (r <= 0 || alpha <= 0.002) return;
  const op = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = ga * Math.min(1, alpha);
  g.drawImage(glowSprite(color, hard), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = ga;
  g.globalCompositeOperation = op;
}
export function glowEllipse(g, x, y, rx, ry, color, alpha = 1, rot = 0) {
  if (rx <= 0 || ry <= 0 || alpha <= 0.002) return;
  const op = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = ga * Math.min(1, alpha);
  if (rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.drawImage(glowSprite(color, false), -rx, -ry, rx * 2, ry * 2);
    g.restore();
  } else {
    g.drawImage(glowSprite(color, false), x - rx, y - ry, rx * 2, ry * 2);
  }
  g.globalAlpha = ga;
  g.globalCompositeOperation = op;
}
/** Soft darkening blob (multiply-like shadow). */
export function shadowBlob(g, x, y, rx, ry, alpha = 0.5, color = '#000000') {
  if (rx <= 0 || ry <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  g.fillStyle = radial(g, 0, 0, 0, rx, [[0, color, alpha], [0.5, color, alpha * 0.55], [1, color, 0]]);
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}
/** Additive light cone from (x,y) towards angle ang (0 = down). */
export function lightCone(g, x, y, ang, len, spread, color, alpha, w0 = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.globalCompositeOperation = 'lighter';
  const w = Math.tan(spread) * len;
  const gr = g.createLinearGradient(0, 0, 0, len);
  gr.addColorStop(0, css(color, alpha));
  gr.addColorStop(0.5, css(color, alpha * 0.4));
  gr.addColorStop(1, css(color, 0));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-w0, 0);
  g.lineTo(w0, 0);
  g.lineTo(w, len);
  g.lineTo(-w, len);
  g.closePath();
  g.fill();
  // soften the edges with a second, narrower cone
  g.restore();
}
/** Parallel light shaft (sun through a window) given as a quad. */
export function lightShaft(g, quad, color, a0, a1) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const [p0, p1, p2, p3] = quad;
  g.fillStyle = linear(g, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2,
    [[0, color, a0], [0.6, color, (a0 + a1) * 0.5], [1, color, a1]]);
  poly(g, quad);
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// Noise and texture generation (cached grayscale tiles, used with 'overlay')
// ---------------------------------------------------------------------------

function vnoise(x, y, px, py, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (i, j) => hash1(((((i % px) + px) % px) * 73856093) ^ ((((j % py) + py) % py) * 19349663) ^ seed);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Tileable fractal noise in [0,1]; (x,y) in cells, period (px,py) in cells. */
export function fbm(x, y, px, py, oct = 4, seed = 1) {
  let s = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    s += vnoise(x, y, px, py, seed + o * 1013) * amp;
    tot += amp;
    x *= 2; y *= 2; px *= 2; py *= 2;
    amp *= 0.5;
  }
  return s / tot;
}

const texCache = new Map();
/** Generate (or fetch) a cached grayscale/colour tile: fn(x, y, out) writes out[0..2]. */
export function genTex(key, w, h, fn) {
  let c = texCache.get(key);
  if (c) return c;
  c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  const out = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[3] = 255;
      fn(x, y, out);
      const i = (y * w + x) * 4;
      d[i] = out[0];
      d[i + 1] = out[1];
      d[i + 2] = out[2];
      d[i + 3] = out[3];
    }
  }
  g.putImageData(img, 0, 0);
  texCache.set(key, c);
  return c;
}
export function cachedCanvas(key, w, h, draw) {
  let c = texCache.get(key);
  if (c) return c;
  c = makeCanvas(w, h);
  draw(c.getContext('2d'), w, h);
  texCache.set(key, c);
  return c;
}

const g3 = (out, v) => { v = clamp(v, 0, 255); out[0] = out[1] = out[2] = v; };

export const TEX = {
  /** Plank floor, 1 tile = 4 planks across (u) and 2 plank lengths (v). Grain runs along v. */
  planks: () => genTex('planks', 256, 512, (x, y, o) => {
    const pw = 64, plank = Math.floor(x / pw);
    const off = hash1(plank * 7 + 3) * 512;
    const yy = (y + off) % 512;
    const seg = Math.floor(yy / 256);
    const id = plank * 2 + seg;
    const tone = (hash1(id * 13 + 1) - 0.5) * 46;
    const lx = x % pw;
    const grain = fbm(lx / 6 + id * 3.1, yy / 90, 1e6, 1e6, 3, id);
    const ring = Math.sin((lx / pw) * 9 + grain * 14 + id) * 0.5 + 0.5;
    let v = 128 + tone + (ring - 0.5) * 34 + (fbm(x / 3, y / 40, 86, 13, 2, 9) - 0.5) * 30;
    // seams
    if (lx < 1.5 || lx > pw - 1) v -= 70;
    if (yy % 256 < 1.5) v -= 60;
    g3(o, v);
  }),
  /** Wood grain for panels/furniture, grain runs along x. */
  grain: () => genTex('grain', 512, 256, (x, y, o) => {
    const n = fbm(x / 140, y / 10, 512 / 140, 25.6, 4, 5);
    const ring = Math.sin(y / 5 + n * 22) * 0.5 + 0.5;
    const pores = fbm(x / 2, y / 18, 256, 14.2, 2, 11);
    g3(o, 128 + (ring - 0.5) * 60 + (pores - 0.5) * 40 + (n - 0.5) * 50);
  }),
  plaster: () => genTex('plaster', 256, 256, (x, y, o) => {
    const n = fbm(x / 32, y / 32, 8, 8, 5, 21);
    const f = fbm(x / 3, y / 3, 85.33, 85.33, 2, 22);
    g3(o, 128 + (n - 0.5) * 50 + (f - 0.5) * 18);
  }),
  fine: () => genTex('fine', 128, 128, (x, y, o) => {
    g3(o, 128 + (hash1(x * 131 + y * 7919) - 0.5) * 60);
  }),
  /** Brick wall: 4 courses × 2 bricks per tile; mortar is light. */
  brick: () => genTex('brick', 256, 128, (x, y, o) => {
    const bh = 32, bw = 128;
    const row = Math.floor(y / bh);
    const xx = (x + (row % 2) * 64) % 256;
    const col = Math.floor(xx / bw);
    const id = row * 4 + col;
    const lx = xx % bw, ly = y % bh;
    const mortar = lx < 5 || ly < 5;
    const n = fbm(x / 9, y / 9, 28.44, 14.22, 3, 31);
    if (mortar) { g3(o, 170 + (n - 0.5) * 40); return; }
    const tone = (hash1(id * 17) - 0.5) * 60;
    const chip = fbm(x / 3, y / 3, 85.3, 42.6, 2, 33);
    const edge = Math.min(lx - 5, bw - lx, ly - 5, bh - ly);
    g3(o, 110 + tone + (n - 0.5) * 50 + (chip - 0.5) * 30 + (edge < 3 ? -18 : 0));
  }),
  marble: () => genTex('marble', 512, 512, (x, y, o) => {
    const n = fbm(x / 64, y / 64, 8, 8, 6, 41);
    const v = Math.abs(Math.sin((x + y * 0.6) / 50 + n * 9));
    const vein = Math.pow(1 - v, 14);
    const v2 = Math.pow(1 - Math.abs(Math.sin((x * 0.3 - y) / 30 + n * 14)), 30);
    const cloud = fbm(x / 128, y / 128, 4, 4, 4, 43);
    g3(o, 150 + (cloud - 0.5) * 40 - vein * 110 - v2 * 45);
  }),
  weave: () => genTex('weave', 64, 64, (x, y, o) => {
    const a = Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2);
    const n = fbm(x / 8, y / 8, 8, 8, 2, 51);
    g3(o, 128 + a * 26 + (n - 0.5) * 30 + (hash1(x * 31 + y * 17) - 0.5) * 16);
  }),
  velvet: () => genTex('velvet', 128, 128, (x, y, o) => {
    const n = fbm(x / 16, y / 16, 8, 8, 4, 61);
    g3(o, 128 + (n - 0.5) * 70 + (hash1(x * 3 + y * 1291) - 0.5) * 20);
  }),
  leather: () => genTex('leather', 256, 256, (x, y, o) => {
    const n = fbm(x / 5, y / 5, 51.2, 51.2, 3, 71);
    const c = fbm(x / 40, y / 40, 6.4, 6.4, 3, 72);
    const crack = Math.pow(Math.abs(n - 0.5) * 2, 0.4);
    g3(o, 100 + crack * 50 + (c - 0.5) * 50);
  }),
  stone: () => genTex('stone', 256, 256, (x, y, o) => {
    // irregular flagstones (cell grid with jitter)
    const cs = 64;
    const cx = Math.floor(x / cs), cy = Math.floor(y / cs);
    let best = 1e9, second = 1e9, bid = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j;
      const wx = ((gx % 4) + 4) % 4, wy = ((gy % 4) + 4) % 4;
      const px = (gx + 0.2 + hash1(wx * 7 + wy * 31) * 0.6) * cs, py = (gy + 0.2 + hash1(wx * 11 + wy * 37 + 5) * 0.6) * cs;
      const d = Math.max(Math.abs(px - x), Math.abs(py - y) * 1.05);
      if (d < best) { second = best; best = d; bid = wx * 4 + wy; } else if (d < second) second = d;
    }
    const n = fbm(x / 12, y / 12, 21.3, 21.3, 4, 81);
    const tone = (hash1(bid * 19) - 0.5) * 50;
    const gap = second - best;
    if (gap < 3.5) { g3(o, 70 + n * 40); return; }
    g3(o, 132 + tone + (n - 0.5) * 60 + (gap < 7 ? -14 : 0));
  }),
  /** Big square floor tiles (marble checker etc). */
  tiles: () => genTex('tiles', 256, 256, (x, y, o) => {
    const lx = x % 128, ly = y % 128;
    const n = fbm(x / 20, y / 20, 12.8, 12.8, 3, 91);
    if (lx < 2 || ly < 2) { g3(o, 60); return; }
    g3(o, 132 + (n - 0.5) * 30 + (hash1(Math.floor(x / 128) + Math.floor(y / 128) * 5) - 0.5) * 16);
  }),
  carpet: () => genTex('carpet', 128, 128, (x, y, o) => {
    const n = fbm(x / 6, y / 6, 21.3, 21.3, 3, 101);
    g3(o, 128 + (n - 0.5) * 50 + (hash1(x * 977 + y * 31) - 0.5) * 40);
  }),
  grass: () => genTex('grass', 256, 256, (x, y, o) => {
    const n = fbm(x / 24, y / 24, 10.6, 10.6, 4, 111);
    const blade = fbm(x / 1.5, y / 8, 170.6, 32, 2, 112);
    g3(o, 128 + (n - 0.5) * 70 + (blade - 0.5) * 70);
  }),
};

/** Fill the current path / rect with a texture tile using a blend mode. */
export function texFill(g, tex, opts = {}) {
  const { x = 0, y = 0, w, h, scale = 1, alpha = 0.6, op = 'overlay', ox = 0, oy = 0, rot = 0 } = opts;
  const p = g.createPattern(tex, 'repeat');
  let m = new DOMMatrix();
  m = m.translate(ox, oy);
  if (rot) m = m.rotate((rot * 180) / Math.PI);
  m = m.scale(scale, scale);
  p.setTransform(m);
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.fillStyle = p;
  if (w !== undefined) g.fillRect(x, y, w, h);
  else g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// Perspective camera for one-point rooms
// ---------------------------------------------------------------------------

/**
 * Room camera. The back wall (at depth D) spans screen rows ceilY..floorY,
 * eye height EH (metres) sets the horizon. Room is RW wide and RH tall.
 */
export function makeCam(env, o = {}) {
  const { W, H, layout } = env;
  const RH = o.RH ?? 3.2, D = o.D ?? 7.5, EH = o.EH ?? 1.25;
  let RW = o.RW ?? 9;
  const tableTop = layout.tableTop;
  const floorY = o.floorY ?? tableTop - H * (o.floorGap ?? 0.035);
  const ceilY = o.ceilY ?? Math.min(H * (o.ceilFrac ?? 0.02), floorY * 0.2);
  const f = ((floorY - ceilY) * D) / RH;
  const hz = floorY - (f * EH) / D;
  const vx = o.vx ?? W / 2;
  const visHalf = (W / 2) * D / f;
  if (o.RWfrac) RW = clamp(visHalf * 2 * o.RWfrac, o.RWmin ?? 5, o.RWmax ?? 30);
  const cam = {
    f, hz, vx, D, RW, RH, EH, floorY, ceilY, visHalf,
    proj: (X, Y, Z) => [vx + (f * X) / Z, hz - (f * (Y - EH)) / Z],
    sx: (X, Z) => vx + (f * X) / Z,
    sy: (Y, Z) => hz - (f * (Y - EH)) / Z,
    k: (Z) => f / Z,
    /** Depth of a horizontal plane at height Y seen at screen row y. */
    zAtRow: (y, Y = 0) => (f * (EH - Y)) / (y - hz),
    /** Depth of a vertical wall plane X seen at screen column x. */
    zAtCol: (x, X) => (f * X) / (x - vx),
    /** Metre X on the back wall at screen x. */
    xAt: (x, Z = D) => ((x - vx) * Z) / f,
    yAt: (y, Z = D) => EH - ((y - hz) * Z) / f,
  };
  cam.back = {
    x0: cam.sx(-RW / 2, D), x1: cam.sx(RW / 2, D), y0: ceilY, y1: floorY,
  };
  return cam;
}

/** Screen quad for a rectangle on the back wall (or any plane at depth Z). */
export function wallRect(cam, X0, Y0, X1, Y1, Z = cam.D) {
  const [x0, y1] = cam.proj(X0, Y0, Z);
  const [x1, y0] = cam.proj(X1, Y1, Z);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** Quad on a side wall X = Xw between depths Z0..Z1 and heights Y0..Y1. */
export function sideQuad(cam, Xw, Z0, Z1, Y0, Y1) {
  return [cam.proj(Xw, Y1, Z0), cam.proj(Xw, Y1, Z1), cam.proj(Xw, Y0, Z1), cam.proj(Xw, Y0, Z0)];
}
/** Quad on a horizontal plane at height Y. */
export function floorQuad(cam, X0, X1, Z0, Z1, Y = 0) {
  return [cam.proj(X0, Y, Z1), cam.proj(X1, Y, Z1), cam.proj(X1, Y, Z0), cam.proj(X0, Y, Z0)];
}

/** Basic shell polygons: back wall, floor, ceiling, left & right walls. */
export function roomPolys(cam, W, H) {
  const { RW, RH, D } = cam;
  const zn = 0.2; // near plane
  const P = (X, Y, Z) => cam.proj(X, Y, Z);
  return {
    back: [P(-RW / 2, RH, D), P(RW / 2, RH, D), P(RW / 2, 0, D), P(-RW / 2, 0, D)],
    floor: [P(-RW / 2, 0, D), P(RW / 2, 0, D), P(RW / 2, 0, zn), P(-RW / 2, 0, zn)],
    ceil: [P(-RW / 2, RH, zn), P(RW / 2, RH, zn), P(RW / 2, RH, D), P(-RW / 2, RH, D)],
    left: [P(-RW / 2, RH, zn), P(-RW / 2, RH, D), P(-RW / 2, 0, D), P(-RW / 2, 0, zn)],
    right: [P(RW / 2, RH, D), P(RW / 2, RH, zn), P(RW / 2, 0, zn), P(RW / 2, 0, D)],
  };
}

/**
 * Map a texture tile onto a horizontal plane (floor/ceiling) in perspective,
 * drawn in thin rows. Must be called inside a clip. tileM = metres per tile
 * (u direction), aspect = tile h/w in metres.
 */
export function mapFloor(g, cam, tex, o) {
  const { y0, y1, Y = 0, tileM = 1, alpha = 0.7, op = 'overlay', W, xoff = 0, zoff = 0 } = o;
  const p = g.createPattern(tex, 'repeat');
  const tw = tex.width, th = tex.height;
  const tileV = tileM * (th / tw);
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  const above = Y > cam.EH;
  const step = 2;
  for (let y = y0; y < y1; y += step) {
    const ym = y + step / 2;
    if (above ? ym >= cam.hz - 0.5 : ym <= cam.hz + 0.5) continue;
    const Z = cam.zAtRow(ym, Y);
    if (Z <= 0) continue;
    const k = cam.f / Z; // px per metre
    const su = (k * tileM) / tw; // px per texel (u)
    // v texel per screen px: dZ/dy
    const dZdy = Math.abs((cam.f * (cam.EH - Y)) / ((ym - cam.hz) * (ym - cam.hz)));
    const vPerPx = (dZdy / tileV) * th;
    const v = ((Z + zoff) / tileV) * th;
    const m = new DOMMatrix([su, 0, 0, 1 / Math.max(1e-4, vPerPx), cam.vx + xoff * k, ym - v / Math.max(1e-4, vPerPx)]);
    p.setTransform(m);
    g.fillStyle = p;
    g.fillRect(0, y, W, step + 0.5);
  }
  g.restore();
}

/** Map a texture onto a side wall plane X = Xw in vertical strips. */
export function mapWall(g, cam, tex, o) {
  const { x0, x1, Xw, tileM = 1, alpha = 0.6, op = 'overlay', yoff = 0 } = o;
  const p = g.createPattern(tex, 'repeat');
  const tw = tex.width, th = tex.height;
  const tileV = tileM * (th / tw);
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  const step = 2;
  const a = Math.min(x0, x1), b = Math.max(x0, x1);
  for (let x = a; x < b; x += step) {
    const xm = x + step / 2;
    const Z = cam.zAtCol(xm, Xw);
    if (!(Z > 0)) continue;
    const k = cam.f / Z;
    const sv = (k * tileV) / th;
    const dZdx = Math.abs((cam.f * Xw) / ((xm - cam.vx) * (xm - cam.vx)));
    const uPerPx = (dZdx / tileM) * tw;
    const u = (Z / tileM) * tw;
    const m = new DOMMatrix([1 / uPerPx, 0, 0, sv, xm - u / uPerPx, cam.hz + cam.EH * k + yoff * k]);
    p.setTransform(m);
    g.fillStyle = p;
    g.fillRect(x, -10, step + 0.5, 100000);
  }
  g.restore();
}

/** Ambient occlusion along an edge: a dark gradient band inside a polygon edge. */
export function aoBand(g, x0, y0, x1, y1, nx, ny, width, alpha = 0.45) {
  g.save();
  g.fillStyle = linear(g, (x0 + x1) / 2, (y0 + y1) / 2, (x0 + x1) / 2 + nx * width, (y0 + y1) / 2 + ny * width,
    [[0, '#000000', alpha], [0.35, '#000000', alpha * 0.4], [1, '#000000', 0]]);
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.lineTo(x1 + nx * width, y1 + ny * width);
  g.lineTo(x0 + nx * width, y0 + ny * width);
  g.closePath();
  g.fill();
  g.restore();
}

/** Darken (multiply) the whole layer with a vertical + radial falloff. */
export function vignette(g, W, H, strength, cx = W / 2, cy = H * 0.45) {
  const r = Math.hypot(W, H) / 2;
  g.fillStyle = radial(g, cx, cy, r * 0.35, r * 1.1, [[0, '#000000', 0], [0.55, '#000000', strength * 0.4], [1, '#000000', strength]]);
  g.fillRect(0, 0, W, H);
}

let grainCanvas = null;
export function applyGrain(g, x, y, w, h, alpha = 0.05, op = 'overlay') {
  if (!grainCanvas) {
    grainCanvas = makeCanvas(160, 160);
    const gg = grainCanvas.getContext('2d');
    const img = gg.createImageData(160, 160);
    const r = makeRng(1234);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (r() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gg.putImageData(img, 0, 0);
  }
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = op;
  g.fillStyle = g.createPattern(grainCanvas, 'repeat');
  g.fillRect(x, y, w, h);
  g.restore();
}

// ---------------------------------------------------------------------------
// Common objects
// ---------------------------------------------------------------------------

/** A shaded box face set (front face given, depth extruded towards the vanishing point). */
export function box(g, cam, X0, X1, Y0, Y1, Z0, Z1, col, opts = {}) {
  const P = cam.proj;
  const f = [P(X0, Y1, Z0), P(X1, Y1, Z0), P(X1, Y0, Z0), P(X0, Y0, Z0)];
  const top = [P(X0, Y1, Z1), P(X1, Y1, Z1), P(X1, Y1, Z0), P(X0, Y1, Z0)];
  const ctr = (X0 + X1) / 2;
  // side face visible when the box is off-centre
  if (X1 < 0) {
    poly(g, [P(X1, Y1, Z0), P(X1, Y1, Z1), P(X1, Y0, Z1), P(X1, Y0, Z0)]);
    g.fillStyle = css(darken(col, opts.sideDark ?? 0.35));
    g.fill();
  } else if (X0 > 0) {
    poly(g, [P(X0, Y1, Z1), P(X0, Y1, Z0), P(X0, Y0, Z0), P(X0, Y0, Z1)]);
    g.fillStyle = css(darken(col, opts.sideDark ?? 0.35));
    g.fill();
  }
  if (Y1 < cam.EH) {
    poly(g, top);
    g.fillStyle = css(lighten(col, opts.topLight ?? 0.12));
    g.fill();
  } else if (Y0 > cam.EH) {
    poly(g, [P(X0, Y0, Z0), P(X1, Y0, Z0), P(X1, Y0, Z1), P(X0, Y0, Z1)]);
    g.fillStyle = css(darken(col, 0.5));
    g.fill();
  }
  poly(g, f);
  g.fillStyle = opts.front ?? css(col);
  g.fill();
  void ctr;
  return f;
}

/** Row of books on a shelf between x0..x1 with base y (screen), max height h. */
export function drawBooks(g, rng, x0, x1, y, h, palette, s = 1) {
  let x = x0;
  while (x < x1 - 2 * s) {
    if (rng() < 0.06) { x += rng.range(4, 14) * s; continue; }
    const bw = rng.range(0.06, 0.13) * h;
    if (x + bw > x1) break;
    const bh = h * rng.range(0.72, 0.98);
    const c = rng.pick(palette);
    const lean = rng() < 0.05 ? rng.range(0.08, 0.2) : 0;
    g.save();
    g.translate(x, y);
    if (lean) g.rotate(lean);
    g.fillStyle = linear(g, 0, 0, bw, 0, [[0, darken(c, 0.35)], [0.3, lighten(c, 0.1)], [0.7, c], [1, darken(c, 0.45)]]);
    g.fillRect(0, -bh, bw, bh);
    // bands and title block
    g.fillStyle = css(lighten(c, 0.45), 0.55);
    if (rng() < 0.7) {
      g.fillRect(0, -bh + bh * 0.1, bw, Math.max(0.6, bh * 0.025));
      g.fillRect(0, -bh * 0.14, bw, Math.max(0.6, bh * 0.025));
    }
    if (rng() < 0.5) {
      g.fillStyle = css('#e8d49a', 0.65);
      g.fillRect(bw * 0.2, -bh * 0.7, bw * 0.6, bh * 0.16);
    }
    g.restore();
    x += bw + (lean ? bw * 0.3 : 0.3 * s);
  }
}

/** Leafy potted plant (fiddle-leaf / monstera-ish) centred at x, pot bottom at y, height h. */
export function drawPlant(g, rng, x, y, h, col = {}) {
  const leaf = col.leaf ?? '#3f7a3a', dark = col.dark ?? '#1d3d1e', light = col.light ?? '#7fb862';
  const pot = col.pot ?? '#b8673f';
  const ph = h * 0.22, pw = h * 0.24;
  // stems and leaves
  const n = col.n ?? 22;
  const leaves = [];
  for (let i = 0; i < n; i++) {
    const t = rng();
    const a = -Math.PI / 2 + rng.range(-1.1, 1.1) * (0.4 + t * 0.6);
    const L = h * (0.35 + 0.55 * rng());
    leaves.push({ a, L, sz: h * rng.range(0.08, 0.15), back: rng() < 0.45 });
  }
  leaves.sort((p, q) => q.back - p.back);
  g.lineCap = 'round';
  for (const l of leaves) {
    const ex = x + Math.cos(l.a) * l.L * 0.55, ey = y - ph + Math.sin(l.a) * l.L;
    g.strokeStyle = css(darken(leaf, 0.3));
    g.lineWidth = Math.max(0.6, h * 0.008);
    g.beginPath();
    g.moveTo(x, y - ph);
    g.quadraticCurveTo(x + Math.cos(l.a) * l.L * 0.1, ey + l.L * 0.3, ex, ey);
    g.stroke();
    const base = l.back ? mix(leaf, dark, 0.55) : leaf;
    const ang = l.a + Math.PI / 2 + rng.range(-0.5, 0.5);
    g.save();
    g.translate(ex, ey);
    g.rotate(ang);
    g.fillStyle = linear(g, -l.sz, 0, l.sz, 0, [[0, darken(base, 0.25)], [0.45, lighten(base, l.back ? 0 : 0.15)], [1, darken(base, 0.4)]]);
    g.beginPath();
    g.moveTo(0, l.sz * 0.2);
    g.bezierCurveTo(-l.sz * 0.9, -l.sz * 0.2, -l.sz * 0.6, -l.sz * 1.4, 0, -l.sz * 1.7);
    g.bezierCurveTo(l.sz * 0.6, -l.sz * 1.4, l.sz * 0.9, -l.sz * 0.2, 0, l.sz * 0.2);
    g.fill();
    g.strokeStyle = css(lighten(base, 0.3), 0.5);
    g.lineWidth = Math.max(0.4, l.sz * 0.05);
    g.beginPath();
    g.moveTo(0, l.sz * 0.1);
    g.lineTo(0, -l.sz * 1.5);
    g.stroke();
    if (!l.back) {
      g.fillStyle = css(light, 0.18);
      g.beginPath();
      g.ellipse(-l.sz * 0.25, -l.sz * 0.9, l.sz * 0.2, l.sz * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  // pot
  g.fillStyle = linear(g, x - pw / 2, 0, x + pw / 2, 0, [[0, darken(pot, 0.35)], [0.35, lighten(pot, 0.15)], [1, darken(pot, 0.5)]]);
  g.beginPath();
  g.moveTo(x - pw / 2, y - ph);
  g.lineTo(x + pw / 2, y - ph);
  g.lineTo(x + pw * 0.38, y);
  g.lineTo(x - pw * 0.38, y);
  g.closePath();
  g.fill();
  g.fillStyle = css(lighten(pot, 0.1));
  g.fillRect(x - pw * 0.54, y - ph - ph * 0.12, pw * 1.08, ph * 0.16);
  g.fillStyle = css('#000000', 0.25);
  g.fillRect(x - pw * 0.5, y - ph + ph * 0.04, pw, ph * 0.06);
}

/** Leafy canopy: shaded leaves inside an ellipse lit from upper-left. */
export function drawFoliage(g, x, y, rx, ry, rng, col, opts = {}) {
  const leaf = opts.leaf ?? Math.max(2, Math.min(rx, ry) * 0.1);
  const count = Math.min(opts.max ?? 1800, Math.round((rx * ry * 3) / (leaf * leaf)));
  const lx = opts.lightX ?? -1;
  g.fillStyle = css(col.dark);
  g.beginPath();
  g.ellipse(x, y, rx * 0.9, ry * 0.88, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng());
    const px = x + Math.cos(a) * rx * d, py = y + Math.sin(a) * ry * d;
    const lf = clamp(0.55 + ((px - x) / rx) * 0.3 * lx - ((py - y) / ry) * 0.45 + rng.range(-0.22, 0.22), 0, 1);
    const c = lf < 0.5 ? mix(col.dark, col.mid, lf * 2) : mix(col.mid, col.light, (lf - 0.5) * 2);
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(px, py, leaf * rng.range(0.6, 1.1), leaf * rng.range(0.3, 0.5), rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  if (opts.flowers) {
    const fl = opts.flowers;
    const n = Math.round(count * (fl.density ?? 0.12));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.95;
      const px = x + Math.cos(a) * rx * d, py = y + Math.sin(a) * ry * d;
      drawBlossom(g, px, py, leaf * rng.range(0.45, 0.8) * (fl.size ?? 1), rng.pick(fl.colors), rng);
    }
  }
}
export function drawBlossom(g, x, y, r, color, rng, petals = 5) {
  const rot = rng() * Math.PI;
  g.fillStyle = css(darken(color, 0.15));
  for (let k = 0; k < petals; k++) {
    const a = rot + (k / petals) * Math.PI * 2;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.55, r * 0.36, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = css(lighten(color, 0.25));
  for (let k = 0; k < petals; k++) {
    const a = rot + (k / petals) * Math.PI * 2;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.42 - r * 0.06, y + Math.sin(a) * r * 0.42 - r * 0.08, r * 0.38, r * 0.24, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = css('#f6d860');
  g.beginPath();
  g.arc(x, y, r * 0.2, 0, Math.PI * 2);
  g.fill();
}

/** Picture frame with a procedural painting. kind: 'portrait'|'landscape'|'still'|'abstract'|'chess' */
export function drawFramed(g, rng, x, y, w, h, kind, o = {}) {
  const fw = o.frame ?? Math.min(w, h) * 0.09;
  const gold = o.color ?? '#b8892f';
  // drop shadow
  g.fillStyle = css('#000000', 0.35);
  g.fillRect(x + fw * 0.4, y + fw * 0.6, w, h);
  // frame
  g.fillStyle = linear(g, x, y, x + w, y + h, [[0, lighten(gold, 0.35)], [0.3, gold], [0.6, darken(gold, 0.3)], [1, lighten(gold, 0.1)]]);
  g.fillRect(x, y, w, h);
  g.strokeStyle = css(darken(gold, 0.5), 0.8);
  g.lineWidth = Math.max(0.5, fw * 0.12);
  g.strokeRect(x + fw * 0.35, y + fw * 0.35, w - fw * 0.7, h - fw * 0.7);
  g.strokeStyle = css(lighten(gold, 0.5), 0.6);
  g.strokeRect(x + fw * 0.15, y + fw * 0.15, w - fw * 0.3, h - fw * 0.3);
  const ix = x + fw, iy = y + fw, iw = w - fw * 2, ih = h - fw * 2;
  g.save();
  g.beginPath();
  g.rect(ix, iy, iw, ih);
  g.clip();
  const pal = o.palette;
  if (kind === 'portrait') {
    g.fillStyle = radial(g, ix + iw * 0.5, iy + ih * 0.4, 0, ih, [[0, pal?.[0] ?? '#4a3a2a'], [1, pal?.[1] ?? '#120c08']]);
    g.fillRect(ix, iy, iw, ih);
    const cx = ix + iw * 0.5;
    // shoulders & coat
    g.fillStyle = css(pal?.[2] ?? '#1a1410');
    g.beginPath();
    g.moveTo(ix - iw * 0.05, iy + ih);
    g.quadraticCurveTo(cx - iw * 0.45, iy + ih * 0.62, cx - iw * 0.12, iy + ih * 0.6);
    g.lineTo(cx + iw * 0.12, iy + ih * 0.6);
    g.quadraticCurveTo(cx + iw * 0.45, iy + ih * 0.62, ix + iw * 1.05, iy + ih);
    g.fill();
    // collar
    g.fillStyle = css('#e8e0d0', 0.85);
    g.beginPath();
    g.moveTo(cx - iw * 0.1, iy + ih * 0.6);
    g.lineTo(cx, iy + ih * 0.72);
    g.lineTo(cx + iw * 0.1, iy + ih * 0.6);
    g.fill();
    // face
    g.fillStyle = radial(g, cx - iw * 0.05, iy + ih * 0.4, 0, iw * 0.2, [[0, '#e0b090'], [1, '#8a5a40']]);
    g.beginPath();
    g.ellipse(cx, iy + ih * 0.42, iw * 0.14, ih * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css(pal?.[3] ?? '#2a1c12');
    g.beginPath();
    g.ellipse(cx, iy + ih * 0.33, iw * 0.15, ih * 0.08, 0, Math.PI, 0);
    g.fill();
    if (rng() < 0.6) { // whiskers
      g.fillStyle = css('#d8d0c0', 0.8);
      g.fillRect(cx - iw * 0.07, iy + ih * 0.49, iw * 0.14, ih * 0.02);
    }
  } else if (kind === 'landscape') {
    g.fillStyle = linear(g, 0, iy, 0, iy + ih, [[0, pal?.[0] ?? '#c8a870'], [0.55, pal?.[1] ?? '#e8d8b0'], [0.56, '#4a5a30'], [1, '#2a301a']]);
    g.fillRect(ix, iy, iw, ih);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = css(mix('#2a3a1a', '#6a7a4a', i / 4), 0.9);
      g.beginPath();
      g.moveTo(ix, iy + ih * (0.6 + i * 0.08));
      for (let k = 0; k <= 8; k++) g.lineTo(ix + (iw * k) / 8, iy + ih * (0.52 + i * 0.09) + Math.sin(k * 1.3 + i * 2) * ih * 0.04);
      g.lineTo(ix + iw, iy + ih);
      g.lineTo(ix, iy + ih);
      g.fill();
    }
    g.fillStyle = css('#1a2010');
    const tx = ix + iw * rng.range(0.2, 0.8);
    g.beginPath();
    g.ellipse(tx, iy + ih * 0.42, iw * 0.08, ih * 0.14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(tx - iw * 0.008, iy + ih * 0.5, iw * 0.016, ih * 0.1);
  } else if (kind === 'chess') {
    g.fillStyle = css('#1a1612');
    g.fillRect(ix, iy, iw, ih);
    const n = 6, cs = Math.min(iw, ih) * 0.8 / n;
    const bx = ix + (iw - cs * n) / 2, by = iy + (ih - cs * n) / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = css((i + j) % 2 ? '#2a4a2a' : '#3a6a3a');
      g.fillRect(bx + i * cs, by + j * cs, cs, cs);
      const v = hash1(i * 7 + j * 13 + 3);
      if (v < 0.4) {
        g.fillStyle = css(v < 0.2 ? '#f0ece0' : '#121212');
        g.beginPath();
        g.arc(bx + (i + 0.5) * cs, by + (j + 0.5) * cs, cs * 0.38, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (kind === 'abstract') {
    g.fillStyle = css(pal?.[0] ?? '#e8e0d0');
    g.fillRect(ix, iy, iw, ih);
    const cols = pal ?? ['#e8e0d0', '#c83a2a', '#1a3a6a', '#e8b830', '#1a1a1a'];
    for (let i = 0; i < 7; i++) {
      g.fillStyle = css(rng.pick(cols.slice(1)), 0.9);
      if (rng() < 0.5) g.fillRect(ix + rng() * iw * 0.8, iy + rng() * ih * 0.8, iw * rng.range(0.1, 0.4), ih * rng.range(0.1, 0.4));
      else {
        g.beginPath();
        g.arc(ix + rng() * iw, iy + rng() * ih, Math.min(iw, ih) * rng.range(0.08, 0.25), 0, Math.PI * 2);
        g.fill();
      }
    }
  } else { // still life
    g.fillStyle = radial(g, ix + iw * 0.4, iy + ih * 0.4, 0, ih, [[0, '#5a4a30'], [1, '#140e08']]);
    g.fillRect(ix, iy, iw, ih);
    g.fillStyle = css('#3a2a1a');
    g.fillRect(ix, iy + ih * 0.7, iw, ih * 0.3);
    const fr = [['#c83a20', 0.35], ['#e8b830', 0.55], ['#6a8a2a', 0.45], ['#7a2a5a', 0.62]];
    for (const [c, fx] of fr) {
      g.fillStyle = radial(g, ix + iw * fx - iw * 0.03, iy + ih * 0.62, 0, iw * 0.1, [[0, lighten(c, 0.4)], [1, darken(c, 0.4)]]);
      g.beginPath();
      g.arc(ix + iw * fx, iy + ih * 0.66, iw * 0.08, 0, Math.PI * 2);
      g.fill();
    }
  }
  // varnish sheen
  g.fillStyle = linear(g, ix, iy, ix + iw, iy + ih, [[0, '#ffffff', 0.08], [0.4, '#ffffff', 0], [1, '#000000', 0.25]]);
  g.fillRect(ix, iy, iw, ih);
  g.restore();
}

// ---------------------------------------------------------------------------
// Outdoor helpers
// ---------------------------------------------------------------------------

export function drawCloud(g, x, y, w, h, rng, col) {
  const n = Math.max(4, Math.round(w / (h * 0.55)));
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const bell = Math.sin(t * Math.PI);
    const r = h * (0.28 + 0.42 * bell) * rng.range(0.8, 1.15);
    puffs.push([x - w / 2 + w * t + rng.range(-0.3, 0.3) * (w / n), y - r * rng.range(0.55, 0.9), r]);
  }
  for (let i = 0; i < n - 2; i++) {
    const t = (i + 1) / n;
    const r = h * (0.2 + 0.3 * Math.sin(t * Math.PI)) * rng.range(0.8, 1.2);
    puffs.push([x - w / 2 + w * t, y - h * 0.55 - r * 0.4, r]);
  }
  const top = y - h * 1.1;
  g.save();
  g.beginPath();
  g.rect(x - w, top - h, w * 2, y - top + h);
  g.clip();
  g.beginPath();
  for (const p of puffs) {
    g.moveTo(p[0] + p[2], p[1]);
    g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
  }
  g.globalAlpha = col.alpha ?? 1;
  g.fillStyle = linear(g, 0, top, 0, y, [[0, col.light], [0.55, col.mid], [1, col.shade]]);
  g.fill();
  g.globalCompositeOperation = 'source-atop';
  for (const p of puffs) {
    const hx = p[0] - p[2] * 0.3, hy = p[1] - p[2] * 0.4, hr = p[2] * 0.9;
    g.fillStyle = radial(g, hx, hy, 0, hr, [[0, col.highlight ?? col.light, 0.7], [1, col.highlight ?? col.light, 0]]);
    g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
  }
  g.restore();
}

/** Night city skyline inside a rectangle (baked). Returns list of building tops for antenna lights. */
export function drawSkyline(g, rng, x, y, w, h, o = {}) {
  const horizon = y + h * (o.horizon ?? 0.78);
  const lit = o.lit ?? 0.35;
  const winCol = o.winCol ?? ['#ffd890', '#fff0c8', '#a8d0ff', '#ffc070'];
  const tops = [];
  const layers = o.layers ?? 3;
  for (let L = 0; L < layers; L++) {
    const depth = 1 - L / layers; // 1 = far
    const base = mix(o.far ?? '#1a2440', o.near ?? '#070a14', L / Math.max(1, layers - 1));
    let bx = x - rng.range(0, 40);
    while (bx < x + w) {
      const bw = rng.range(0.03, 0.09) * w * (0.6 + L * 0.3);
      const bh = h * rng.range(0.12, 0.6) * (0.5 + depth * 0.7) * (rng() < 0.12 ? 1.6 : 1);
      const top = horizon - bh;
      g.fillStyle = linear(g, 0, top, 0, horizon, [[0, lighten(base, 0.06)], [1, base]]);
      g.fillRect(bx, top, bw, bh + h);
      if (rng() < 0.25) { // spire/stepped top
        g.fillRect(bx + bw * 0.3, top - bh * 0.12, bw * 0.4, bh * 0.12 + 1);
        if (rng() < 0.5) g.fillRect(bx + bw * 0.48, top - bh * 0.25, Math.max(1, bw * 0.04), bh * 0.14);
        tops.push([bx + bw * 0.5, top - bh * 0.25]);
      } else tops.push([bx + bw * 0.5, top]);
      // windows
      const ws = Math.max(1.5, bw / rng.int(5, 12));
      const wh = ws * 0.8;
      for (let yy = top + ws; yy < horizon - ws; yy += ws * 1.6) {
        for (let xx = bx + ws * 0.5; xx < bx + bw - ws; xx += ws * 1.5) {
          if (rng() < lit * (0.6 + L * 0.3)) {
            g.fillStyle = css(rng.pick(winCol), rng.range(0.45, 0.95) * (0.6 + L * 0.2));
            g.fillRect(xx, yy, ws * 0.9, wh);
          }
        }
      }
      bx += bw + rng.range(0, 6);
    }
    // haze between layers
    g.fillStyle = linear(g, 0, horizon - h * 0.4, 0, horizon, [[0, o.haze ?? '#40306a', 0], [1, o.haze ?? '#40306a', 0.25 * depth]]);
    g.fillRect(x, horizon - h * 0.4, w, h * 0.4);
  }
  return { tops, horizon };
}

/** Starry sky dots (baked). */
export function drawStars(g, rng, x, y, w, h, n, alpha = 1) {
  for (let i = 0; i < n; i++) {
    const sx = x + rng() * w, sy = y + Math.pow(rng(), 1.5) * h;
    const r = rng.range(0.3, 1.2);
    g.fillStyle = css(rng.pick(['#ffffff', '#ffe8c8', '#c8d8ff']), alpha * rng.range(0.3, 1));
    g.fillRect(sx, sy, r, r);
  }
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

/** Walking silhouette (passers-by). h total height, phase walk cycle. */
export function drawWalker(g, x, footY, h, phase, look) {
  const dir = look.dir ?? 1;
  const u = h / 10;
  const bob = Math.abs(Math.cos(phase)) * u * 0.12;
  const hipY = footY - u * 4.8 + bob;
  const shY = footY - u * 8.2 + bob;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const leg = (side, col) => {
    const ph = phase + (side > 0 ? 0 : Math.PI);
    const th = Math.sin(ph) * 0.4;
    const bend = Math.max(0, Math.cos(ph)) * 0.6;
    const kx = x + Math.sin(th) * u * 2.4 * dir, ky = hipY + Math.cos(th) * u * 2.4;
    const sa = th - bend;
    const fx = kx + Math.sin(sa) * u * 2.4 * dir, fy = Math.min(footY, ky + Math.cos(sa) * u * 2.4);
    g.strokeStyle = css(col);
    g.lineWidth = u * 0.62;
    g.beginPath();
    g.moveTo(x, hipY);
    g.lineTo(kx, ky);
    g.lineTo(fx, fy);
    g.stroke();
  };
  const arm = (side, col) => {
    const sw = -Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 0.4;
    const ex = x + Math.sin(sw) * u * 1.6 * dir, ey = shY + u * 0.3 + Math.cos(sw) * u * 1.6;
    const hx = ex + Math.sin(sw * 1.3) * u * 1.5 * dir, hy = ey + Math.cos(sw * 1.3) * u * 1.5;
    g.strokeStyle = css(col);
    g.lineWidth = u * 0.5;
    g.beginPath();
    g.moveTo(x, shY + u * 0.3);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();
  };
  const far = darken(look.body, 0.25);
  leg(-1, darken(look.legs, 0.25));
  arm(-1, far);
  leg(1, look.legs);
  g.fillStyle = css(look.body);
  g.beginPath();
  if (look.coat) {
    g.moveTo(x - u * 0.9, shY);
    g.lineTo(x + u * 0.9, shY);
    g.lineTo(x + u * 1.1, hipY + u * 1.6);
    g.lineTo(x - u * 1.1, hipY + u * 1.6);
  } else {
    g.moveTo(x - u * 0.85, shY);
    g.lineTo(x + u * 0.85, shY);
    g.lineTo(x + u * 0.7, hipY + u * 0.3);
    g.lineTo(x - u * 0.7, hipY + u * 0.3);
  }
  g.closePath();
  g.fill();
  arm(1, look.body);
  g.fillStyle = css(look.skin ?? look.body);
  g.beginPath();
  g.ellipse(x + dir * u * 0.08, shY - u * 0.95, u * 0.55, u * 0.65, 0, 0, Math.PI * 2);
  g.fill();
  if (look.hat) {
    g.fillStyle = css(look.hat);
    g.beginPath();
    g.ellipse(x, shY - u * 1.4, u * 0.95, u * 0.18, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - u * 0.55, shY - u * 2.1, u * 1.1, u * 0.7);
  }
  if (look.umbrella) {
    g.strokeStyle = css('#111111');
    g.lineWidth = u * 0.15;
    g.beginPath();
    g.moveTo(x + dir * u * 0.6, shY + u * 1.6);
    g.lineTo(x + dir * u * 0.3, shY - u * 3);
    g.stroke();
    g.fillStyle = css(look.umbrella);
    g.beginPath();
    g.ellipse(x + dir * u * 0.3, shY - u * 2.8, u * 2.8, u * 1.3, 0, Math.PI, 0);
    g.fill();
  }
}

/** Seated / standing crowd silhouette blob (head + shoulders) for background patrons. */
export function drawPatron(g, x, y, h, col, o = {}) {
  const u = h / 10;
  g.fillStyle = css(col);
  g.beginPath();
  g.moveTo(x - u * 2.6, y);
  g.quadraticCurveTo(x - u * 2.7, y - u * 5.2, x - u * 1.0, y - u * 5.8);
  g.lineTo(x + u * 1.0, y - u * 5.8);
  g.quadraticCurveTo(x + u * 2.7, y - u * 5.2, x + u * 2.6, y);
  g.closePath();
  g.fill();
  g.fillRect(x - u * 0.45, y - u * 6.8, u * 0.9, u * 1.2);
  g.beginPath();
  g.ellipse(x + (o.turn ?? 0) * u * 0.2, y - u * 7.6, u * 1.0, u * 1.2, 0, 0, Math.PI * 2);
  g.fill();
  if (o.hair) {
    g.fillStyle = css(o.hair);
    g.beginPath();
    g.ellipse(x, y - u * 7.9, u * 1.08, u * 1.0, 0, Math.PI * 0.95, Math.PI * 2.05);
    g.fill();
    if (o.long) {
      g.beginPath();
      g.ellipse(x, y - u * 6.9, u * 1.25, u * 1.5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (o.rim) {
    g.strokeStyle = css(o.rim, o.rimA ?? 0.6);
    g.lineWidth = Math.max(0.6, u * 0.2);
    g.beginPath();
    g.ellipse(x, y - u * 7.6, u * 1.0, u * 1.2, 0, -1.6, -0.1);
    g.stroke();
    g.beginPath();
    g.moveTo(x + u * 1.0, y - u * 5.8);
    g.quadraticCurveTo(x + u * 2.7, y - u * 5.2, x + u * 2.6, y);
    g.stroke();
  }
}

/** Flame (candle-sized) centred at base (x, y), height h, flicker 0..1 phase. */
export function drawFlame(g, x, y, h, t, seed = 0) {
  const fl = Math.sin(t * 9 + seed) * 0.08 + Math.sin(t * 23 + seed * 3) * 0.05;
  const sway = Math.sin(t * 3.1 + seed) * h * 0.06;
  const hh = h * (1 + fl);
  const w = h * 0.26;
  g.fillStyle = radial(g, x, y - hh * 0.35, 0, hh * 0.7, [[0, '#fff8e0'], [0.35, '#ffd070'], [0.7, '#ff8020', 0.8], [1, '#ff4000', 0]]);
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x - w, y - hh * 0.15, x - w * 0.6 + sway * 0.5, y - hh * 0.7, x + sway, y - hh);
  g.bezierCurveTo(x + w * 0.6 + sway * 0.5, y - hh * 0.7, x + w, y - hh * 0.15, x, y);
  g.fill();
  g.fillStyle = css('#4060ff', 0.35);
  g.beginPath();
  g.ellipse(x, y - hh * 0.08, w * 0.35, hh * 0.1, 0, 0, Math.PI * 2);
  g.fill();
  return 1 + fl;
}

/** Candle with flame + glow (animated part). */
export function drawCandle(g, x, y, h, t, seed, o = {}) {
  const w = h * 0.28;
  if (!o.noBody) {
    g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [[0, o.wax ? darken(o.wax, 0.2) : '#d8c8a0'], [0.4, o.wax ?? '#f4ecd8'], [1, o.wax ? darken(o.wax, 0.35) : '#b8a888']]);
    g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = css('#ffe0a0', 0.5);
    g.beginPath();
    g.ellipse(x, y - h, w / 2, w * 0.15, 0, 0, Math.PI * 2);
    g.fill();
  }
  const k = drawFlame(g, x, y - h - h * 0.04, h * 0.42, t, seed);
  glow(g, x, y - h - h * 0.2, h * 1.6 * k, '#ffb050', 0.5);
  glow(g, x, y - h - h * 0.2, h * 0.5, '#fff0c0', 0.5);
}

/**
 * Multiply-tint a whole layer; transparent areas stay transparent (the
 * layer's own alpha is re-applied after the multiply).
 */
export function tintLayer(layer, color) {
  const c = layer.canvas;
  const mask = makeCanvas(c.width, c.height);
  mask.getContext('2d').drawImage(c, 0, 0);
  const g = layer.g;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = css(color);
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  g.restore();
}

/** Flower spike (delphinium, foxglove, lupin): stem from (x,y) up to height h, leaning by `lean` px. */
export function drawSpike(g, x, y, h, color, rng, lean = 0, kind = 'delph') {
  const top = [x + lean, y - h];
  g.strokeStyle = css('#3a6a2a');
  g.lineWidth = Math.max(0.7, h * 0.02);
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + lean * 0.2, y - h * 0.5, top[0], top[1]);
  g.stroke();
  const n = Math.max(5, Math.round(h / 4));
  for (let i = 0; i < n; i++) {
    const t = 0.35 + (i / n) * 0.65;
    const px = x + lean * t * t, py = y - h * t;
    const r = h * (kind === 'fox' ? 0.07 : 0.055) * (1.15 - t * 0.8);
    const c = mix(color, i % 2 ? '#ffffff' : '#000000', rng.range(0, 0.2));
    g.fillStyle = css(c);
    if (kind === 'fox') {
      g.beginPath();
      g.ellipse(px + r * 0.6 * (i % 2 ? 1 : -1), py, r * 0.75, r * 1.1, (i % 2 ? 0.5 : -0.5), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css(darken(color, 0.4));
      g.beginPath();
      g.arc(px + r * 0.6 * (i % 2 ? 1 : -1), py + r * 0.4, r * 0.25, 0, Math.PI * 2);
      g.fill();
    } else {
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.arc(px + sd * r * 0.7 + rng.range(-0.3, 0.3) * r, py + rng.range(-0.3, 0.3) * r, r, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = css(lighten(color, 0.35), 0.6);
      g.beginPath();
      g.arc(px - r * 0.3, py - r * 0.3, r * 0.45, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/**
 * Drifting smoke/haze band: a small, horizontally tileable canvas of soft
 * puffs, scrolled slowly and stretched over the room (one cheap blit per
 * frame instead of many large gradient fills).
 */
export function makeHaze(color, seed = 1) {
  const w = 256, h = 64;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  const col = rgb(color);
  for (let i = 0; i < 14; i++) {
    const x = rng() * w, y = h * rng.range(0.25, 0.75), r = h * rng.range(0.25, 0.5);
    for (const dx of [-w, 0, w]) {
      const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      gr.addColorStop(0, css(col, rng.range(0.4, 0.8)));
      gr.addColorStop(1, css(col, 0));
      g.fillStyle = gr;
      g.fillRect(x + dx - r * 1.6, y - r, r * 3.2, r * 2);
    }
  }
  return c;
}
/** Draw a haze band over y0..y1, scrolled by `off` (0..1). */
export function drawHaze(g, haze, W, y0, y1, off, alpha) {
  if (alpha <= 0.002) return;
  const ga = g.globalAlpha;
  g.globalAlpha = ga * Math.min(1, alpha);
  const tw = W * 1.4;
  let x = -(((off % 1) + 1) % 1) * tw;
  for (; x < W; x += tw) g.drawImage(haze, x, y0, tw, y1 - y0);
  g.globalAlpha = ga;
}

/** Soft drifting haze puff (normal blending) from a cached sprite; cheap even at 4K. */
export function hazePuff(g, x, y, rx, ry, color, alpha) {
  if (alpha <= 0.002) return;
  const c = rgb(color);
  const key = 'haze:' + c.map((v) => v | 0).join(',');
  const sp = cachedCanvas(key, 64, 64, (cg, w, h) => {
    const gr = cg.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      gr.addColorStop(t, css(c, Math.exp(-t * t * 4) * (1 - t)));
    }
    cg.fillStyle = gr;
    cg.fillRect(0, 0, w, h);
  });
  const ga = g.globalAlpha;
  g.globalAlpha = ga * Math.min(1, alpha);
  g.drawImage(sp, x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = ga;
}
