// Procedural, animated venue backdrops for Ruthless Reversi.
//
// Every venue is painted with Canvas 2D at runtime (no image files, no
// fetches). The static room and the table are baked into an offscreen layer
// whenever the size, layout or variant changes; per frame only that layer is
// blitted and the small animated parts (fire, steam, rain, neon, traffic,
// dust ...) are drawn on top, so it stays at 60 fps on phones.
//
// Public API
//   VENUES                                  ordered venue ids
//   VENUE_INFO                              { [id]: { name, blurb, accent, ambient, feltColor, wood } }
//   createScene(canvas, venueId, opts)      -> { start, stop, resize, setVariant, setLayout, destroy, info, renderOnce }
//   createTableFront(canvas, venueId, opts) -> same shape; only the far table lip (hides a seated character's waist)
//   drawVenueThumbnail(canvas, venueId, variant)
//
// A venue module (./scene/<id>.js) exports a definition object:
//   { id, cam: {...makeCam options} | (env) => opts,
//     table: { ...table style },            see ./scene/table.js
//     setup(env, cam) -> st                 layout + animated state
//     bake(g, env, cam, st)                 the room (whole canvas; the table is painted over it)
//     update?(dt, env, st)                  advance animation
//     drawBack?(g, env, cam, st)            animated parts that never reach the table (unclipped, cheap)
//     draw?(g, env, cam, st)                animated room parts (clipped above the table)
//     drawOver?(g, env, cam, st)            animated parts over everything (dust in light beams ...)
//     dof?: 0..1 }                          strength of the soft focus on the room

import { makeRng, makeLayer, makeCam, blurred, applyGrain, radial, css, makeCanvas, clamp } from './scene/kit.js';
import { tableGeom, bakeTable, drawTableAnim, tablePath } from './scene/table.js';
import garden from './scene/garden.js';
import cafe from './scene/cafe.js';
import livingroom from './scene/livingroom.js';
import gameroom from './scene/gameroom.js';
import bar from './scene/bar.js';
import club from './scene/club.js';
import lounge from './scene/lounge.js';
import penthouse from './scene/penthouse.js';

const DEFS = { garden, cafe, livingroom, gameroom, bar, club, lounge, penthouse };

export const VENUES = ['garden', 'cafe', 'livingroom', 'gameroom', 'bar', 'club', 'lounge', 'penthouse'];

export const VENUE_INFO = {
  garden: {
    name: { en: 'The Cottage Garden', sv: 'Stugträdgården' },
    blurb: {
      en: 'A sunlit stone patio among roses, hedges and a humming greenhouse.',
      sv: 'En solig stenterrass bland rosor, häckar och ett surrande växthus.',
    },
    accent: '#7fb34a', ambient: '#fff1c8', feltColor: '#2f6b3a', wood: '#9a6a3c',
  },
  cafe: {
    name: { en: 'Café Noir', sv: 'Café Noir' },
    blurb: {
      en: 'Espresso steam, warm pastries and a rainy street beyond the glass.',
      sv: 'Espressoånga, varma bakverk och en regnig gata bakom rutan.',
    },
    accent: '#d08a3c', ambient: '#ffd9a0', feltColor: '#2e5a4a', wood: '#6b4127',
  },
  livingroom: {
    name: { en: 'The Living Room', sv: 'Vardagsrummet' },
    blurb: {
      en: 'A crackling fire, a sleeping cat and snow drifting past the window.',
      sv: 'En sprakande brasa, en sovande katt och snö som singlar förbi fönstret.',
    },
    accent: '#e0794a', ambient: '#ffc890', feltColor: '#355e44', wood: '#a87a4e',
  },
  gameroom: {
    name: { en: 'Pixel Palace', sv: 'Pixelpalatset' },
    blurb: {
      en: 'Glowing arcade cabinets, buzzing neon and the clatter of pinball.',
      sv: 'Glödande arkadmaskiner, surrande neon och flipperns smatter.',
    },
    accent: '#ff3fbf', ambient: '#a070ff', feltColor: '#1f3a6a', wood: '#3a2a4a',
  },
  bar: {
    name: { en: 'The Black Horse', sv: 'Svarta Hästen' },
    blurb: {
      en: 'A dim old pub where bottles glint and the jukebox hums low.',
      sv: 'En dunkel gammal pub där flaskorna glimmar och jukeboxen nynnar.',
    },
    accent: '#e0a040', ambient: '#ffb060', feltColor: '#24503a', wood: '#4a2a18',
  },
  club: {
    name: { en: 'The Gentlemen\'s Club', sv: 'Herrklubben' },
    blurb: {
      en: 'Oak panels, leather chesterfields and a clock that never forgives.',
      sv: 'Ekpaneler, chesterfieldfåtöljer och en klocka som aldrig förlåter.',
    },
    accent: '#c9a050', ambient: '#ffd8a0', feltColor: '#1f4a32', wood: '#5a3418',
  },
  lounge: {
    name: { en: 'Blue Note Lounge', sv: 'Blue Note Lounge' },
    blurb: {
      en: 'Velvet booths, candlelight and a saxophone waiting in the spotlight.',
      sv: 'Sammetsbås, levande ljus och en saxofon som väntar i strålkastarljuset.',
    },
    accent: '#4a8aff', ambient: '#ff9a70', feltColor: '#1e3550', wood: '#2a1a24',
  },
  penthouse: {
    name: { en: 'The Ruthless Tower', sv: 'Det Hänsynslösa Tornet' },
    blurb: {
      en: 'Marble, gold and a storm-lit city far below: the final table.',
      sv: 'Marmor, guld och en stormupplyst stad långt nedanför: det sista bordet.',
    },
    accent: '#d4af37', ambient: '#b8c8ff', feltColor: '#14261e', wood: '#1a1a1a',
  },
};

const MAX_DPR = 2;
const MAX_BACKING = 3840;

function prefersReducedMotion() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function defaultLayout(W, H) {
  const bw = 0.8 * Math.min(W, H);
  return { w: W, h: H, tableTop: 0.6 * H, boardRect: { x: (W - bw) / 2, y: (H - bw) / 2, w: bw, h: bw } };
}

function normLayout(l, W, H) {
  const d = defaultLayout(W, H);
  if (!l) return d;
  const b = l.boardRect || d.boardRect;
  return {
    w: W, h: H,
    tableTop: clamp(Number.isFinite(l.tableTop) ? l.tableTop : d.tableTop, H * 0.2, H * 0.92),
    boardRect: { x: +b.x || 0, y: +b.y || 0, w: Math.max(1, +b.w || 1), h: Math.max(1, +b.h || 1) },
  };
}

// ---------------------------------------------------------------------------
// Core builder shared by the backdrop, the table-front strip and thumbnails
// ---------------------------------------------------------------------------

function makeCore(venueId, opts) {
  const def = DEFS[venueId] || DEFS.garden;
  const env = {
    W: 1, H: 1, dpr: 1, s: 1, t: 0,
    variant: clamp((opts.variant | 0), 0, 4),
    reduced: opts.reducedMotion ?? prefersReducedMotion(),
    layout: null,
    pm: 1,
  };
  const core = { def, env, st: null, cam: null, back: null, geom: null };

  core.build = function build(W, H, dpr, layout) {
    env.W = W; env.H = H; env.dpr = dpr;
    env.layout = normLayout(layout, W, H);
    env.s = Math.min(H / 1080, W / 620);
    env.pm = (env.reduced ? 0.45 : 1) * clamp((W * H) / (1920 * 1080), 0.45, 1.4);
    env.rng = makeRng(0x5eed + VENUES.indexOf(venueId) * 977 + env.variant * 131);
    const camOpts = typeof def.cam === 'function' ? def.cam(env) : def.cam || {};
    const cam = makeCam(env, camOpts);
    core.cam = cam;
    core.st = def.setup(env, cam);
    const geom = tableGeom(env, cam, def.table);
    core.geom = geom;
    const back = makeLayer(W, H, dpr);
    const g = back.g;
    def.bake(g, env, cam, core.st);
    softFocus(back, env, def.dof ?? 0.6);
    bakeTable(g, env, cam, def.table, geom, back, core.st.tableTint);
    applyGrain(g, 0, 0, W, H, 0.045);
    // vignette
    const r = Math.hypot(W, H) / 2;
    g.fillStyle = radial(g, W / 2, H * 0.45, r * 0.4, r * 1.08, [[0, '#000000', 0], [0.6, '#000000', 0.22], [1, '#000000', def.vignette ?? 0.6]]);
    g.fillRect(0, 0, W, H);
    core.back = back;
  };

  core.update = function update(dt) {
    if (!core.st) return;
    dt = Math.min(0.1, Math.max(0, dt || 0));
    if (env.reduced) dt *= 0.35;
    env.t += dt;
    if (def.update) def.update(dt, env, core.st, core.cam);
  };

  core.render = function render(g) {
    if (!core.back) return;
    const { W, H, dpr } = env;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.drawImage(core.back.canvas, 0, 0, W, H);
    // unclipped pass for things that never reach the table (cheaper than
    // drawing through the table clip mask)
    if (def.drawBack) def.drawBack(g, env, core.cam, core.st);
    if (def.draw) {
      g.save();
      g.beginPath();
      g.rect(0, 0, W, H);
      tablePath(g, core.geom);
      g.clip('evenodd');
      def.draw(g, env, core.cam, core.st);
      g.restore();
    }
    drawTableAnim(g, env, core.geom);
    if (def.drawOver) {
      g.save();
      def.drawOver(g, env, core.cam, core.st);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  };
  return core;
}

/** Soft focus on the room: blend in a blurred copy, more strongly behind the board. */
function softFocus(layer, env, amount) {
  if (amount <= 0) return;
  const { W, H, dpr, layout } = env;
  const b = layout.boardRect;
  const blur = blurred(layer.canvas, 2.4 * Math.max(1, dpr * Math.min(1.4, env.s * 1.2)));
  const tmp = makeCanvas(layer.canvas.width, layer.canvas.height);
  const tg = tmp.getContext('2d');
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(blur, 0, 0, tmp.width, tmp.height);
  tg.setTransform(dpr, 0, 0, dpr, 0, 0);
  tg.globalCompositeOperation = 'destination-in';
  const cx = b.x + b.w / 2, cy = Math.min(b.y + b.h / 2, layout.tableTop - H * 0.08);
  const r = Math.max(b.w, b.h) * 0.85 + H * 0.1;
  tg.fillStyle = radial(tg, cx, cy, 0, r * 1.4, [[0, '#000000', amount * 0.95], [0.5, '#000000', amount * 0.75], [1, '#000000', amount * 0.45]]);
  tg.fillRect(0, 0, W, H);
  const g = layer.g;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(tmp, 0, 0);
  g.restore();
  // darken a little behind the board / character so the play area pops
  g.fillStyle = radial(g, cx, cy, 0, r, [[0, '#000000', 0.26 * amount], [0.6, '#000000', 0.12 * amount], [1, '#000000', 0]]);
  g.fillRect(0, 0, W, H);
}

function measure(canvas, quality = 1) {
  const W = Math.max(1, Math.round(canvas.clientWidth || canvas.width || 1));
  const H = Math.max(1, Math.round(canvas.clientHeight || canvas.height || 1));
  let dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  dpr = Math.min(dpr, MAX_DPR, MAX_BACKING / W, MAX_BACKING / H) * quality;
  return { W, H, dpr: Math.max(Math.min(0.5, 1280 / Math.max(W, H)), dpr) };
}

// cache shared between a backdrop and its table-front strip
const shared = new Map();

function makeController(canvas, venueId, opts, mode) {
  const g = canvas.getContext('2d');
  let core = makeCore(venueId, opts);
  let layout = null;
  let size = null;
  let dirty = true;
  let running = false;
  let raf = 0;
  let last = 0;
  let lastBuild = 0;
  let frames = 0;
  let paintedBack = null;
  // adaptive resolution: if the device cannot keep up, render the (soft
  // focused) backdrop with fewer pixels; CSS scales it back up
  let quality = 1;
  let slowSum = 0, slowN = 0;
  const key = canvas;

  function rebuild() {
    size = measure(canvas, quality);
    if (mode === 'front') {
      // reuse a backdrop's bake when one exists for the same venue/size/layout
      // (adopting its resolution, which may have been lowered adaptively)
      const sig = signature();
      let src = null;
      for (const v of shared.values()) if (v.sig === sig) src = v.core;
      if (src) {
        core = src;
        size = { ...size, dpr: src.env.dpr };
      } else {
        core = makeCore(venueId, { ...opts, variant: core.env.variant });
        core.build(size.W, size.H, size.dpr, layout);
      }
    } else {
      core.build(size.W, size.H, size.dpr, layout);
      shared.set(key, { sig: signature(), core });
    }
    const bw = Math.round(size.W * size.dpr), bh = Math.round(size.H * size.dpr);
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    dirty = false;
    lastBuild = performance.now();
  }

  function signature() {
    const l = layout ? JSON.stringify([layout.tableTop, layout.boardRect]) : '-';
    return [venueId, core.env.variant, size.W, size.H, l].join('|');
  }

  function paint() {
    if (mode === 'front') return paintFront();
    core.render(g);
  }

  function paintFront() {
    const { W, H, dpr } = core.env;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!core.back) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tt = core.env.layout.tableTop;
    g.save();
    g.beginPath();
    g.rect(0, tt - 1, W, H * 0.042 + 1);
    g.clip();
    g.beginPath();
    tablePath(g, core.geom);
    g.clip();
    g.drawImage(core.back.canvas, 0, 0, W, H);
    g.restore();
    paintedBack = core.back;
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(frame);
    frames++;
    if ((frames & 31) === 0) {
      const m = measure(canvas, quality);
      if (!size || m.W !== size.W || m.H !== size.H || (mode !== 'front' && Math.abs(m.dpr - size.dpr) > 0.01)) dirty = true;
    }
    if (dirty && (!core.back || now - lastBuild > 120)) rebuild();
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    if (mode !== 'front' && dt < 0.25 && !dirty) {
      slowSum += dt;
      slowN++;
      if (slowN >= 90) {
        const avg = slowSum / slowN;
        slowSum = 0;
        slowN = 0;
        if (avg > 0.026 && quality > 0.45 && size && size.W * size.dpr > 1400) {
          quality *= 0.75;
          dirty = true;
        }
      }
    }
    if (mode === 'front') {
      if (core.back !== paintedBack) {
        // the shared backdrop was rebuilt (resize / adaptive resolution)
        for (const v of shared.values()) if (v.core === core) { rebuild(); break; }
        paintFront();
      }
      return;
    }
    core.update(dt);
    paint();
  }

  const api = {
    info: { id: venueId, ...VENUE_INFO[venueId] },
    start() {
      if (running) return;
      running = true;
      last = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    resize() {
      dirty = true;
      if (!running) api.renderOnce();
    },
    setVariant(n) {
      const v = clamp(n | 0, 0, 4);
      if (v === core.env.variant) return;
      if (mode === 'front') core = makeCore(venueId, { ...opts, variant: v });
      core.env.variant = v;
      dirty = true;
      if (!running) api.renderOnce();
    },
    setLayout(l) {
      layout = l ? { tableTop: l.tableTop, boardRect: l.boardRect ? { ...l.boardRect } : undefined } : null;
      dirty = true;
      if (!running) api.renderOnce();
    },
    /** Build if needed and paint a single frame (also used when stopped). */
    renderOnce() {
      if (dirty || !core.back) rebuild();
      if (mode !== 'front' && core.env.t === 0) for (let i = 0; i < 30; i++) core.update(1 / 30);
      paint();
    },
    destroy() {
      api.stop();
      shared.delete(key);
      core = makeCore(venueId, opts);
    },
    /** For diagnostics: time (ms) of the last bake. */
    get stats() {
      return { lastBuild, size };
    },
  };
  api.info.id = venueId;
  return api;
}

export function createScene(canvas, venueId, opts = {}) {
  if (!DEFS[venueId]) venueId = 'garden';
  return makeController(canvas, venueId, opts, 'scene');
}

export function createTableFront(canvas, venueId, opts = {}) {
  if (!DEFS[venueId]) venueId = 'garden';
  return makeController(canvas, venueId, opts, 'front');
}

/** Paint a static thumbnail of a venue into canvas (uses canvas.width/height as CSS px). */
export function drawVenueThumbnail(canvas, venueId, variant = 0) {
  if (!DEFS[venueId]) venueId = 'garden';
  const W = canvas.width, H = canvas.height;
  const core = makeCore(venueId, { variant, reducedMotion: false });
  // no board: show the room with the table low in the frame
  const bw = Math.min(W, H) * 0.001;
  core.build(W, H, 1, { tableTop: H * 0.8, boardRect: { x: W / 2 - bw / 2, y: H * 0.95, w: bw, h: bw } });
  for (let i = 0; i < 45; i++) core.update(1 / 30);
  const g = canvas.getContext('2d');
  core.render(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  void css;
}
