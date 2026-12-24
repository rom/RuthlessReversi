// Ruthless Reversi: boot. Loads the server's client defaults, the player's
// settings, the translations and the art modules, then starts the app.

import { getConfig } from './api.js';
import { initSettings, settings, loadProfile } from './settings.js';
import { setLanguage, browserLanguage } from './i18n.js';
import { initInput } from './input.js';
import { setArcadeMode, inArcade } from './arcade.js';
import { loadArt } from './stage.js';
import { App } from './app.js';
import { audio } from './audio/engine.js';

const bar = document.querySelector('#boot .boot-bar i');
const progress = (p) => { if (bar) bar.style.width = Math.round(p * 100) + '%'; };

async function boot() {
  progress(0.1);
  const cfg = await getConfig();
  setArcadeMode(cfg.arcadeMode);
  if (inArcade()) document.body.classList.add('arcade');
  initSettings(cfg);
  loadProfile();
  progress(0.3);
  await setLanguage(settings.lang || browserLanguage(cfg.defaultLanguage));
  progress(0.5);
  await loadArt();
  progress(0.85);
  initInput();
  const app = new App(cfg);
  window.__rr = app; // handy for debugging and the screenshot script
  await app.start();
  progress(1);
  const boot = document.getElementById('boot');
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 700);

  // the arcade launcher freezes the game (boss key) by faking a hidden page
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.suspend(); else audio.resume();
  });
}

boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.querySelector('.boot-msg').textContent = 'Could not start: ' + (e && e.message);
});
