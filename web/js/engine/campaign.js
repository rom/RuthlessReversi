// Ruthless Reversi: the forty-level campaign, AI strength, score, XP and
// experience ranks.
//
// Eight venues host five levels each. Levels 10, 20 and 30 are champion
// matches and level 40 is Madame Noir, the Ruthless Queen. Every level has
// its own opponent, rule variant, venue mood (variant 0..4 of the backdrop)
// and music track.

export const VENUE_ORDER = ['garden', 'cafe', 'livingroom', 'gameroom', 'bar', 'club', 'lounge', 'penthouse'];

// [opponent, variant] for every level, five per venue
const PLAN = [
  // garden
  ['greta', 'classic'], ['pip', 'mini'], ['greta', 'classic'], ['pip', 'reversi'], ['greta', 'classic'],
  // cafe (champion: Baron von Flip)
  ['amelie', 'classic'], ['oskar', 'mini'], ['amelie', 'reversi'], ['oskar', 'anti'], ['baron', 'classic'],
  // living room
  ['bertil', 'classic'], ['tiffany', 'octagon'], ['bertil', 'anti'], ['tiffany', 'blitz'], ['bertil', 'classic'],
  // game room (champion: The Duchess)
  ['rex', 'grand'], ['ada', 'blackhole'], ['rex', 'blitz'], ['ada', 'octagon'], ['duchess', 'octagon'],
  // bar
  ['mo', 'classic'], ['lola', 'anti'], ['mo', 'blackhole'], ['lola', 'grand'], ['mo', 'blitz'],
  // club (champion: Ironclad Ingrid)
  ['reginald', 'classic'], ['vera', 'reversi'], ['reginald', 'octagon'], ['vera', 'anti'], ['ingrid', 'grand'],
  // lounge
  ['duke', 'blitz'], ['mei', 'blackhole'], ['duke', 'classic'], ['mei', 'anti'], ['duke', 'grand'],
  // penthouse (megaboss: Madame Noir)
  ['victor', 'classic'], ['sasha', 'octagon'], ['victor', 'blackhole'], ['sasha', 'blitz'], ['noir', 'classic'],
];

export const LEVELS = PLAN.map(([opponent, variant], i) => {
  const level = i + 1;
  return {
    level,
    venue: VENUE_ORDER[Math.floor(i / 5)],
    venueVariant: i % 5,
    opponent,
    variant,
    champion: level === 40 ? 2 : level % 10 === 0 ? 1 : 0,
    // the opponent plays white except in every third level, where the
    // player has to answer as white
    playerColor: level % 3 === 0 ? 2 : 1,
  };
});

export function levelInfo(level) {
  return LEVELS[Math.max(1, Math.min(40, level | 0)) - 1];
}

export const DIFFICULTIES = ['super_easy', 'easy', 'normal', 'hard', 'super_hard', 'insane'];

// skill band [first level, last level] per difficulty (see ai.js profile)
const BANDS = {
  super_easy: [0, 12],
  easy: [8, 30],
  normal: [22, 56],
  hard: [40, 76],
  super_hard: [58, 90],
  insane: [82, 100],
};

/** AI skill (0..100) for a difficulty at a campaign level (1..40). */
export function skillFor(difficulty, level, champion = 0) {
  const [lo, hi] = BANDS[difficulty] || BANDS.normal;
  const t = (Math.max(1, Math.min(40, level)) - 1) / 39;
  return Math.min(100, Math.round(lo + (hi - lo) * t + (champion ? 4 + 4 * champion : 0)));
}

/** Skill for a quick match: the middle of the band. */
export function quickSkill(difficulty) {
  const [lo, hi] = BANDS[difficulty] || BANDS.normal;
  return Math.round((lo + hi) / 2);
}

export const MULTIPLIER = { super_easy: 0.5, easy: 0.75, normal: 1, hard: 1.5, super_hard: 2, insane: 3 };

/** Campaign score for winning a level. */
export function scoreForWin({ level, difficulty, margin = 0, corners = 0, champion = 0, timeLeft = 0 }) {
  const m = MULTIPLIER[difficulty] ?? 1;
  const base = 500 + 30 * Math.min(64, margin) + 100 * Math.min(4, corners) + 50 * level
    + (champion ? 400 : 0) + Math.min(200, Math.floor(timeLeft));
  return Math.round(base * m * 0.9);
}

/** XP for winning a level (losing earns a small consolation in game.js). */
export function xpForWin({ level, difficulty, margin = 0, corners = 0, champion = 0 }) {
  const m = MULTIPLIER[difficulty] ?? 1;
  return Math.round((100 + 15 * level + 4 * Math.min(64, margin) + 20 * Math.min(4, corners) + (champion ? 250 : 0)) * m);
}

/** XP needed to reach experience rank r (rank 1 needs 0). */
export function xpForRank(r) { return 150 * (r - 1) * r; }

export const MAX_RANK = 30;

/** Experience rank for a total XP: { rank, into, need, progress 0..1 } */
export function rankForXp(xp) {
  let r = 1;
  while (r < MAX_RANK && xp >= xpForRank(r + 1)) r++;
  const base = xpForRank(r), next = xpForRank(r + 1);
  const into = xp - base, need = next - base;
  return { rank: r, into, need, progress: r >= MAX_RANK ? 1 : into / need };
}

/** Title key for a rank (i18n key 'rank.N', ten titles). */
export function rankTitleKey(rank) {
  return 'rank.' + Math.min(10, Math.ceil(rank / 3));
}

/** Chips (lives) of a fresh campaign; a champion win gives one back. */
export const START_CHIPS = 3;
