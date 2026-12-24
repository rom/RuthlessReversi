// The two languages: same keys, same placeholders, a text for every key the
// client uses, and the browser's language when the player has not chosen one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const web = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, web), 'utf8');
const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) =>
  (v && typeof v === 'object' ? flat(v, pre + k + '.') : [[pre + k, v]]));
const [en, sv] = ['en', 'sv'].map((l) => Object.fromEntries(flat(JSON.parse(read(`i18n/${l}.json`)))));
const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();

test('English and Swedish have the same keys and placeholders', () => {
  assert.deepEqual(Object.keys(sv).sort(), Object.keys(en).sort());
  for (const k of Object.keys(en)) {
    assert.equal(!sv[k], !en[k], 'empty: ' + k);
    assert.equal(placeholders(sv[k]), placeholders(en[k]), k);
  }
});

test('every key the client uses has a text', () => {
  const files = readdirSync(new URL('js/', web), { recursive: true })
    .filter((f) => f.endsWith('.js') && f !== 'i18n.js').map((f) => 'js/' + f);
  let used = 0;
  for (const f of ['index.html', ...files]) {
    const src = read(f);
    for (const [, k] of src.matchAll(/\bt\('([\w.]+)'(?=[,)])|data-i18n(?:-\w+)?="([\w.]+)"/g)
      .map((m) => [0, m[1] || m[2]])) {
      used++;
      assert.ok(k in sv, `${f}: ${k}`);
    }
    // t('diff.' + id): some keys must begin like that
    for (const [, p] of src.matchAll(/\bt\('([\w.]+)' ?\+/g)) {
      assert.ok(Object.keys(sv).some((k) => k.startsWith(p)), `${f}: ${p}*`);
    }
  }
  assert.ok(used > 50, 'keys found: ' + used);
});

test('the browser decides the language until the player has chosen', async () => {
  const saved = {};
  const browser = (...languages) => Object.defineProperty(globalThis, 'navigator', {
    value: { languages, language: languages[0] }, configurable: true,
  });
  globalThis.window = globalThis;
  globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
  const { browserLanguage } = await import('../i18n.js');
  const { initSettings, settings } = await import('../settings.js');
  browser('sv-SE', 'en');
  assert.equal(browserLanguage('en'), 'sv');
  browser('en-GB', 'sv');
  assert.equal(browserLanguage('sv'), 'en');
  browser('fi-FI');
  assert.equal(browserLanguage('sv'), 'sv');
  assert.equal(browserLanguage(), 'en');
  initSettings({ defaultLanguage: 'sv' });
  assert.equal(settings.lang, '', 'the server default is no choice');
  saved['rr.settings.v1'] = '{"lang":"sv"}';
  initSettings({ defaultLanguage: 'en' });
  assert.equal(settings.lang, 'sv');
});
