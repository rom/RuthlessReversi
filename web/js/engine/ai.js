// Ruthless Reversi: the computer opponent.
//
// Negamax with alpha-beta pruning and iterative deepening under a time
// budget, playing directly on the cell array with make/unmake. The
// evaluation combines positional roles (corners, X- and C-squares, edges),
// mobility, frontier discs, edge stability and the disc count, weighted by
// game phase. Near the end the search becomes an exact solve.
//
// One "skill" number (0..100) sets everything: depth, endgame solve
// threshold, time budget, how much noise is added to the scores and how
// often the opponent simply blunders. The game maps difficulty and campaign
// level onto skill (see campaign.js).

import { EMPTY, legalMoves, centreSquares } from './rules.js';

const STRIDE = 128; // flip buffer slots per ply (enough for a 12×12 board)
const ROLE_WEIGHT = { corner: 120, x: -45, c: -18, edge: 9, inner: 2, blocked: 0 };

/** Search settings for a skill value 0..100. */
export function profile(skill) {
  const s = Math.max(0, Math.min(100, skill));
  if (s < 8) return { depth: 1, endgame: 0, timeMs: 60, noise: 160, blunder: 0.5, greedy: true };
  if (s < 18) return { depth: 1, endgame: 2, timeMs: 80, noise: 90, blunder: 0.28, greedy: true };
  if (s < 30) return { depth: 2, endgame: 4, timeMs: 150, noise: 45, blunder: 0.14 };
  if (s < 42) return { depth: 3, endgame: 6, timeMs: 250, noise: 24, blunder: 0.07 };
  if (s < 55) return { depth: 4, endgame: 8, timeMs: 400, noise: 12, blunder: 0.035 };
  if (s < 68) return { depth: 5, endgame: 10, timeMs: 700, noise: 6, blunder: 0.015 };
  if (s < 80) return { depth: 6, endgame: 12, timeMs: 1000, noise: 3, blunder: 0.005 };
  if (s < 90) return { depth: 7, endgame: 14, timeMs: 1400, noise: 1, blunder: 0 };
  return { depth: 12, endgame: 16, timeMs: 2200, noise: 0, blunder: 0 };
}

class Abort extends Error {}

/**
 * Chooses a move for the side to move. Returns { idx, scores: Map idx→score,
 * depth, nodes } or { idx: -1 } when there is no legal move.
 * opts: { skill, timeMs (override), rand () => [0,1) }
 */
export function chooseMove(g, opts = {}) {
  const rand = opts.rand || Math.random;
  const moves = legalMoves(g);
  if (!moves.length) return { idx: -1, scores: new Map(), depth: 0, nodes: 0 };
  if (moves.length === 1) return { idx: moves[0], scores: new Map([[moves[0], 0]]), depth: 0, nodes: 0 };
  if (g.setup > 0) {
    // free opening: no flips yet, any centre square will do; prefer the
    // diagonal pattern so the game opens like the classic cross
    const c = centreSquares(g.size);
    const mine = c.filter((i) => g.cells[i] === g.toMove);
    const prefer = mine.length ? moves.filter((m) => !adjacentOrth(g.size, m, mine[0])) : moves;
    const pool = prefer.length ? prefer : moves;
    return { idx: pool[Math.floor(rand() * pool.length)], scores: new Map(), depth: 0, nodes: 0 };
  }
  const p = { ...profile(opts.skill ?? 50) };
  if (opts.timeMs) p.timeMs = opts.timeMs;
  if (rand() < p.blunder) {
    // a human-like slip: a random move that is not an outright corner gift
    // check (the weakest levels do not even check that)
    const pool = p.greedy ? moves : moves.filter((m) => g.geo.roles[m] !== 'x');
    const list = pool.length ? pool : moves;
    return { idx: list[Math.floor(rand() * list.length)], scores: new Map(), depth: 0, nodes: 0, blunder: true };
  }
  const s = new Search(g, p);
  const scores = s.root(moves);
  let best = -Infinity, bestIdx = moves[0];
  const noisy = new Map();
  for (const [m, v] of scores) {
    const nv = v + (p.noise ? (rand() * 2 - 1) * p.noise : 0);
    noisy.set(m, nv);
    if (nv > best) { best = nv; bestIdx = m; }
  }
  return { idx: bestIdx, scores, depth: s.completedDepth, nodes: s.nodes };
}

function adjacentOrth(size, a, b) {
  const ax = a % size, ay = (a / size) | 0, bx = b % size, by = (b / size) | 0;
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

/** Ranks every legal move for the hint system (strong, short search). */
export function rankMoves(g, timeMs = 500) {
  const moves = legalMoves(g);
  if (!moves.length || g.setup > 0) return moves.map((m) => ({ idx: m, score: 0 }));
  const s = new Search(g, { ...profile(75), timeMs });
  const scores = s.root(moves);
  return [...scores].map(([idx, score]) => ({ idx, score })).sort((a, b) => b.score - a.score);
}

/** Static evaluation of the position for the side to move (for UI meters). */
export function evaluate(g) {
  const s = new Search(g, profile(50));
  return s.evaluate(g.toMove);
}

class Search {
  constructor(g, p) {
    this.size = g.size;
    this.cells = g.cells.slice();
    this.rays = g.geo.rays;
    this.neigh = g.geo.neighbours;
    this.playable = g.geo.playable;
    this.roles = g.geo.roles;
    this.misere = !!g.rules.misere;
    this.empties = 0;
    for (const i of this.playable) if (this.cells[i] === EMPTY) this.empties++;
    this.me = g.toMove;
    this.p = p;
    this.nodes = 0;
    this.deadline = 0;
    this.completedDepth = 0;
    this.flipBuf = new Int16Array(STRIDE * 160);
    this.w = new Float32Array(this.cells.length);
    for (const i of this.playable) this.w[i] = ROLE_WEIGHT[this.roles[i]] ?? 0;
    // corners adjacent to each X/C square: the penalty only applies while
    // that corner is still empty
    this.cornerOf = new Int16Array(this.cells.length).fill(-1);
    for (const i of this.playable) {
      if (this.roles[i] !== 'corner') continue;
      for (const j of this.neigh[i]) if (this.roles[j] === 'x' || this.roles[j] === 'c') this.cornerOf[j] = i;
    }
    this.corners = this.playable.filter((i) => this.roles[i] === 'corner');
    // order moves by role: corners first, then edges and inner, X last
    this.order = (a, b) => this.w[b] - this.w[a];
  }

  // make: writes color at idx and flips; returns the number of flips, stored at buf[off..]
  make(idx, color, off) {
    const cells = this.cells, opp = 3 - color, rays = this.rays[idx], buf = this.flipBuf;
    let n = 0;
    for (let r = 0; r < rays.length; r++) {
      const ray = rays[r];
      if (cells[ray[0]] !== opp) continue;
      let k = 1;
      while (k < ray.length && cells[ray[k]] === opp) k++;
      if (k < ray.length && cells[ray[k]] === color) {
        for (let j = 0; j < k; j++) { cells[ray[j]] = color; buf[off + n++] = ray[j]; }
      }
    }
    if (n) { cells[idx] = color; this.empties--; }
    return n;
  }

  unmake(idx, color, off, n) {
    const cells = this.cells, opp = 3 - color, buf = this.flipBuf;
    for (let j = 0; j < n; j++) cells[buf[off + j]] = opp;
    cells[idx] = EMPTY;
    this.empties++;
  }

  canPlay(i, color) {
    const cells = this.cells, opp = 3 - color, rays = this.rays[i];
    for (let r = 0; r < rays.length; r++) {
      const ray = rays[r];
      if (cells[ray[0]] !== opp) continue;
      let k = 1;
      while (k < ray.length && cells[ray[k]] === opp) k++;
      if (k < ray.length && cells[ray[k]] === color) return true;
    }
    return false;
  }

  moves(color) {
    const out = [];
    const cells = this.cells, pl = this.playable;
    for (let p = 0; p < pl.length; p++) {
      const i = pl[p];
      if (cells[i] === EMPTY && this.canPlay(i, color)) out.push(i);
    }
    return out;
  }

  mobility(color) {
    let n = 0;
    const cells = this.cells, pl = this.playable;
    for (let p = 0; p < pl.length; p++) {
      const i = pl[p];
      if (cells[i] === EMPTY && this.canPlay(i, color)) n++;
    }
    return n;
  }

  discDiff(color) {
    let d = 0;
    const cells = this.cells, pl = this.playable;
    for (let p = 0; p < pl.length; p++) {
      const c = cells[pl[p]];
      if (c === color) d++; else if (c === 3 - color) d--;
    }
    return this.misere ? -d : d;
  }

  /** Heuristic score for color (higher = better for color). */
  evaluate(color) {
    const cells = this.cells, pl = this.playable, w = this.w, opp = 3 - color;
    const total = pl.length;
    const phase = 1 - this.empties / total; // 0 opening .. 1 end
    let pos = 0, discs = 0, frontier = 0;
    for (let p = 0; p < pl.length; p++) {
      const i = pl[p];
      const c = cells[i];
      if (c === EMPTY || c > 2) continue;
      let wi = w[i];
      const co = this.cornerOf[i];
      if (co >= 0 && cells[co] !== EMPTY) wi = 4; // corner taken: no longer dangerous
      const sgn = c === color ? 1 : -1;
      pos += sgn * wi;
      discs += sgn;
      const nb = this.neigh[i];
      for (let k = 0; k < nb.length; k++) if (cells[nb[k]] === EMPTY) { frontier -= sgn; break; }
    }
    const myMob = this.mobility(color), opMob = this.mobility(opp);
    const mob = (100 * (myMob - opMob)) / (myMob + opMob + 2);
    const stab = this.stableEdges(color);
    if (this.misere) {
      // Anti-Reversi: corners and stable discs are liabilities, few discs good
      return -pos * 0.8 + mob * 1.2 + frontier * 2 - discs * (2 + 10 * phase) - stab * 6;
    }
    return pos * (1.2 - 0.6 * phase) + mob * (1.4 - 0.6 * phase) + frontier * (3 - 2 * phase)
      + discs * (phase > 0.8 ? 6 * phase : -0.5) + stab * 12;
  }

  /** Discs that cannot be flipped: those connected to an owned corner along edges. */
  stableEdges(color) {
    let n = 0;
    const cells = this.cells, size = this.size;
    for (const c of this.corners) {
      const owner = cells[c];
      if (owner === EMPTY) continue;
      const sgn = owner === color ? 1 : -1;
      n += sgn;
      const cx = c % size, cy = (c / size) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let x = cx + dx, y = cy + dy;
        while (x >= 0 && y >= 0 && x < size && y < size) {
          const v = cells[y * size + x];
          if (v !== owner) break;
          n += sgn;
          x += dx; y += dy;
        }
      }
    }
    return n;
  }

  root(moves) {
    const p = this.p;
    this.deadline = performance.now() + p.timeMs;
    const exact = this.empties <= p.endgame;
    let maxDepth = exact ? this.empties : Math.min(p.depth, this.empties);
    let order = moves.slice().sort(this.order);
    let scores = new Map(order.map((m) => [m, 0]));
    const start = exact ? maxDepth : 1;
    for (let d = start; d <= maxDepth; d++) {
      const iter = new Map();
      try {
        let alpha = -Infinity;
        for (const m of order) {
          const n = this.make(m, this.me, 0);
          // a narrow window cannot be used with noise, so search full width
          const v = -this.negamax(3 - this.me, d - 1, -Infinity, -alpha + 1e-6, 0, exact, false);
          this.unmake(m, this.me, 0, n);
          iter.set(m, v);
          if (v > alpha) alpha = v;
        }
      } catch (e) {
        if (e instanceof Abort) break;
        throw e;
      }
      // fail-low moves have upper bounds only, fine for ordering
      scores = iter;
      this.completedDepth = d;
      order = [...iter].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
      if (performance.now() > this.deadline) break;
    }
    return scores;
  }

  negamax(color, depth, alpha, beta, offPrev, exact, passed) {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline && this.completedDepth > 0) throw new Abort();
    if (this.empties === 0) return this.final(color);
    if (depth <= 0 && !exact) return this.evaluate(color);
    const moves = this.moves(color);
    if (!moves.length) {
      if (passed) return this.final(color);
      return -this.negamax(3 - color, depth, -beta, -alpha, offPrev, exact, true);
    }
    if (moves.length > 1) {
      if (exact && this.empties > 7) {
        // fastest-first: fewest replies for the opponent
        const opp = 3 - color;
        const keyed = moves.map((m) => {
          const n = this.make(m, color, offPrev + STRIDE);
          const k = this.mobility(opp) * 10 - this.w[m] / 10;
          this.unmake(m, color, offPrev + STRIDE, n);
          return [k, m];
        });
        keyed.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < moves.length; i++) moves[i] = keyed[i][1];
      } else moves.sort(this.order);
    }
    let best = -Infinity;
    const off = offPrev + STRIDE;
    for (let k = 0; k < moves.length; k++) {
      const m = moves[k];
      const n = this.make(m, color, off);
      const v = -this.negamax(3 - color, depth - 1, -beta, -alpha, off, exact, false);
      this.unmake(m, color, off, n);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  final(color) {
    const d = this.discDiff(color);
    return d * 10000 + (d > 0 ? 500000 : d < 0 ? -500000 : 0);
  }
}
