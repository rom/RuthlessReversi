// Ruthless Reversi: the rules engine.
//
// Pure functions and plain data, shared by the game, the AI worker and the
// Node tests. A position is a flat Int8Array of size*size cells:
//   0 = empty, 1 = black, 2 = white, 3 = blocked (no square)
// Black always means "the first colour" and white "the second"; which one
// moves first is part of the rule set.
//
// Variants are presets of rule options; every option can also be overridden
// for a custom game:
//   size     6 | 8 | 10 | 12
//   opening  'cross'    standard Othello start (white d4/e5, black e4/d5)
//            'parallel' the two colours side by side
//            'free'     the original 1883 Reversi start: the first four discs
//                       are placed one by one on the centre squares, no flips
//            'random'   one of cross / parallel at random
//   shape    'square' | 'octagon' (three squares cut from every corner)
//   holes    number of blocked "black hole" squares (placed symmetrically)
//   misere   true = the player with FEWER discs wins (Anti-Reversi)
//   clock    seconds per player (0 = no clock); running out of time loses
//   scoring  'count'   the discs on the board decide
//            'empties' empty squares are given to the winner (tournament rule)
//   first    1 | 2: which colour moves first

export const EMPTY = 0, BLACK = 1, WHITE = 2, BLOCK = 3;
export const other = (c) => 3 - c;

export const VARIANT_IDS = ['classic', 'reversi', 'anti', 'mini', 'grand', 'octagon', 'blackhole', 'blitz'];

export const VARIANTS = {
  classic:   { size: 8,  opening: 'cross',  shape: 'square',  holes: 0, misere: false, clock: 0,   scoring: 'empties', first: BLACK },
  reversi:   { size: 8,  opening: 'free',   shape: 'square',  holes: 0, misere: false, clock: 0,   scoring: 'count',   first: BLACK },
  anti:      { size: 8,  opening: 'cross',  shape: 'square',  holes: 0, misere: true,  clock: 0,   scoring: 'count',   first: BLACK },
  mini:      { size: 6,  opening: 'cross',  shape: 'square',  holes: 0, misere: false, clock: 0,   scoring: 'empties', first: BLACK },
  grand:     { size: 10, opening: 'cross',  shape: 'square',  holes: 0, misere: false, clock: 0,   scoring: 'empties', first: BLACK },
  octagon:   { size: 8,  opening: 'cross',  shape: 'octagon', holes: 0, misere: false, clock: 0,   scoring: 'empties', first: BLACK },
  blackhole: { size: 8,  opening: 'cross',  shape: 'square',  holes: 2, misere: false, clock: 0,   scoring: 'empties', first: BLACK },
  blitz:     { size: 8,  opening: 'cross',  shape: 'square',  holes: 0, misere: false, clock: 120, scoring: 'empties', first: BLACK },
};

export const OPTION_VALUES = {
  size: [6, 8, 10, 12],
  opening: ['cross', 'parallel', 'free', 'random'],
  shape: ['square', 'octagon'],
  holes: [0, 1, 2, 4],
  misere: [false, true],
  clock: [0, 60, 120, 300, 600],
  scoring: ['count', 'empties'],
  first: [BLACK, WHITE],
};

/** A complete rule set: a variant preset with optional overrides. */
export function makeRules(variant = 'classic', overrides = {}) {
  const base = VARIANTS[variant] || VARIANTS.classic;
  const r = { variant: VARIANTS[variant] ? variant : 'classic', ...base };
  for (const k of Object.keys(OPTION_VALUES)) {
    if (overrides[k] !== undefined && OPTION_VALUES[k].includes(overrides[k])) r[k] = overrides[k];
  }
  if (r.size < 8 && r.shape === 'octagon') r.shape = 'square';
  return r;
}

// ---- geometry ----------------------------------------------------------------

const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const geoCache = new Map();

/**
 * Board geometry for a size and blocked-square mask: for every cell the rays
 * (lists of cell indices) in the eight directions, stopping at the edge or a
 * blocked square, plus each cell's positional "role".
 */
export function geometry(size, blocked) {
  const key = size + ':' + blocked.join(',');
  let g = geoCache.get(key);
  if (g) return g;
  const n = size * size;
  const isBlocked = new Uint8Array(n);
  for (const b of blocked) isBlocked[b] = 1;
  const rays = new Array(n);
  const neighbours = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % size, y = (i / size) | 0;
    const rs = [];
    const nb = [];
    if (!isBlocked[i]) {
      for (const [dx, dy] of DIRS) {
        const ray = [];
        let cx = x + dx, cy = y + dy;
        while (cx >= 0 && cy >= 0 && cx < size && cy < size && !isBlocked[cy * size + cx]) {
          ray.push(cy * size + cx);
          cx += dx; cy += dy;
        }
        if (ray.length) { nb.push(ray[0]); }
        if (ray.length >= 2) rs.push(Int16Array.from(ray));
      }
    }
    rays[i] = rs;
    neighbours[i] = Int16Array.from(nb);
  }
  const playable = [];
  for (let i = 0; i < n; i++) if (!isBlocked[i]) playable.push(i);
  g = { size, n, rays, neighbours, isBlocked, playable, roles: roles(size, isBlocked, neighbours) };
  geoCache.set(key, g);
  return g;
}

/**
 * Positional role of every square, generalised to any size and shape:
 * a "corner" is a playable square that can never be flipped (fewer than one
 * neighbour on each axis line), X-squares touch a corner diagonally, C-squares
 * touch a corner along an edge, then edges and the inner squares.
 */
function roles(size, isBlocked, neighbours) {
  const n = size * size;
  const role = new Array(n).fill('inner');
  const free = (x, y) => x >= 0 && y >= 0 && x < size && y < size && !isBlocked[y * size + x];
  const corner = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (isBlocked[i]) { role[i] = 'blocked'; continue; }
    const x = i % size, y = (i / size) | 0;
    // a square is stable from the start when on every line through it at
    // least one side is closed: then it can never be bracketed
    let closedLines = 0;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      if (!free(x + dx, y + dy) || !free(x - dx, y - dy)) closedLines++;
    }
    if (closedLines === 4) { role[i] = 'corner'; corner[i] = 1; }
    else if (closedLines >= 1 && (!free(x + 1, y) || !free(x - 1, y) || !free(x, y + 1) || !free(x, y - 1))) role[i] = 'edge';
  }
  for (let i = 0; i < n; i++) {
    if (corner[i]) {
      const x = i % size, y = (i / size) | 0;
      for (const j of neighbours[i]) {
        if (corner[j]) continue;
        const jx = j % size, jy = (j / size) | 0;
        if (jx !== x && jy !== y) role[j] = 'x';
        else if (role[j] === 'edge') role[j] = 'c';
      }
    }
  }
  return role;
}

// ---- deterministic random numbers --------------------------------------------

export function rng(seed) {
  let a = (seed >>> 0) || 0x2545f491;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- setting up a game -----------------------------------------------------------

function blockedSquares(rules, rand) {
  const s = rules.size;
  const out = new Set();
  if (rules.shape === 'octagon') {
    const cut = s >= 10 ? 4 : 3; // a triangle of cells is removed at each corner
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = Math.min(x, s - 1 - x), dy = Math.min(y, s - 1 - y);
      if (dx + dy < cut - 1) out.add(y * s + x);
    }
  }
  const c0 = s / 2 - 1;
  const nearCentre = (x, y) => x >= c0 - 1 && x <= c0 + 2 && y >= c0 - 1 && y <= c0 + 2;
  let placed = 0, guard = 0;
  while (placed < rules.holes && guard++ < 1000) {
    const x = Math.floor(rand() * s), y = Math.floor(rand() * s);
    // holes stay off the centre and the outer edge, so corners stay corners
    if (nearCentre(x, y) || x === 0 || y === 0 || x === s - 1 || y === s - 1) continue;
    const i = y * s + x, mirror = (s - 1 - y) * s + (s - 1 - x); // point symmetric partner
    if (out.has(i) || out.has(mirror)) continue;
    out.add(i); placed++;
    if (placed < rules.holes && mirror !== i) { out.add(mirror); placed++; }
  }
  return [...out].sort((a, b) => a - b);
}

/** Centre 2×2 squares (top-left, top-right, bottom-left, bottom-right). */
export function centreSquares(size) {
  const c = size / 2 - 1;
  return [c * size + c, c * size + c + 1, (c + 1) * size + c, (c + 1) * size + c + 1];
}

/**
 * A new game. seed makes random openings and black holes reproducible.
 * Returns the mutable game state used by every other function.
 */
export function newGame(rules, seed = 1) {
  const rand = rng(seed);
  const s = rules.size;
  const blocked = blockedSquares(rules, rand);
  const geo = geometry(s, blocked);
  const cells = new Int8Array(s * s);
  for (const b of blocked) cells[b] = BLOCK;
  let opening = rules.opening;
  if (opening === 'random') opening = rand() < 0.5 ? 'cross' : 'parallel';
  const [tl, tr, bl, br] = centreSquares(s);
  if (opening === 'cross') {
    cells[tl] = WHITE; cells[br] = WHITE; cells[tr] = BLACK; cells[bl] = BLACK;
  } else if (opening === 'parallel') {
    cells[tl] = BLACK; cells[tr] = BLACK; cells[bl] = WHITE; cells[br] = WHITE;
  }
  return {
    rules: { ...rules, opening },
    seed,
    size: s,
    geo,
    cells,
    toMove: rules.first || BLACK,
    setup: opening === 'free' ? 4 : 0, // discs still to be placed in the free opening
    passes: 0,
    over: false,
    timeout: 0, // colour that ran out of time
    history: [], // { idx (-1 = pass), color, flips:[...] }
  };
}

export function cloneGame(g) {
  return { ...g, cells: g.cells.slice(), history: g.history.slice() };
}

// ---- moves -----------------------------------------------------------------

/** Cells flipped if colour plays at idx (empty array if illegal there). */
export function flipsFor(g, idx, color) {
  const cells = g.cells;
  if (cells[idx] !== EMPTY) return [];
  const opp = 3 - color;
  const out = [];
  for (const ray of g.geo.rays[idx]) {
    if (cells[ray[0]] !== opp) continue;
    let k = 1;
    while (k < ray.length && cells[ray[k]] === opp) k++;
    if (k < ray.length && cells[ray[k]] === color) {
      for (let j = 0; j < k; j++) out.push(ray[j]);
    }
  }
  return out;
}

function hasFlip(cells, rays, idx, color) {
  const opp = 3 - color;
  for (let r = 0; r < rays.length; r++) {
    const ray = rays[r];
    if (cells[ray[0]] !== opp) continue;
    let k = 1;
    while (k < ray.length && cells[ray[k]] === opp) k++;
    if (k < ray.length && cells[ray[k]] === color) return true;
  }
  return false;
}

/** Legal moves (cell indices) for color (default: the side to move). */
export function legalMoves(g, color = g.toMove) {
  const out = [];
  if (g.over) return out;
  const cells = g.cells;
  if (g.setup > 0) {
    for (const c of centreSquares(g.size)) if (cells[c] === EMPTY) out.push(c);
    return out;
  }
  const { playable, rays } = g.geo;
  for (let p = 0; p < playable.length; p++) {
    const i = playable[p];
    if (cells[i] === EMPTY && hasFlip(cells, rays[i], i, color)) out.push(i);
  }
  return out;
}

export function isLegal(g, idx) {
  if (g.over || idx < 0 || idx >= g.cells.length || g.cells[idx] !== EMPTY) return false;
  if (g.setup > 0) return centreSquares(g.size).includes(idx);
  return hasFlip(g.cells, g.geo.rays[idx], idx, g.toMove);
}

/**
 * Plays idx for the side to move (must be legal). Advances the turn,
 * handles forced passes and the end of the game. Returns
 * { idx, color, flips, passed: [colours that had to pass afterwards], over }.
 */
export function play(g, idx) {
  if (!isLegal(g, idx)) throw new Error('illegal move ' + idx);
  const color = g.toMove;
  const flips = g.setup > 0 ? [] : flipsFor(g, idx, color);
  g.cells[idx] = color;
  for (const f of flips) g.cells[f] = color;
  if (g.setup > 0) g.setup--;
  g.history.push({ idx, color, flips });
  g.passes = 0;
  g.toMove = 3 - color;
  const passed = settle(g);
  return { idx, color, flips, passed, over: g.over };
}

/** After a move: pass for a side without moves, end the game if neither can move. */
function settle(g) {
  const passed = [];
  if (g.setup > 0) return passed;
  if (legalMoves(g).length) return passed;
  passed.push(g.toMove);
  g.history.push({ idx: -1, color: g.toMove, flips: [] });
  g.toMove = 3 - g.toMove;
  if (!legalMoves(g).length) {
    g.history.pop();
    passed.pop();
    g.over = true;
  }
  return passed;
}

/** Takes back the last move (and any pass right before it). */
export function undo(g) {
  if (!g.history.length) return null;
  let last = g.history.pop();
  while (last && last.idx === -1) last = g.history.pop();
  if (!last) return null;
  g.cells[last.idx] = EMPTY;
  for (const f of last.flips) g.cells[f] = 3 - last.color;
  if (last.flips.length === 0 && g.rules.opening === 'free') g.setup++;
  g.toMove = last.color;
  g.over = false;
  g.timeout = 0;
  return last;
}

/** Ends the game because colour's clock ran out. */
export function timeOut(g, color) {
  g.over = true;
  g.timeout = color;
}

export function count(g) {
  let b = 0, w = 0, e = 0;
  const cells = g.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c === BLACK) b++; else if (c === WHITE) w++; else if (c === EMPTY) e++;
  }
  return { black: b, white: w, empty: e };
}

/**
 * Final result: { black, white, winner (0 = draw), margin } with the
 * scoring rule applied (and the misère rule inverting the winner).
 */
export function result(g) {
  let { black, white, empty } = count(g);
  if (g.timeout) {
    const winner = 3 - g.timeout;
    return { black, white, winner, margin: Math.abs(black - white), timeout: g.timeout };
  }
  let winner = 0;
  if (g.rules.misere) {
    if (black < white) winner = BLACK; else if (white < black) winner = WHITE;
    if (g.rules.scoring === 'empties' && winner) { if (winner === BLACK) white += empty; else black += empty; }
  } else {
    if (black > white) winner = BLACK; else if (white > black) winner = WHITE;
    if (g.rules.scoring === 'empties' && winner) { if (winner === BLACK) black += empty; else white += empty; }
  }
  return { black, white, winner, margin: Math.abs(black - white) };
}

/** Algebraic name of a square: a1 is the top-left corner. */
export function squareName(size, idx) {
  if (idx < 0) return '—';
  return String.fromCharCode(97 + (idx % size)) + (((idx / size) | 0) + 1);
}

export function isCorner(g, idx) { return g.geo.roles[idx] === 'corner'; }
