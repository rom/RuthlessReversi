// Player settings and progress, kept in localStorage.
//
// Server defaults (GET /api/config, set with command line flags or the
// config file) are used for every setting the player has not changed.

const KEY = 'rr.settings.v1';
const PROFILE = 'rr.profile.v1';

export const ACTIONS = ['up', 'down', 'left', 'right', 'place', 'hint', 'undo', 'view', 'camera', 'pause', 'help', 'mute'];

export const DEFAULT_KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  place: ['Enter', 'Space'],
  hint: ['KeyH'],
  undo: ['KeyU', 'Backspace'],
  view: ['KeyV'],
  camera: ['KeyC'],
  pause: ['Escape', 'KeyP'],
  help: ['F1', 'Slash'],
  mute: ['KeyM'],
};

export const THEMES = ['emerald', 'midnight', 'rosewood', 'ocean', 'noir', 'candy', 'venue'];
export const DISC_SKINS = ['classic', 'pearl', 'marble', 'wood', 'neon', 'metal', 'gem'];
export const ANIM_SPEEDS = [0.5, 0.75, 1, 1.5, 2];

const BASE = {
  lang: 'en',
  view: '3d',
  theme: 'emerald',
  discSkin: 'pearl',
  musicVol: 0.7,
  sfxVol: 0.8,
  muted: false,
  showMoves: true,
  showFlips: true, // preview which discs a move flips
  showCoords: true,
  showLastMove: true,
  animSpeed: 1,
  reducedMotion: false,
  banter: true, // opponent speech bubbles
  cinematics: true,
  confirmTouch: false, // touch: first tap previews, second tap places
  difficulty: 'normal',
  variant: 'classic',
  playerName: '',
  demoIdle: 60,
  keys: DEFAULT_KEYS,
};

export const settings = { ...BASE, keys: structuredClone(DEFAULT_KEYS) };
const listeners = new Set();

export function initSettings(serverCfg = {}) {
  const map = {
    defaultLanguage: 'lang', defaultView: 'view', defaultTheme: 'theme', defaultDiscSkin: 'discSkin',
    defaultDifficulty: 'difficulty', defaultVariant: 'variant', demoIdleSeconds: 'demoIdle',
  };
  for (const [k, v] of Object.entries(map)) if (serverCfg[k] !== undefined && serverCfg[k] !== '') settings[k] = serverCfg[k];
  if (serverCfg.musicVolume !== undefined) settings.musicVol = serverCfg.musicVolume / 100;
  if (serverCfg.sfxVolume !== undefined) settings.sfxVol = serverCfg.sfxVolume / 100;
  if (!serverCfg.defaultLanguage && /^sv\b/i.test(navigator.language || '')) settings.lang = 'sv';
  if (!THEMES.includes(settings.theme)) settings.theme = 'emerald';
  if (!DISC_SKINS.includes(settings.discSkin)) settings.discSkin = 'pearl';
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of Object.keys(BASE)) if (saved[k] !== undefined) settings[k] = saved[k];
    settings.keys = { ...structuredClone(DEFAULT_KEYS), ...(saved.keys || {}) };
  } catch { /* corrupt or disabled storage */ }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && localStorage.getItem(KEY) === null) settings.reducedMotion = true;
}

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  for (const fn of listeners) fn(settings);
}

export function setSetting(k, v) {
  settings[k] = v;
  saveSettings();
}

export function onSettings(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function resetSettings() {
  const lang = settings.lang;
  Object.assign(settings, structuredClone(BASE), { lang });
  settings.keys = structuredClone(DEFAULT_KEYS);
  saveSettings();
}

/** Action bound to a KeyboardEvent.code, or null. */
export function actionFor(code) {
  for (const a of ACTIONS) if ((settings.keys[a] || []).includes(code)) return a;
  return null;
}

/** Human readable key name. */
const KEY_NAMES = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Space: 'Space',
  Backspace: '⌫', Slash: '/', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift R',
};
export function keyLabel(code) {
  if (!code) return '—';
  return KEY_NAMES[code] || code.replace(/^(Key|Digit|Numpad)/, '');
}

// ---- profile (XP, campaign progress) -----------------------------------------

const PROFILE_BASE = {
  xp: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  bestLevel: 0,
  beaten: {}, // opponent id -> times beaten
  campaign: null, // { name, difficulty, level, score, chips, xpRun, startedAt, playSec, seenVenues: [] }
};

export const profile = structuredClone(PROFILE_BASE);

export function loadProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE) || '{}');
    Object.assign(profile, structuredClone(PROFILE_BASE), p);
  } catch { /* ignore */ }
}

export function saveProfile() {
  try { localStorage.setItem(PROFILE, JSON.stringify(profile)); } catch { /* ignore */ }
}

export function resetProfile() {
  Object.keys(profile).forEach((k) => delete profile[k]);
  Object.assign(profile, structuredClone(PROFILE_BASE));
  saveProfile();
}
