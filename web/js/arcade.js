// Integration with the Arcade launcher (github.com/rom/arcadelauncher).
//
// The launcher shows the game in an iframe on its own origin and injects
// /__arcade/bridge.js before any game script. The bridge maps keys and
// gamepads, freezes the game in boss mode, notices a submitted score
// (POST /api/scores) and lets the player hold Esc to leave. On top of that
// the game offers an explicit "Exit to arcade" menu entry that posts the
// same `exit` message the bridge sends, so leaving is one click as well.

let mode = 'auto';

export function setArcadeMode(m) { mode = m || 'auto'; }

/** True when running inside the launcher (or forced: arcade-mode=on or ?arcade=1). */
export function inArcade() {
  if (mode === 'off') return false;
  if (mode === 'on') return true;
  if (new URLSearchParams(location.search).has('arcade')) return true;
  try { return window.parent !== window; } catch { return true; }
}

/** Asks the launcher to take over again. Returns false when not framed. */
export function exitToArcade() {
  if (window.parent === window) return false;
  // the launcher checks event.origin against this game's origin, so the
  // target origin can stay '*': the message carries no secret
  window.parent.postMessage({ source: 'arcade-bridge', game: 'ruthless-reversi', type: 'exit', reason: 'menu' }, '*');
  return true;
}

/** Tells the launcher that the game is ready (the bridge also does this). */
export function announceReady() {
  if (window.parent === window) return;
  window.parent.postMessage({ source: 'arcade-bridge', game: 'ruthless-reversi', type: 'ready' }, '*');
}
