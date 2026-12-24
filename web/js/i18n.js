// Translations: i18n/<lang>.json, looked up with t('a.b.c', {vars}).
// English is always loaded as the fallback for missing keys.

export const LANGUAGES = ['en', 'sv'];
const dicts = {};
let lang = 'en';

async function load(l) {
  if (dicts[l]) return dicts[l];
  const res = await fetch(`i18n/${l}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`i18n ${l}: HTTP ${res.status}`);
  dicts[l] = await res.json();
  return dicts[l];
}

export async function setLanguage(l) {
  if (!LANGUAGES.includes(l)) l = 'en';
  await load('en');
  try { await load(l); } catch { l = 'en'; }
  lang = l;
  document.documentElement.lang = l;
  apply(document);
  return l;
}

export function getLanguage() { return lang; }

/** The first of the browser's languages that the game has; else the server's default. */
export function browserLanguage(fallback) {
  const nav = (navigator.languages || [navigator.language || '']).map((l) => l.slice(0, 2).toLowerCase());
  return nav.find((l) => LANGUAGES.includes(l)) || fallback || 'en';
}

function lookup(d, key) {
  let v = d;
  for (const part of key.split('.')) {
    if (v == null) return undefined;
    v = v[part];
  }
  return v;
}

/** Translated string (or array/object) for key with {name} placeholders filled. */
export function t(key, vars) {
  let v = lookup(dicts[lang], key);
  if (v === undefined) v = lookup(dicts.en, key);
  if (v === undefined) return key;
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return v;
}

/** Picks the right string of a {en, sv} object. */
export function pick(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] ?? obj.en ?? '';
}

/** Fills data-i18n (text), data-i18n-aria (aria-label + title) and data-i18n-ph (placeholder). */
export function apply(root) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const s = t(el.dataset.i18nAria);
    el.setAttribute('aria-label', s);
    el.title = s;
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
}

/** Locale aware number and date formatting. */
export const fmt = {
  num: (n) => new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-GB').format(n),
  date: (d) => new Intl.DateTimeFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'medium' }).format(new Date(d)),
};
