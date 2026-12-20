// The stage: the layered view the game is played in.
//
//   #scene       venue backdrop (room and table), scenes.js
//   #actor       the opponent, seated behind the table, characters.js
//   #tablefront  the front lip of the table, covering the actor's waist
//   #board2d / #board3d   the board (one of them is visible)
//   #bubble      the opponent's speech bubble
//
// The art modules are loaded lazily and the stage keeps working (with
// simple fallbacks) if one of them fails to load.

import { computeLayout } from './render/layout.js';
import { Board2D } from './render/board2d.js';
import { themeFor, skinFor } from './render/skins.js';
import { settings } from './settings.js';

let Board3DClass = null, webglOk = null;
let scenesMod = null, charsMod = null;

export async function loadArt() {
  const [s, c] = await Promise.allSettled([import('./art/scenes.js'), import('./art/characters.js')]);
  if (s.status === 'fulfilled') scenesMod = s.value; else console.warn('scenes unavailable', s.reason);
  if (c.status === 'fulfilled') charsMod = c.value; else console.warn('characters unavailable', c.reason);
  return { scenes: scenesMod, chars: charsMod };
}

export function art() { return { scenes: scenesMod, chars: charsMod }; }

async function board3d() {
  if (webglOk === false) return null;
  if (!Board3DClass) {
    try {
      const m = await import('./render/board3d.js');
      webglOk = m.webglAvailable();
      if (!webglOk) return null;
      Board3DClass = m.Board3D;
    } catch (e) {
      console.warn('3D view unavailable', e);
      webglOk = false;
      return null;
    }
  }
  return Board3DClass;
}

export class Stage {
  constructor() {
    this.el = {
      scene: document.getElementById('scene'),
      actor: document.getElementById('actor'),
      front: document.getElementById('tablefront'),
      b2: document.getElementById('board2d'),
      b3: document.getElementById('board3d'),
      bubble: document.getElementById('bubble'),
    };
    this.view = '2d';
    this.venue = null;
    this.venueVariant = 0;
    this.scene = null;
    this.front = null;
    this.actor = null;
    this.opponent = null;
    this.board2d = new Board2D(this.el.b2);
    this.board3d = null;
    this.board = this.board2d;
    this.layoutInfo = null;
    this.bubbleTimer = 0;
    this.visibleBoard = false;
    addEventListener('resize', () => this.layout());
    document.addEventListener('visibilitychange', () => this.onVisibility());
  }

  get has3d() { return webglOk !== false; }

  onVisibility() {
    if (document.hidden) {
      this.scene?.stop?.();
      this.front?.stop?.();
      this.board?.stop();
    } else {
      this.scene?.start?.();
      this.front?.start?.();
      if (this.visibleBoard) this.board?.start();
    }
  }

  setVenue(venue, variant = 0) {
    if (venue === this.venue && variant === this.venueVariant && this.scene) return;
    this.venue = venue;
    this.venueVariant = variant;
    this.scene?.destroy?.();
    this.front?.destroy?.();
    this.scene = null; this.front = null;
    const opts = { variant, reducedMotion: settings.reducedMotion };
    if (scenesMod) {
      try {
        this.scene = scenesMod.createScene(this.el.scene, venue, opts);
        if (scenesMod.createTableFront) this.front = scenesMod.createTableFront(this.el.front, venue, opts);
      } catch (e) { console.warn('scene', e); }
    }
    if (!this.scene) this.fallbackScene();
    this.applyStyle();
    this.layout();
    this.scene?.start?.();
    this.front?.start?.();
  }

  fallbackScene() {
    const c = this.el.scene;
    const draw = () => {
      c.width = c.clientWidth; c.height = c.clientHeight;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, '#2a1d14'); g.addColorStop(0.6, '#120c08'); g.addColorStop(1, '#3b2414');
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    };
    draw();
    this.scene = { start() {}, stop() {}, resize: draw, setLayout() {}, destroy() {}, setVariant() {} };
  }

  venueInfo() { return scenesMod?.VENUE_INFO?.[this.venue] || null; }

  setOpponent(id) {
    if (id === this.opponent && this.actor) return;
    this.actor?.destroy?.();
    this.actor = null;
    this.el.actor.replaceChildren();
    this.opponent = id;
    if (!id || !charsMod) return;
    try {
      this.actor = charsMod.createActor(id, { pose: 'seated' });
      this.el.actor.append(this.actor.el);
    } catch (e) { console.warn('actor', e); }
  }

  async setView(view) {
    if (view === '3d') {
      const B3 = await board3d();
      if (B3) {
        if (!this.board3d) {
          try { this.board3d = new B3(this.el.b3); } catch (e) { console.warn('WebGL failed', e); webglOk = false; }
        }
      }
      if (!this.board3d) view = '2d';
    }
    const prev = this.board;
    this.view = view;
    this.board = view === '3d' ? this.board3d : this.board2d;
    if (prev !== this.board) prev?.stop();
    this.el.b2.hidden = view !== '2d' || !this.visibleBoard;
    this.el.b3.hidden = view !== '3d' || !this.visibleBoard;
    document.body.dataset.view = view;
    this.applyStyle();
    this.layout();
    if (this.game) { this.board.setGame(this.game); this.board.sync(); }
    if (this.visibleBoard) this.board.start();
    return view;
  }

  showBoard(on) {
    this.visibleBoard = on;
    this.el.b2.hidden = !on || this.view !== '2d';
    this.el.b3.hidden = !on || this.view !== '3d';
    this.el.actor.hidden = !on && !this.showActorAlways;
    this.el.front.hidden = !on;
    if (on) this.board.start(); else this.board?.stop();
    this.layout();
  }

  setGame(g) {
    this.game = g;
    this.board.setGame(g);
    this.layout();
  }

  applyStyle() {
    const theme = themeFor(settings.theme, this.venueInfo());
    const skin = skinFor(settings.discSkin);
    const style = { theme, skin, showCoords: settings.showCoords, ambient: this.venueInfo()?.ambient };
    for (const b of [this.board2d, this.board3d]) {
      if (!b) continue;
      b.setStyle(style);
      b.speed = settings.animSpeed;
      b.reducedMotion = settings.reducedMotion;
    }
    const root = document.documentElement.style;
    root.setProperty('--accent', theme.accent);
    root.setProperty('--accent2', theme.accent2);
    root.setProperty('--panel', theme.panel);
    root.setProperty('--ink', theme.ink);
  }

  layout() {
    const w = innerWidth, h = innerHeight;
    const L = computeLayout(w, h, this.view);
    this.layoutInfo = L;
    this.board2d.resize();
    this.board2d.setRect(L.board);
    if (this.board3d) { this.board3d.setRect(L.board); this.board3d.resize(); }
    let tableTop = L.tableTop;
    if (this.view === '3d' && this.board3d && this.visibleBoard) {
      const far = this.board3d.getFarEdgeY();
      if (Number.isFinite(far)) tableTop = Math.round(Math.min(L.tableTop + h * 0.1, Math.max(L.tableTop - h * 0.1, far + h * 0.01)));
    }
    this.tableTop = tableTop;
    const a = L.actor;
    const dy = tableTop - L.tableTop;
    Object.assign(this.el.actor.style, { left: a.x + 'px', top: (a.y + dy) + 'px', width: a.w + 'px', height: a.h + 'px' });
    const lay = { w, h, tableTop, boardRect: L.board };
    this.scene?.resize?.(); this.scene?.setLayout?.(lay);
    this.front?.resize?.(); this.front?.setLayout?.(lay);
    this.bubbleAnchor = { ...L.bubble, y: L.bubble.y + dy };
  }

  /** Speech bubble + lip-sync. */
  say(text, ms) {
    if (!text) return;
    const b = this.el.bubble;
    const dur = ms || Math.min(5200, 1400 + text.length * 55);
    b.textContent = text;
    const an = this.bubbleAnchor || { x: innerWidth / 2, y: 80, side: 'right' };
    b.dataset.side = an.side;
    b.style.left = Math.round(an.x) + 'px';
    b.style.top = Math.round(an.y) + 'px';
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(this.bubbleTimer);
    this.bubbleTimer = setTimeout(() => b.classList.remove('show'), dur);
    try { this.actor?.say?.(text, Math.min(dur, 3500)); } catch { /* ignore */ }
  }

  hideBubble() { this.el.bubble.classList.remove('show'); }

  mood(m) { try { this.actor?.setMood?.(m); } catch { /* ignore */ } }
  gesture(g) { try { return this.actor?.gesture?.(g) || Promise.resolve(); } catch { return Promise.resolve(); } }
  lookAt(x, y) { try { this.actor?.lookAt?.(x, y); } catch { /* ignore */ } }

  /** Makes the actor look at a board cell. */
  lookAtCell(i) {
    if (!this.board || i < 0) return;
    const [x, y] = this.board.screenOf(i);
    const a = this.layoutInfo?.actor;
    if (!a) return;
    const cx = a.x + a.w / 2, cy = a.y + a.h * 0.3;
    this.lookAt(Math.max(-1, Math.min(1, (x - cx) / (innerWidth * 0.4))), Math.max(-1, Math.min(1, (y - cy) / (innerHeight * 0.5))));
  }

  pause(on) {
    try { this.actor?.setPaused?.(on); } catch { /* ignore */ }
    if (on) { this.scene?.stop?.(); this.front?.stop?.(); } else { this.scene?.start?.(); this.front?.start?.(); }
  }
}
