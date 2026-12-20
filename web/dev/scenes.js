// Dev preview for the venue backdrops. Not shipped.
import { VENUES, VENUE_INFO, createScene, createTableFront, drawVenueThumbnail } from '../js/art/scenes.js';

const q = new URLSearchParams(location.search);
let venue = q.get('venue') || 'garden';
let variant = +(q.get('variant') || 0);
let layoutMode = q.get('layout') || 'game';
let size = q.get('size') || 'fit';
let showBoard = q.get('board') !== '0';
if (q.get('shot')) document.body.classList.add('shot');

const stage = document.getElementById('stage');
const bg = document.getElementById('bg');
const front = document.getElementById('front');
const charC = document.getElementById('char');
const board = document.getElementById('board');
const statsEl = document.getElementById('stats');

const SIZES = { fit: null, phone: [390, 844], tablet: [1024, 768], desktop: [1920, 1080] };

let scene = null, tfront = null;

function stageSize() {
  const s = SIZES[size];
  if (!s) return [innerWidth, innerHeight];
  return s;
}

function computeLayout(W, H) {
  if (layoutMode === 'default') return null;
  let bw, bx, by;
  if (W / H > 1.1) {
    bw = Math.min(H * 0.6, W * 0.46);
    bx = (W - bw) / 2;
    by = H - bw - H * 0.05;
  } else {
    bw = Math.min(W * 0.94, H * 0.5);
    bx = (W - bw) / 2;
    by = H * 0.93 - bw;
  }
  const tableTop = by + bw * (W / H > 1.1 ? 0.2 : 0.08);
  return { w: W, h: H, tableTop, boardRect: { x: bx, y: by, w: bw, h: bw } };
}

function drawFakes(W, H, layout) {
  const l = layout || { tableTop: 0.6 * H, boardRect: (() => { const b = 0.8 * Math.min(W, H); return { x: (W - b) / 2, y: (H - b) / 2, w: b, h: b }; })() };
  const b = l.boardRect;
  // board
  board.style.display = showBoard ? 'block' : 'none';
  board.style.left = b.x + 'px'; board.style.top = b.y + 'px';
  board.style.width = b.w + 'px'; board.style.height = b.h + 'px';
  board.width = Math.round(b.w); board.height = Math.round(b.h);
  const g = board.getContext('2d');
  g.fillStyle = VENUE_INFO[venue].feltColor; g.fillRect(0, 0, b.w, b.h);
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) { const p = (b.w * i) / 8; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, b.h); g.moveTo(0, p); g.lineTo(b.w, p); g.stroke(); }
  for (const [c, r, col] of [[3, 3, '#f2efe6'], [4, 4, '#f2efe6'], [3, 4, '#151515'], [4, 3, '#151515'], [2, 3, '#151515']]) {
    g.fillStyle = col; g.beginPath(); g.arc((c + 0.5) * b.w / 8, (r + 0.5) * b.h / 8, b.w / 20, 0, 7); g.fill();
  }
  // character silhouette behind the table edge
  const dpr = Math.min(2, devicePixelRatio);
  charC.width = W * dpr; charC.height = H * dpr;
  const c = charC.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const ch = Math.min(H * 0.42, W * 0.9), cx = W / 2, base = l.tableTop + ch * 0.1;
  c.fillStyle = 'rgba(30,24,40,0.92)';
  c.beginPath();
  c.moveTo(cx - ch * 0.32, base);
  c.quadraticCurveTo(cx - ch * 0.34, base - ch * 0.55, cx - ch * 0.12, base - ch * 0.62);
  c.lineTo(cx + ch * 0.12, base - ch * 0.62);
  c.quadraticCurveTo(cx + ch * 0.34, base - ch * 0.55, cx + ch * 0.32, base);
  c.fill();
  c.beginPath(); c.ellipse(cx, base - ch * 0.78, ch * 0.12, ch * 0.15, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,200,120,.5)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(cx, base - ch * 0.78, ch * 0.12, ch * 0.15, 0, -1.4, 0.2); c.stroke();
}

function build() {
  const [W, H] = stageSize();
  stage.style.width = W + 'px';
  stage.style.height = H + 'px';
  if (scene) scene.destroy();
  if (tfront) tfront.destroy();
  scene = createScene(bg, venue, { variant });
  tfront = createTableFront(front, venue, { variant });
  const layout = computeLayout(W, H);
  scene.setLayout(layout);
  tfront.setLayout(layout);
  drawFakes(W, H, layout);
  scene.start();
  tfront.start();
  ui();
  window.__ready = true;
}

function btn(parent, label, on, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  if (on) b.className = 'on';
  b.onclick = fn;
  parent.appendChild(b);
}
function ui() {
  const v = document.getElementById('venues'); v.innerHTML = '';
  for (const id of VENUES) btn(v, VENUE_INFO[id].name.en, id === venue, () => { venue = id; build(); });
  const r = document.getElementById('variants'); r.innerHTML = 'variant ';
  for (let i = 0; i < 5; i++) btn(r, String(i), i === variant, () => { variant = i; scene.setVariant(i); tfront.setVariant(i); ui(); });
  const sz = document.getElementById('sizes'); sz.innerHTML = 'size ';
  for (const k of Object.keys(SIZES)) btn(sz, k, k === size, () => { size = k; build(); });
  document.getElementById('layoutBtn').textContent = 'layout: ' + layoutMode;
}
document.getElementById('layoutBtn').onclick = () => { layoutMode = layoutMode === 'game' ? 'default' : 'game'; build(); };
document.getElementById('hideBoard').onclick = () => { showBoard = !showBoard; build(); };
document.getElementById('thumbBtn').onclick = () => {
  const t = document.getElementById('thumbs');
  if (t.style.display === 'block') { t.style.display = 'none'; return; }
  t.innerHTML = '';
  t.style.display = 'block';
  for (const id of VENUES) for (let i = 0; i < 5; i++) {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 200;
    t.appendChild(c);
    drawVenueThumbnail(c, id, i);
  }
};
addEventListener('resize', () => { if (size === 'fit') build(); });

// frame-time meter
let last = performance.now(), acc = 0, n = 0, worst = 0;
function meter(now) {
  const dt = now - last; last = now;
  acc += dt; n++; worst = Math.max(worst, dt);
  if (acc > 1000) {
    statsEl.textContent = `${(acc / n).toFixed(1)} ms/frame avg, worst ${worst.toFixed(1)} ms, bake ${scene ? '' : ''}`;
    window.__frame = { avg: acc / n, worst };
    acc = 0; n = 0; worst = 0;
  }
  requestAnimationFrame(meter);
}
requestAnimationFrame(meter);
window.__timeBuild = () => { const t0 = performance.now(); scene.renderOnce(); return performance.now() - t0; };
build();
