// A match: one game of Reversi between two players (human or computer),
// driving the board renderer, the opponent's reactions, the clock and the
// sound effects. The app (app.js) creates a Match per game and receives
// callbacks for the HUD and the end of the game.

import {
  newGame, legalMoves, play, undo as undoMove, result, count, flipsFor, isLegal, timeOut, cloneGame, isCorner, BLACK, WHITE,
} from './engine/rules.js';
import { chooseMove, rankMoves } from './engine/ai.js';
import { audio } from './audio/engine.js';
import { settings } from './settings.js';
import { getLanguage } from './i18n.js';
import { art } from './stage.js';

let worker = null, workerOk = true, reqId = 0;
const pending = new Map();

function getWorker() {
  if (!workerOk) return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./engine/aiworker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data);
      };
      worker.onerror = (e) => {
        console.warn('AI worker failed, using the main thread', e.message);
        workerOk = false;
        worker = null;
        for (const p of pending.values()) p.reject(new Error('worker'));
        pending.clear();
      };
    } catch (e) {
      workerOk = false;
      return null;
    }
  }
  return worker;
}

function plainState(g) {
  return {
    rules: g.rules, seed: g.seed, size: g.size, cells: Array.from(g.cells), toMove: g.toMove,
    setup: g.setup, passes: g.passes, over: g.over, timeout: g.timeout, history: [],
  };
}

function askWorker(type, g, opts) {
  const w = getWorker();
  if (!w) return Promise.reject(new Error('no worker'));
  const id = ++reqId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type, state: plainState(g), opts });
  });
}

async function aiMove(g, skill, timeMs) {
  const seed = (Math.random() * 2 ** 31) | 0;
  try {
    const r = await askWorker('move', g, { skill, timeMs, seed });
    return r.idx;
  } catch {
    return chooseMove(cloneGame(g), { skill, timeMs }).idx;
  }
}

async function aiRank(g, timeMs) {
  try {
    return (await askWorker('rank', g, { timeMs })).ranked;
  } catch {
    return rankMoves(cloneGame(g), timeMs);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The legal move closest to cell from (or the first one). */
function nearest(size, from, legal) {
  if (!legal.length) return -1;
  if (from < 0) return legal[0];
  let best = legal[0], bd = Infinity;
  for (const m of legal) {
    const d = Math.hypot((m % size) - (from % size), ((m / size) | 0) - ((from / size) | 0));
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

export class Match {
  /**
   * opts: {
   *   rules, seed, stage,
   *   players: { 1: { kind: 'human'|'ai', name, skill, character }, 2: {...} },
   *   mode: 'campaign' | 'quick' | 'demo' | 'hotseat',
   *   opponentColor: colour whose character sits at the table (or 0),
   *   hints: number allowed (Infinity), undo: bool,
   *   onUpdate(match), onEnd(match, result), onToast(text, kind), t(key, vars)
   * }
   */
  constructor(opts) {
    Object.assign(this, opts);
    this.g = newGame(opts.rules, opts.seed);
    this.cursor = -1;
    this.hover = -1;
    this.hint = -1;
    this.hintsUsed = 0;
    this.busy = false;
    this.ended = false;
    this.paused = false;
    this.lastIdx = -1;
    this.lastSpeech = 0;
    this.moveNo = 0;
    this.corners = { 1: 0, 2: 0 };
    this.clock = { 1: opts.rules.clock * 1000, 2: opts.rules.clock * 1000 };
    this.startedAt = performance.now();
    this.timerId = 0;
    this.pendingTap = -1;
  }

  get board() { return this.stage.board; }
  get toMove() { return this.g.toMove; }
  get human() { return this.players[this.g.toMove].kind === 'human'; }
  opponentId() { return this.opponentColor ? this.players[this.opponentColor].character : null; }

  start() {
    this.stage.setGame(this.g);
    this.board.onFlip = (k) => audio.sfx('flip', { index: k });
    this.refresh();
    if (this.rules.clock) this.startClock();
    this.next();
  }

  destroy() {
    this.ended = true;
    clearInterval(this.timerId);
    this.board.onFlip = null;
  }

  // ---- markers / HUD ------------------------------------------------------------

  refresh() {
    const humanTurn = !this.ended && !this.busy && this.human && !this.paused;
    const legal = humanTurn ? legalMoves(this.g) : [];
    const preview = humanTurn && settings.showFlips && this.hover >= 0 && isLegal(this.g, this.hover)
      ? flipsFor(this.g, this.hover, this.g.toMove) : [];
    this.board.setMarkers({
      legal: settings.showMoves ? legal : [],
      hint: humanTurn ? this.hint : -1,
      preview,
      last: settings.showLastMove ? this.lastIdx : -1,
      cursor: humanTurn ? this.cursor : -1,
      hover: humanTurn && legal.includes(this.hover) ? this.hover : -1,
      toMove: this.g.toMove,
    });
    this.onUpdate?.(this);
  }

  counts() { return count(this.g); }

  // ---- turn loop --------------------------------------------------------------------

  async next() {
    if (this.ended) return;
    if (this.g.over) return this.finish();
    this.hint = -1;
    const p = this.players[this.g.toMove];
    if (p.kind === 'human') {
      const legal = legalMoves(this.g);
      if (!legal.includes(this.cursor)) this.cursor = nearest(this.g.size, this.cursor, legal);
      this.refresh();
      return;
    }
    // computer's turn
    this.busy = true;
    this.refresh();
    const isOpp = this.g.toMove === this.opponentColor;
    if (isOpp) this.stage.mood('thinking');
    const t0 = performance.now();
    const demo = this.mode === 'demo';
    const idx = await aiMove(this.g, p.skill, p.timeMs);
    if (this.ended) return;
    // a short, human-looking pause before the move
    const minThink = (demo ? 350 : 650 + Math.random() * 700) / Math.max(0.5, settings.animSpeed);
    const waited = performance.now() - t0;
    if (waited < minThink) await sleep(minThink - waited);
    while (this.paused && !this.ended) await sleep(100);
    if (this.ended) return;
    if (isOpp) {
      this.stage.lookAtCell(idx);
      this.stage.gesture('tap');
      await sleep(260 / settings.animSpeed);
      this.stage.mood('neutral');
    }
    await this.doMove(idx);
  }

  async doMove(idx) {
    if (this.ended || !isLegal(this.g, idx)) return false;
    this.busy = true;
    this.hint = -1;
    this.pendingTap = -1;
    const before = count(this.g);
    const mv = play(this.g, idx);
    this.moveNo++;
    this.lastIdx = idx;
    this.refresh();
    const corner = isCorner(this.g, idx);
    audio.sfx(corner ? 'cornerTake' : 'place', { pan: this.panOf(idx) });
    await this.board.animateMove(mv);
    if (this.ended) return true;
    if (corner) {
      this.corners[mv.color]++;
      this.board.burst(idx, mv.color, 1);
    }
    this.react(mv, before, corner);
    for (const c of mv.passed) {
      audio.sfx('pass');
      this.onToast?.(this.t('game.passed', { name: this.players[c].name }), 'pass');
      if (c === this.opponentColor) this.speak('pass');
      await sleep(900 / settings.animSpeed);
    }
    this.busy = false;
    this.updateIntensity();
    if (this.g.over) return this.finish();
    this.next();
    return true;
  }

  panOf(idx) {
    const s = this.g.size;
    return ((idx % s) / (s - 1)) * 1.2 - 0.6;
  }

  updateIntensity() {
    const c = count(this.g);
    const total = c.black + c.white + c.empty;
    const late = 1 - c.empty / total;
    const close = 1 - Math.min(1, Math.abs(c.black - c.white) / 20);
    audio.setIntensity(Math.max(0, Math.min(1, late * 0.6 + close * late * 0.6)));
  }

  // ---- opponent personality ------------------------------------------------------------

  speak(kind, force = false) {
    const id = this.opponentId();
    if (!id || !settings.banter || this.mode === 'hotseat') return;
    const now = performance.now();
    if (!force && now - this.lastSpeech < 7000) return;
    const chars = art().chars;
    if (!chars?.quote) return;
    const line = chars.quote(id, kind, getLanguage());
    if (!line) return;
    this.lastSpeech = now;
    this.stage.say(line);
  }

  react(mv, before, corner) {
    const opp = this.opponentColor;
    if (!opp || this.mode === 'hotseat') return;
    const c = count(this.g);
    const mine = opp === BLACK ? c.black : c.white, theirs = opp === BLACK ? c.white : c.black;
    const misere = this.rules.misere;
    const lead = misere ? theirs - mine : mine - theirs;
    const late = c.empty < (c.black + c.white + c.empty) * 0.35;
    if (mv.color === opp) {
      if (corner) { this.stage.mood('smug'); this.stage.gesture('flip'); this.speak('corner', true); }
      else if (mv.flips.length >= 6) { this.stage.mood('happy'); this.speak('goodMove'); }
      else if (Math.random() < 0.18) { this.speak('taunt'); }
    } else {
      this.stage.lookAtCell(mv.idx);
      if (corner) { this.stage.mood('surprised'); this.stage.gesture('facepalm'); this.speak('playerCorner', true); }
      else if (mv.flips.length >= 6) { this.stage.mood('angry'); audio.sfx('gasp', { amount: 0.4 }); }
      else if (late && lead < -8) { this.stage.mood('nervous'); this.speak('worried'); }
      else if (late && lead > 8) { this.stage.mood('smug'); if (Math.random() < 0.3) this.speak('taunt'); }
      else this.stage.mood('neutral');
    }
  }

  // ---- human input ------------------------------------------------------------------

  /** Click or tap on a cell. Returns true if a move was made. */
  tapCell(idx, viaTouch = false) {
    if (!this.canAct()) return false;
    if (idx < 0) return false;
    if (!isLegal(this.g, idx)) {
      if (this.g.cells[idx] === 0) audio.sfx('invalid');
      return false;
    }
    if (viaTouch && settings.confirmTouch && this.pendingTap !== idx) {
      this.pendingTap = idx;
      this.cursor = idx;
      this.hover = idx;
      audio.sfx('hover');
      this.refresh();
      return false;
    }
    this.cursor = idx;
    this.hover = -1;
    this.doMove(idx);
    return true;
  }

  hoverCell(idx) {
    if (idx === this.hover) return;
    this.hover = idx;
    if (this.canAct() && idx >= 0 && isLegal(this.g, idx)) audio.sfx('hover', { volume: 0.4 });
    this.refresh();
  }

  canAct() { return !this.ended && !this.busy && !this.paused && this.human; }

  moveCursor(dx, dy) {
    if (!this.canAct()) return;
    const s = this.g.size;
    let c = this.cursor < 0 ? Math.floor(s * s / 2) : this.cursor;
    for (let k = 0; k < s; k++) {
      let x = (c % s) + dx, y = ((c / s) | 0) + dy;
      x = (x + s) % s; y = (y + s) % s;
      c = y * s + x;
      if (this.g.cells[c] !== 3) break;
    }
    this.cursor = c;
    this.hover = c;
    audio.sfx('hover', { volume: 0.3 });
    this.refresh();
  }

  placeAtCursor() {
    if (this.cursor >= 0) this.tapCell(this.cursor);
  }

  async showHint() {
    if (!this.canAct()) return;
    if (this.hintsUsed >= this.hints) {
      this.onToast?.(this.t('game.noHints'), 'warn');
      audio.sfx('invalid');
      return;
    }
    this.hintsUsed++;
    const ranked = await aiRank(this.g, 450);
    if (!ranked.length || this.ended) return;
    this.hint = ranked[0].idx;
    this.cursor = this.hint;
    audio.sfx('hint');
    this.refresh();
  }

  canUndo() {
    return this.undo && !this.busy && !this.ended && this.g.history.some((h) => h.idx >= 0 && this.players[h.color].kind === 'human');
  }

  takeBack() {
    if (!this.canUndo()) return;
    // undo until it is a human's turn again
    do { undoMove(this.g); } while (this.g.history.length && this.players[this.g.toMove].kind !== 'human');
    if (this.players[this.g.toMove].kind !== 'human') { this.next(); }
    const last = [...this.g.history].reverse().find((h) => h.idx >= 0);
    this.lastIdx = last ? last.idx : -1;
    this.board.sync();
    audio.sfx('undo');
    this.refresh();
  }

  setPaused(on) {
    this.paused = on;
    this.refresh();
  }

  // ---- clock -----------------------------------------------------------------------

  startClock() {
    let last = performance.now();
    let warned = { 1: false, 2: false };
    this.timerId = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      if (this.ended || this.paused || this.g.over) return;
      const c = this.g.toMove;
      this.clock[c] = Math.max(0, this.clock[c] - dt);
      if (this.players[c].kind === 'human' && this.clock[c] < 10000) {
        const sec = Math.ceil(this.clock[c] / 1000);
        if (sec !== this.lastTick) { this.lastTick = sec; audio.sfx('tick'); }
        if (!warned[c]) { warned[c] = true; audio.sfx('timeWarning'); }
      }
      if (this.clock[c] <= 0) {
        timeOut(this.g, c);
        this.onToast?.(this.t('game.timeout', { name: this.players[c].name }), 'warn');
        this.finish();
      }
      this.onUpdate?.(this);
    }, 100);
  }

  // ---- end -------------------------------------------------------------------------

  finish() {
    if (this.ended) return;
    this.ended = true;
    this.busy = false;
    clearInterval(this.timerId);
    audio.setIntensity(0);
    const res = result(this.g);
    res.corners = this.corners;
    res.durationSec = Math.round((performance.now() - this.startedAt) / 1000);
    res.timeLeft = this.clock;
    this.refresh();
    this.onEnd?.(this, res);
  }

  resign() {
    if (this.ended) return;
    const human = [BLACK, WHITE].find((c) => this.players[c].kind === 'human') || BLACK;
    timeOut(this.g, human);
    this.finish();
  }
}
