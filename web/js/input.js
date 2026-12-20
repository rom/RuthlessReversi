// Keyboard and gamepad input, turned into game actions (settings.ACTIONS).
// The key map is editable in the settings; the gamepad uses a fixed
// standard-layout mapping.

import { actionFor } from './settings.js';

let handler = () => {};
let captureCb = null;
let anyCb = null;

export function onAction(fn) { handler = fn; }

/** Next key press goes to cb(code) instead of the game (key remapping). */
export function captureKey(cb) { captureCb = cb; }

/** Called for any key / button / pointer press (demo mode exit, audio unlock). */
export function onAnyInput(fn) { anyCb = fn; }

export function initInput() {
  addEventListener('keydown', (e) => {
    anyCb?.(e);
    if (captureCb) {
      e.preventDefault();
      const cb = captureCb;
      captureCb = null;
      cb(e.code);
      return;
    }
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox') || t?.tagName === 'TEXTAREA';
    if (typing && e.code !== 'Escape' && e.code !== 'Enter') return;
    const a = actionFor(e.code);
    if (!a) return;
    if (handler(a, { repeat: e.repeat, source: 'key', event: e }) !== false) e.preventDefault();
  });
  addEventListener('pointerdown', (e) => anyCb?.(e), { capture: true });
  addEventListener('gamepadconnected', startPad);
  if (navigator.getGamepads && [...navigator.getGamepads()].some(Boolean)) startPad();
}

// ---- gamepad ----------------------------------------------------------------

const PAD_BUTTONS = { 0: 'place', 1: 'pause', 2: 'hint', 3: 'view', 4: 'undo', 5: 'camera', 8: 'help', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
let padRunning = false;
const held = new Map();

function startPad() {
  if (padRunning) return;
  padRunning = true;
  requestAnimationFrame(pollPad);
}

function pollPad(now) {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  if (!pads.length) { padRunning = false; held.clear(); return; }
  const pressed = new Set();
  for (const p of pads) {
    p.buttons.forEach((b, i) => { if (b.pressed && PAD_BUTTONS[i]) pressed.add(PAD_BUTTONS[i]); });
    const [ax = 0, ay = 0] = p.axes;
    if (ax < -0.5) pressed.add('left'); else if (ax > 0.5) pressed.add('right');
    if (ay < -0.5) pressed.add('up'); else if (ay > 0.5) pressed.add('down');
  }
  for (const a of pressed) {
    const h = held.get(a);
    const dir = a === 'up' || a === 'down' || a === 'left' || a === 'right';
    if (!h) {
      held.set(a, { t: now, next: now + 380 });
      anyCb?.({ type: 'gamepad' });
      handler(a, { repeat: false, source: 'pad' });
    } else if (dir && now >= h.next) {
      h.next = now + 110;
      handler(a, { repeat: true, source: 'pad' });
    }
  }
  for (const a of [...held.keys()]) if (!pressed.has(a)) held.delete(a);
  requestAnimationFrame(pollPad);
}
