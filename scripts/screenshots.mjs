#!/usr/bin/env node
// Takes the README screenshots: starts bin/reversi on a free port with a
// throw-away data directory, drives the game in headless Chromium and writes
// JPEGs to docs/images/. Needs Node 18+ and Playwright with Chromium.
//
//   node scripts/screenshots.mjs [--out docs/images] [--bin bin/reversi]

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(arg('--out', 'docs/images'));
const BIN = resolve(arg('--bin', 'bin/reversi'));
const WEB = resolve('web');
mkdirSync(OUT, { recursive: true });

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = await freePort();
const data = mkdtempSync(join(tmpdir(), 'reversi-shots-'));
// -web-dir so that the developer preview pages (web/dev) can be shot too
const server = spawn(BIN, ['-port', String(port), '-data-dir', data, '-web-dir', WEB, '-demo-idle-seconds', '0', '-log-level', 'warn'], { stdio: 'inherit' });
const base = `http://127.0.0.1:${port}/`;
for (let i = 0; i < 50; i++) { try { if ((await fetch(base + 'healthz')).ok) break; } catch { /* not yet */ } await sleep(100); }

const names = ['Ingela', 'Marcus', 'Greta B.', 'Kalle', 'Noor', 'Ada', 'Viktor'];
for (const [i, n] of names.entries()) {
  await fetch(base + 'api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n, score: 152000 - i * 17300, level: 40 - i * 4, difficulty: ['normal', 'hard', 'insane', 'easy'][i % 4], variant: 'campaign', xp: 9000, durationSec: 9000 }) });
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function page(viewport, o = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: o.dpr || 1 });
  ctx.setDefaultTimeout(30000);
  const p = await ctx.newPage();
  const close = p.close.bind(p);
  p.close = () => close().then(() => ctx.close());
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript((s) => {
    localStorage.setItem('rr.settings.v1', JSON.stringify(s.settings));
    if (s.profile) localStorage.setItem('rr.profile.v1', JSON.stringify(s.profile));
  }, {
    settings: { lang: o.lang || 'en', view: o.view || '3d', cinematics: false, demoIdle: 0, playerName: 'Rom', banter: true, ...(o.settings || {}) },
    profile: o.profile,
  });
  await p.goto(base + (o.path || ''));
  if (!o.path) await p.waitForSelector('#boot', { state: 'detached', timeout: 30000 });
  await sleep(o.wait ?? 1500);
  return p;
}
const shot = (p, name) => (console.log('  ' + name), p.screenshot({ path: join(OUT, name + '.jpg'), type: 'jpeg', quality: 86 }));
const app = (p, fn, arg) => p.evaluate(fn, arg);

// plays n moves for the human side through the keyboard and lets the AI answer
async function play(p, n) {
  for (let i = 0; i < n; i++) {
    await p.evaluate(() => { const m = window.__rr.match; if (m && m.canAct()) m.placeAtCursor(); });
    await sleep(2600);
  }
}
const campaignAt = (level, venueSeen = true) => ({
  xp: 7400, wins: level - 1, losses: 1, draws: 0, bestLevel: level - 1, beaten: {},
  campaign: { name: 'Rom', difficulty: 'hard', level, score: 1850 * (level - 1), chips: 2, xpRun: 5000, startedAt: Date.now(), playSec: 3600,
    seenVenues: venueSeen ? ['garden', 'cafe', 'livingroom', 'gameroom', 'bar', 'club', 'lounge', 'penthouse'] : [] },
});

try {
  const W = { width: 1600, height: 900 };

  let p = await page(W);
  await shot(p, 'title');
  await p.close();

  p = await page(W, { profile: campaignAt(23) });
  await p.click('.title-menu .btn.primary'); await sleep(1200);
  await shot(p, 'campaign-map');
  await p.close();

  // a campaign game in 3D in the garden
  p = await page(W, { profile: campaignAt(1) });
  await app(p, () => window.__rr.playLevel(1)); await sleep(2500);
  await play(p, 5);
  await shot(p, 'game-3d-garden');
  await p.close();

  // 2D in the bar
  p = await page(W, { view: '2d', profile: campaignAt(22) });
  await app(p, () => window.__rr.playLevel(22)); await sleep(2500);
  await play(p, 4);
  await shot(p, 'game-2d-bar');
  await p.close();

  // other venues in 3D
  for (const [lvl, name, skin, theme] of [[8, 'game-cafe', 'marble', 'venue'], [12, 'game-livingroom', 'wood', 'emerald'], [17, 'game-gameroom', 'neon', 'midnight'], [28, 'game-club', 'metal', 'rosewood'], [32, 'game-lounge', 'gem', 'noir'], [40, 'game-penthouse', 'pearl', 'noir']]) {
    p = await page(W, { profile: campaignAt(lvl), settings: { discSkin: skin, theme } });
    await app(p, (l) => window.__rr.playLevel(l), lvl); await sleep(2500);
    await play(p, 3);
    await shot(p, name);
    await p.close();
  }

  // film sequences
  p = await page(W, { profile: campaignAt(10, false), settings: { cinematics: true } });
  app(p, () => { window.__rr.playLevel(10); }).catch(() => {});
  await sleep(4500); await shot(p, 'cinematic-venue');
  await p.click('#cine'); await sleep(1200); await shot(p, 'cinematic-versus');
  await p.close();

  // quick match with custom rules, settings, help, top 10
  p = await page(W);
  await p.click('.title-menu .btn >> nth=1'); await sleep(600);
  await p.click('.custom-rules summary'); await sleep(300);
  await shot(p, 'quick-match');
  await p.close();

  p = await page(W, { lang: 'sv' });
  await app(p, () => window.__rr.showSettings()); await sleep(500);
  await p.click('.set-tabs .tab >> nth=1'); await sleep(400);
  await shot(p, 'settings-sv');
  await p.close();

  p = await page(W);
  await app(p, () => window.__rr.showHelp('variants')); await sleep(600);
  await shot(p, 'help');
  await app(p, () => window.__rr.showTop10()); await sleep(1200);
  await shot(p, 'top10');
  await p.close();

  // demo on a 4K TV (saved at half size)
  p = await page({ width: 1920, height: 1080 }, { dpr: 2 });
  await app(p, () => window.__rr.startDemo()); await sleep(14000);
  await p.screenshot({ path: join(OUT, 'demo-4k.jpg'), type: 'jpeg', quality: 80, scale: 'css' });
  await p.close();

  // phone, portrait
  p = await page({ width: 390, height: 844 }, { dpr: 2, view: '2d', profile: campaignAt(26) });
  await app(p, () => window.__rr.playLevel(26)); await sleep(2500);
  await play(p, 4);
  await shot(p, 'phone-2d');
  await p.close();
  p = await page({ width: 390, height: 844 }, { dpr: 2 });
  await shot(p, 'phone-title');
  await p.close();

  // the cast (developer preview page)
  p = await page({ width: 1600, height: 1000 }, { path: 'dev/characters.html', wait: 3000 });
  await shot(p, 'characters');
  await p.close();
} finally {
  await browser.close();
  server.kill('SIGTERM');
  rmSync(data, { recursive: true, force: true });
}
if (errors.length) { console.error('page errors:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
console.log('screenshots written to', OUT);
