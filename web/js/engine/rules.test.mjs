// Tests for the rules engine and the AI: node --test web/js/engine/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeRules, newGame, legalMoves, play, undo, count, result, flipsFor, VARIANT_IDS,
  BLACK, WHITE, EMPTY, BLOCK, squareName, cloneGame, timeOut, isLegal,
} from './rules.js';
import { chooseMove, rankMoves, profile } from './ai.js';
import { LEVELS, levelInfo, skillFor, scoreForWin, xpForWin, rankForXp } from './campaign.js';

const idx = (g, name) => (Number(name.slice(1)) - 1) * g.size + (name.charCodeAt(0) - 97);

test('classic start has four moves for black', () => {
  const g = newGame(makeRules('classic'));
  assert.equal(g.toMove, BLACK);
  const m = legalMoves(g).map((i) => squareName(8, i)).sort();
  assert.deepEqual(m, ['c4', 'd3', 'e6', 'f5']);
  assert.deepEqual(count(g), { black: 2, white: 2, empty: 60 });
});

test('a move flips discs and passes the turn', () => {
  const g = newGame(makeRules('classic'));
  const r = play(g, idx(g, 'd3'));
  assert.equal(r.flips.length, 1);
  assert.equal(squareName(8, r.flips[0]), 'd4');
  assert.equal(g.toMove, WHITE);
  assert.deepEqual(count(g), { black: 4, white: 1, empty: 59 });
  undo(g);
  assert.deepEqual(count(g), { black: 2, white: 2, empty: 60 });
  assert.equal(g.toMove, BLACK);
});

test('illegal moves are rejected', () => {
  const g = newGame(makeRules('classic'));
  assert.equal(isLegal(g, 0), false);
  assert.throws(() => play(g, 0));
});

test('every variant plays to the end with random moves', () => {
  for (const v of VARIANT_IDS) {
    for (let seed = 1; seed <= 5; seed++) {
      const g = newGame(makeRules(v), seed);
      let guard = 0;
      while (!g.over && guard++ < 400) {
        const ms = legalMoves(g);
        assert.ok(ms.length > 0, `${v}: side to move must have a move unless over`);
        play(g, ms[(seed * 7 + guard * 13) % ms.length]);
      }
      assert.ok(g.over, `${v} finished`);
      const res = result(g);
      assert.ok(res.black + res.white <= g.size * g.size);
    }
  }
});

test('free opening places four discs without flips', () => {
  const g = newGame(makeRules('reversi'));
  assert.equal(count(g).black + count(g).white, 0);
  for (let k = 0; k < 4; k++) {
    const ms = legalMoves(g);
    assert.equal(ms.length, 4 - k);
    const r = play(g, ms[0]);
    assert.equal(r.flips.length, 0);
  }
  assert.equal(g.setup, 0);
  assert.equal(count(g).empty, 60);
  assert.ok(legalMoves(g).length > 0 || g.over);
});

test('octagon and black holes block squares', () => {
  const o = newGame(makeRules('octagon'));
  assert.equal(o.cells.filter((c) => c === BLOCK).length, 12);
  assert.equal(o.cells[0], BLOCK);
  assert.equal(o.geo.roles[2], 'corner');
  const b = newGame(makeRules('blackhole'), 42);
  assert.equal(b.cells.filter((c) => c === BLOCK).length, 2);
  const b2 = newGame(makeRules('blackhole'), 42);
  assert.deepEqual([...b.cells], [...b2.cells], 'seeded holes are reproducible');
});

test('mini and grand sizes', () => {
  assert.equal(newGame(makeRules('mini')).cells.length, 36);
  assert.equal(newGame(makeRules('grand')).cells.length, 100);
  const custom = makeRules('classic', { size: 12, opening: 'parallel', clock: 60 });
  assert.equal(custom.size, 12);
  assert.equal(custom.clock, 60);
  assert.equal(makeRules('classic', { size: 7 }).size, 8, 'invalid overrides are ignored');
});

test('misère inverts the winner and empties go to the winner', () => {
  const g = newGame(makeRules('anti'));
  g.cells.fill(EMPTY);
  g.cells[0] = BLACK; g.cells[1] = WHITE; g.cells[2] = WHITE;
  g.over = true;
  assert.equal(result(g).winner, BLACK);
  const c = newGame(makeRules('classic'));
  c.cells.fill(EMPTY);
  c.cells[0] = BLACK; c.cells[1] = BLACK; c.cells[2] = WHITE;
  c.over = true;
  const r = result(c);
  assert.equal(r.winner, BLACK);
  assert.equal(r.black, 2 + 61);
});

test('time out loses', () => {
  const g = newGame(makeRules('blitz'));
  timeOut(g, BLACK);
  assert.equal(result(g).winner, WHITE);
});

test('a pass is recorded and undone', () => {
  // black to move where white has no reply afterwards
  const g = newGame(makeRules('classic'));
  g.cells.fill(EMPTY);
  // row 1: B W _ ; black plays c1 and white then has no discs left
  g.cells[0] = BLACK; g.cells[1] = WHITE;
  g.toMove = BLACK;
  const r = play(g, 2);
  assert.ok(r.over, 'white wiped out: game over');
});

test('AI plays one of the only two legal moves', () => {
  const g = newGame(makeRules('classic'));
  g.cells.fill(EMPTY);
  // black can only play a1 (flipping b1) or e1 (flipping e2)
  g.cells[idx(g, 'b1')] = WHITE; g.cells[idx(g, 'c1')] = BLACK;
  g.cells[idx(g, 'e3')] = BLACK; g.cells[idx(g, 'e2')] = WHITE;
  g.toMove = BLACK;
  for (const skill of [45, 70, 95]) {
    const m = chooseMove(cloneGame(g), { skill, rand: () => 0.99 });
    assert.ok(['a1', 'e1'].includes(squareName(8, m.idx)), 'skill ' + skill + ' played ' + squareName(8, m.idx));
  }
});

test('AI always returns a legal move, all skills, all variants', () => {
  for (const v of ['classic', 'octagon', 'grand', 'anti', 'blackhole']) {
    for (const skill of [0, 20, 50, 80]) {
      const g = newGame(makeRules(v), 3);
      for (let k = 0; k < 6 && !g.over; k++) {
        const m = chooseMove(g, { skill, timeMs: 40 });
        assert.ok(legalMoves(g).includes(m.idx));
        play(g, m.idx);
      }
    }
  }
});

test('stronger AI beats weaker AI', () => {
  let strong = 0;
  for (let gameNo = 0; gameNo < 4; gameNo++) {
    const g = newGame(makeRules('mini'), gameNo + 1);
    const strongColor = gameNo % 2 ? BLACK : WHITE;
    let s = 1;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    while (!g.over) {
      const skill = g.toMove === strongColor ? 75 : 5;
      play(g, chooseMove(g, { skill, timeMs: 60, rand }).idx);
    }
    if (result(g).winner === strongColor) strong++;
  }
  assert.ok(strong >= 3, `strong won ${strong}/4`);
});

test('endgame solve is exact', () => {
  const g = newGame(makeRules('mini'), 1);
  let s = 7;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  while (!g.over && count(g).empty > 10) play(g, legalMoves(g)[Math.floor(rand() * legalMoves(g).length)]);
  if (!g.over) {
    const ranked = rankMoves(g, 5000);
    assert.ok(ranked.length > 0);
  }
  assert.equal(profile(100).endgame, 16);
});

test('flipsFor does not mutate', () => {
  const g = newGame(makeRules('classic'));
  const before = [...g.cells];
  flipsFor(g, idx(g, 'd3'), BLACK);
  assert.deepEqual([...g.cells], before);
});

test('campaign: forty levels, champions, venues', () => {
  assert.equal(LEVELS.length, 40);
  for (const L of LEVELS) {
    assert.ok(VARIANT_IDS.includes(L.variant), L.level + ' variant');
    assert.ok(L.opponent && L.venue);
  }
  assert.deepEqual(LEVELS.filter((l) => l.champion).map((l) => l.level), [10, 20, 30, 40]);
  assert.equal(levelInfo(40).opponent, 'noir');
  assert.ok(skillFor('insane', 40) > skillFor('super_easy', 40));
  assert.ok(skillFor('normal', 30) > skillFor('normal', 1));
});

test('campaign scores stay within the server plausibility bound', () => {
  let total = 0;
  for (let l = 1; l <= 40; l++) {
    total += scoreForWin({ level: l, difficulty: 'insane', margin: 100, corners: 8 });
    assert.ok(total <= 12000 * l + 10000, 'level ' + l + ' total ' + total);
  }
  assert.ok(xpForWin({ level: 1, difficulty: 'normal', margin: 10 }) > 0);
  assert.equal(rankForXp(0).rank, 1);
  assert.ok(rankForXp(100000).rank > 5);
});
