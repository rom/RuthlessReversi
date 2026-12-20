// Web worker that runs the AI search off the main thread, so animations and
// input stay smooth while the computer thinks.
import { cloneGame, geometry } from './rules.js';
import { chooseMove, rankMoves } from './ai.js';

function revive(s) {
  // the geometry is rebuilt (it holds typed arrays and caches)
  const blocked = [];
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i] === 3) blocked.push(i);
  return cloneGame({ ...s, cells: Int8Array.from(s.cells), geo: geometry(s.size, blocked) });
}

self.onmessage = (e) => {
  const { id, type, state, opts } = e.data;
  try {
    const g = revive(state);
    if (type === 'move') {
      let seed = opts.seed >>> 0 || 1;
      const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      const r = chooseMove(g, { skill: opts.skill, timeMs: opts.timeMs, rand });
      self.postMessage({ id, idx: r.idx, depth: r.depth, nodes: r.nodes });
    } else if (type === 'rank') {
      self.postMessage({ id, ranked: rankMoves(g, opts.timeMs || 400) });
    }
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
