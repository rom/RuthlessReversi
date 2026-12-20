// The living actor: a skeleton of SVG groups driven every frame.
//
// One shared requestAnimationFrame ticker updates every actor (stopped while
// the page is hidden or no actor is alive). Each frame an actor blends its
// mood parameters, runs idle behaviour (breathing, blinks, saccades, head
// sway, weight shifts), evaluates the current gesture's keyframes, solves
// two-bone IK for both arms (and legs when standing), and writes only the SVG
// attributes whose values actually changed.

import { clamp, lerp, ease, wobble, approach, f } from './util.js';
import { eyeGeom, lidPath, lashPath, lashHairPath, lowerLidPath, lowerLidEdge, browPath, browLine, mouthShapes, HX } from './face.js';
import { GESTURES } from './gestures.js';
import { MOODS, MOOD_KEYS } from './moods.js';
import { HEAD } from './build.js';

// visemes: [open, width]
const VISEME = { a: [0.62, 1.02], e: [0.4, 1.15], i: [0.25, 1.2], o: [0.56, 0.72], u: [0.32, 0.64], m: [0, 0.95], f: [0.1, 1.05], c: [0.22, 1] };
function visemeFor(ch) {
  const c = ch.toLowerCase();
  if ('aáàâä'.includes(c)) return VISEME.a;
  if ('eéèëæ'.includes(c)) return VISEME.e;
  if ('iíîy'.includes(c)) return VISEME.i;
  if ('oóôöøå'.includes(c)) return VISEME.o;
  if ('uúüû'.includes(c)) return VISEME.u;
  if ('mbp'.includes(c)) return VISEME.m;
  if ('fv'.includes(c)) return VISEME.f;
  if (/[\s.,!?¡¿…—–\-:;"'()]/.test(c)) return VISEME.m;
  return VISEME.c;
}

// ---- shared ticker ----------------------------------------------------------------

const actors = new Set();
let raf = 0, last = 0;
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  for (const a of actors) a.tick(dt);
  if (actors.size && !document.hidden) raf = requestAnimationFrame(frame);
}
function wake() {
  if (!raf && actors.size && typeof document !== 'undefined' && !document.hidden) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake();
  });
}
export const actorCount = () => actors.size;

// ---- IK -------------------------------------------------------------------------------

/**
 * Two-bone IK: returns elbow E and (reachable) hand point H. Of the two
 * elbow solutions the one further out to the character's side (and lower)
 * is chosen, which keeps elbows natural for every pose.
 */
export function solveArm(S, T, L1, L2, side, bendOut = 1) {
  let dx = T[0] - S[0], dy = T[1] - S[1];
  let d = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 0.5, minD = Math.abs(L1 - L2) + 8;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < minD) { dx *= minD / (d || 1); dy *= minD / (d || 1); d = minD; }
  const base = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const A = Math.acos(cosA);
  const E1 = [S[0] + Math.cos(base + A) * L1, S[1] + Math.sin(base + A) * L1];
  const E2 = [S[0] + Math.cos(base - A) * L1, S[1] + Math.sin(base - A) * L1];
  const score = (E) => E[0] * side * bendOut + E[1] * 0.35;
  const E = score(E1) >= score(E2) ? E1 : E2;
  return { E, H: [S[0] + dx, S[1] + dy] };
}
const angDown = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0]) * 57.29578 - 90;

/** Rest-pose arm transforms, inserted into fresh markup so the first frame is right. */
export function restTransforms(geom, traits, pose) {
  const b = geom.body, out = {};
  const rest = pose === 'standing' ? b.stand : b.rest;
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'L' : 'R', i = side < 0 ? 0 : 1;
    const { E, H } = solveArm(b.S[i], rest[i], b.L1, b.L2, side);
    const fa = angDown(E, H);
    out['ua' + S] = `translate(${f(b.S[i][0])} ${f(b.S[i][1])}) rotate(${f(angDown(b.S[i], E))})`;
    out['fa' + S] = `translate(${f(E[0])} ${f(E[1])}) rotate(${f(fa)})`;
    out['h' + S] = `translate(${f(H[0])} ${f(H[1])}) rotate(${f(fa)})`;
  }
  if (pose === 'standing') {
    for (const side of [-1, 1]) {
      const S = side < 0 ? 'L' : 'R', i = side < 0 ? 0 : 1;
      out['th' + S] = `translate(${f(b.hipX[i])} ${b.hipY}) rotate(${side * -3})`;
      const kx = b.hipX[i] + Math.sin((side * 3 * Math.PI) / 180) * b.T1, ky = b.hipY + b.T1;
      out['sh' + S] = `translate(${f(kx)} ${f(ky)}) rotate(${side * -1})`;
    }
  }
  return out;
}

/** Keyframe evaluation for one channel at time t. */
function sample(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t <= k[0]) {
      const p = keys[i - 1];
      const u = (t - p[0]) / (k[0] - p[0] || 1);
      return lerp(p[1], k[1], (ease[k[2] || 'inout'] || ease.inout)(u));
    }
  }
  return keys[keys.length - 1][1];
}

// ---- the actor -----------------------------------------------------------------------

export class Actor {
  /** svg: the character's <svg>; geom: {face, body}; traits; opts {pose, kind, still} */
  constructor(svg, geom, traits, opts = {}) {
    this.svg = svg;
    this.g = geom.face;
    this.b = geom.body;
    this.t = traits;
    this.pose = opts.pose || 'seated';
    this.kind = traits.boss ? (traits.boss === 'noir' ? 'megaboss' : 'boss') : 'regular';
    this.seed = (traits.seed % 1000) * 0.37;
    this.p = {};
    for (const el of svg.querySelectorAll('[data-p]')) {
      const k = el.getAttribute('data-p');
      if (this.p[k]) {
        if (!Array.isArray(this.p[k])) this.p[k] = [this.p[k]];
        this.p[k].push(el);
      } else this.p[k] = el;
    }
    this.list = (k) => (this.p[k] ? (Array.isArray(this.p[k]) ? this.p[k] : [this.p[k]]) : []);
    this.handShapes = { L: {}, R: {} };
    for (const S of ['L', 'R']) {
      const h = this.p['h' + S];
      if (!h) continue;
      for (const el of h.querySelectorAll('[data-p^="hs-"]')) this.handShapes[S][el.getAttribute('data-p').slice(3)] = el;
    }
    this.restShape = { L: this.handShapes.L.hold ? 'hold' : 'relax', R: traits.restR || 'relax' };
    this.keepL = !!this.handShapes.L.hold; // characters holding a prop keep it in the left hand
    this.shape = { L: null, R: null };
    this.eg = { L: eyeGeom(this.g, -1), R: eyeGeom(this.g, 1) };
    this.baseLid = this.g.eye.lid;
    this.time = Math.random() * 10;
    this.mood = { ...MOODS.neutral };
    this.moodTarget = { ...MOODS.neutral };
    this.baseMood = 'neutral';
    this.gesture = null;
    this.queue = [];
    this.blink = { next: 1 + Math.random() * 3, t: -1, double: false };
    this.sacc = { next: 0.5, x: 0, y: 0 };
    this.gaze = { x: 0, y: 0 };
    this.look = null;
    this.talk = null;
    this.mouthCur = { open: 0, w: 1 };
    this.spring = { y: 0, v: 0, x: 0, vx: 0 };
    this.walk = { on: false, phase: 0, amt: 0, speed: 1 };
    this.paused = false;
    this.cache = new Map();
    this.fx = this.initFx();
    this.applyShape('L', 'rest');
    this.applyShape('R', 'rest');
    if (opts.mood) this.setMood(opts.mood, true);
    if (opts.still) {
      this.tick(0.016, true);
    } else {
      actors.add(this);
      wake();
    }
  }

  // -- public controls --
  setMood(m, instant) {
    this.baseMood = MOODS[m] ? m : 'neutral';
    if (!this.gesture || !this.gesture.def.mood) this.moodTarget = { ...MOODS[this.baseMood] };
    if (instant) this.mood = { ...this.moodTarget };
  }

  play(name) {
    const def = GESTURES[name];
    if (!def) return Promise.resolve();
    return new Promise((resolve) => {
      this.queue.push({ def, name, resolve });
      if (!this.gesture) this.nextGesture();
      wake();
    });
  }

  say(text, ms) {
    text = String(text || '');
    const dur = ms || 900 + text.length * 58;
    const speak = Math.min(dur * 0.88, text.length * 64) / 1000;
    if (this.talk) this.talk.resolve();
    return new Promise((resolve) => {
      this.talk = { text, t: 0, speak, dur: dur / 1000, resolve };
      wake();
    });
  }

  lookAt(x, y) {
    this.look = x == null ? null : { x: clamp(x, -1, 1), y: clamp(y || 0, -1, 1) };
  }

  setWalking(on, speed = 1) {
    this.walk.on = !!on;
    this.walk.speed = speed;
  }

  setPaused(p) {
    this.paused = !!p;
    if (!p) wake();
  }

  destroy() {
    actors.delete(this);
    for (const q of this.queue) q.resolve();
    if (this.gesture) this.gesture.resolve();
    if (this.talk) this.talk.resolve();
    this.queue = [];
    this.gesture = null;
    this.talk = null;
  }

  // -- internals --
  nextGesture() {
    const g = this.queue.shift();
    if (!g) {
      this.gesture = null;
      this.moodTarget = { ...MOODS[this.baseMood] };
      return;
    }
    this.gesture = { ...g, t: 0, fired: new Set() };
    if (g.def.mood) this.moodTarget = { ...MOODS[g.def.mood] };
  }

  set(el, attr, v) {
    if (!el) return;
    let c = this.cache.get(el);
    if (!c) { c = {}; this.cache.set(el, c); }
    if (c[attr] !== v) {
      c[attr] = v;
      if (attr === 'display') el.style.display = v;
      else el.setAttribute(attr, v);
    }
  }

  applyShape(S, name) {
    if (S === 'L' && this.keepL && name !== 'rest') name = 'hold';
    const real = name === 'rest' ? this.restShape[S] : name;
    if (this.shape[S] === real) return;
    const shapes = this.handShapes[S];
    if (!shapes[real]) return;
    for (const [k, el] of Object.entries(shapes)) el.style.display = k === real ? '' : 'none';
    this.shape[S] = real;
  }

  emit(ev) {
    if (typeof window === 'undefined') return;
    if (ev === 'shake') {
      const strength = this.kind === 'megaboss' ? 1 : this.kind === 'boss' ? 0.7 : 0.35;
      window.dispatchEvent(new CustomEvent('rr-shake', { detail: { strength } }));
    } else if (ev === 'aura') {
      this.fx.flare = 1;
    } else if (ev === 'tap') {
      window.dispatchEvent(new CustomEvent('rr-tap', { detail: {} }));
    }
  }

  tick(dt, force) {
    if (!force && (this.paused || !this.svg.isConnected)) return;
    this.time += dt;
    const T = this.time;
    const standing = this.pose === 'standing';

    // gesture channels
    const ch = {};
    const gs = this.gesture;
    if (gs) {
      gs.t += dt;
      const def = gs.def;
      for (const k in def.ch) ch[k] = sample(def.ch[k], gs.t);
      if (def.shapes) {
        for (const S of ['L', 'R']) {
          const list = def.shapes[S];
          if (!list) continue;
          let cur = null;
          for (const [tt, name] of list) if (gs.t >= tt) cur = name;
          if (cur) this.applyShape(S, cur);
        }
      }
      if (def.events) for (const [tt, ev] of def.events) if (gs.t >= tt && !gs.fired.has(tt)) { gs.fired.add(tt); this.emit(ev); }
      if (gs.t >= def.dur) {
        this.applyShape('L', 'rest');
        this.applyShape('R', 'rest');
        gs.resolve();
        this.nextGesture();
      }
    }
    const c = (k) => ch[k] || 0;

    // mood blend (~250 ms)
    const kM = approach(dt, 0.085);
    const m = this.mood;
    for (const k of MOOD_KEYS) m[k] += (this.moodTarget[k] - m[k]) * kM;

    // walking cycle
    const wk = this.walk;
    wk.amt += ((wk.on ? 1 : 0) - wk.amt) * approach(dt, 0.12);
    if (wk.amt > 0.001) wk.phase += dt * 7.5 * wk.speed;
    const wAmt = wk.amt;
    const wS = Math.sin(wk.phase);
    const walkBob = -Math.abs(Math.cos(wk.phase)) * 7 * wAmt;

    // breathing
    const breath = Math.sin(T * 1.65 + this.seed);
    // blink
    const bl = this.blink;
    let blinkAmt = 0;
    if (bl.t >= 0) {
      bl.t += dt;
      const d = 0.17;
      blinkAmt = bl.t < d * 0.4 ? bl.t / (d * 0.4) : bl.t < d ? 1 - (bl.t - d * 0.4) / (d * 0.6) : 0;
      if (bl.t >= d) {
        bl.t = -1;
        bl.next = bl.double ? 0.12 : 1.8 + Math.random() * 4.2;
        bl.double = !bl.double && Math.random() < 0.18;
      }
    } else if ((bl.next -= dt) <= 0) bl.t = 0;
    if (force) blinkAmt = 0;

    // gaze: saccades unless looking at something or driven by a gesture
    const sc = this.sacc;
    if ((sc.next -= dt) <= 0) {
      sc.next = 0.5 + Math.random() * 2.4;
      sc.x = (Math.random() - 0.5) * 0.7;
      sc.y = (Math.random() - 0.5) * 0.4;
      if (Math.random() < 0.35) { sc.x = 0; sc.y = 0; }
    }
    let gx = this.look ? this.look.x : sc.x + m.gx;
    let gy = this.look ? this.look.y : sc.y + m.gy;
    if (force) { gx = this.look ? this.look.x : m.gx; gy = this.look ? this.look.y : m.gy; }
    if ('gx' in ch) gx = lerp(gx, ch.gx, Math.min(1, Math.abs(ch.gx) * 4 + 0.5));
    if ('gy' in ch) gy = lerp(gy, ch.gy, Math.min(1, Math.abs(ch.gy) * 4 + 0.5));
    const kG = force ? 1 : approach(dt, 0.035);
    this.gaze.x += (clamp(gx, -1, 1) - this.gaze.x) * kG;
    this.gaze.y += (clamp(gy, -1, 1) - this.gaze.y) * kG;
    const G = this.gaze;

    // talking: visemes from the text being spoken
    let talkOpen = 0, talkW = 1;
    const tk = this.talk;
    if (tk) {
      tk.t += dt;
      if (tk.t < tk.speak) {
        const idx = Math.floor((tk.t / tk.speak) * tk.text.length);
        const v = visemeFor(tk.text[idx] || ' ');
        talkOpen = v[0] * 1.15 * (0.8 + 0.2 * Math.sin(T * 23));
        talkW = v[1];
      }
      if (tk.t >= tk.dur) { tk.resolve(); this.talk = null; }
    }
    const km = approach(dt, 0.045);
    this.mouthCur.open += (talkOpen - this.mouthCur.open) * km;
    this.mouthCur.w += (talkW - this.mouthCur.w) * km;

    // body + secondary motion (head lags body bobs via a spring)
    const by = c('by') + walkBob;
    const sp = this.spring;
    sp.v += ((by - sp.y) * 260 - sp.v * 18) * dt;
    sp.y += sp.v * dt;
    sp.vx += ((c('x') - sp.x) * 120 - sp.vx * 16) * dt;
    sp.x += sp.vx * dt;
    if (force) { sp.y = by; sp.x = c('x'); }
    const headLagY = sp.y - by;
    const headLagTilt = clamp((sp.x - c('x')) * 0.04, -6, 6);

    const s = 1 + c('s');
    const op = clamp(1 + c('op'), 0, 1);
    const pivotY = standing ? 950 : 500;
    this.set(this.p.root, 'transform', `translate(${f(c('x') + 200 * (1 - s))} ${f(c('y') + pivotY * (1 - s))}) scale(${f(s)})`);
    this.set(this.p.root, 'opacity', f(op));
    const sway = standing ? wobble(T * 0.3, this.seed + 2) * 1.2 + wS * 1.6 * wAmt : 0;
    const lean = c('lean') + sway;
    const bodyT = `rotate(${f(lean)} 200 ${standing ? 560 : 500}) translate(${f(c('bx'))} ${f(by)})`;
    this.set(this.p.body, 'transform', bodyT);
    this.set(this.p.arms, 'transform', bodyT);
    if (this.p.prop) this.set(this.p.prop, 'transform', `translate(0 ${f(c('py'))})`);
    const sy = 1 + breath * 0.006;
    this.set(this.p.torso, 'transform', `matrix(1 0 0 ${f(sy * 1000) / 1000} 0 ${f(500 * (1 - sy) - breath * 0.6)})`);

    // head
    const tilt = wobble(T * 0.45, this.seed) * 1.6 + m.tilt + c('tilt') + headLagTilt;
    const nod = wobble(T * 0.37, this.seed + 4) * 1.2 + m.nod + c('nod') + G.y * 1.5;
    const yaw = clamp(wobble(T * 0.26, this.seed + 9) * 0.25 + G.x * 0.4 + c('yaw'), -1, 1);
    const hy = -breath * 1.4 + nod * 0.5 + headLagY - c('shrug') * 0.4;
    const headT = `translate(${f(yaw * 3)} ${f(hy)}) rotate(${f(tilt)} 200 ${HEAD.y})`;
    this.set(this.p.head, 'transform', headT);
    this.set(this.p.hairBack, 'transform', headT);
    this.set(this.p.feat, 'transform', `translate(${f(yaw * 5.5)} ${f(nod * 0.75)})`);
    this.set(this.p.hairF, 'transform', `translate(${f(yaw * 2)} 0)`);

    // eyes
    const lidClose = c('lid');
    for (const S of ['L', 'R']) {
      const eg = this.eg[S];
      this.set(this.p['iris' + S], 'transform', `translate(${f(G.x * eg.ew * 0.42)} ${f(G.y * eg.eh * 0.45)})`);
      const open = clamp((this.baseLid + m.lid - lidClose - Math.max(0, G.y) * 0.22 + Math.max(0, -G.y) * 0.08) * (1 - blinkAmt), 0, 1.12);
      const ok = Math.round(open * 100) / 100;
      this.set(this.p['lid' + S], 'd', lidPath(eg, ok));
      this.set(this.p['lash' + S], 'd', lashPath(eg, ok, this.t.lashes || 0));
      if (this.p['lashh' + S]) this.set(this.p['lashh' + S], 'd', lashHairPath(eg, ok, this.t.lashes));
      const q = Math.round(clamp(m.sq + blinkAmt * 0.2, 0, 1) * 50) / 50;
      this.set(this.p['llid' + S], 'd', lowerLidPath(eg, q));
      this.set(this.p['lledge' + S], 'd', lowerLidEdge(eg, q));
      const raise = c('brow') + (tk && tk.t < tk.speak ? Math.max(0, Math.sin(T * 5.3)) * 1.6 : 0);
      const bi = Math.round((m['bIn' + S] + raise) * 4) / 4, bo = Math.round((m['bOut' + S] + raise * 0.7) * 4) / 4;
      this.set(this.p['brow' + S], 'd', browPath(eg, bi, bo, this.t.brow || 1, this.t.arch ?? 2));
      this.set(this.p['browh' + S], 'd', browLine(eg, bi, bo, this.t.arch ?? 2));
    }

    // mouth
    const mo = clamp(m.mo + this.mouthCur.open + c('mo'), 0, 1);
    const talking = this.mouthCur.open > 0.02;
    const mw = talking ? lerp(m.mw, this.mouthCur.w, 0.7) : m.mw;
    const key = `${Math.round(mo * 60)}|${Math.round(m.smL * 40)}|${Math.round(m.smR * 40)}|${Math.round(mw * 40)}`;
    if (key !== this.mouthKey) {
      this.mouthKey = key;
      const ms = mouthShapes(this.g, this.t, { open: mo, smL: m.smL, smR: m.smR, w: mw });
      this.set(this.p.minner, 'd', ms.inner);
      this.set(this.p.mclip, 'd', ms.inner);
      this.set(this.p.lupper, 'd', ms.upper);
      this.set(this.p.llower, 'd', ms.lower);
      this.set(this.p.mline, 'd', ms.line);
      this.set(this.p.dimples, 'd', ms.dimples);
      this.set(this.p.dimples, 'opacity', f(clamp((m.smL + m.smR) / 2 - 0.3, 0, 1) * 0.5));
      this.set(this.p.teeth, 'transform', `translate(0 ${f(ms.teethDy)})`);
      this.set(this.p.lteeth, 'transform', `translate(0 ${f(ms.lowTeethDy)})`);
      this.set(this.p.tongue, 'transform', `translate(0 ${f(ms.lowTeethDy)})`);
      this.set(this.p.lhi, 'transform', `translate(0 ${f(ms.hiDy - 2.6)})`);
      this.set(this.p.jawg, 'transform', `translate(0 ${f(mo * 11)})`);
    }
    this.set(this.p.folds, 'opacity', f(clamp(0.15 + (this.t.age || 0) * 0.4 + Math.max(0, (m.smL + m.smR) / 2) * 0.35, 0, 1)));
    this.set(this.p.sweat, 'opacity', f(m.sweat));
    this.set(this.p.blush, 'opacity', f(clamp((this.t.blush ?? 0.3) + m.blush, 0, 1)));

    // arms (IK)
    const b = this.b;
    const shrug = c('shrug') + breath * 1.2;
    const wob = (k) => (force ? 0 : wobble(T * 0.8, this.seed + k) * 0.8);
    const rest = standing ? b.stand : b.rest;
    // when standing, gesture offsets are authored relative to the seated rest pose:
    // blend towards it as the offset grows so gestures land in the same places
    const target = (i, ox, oy) => {
      if (!standing) return [b.rest[i][0] + ox, b.rest[i][1] + oy];
      const w = clamp(Math.hypot(ox, oy) / 60, 0, 1);
      const swing = (i ? -1 : 1) * wS * 14 * wAmt;
      return [lerp(b.stand[i][0], b.rest[i][0], w) + ox, lerp(b.stand[i][1] + swing * 0.3, b.rest[i][1], w) + oy + (1 - w) * swing];
    };
    const raised = this.t.held === 'fan' || this.t.held === 'lorgnette';
    if (this.raiseW == null) this.raiseW = raised ? 1 : 0;
    this.raiseW += ((raised && !gs ? 1 : 0) - this.raiseW) * (force ? 1 : approach(dt, 0.15));
    const idleFan = this.t.held === 'fan' ? Math.sin(T * 5) * 9 * this.raiseW : 0;
    const tL = target(0, c('lx') + wob(1) + 22 * this.raiseW, c('ly') + wob(2) - 150 * this.raiseW);
    const tR = target(1, c('rx') + wob(3), c('ry') + wob(4));
    const targets = { L: tL, R: tR };
    for (const S of ['L', 'R']) {
      const i = S === 'L' ? 0 : 1, side = S === 'L' ? -1 : 1;
      const Sh = [b.S[i][0], b.S[i][1] - shrug];
      const { E, H } = solveArm(Sh, targets[S], b.L1, b.L2, side);
      const fa = angDown(E, H);
      this.set(this.p['ua' + S], 'transform', `translate(${f(Sh[0])} ${f(Sh[1])}) rotate(${f(angDown(Sh, E))})`);
      this.set(this.p['fa' + S], 'transform', `translate(${f(E[0])} ${f(E[1])}) rotate(${f(fa)})`);
      const shape = this.shape[S];
      const wrist = c(S === 'L' ? 'lw' : 'rw') * side + (S === 'L' ? idleFan : 0) + (shape === 'hold' && S === 'L' ? -fa * 0.6 - 10 : 0);
      this.set(this.p['h' + S], 'transform', `translate(${f(H[0])} ${f(H[1])}) rotate(${f(fa + wrist)})`);
    }
    // disc in the pinching hand: flips around its horizontal axis
    if (this.p.pdisc) {
      const ph = c('disc') + (this.t.restR === 'pinch' && !gs ? T * 0.4 : 0);
      const cs = Math.cos(ph * Math.PI * 2);
      for (const el of this.list('pdisc')) this.set(el, 'transform', `scale(1 ${f(Math.max(0.06, Math.abs(cs)))})`);
      const black = cs < 0;
      for (const el of this.list('pdiscS')) this.set(el, 'display', black ? 'none' : '');
      for (const el of this.list('pdiscB')) this.set(el, 'display', black ? '' : 'none');
    }

    // legs (standing only): weight shift idle and walk cycle
    if (standing && this.p.thL) {
      for (const S of ['L', 'R']) {
        const i = S === 'L' ? 0 : 1, side = S === 'L' ? -1 : 1;
        const phase = wk.phase + (side < 0 ? 0 : Math.PI);
        const lift = Math.max(0, Math.sin(phase)) * wAmt;
        const swingX = Math.cos(phase) * 3 * wAmt;
        const shift = wobble(T * 0.25, this.seed + i) * 1.4 * (1 - wAmt);
        const hx = b.hipX[i] + c('bx') * 0.3, hy = b.hipY + by * 0.4;
        const aT = side * -3 + swingX + shift;
        const sy1 = 1 - lift * 0.3;
        this.set(this.p['th' + S], 'transform', `translate(${f(hx)} ${f(hy)}) rotate(${f(aT)}) scale(1 ${f(sy1)})`);
        const r = (aT * Math.PI) / 180;
        const kx = hx - Math.sin(r) * b.T1 * sy1, ky = hy + Math.cos(r) * b.T1 * sy1;
        const aS = side * -1 + lift * side * 4 - shift * 0.5;
        this.set(this.p['sh' + S], 'transform', `translate(${f(kx)} ${f(ky)}) rotate(${f(aS)})`);
      }
      if (this.p.hips) this.set(this.p.hips, 'transform', `translate(0 ${f(by * 0.4)}) rotate(${f(sway * 0.5)} 200 560)`);
      if (this.p.skirt) this.set(this.p.skirt, 'transform', `skewX(${f(wS * 2.5 * wAmt + wobble(T * 0.5, this.seed) * 0.6)})`);
    }

    if (!force) this.updateFx(dt, T, m);
  }

  // -- effects: steam, sparkles, orbiting discs, aura, glowing eyes, earrings --
  initFx() {
    const fx = { flare: 0 };
    const tr = (el) => (el.transform && el.transform.baseVal.length ? el.transform.baseVal[0].matrix : { e: 0, f: 0 });
    fx.sparks = this.list('spark').map((el, i) => ({ el, phase: i * 0.83, x: tr(el).e, y: tr(el).f }));
    fx.orbit = this.list('orbit').map((el, i, a) => ({ el, phase: (i / a.length) * Math.PI * 2, spin: el.querySelector('[data-p="ospin"]'), w: el.querySelector('[data-p="odiscW"]'), b: el.querySelector('[data-p="odiscB"]') }));
    fx.tendrils = this.list('tendril');
    fx.glow = this.list('eyeglow');
    return fx;
  }

  updateFx(dt, T, m) {
    const fx = this.fx;
    fx.flare = Math.max(0, fx.flare - dt * 0.8);
    for (const el of this.list('steam')) {
      this.set(el, 'transform', `translate(${f(Math.sin(T * 1.3) * 2)} ${f(-((T * 8) % 10))})`);
      this.set(el, 'opacity', f(0.25 + 0.15 * Math.sin(T * 2)));
    }
    for (const s of fx.sparks) {
      const v = Math.max(0, Math.sin(T * 2.2 + s.phase * 2.7)) ** 6;
      this.set(s.el, 'transform', `translate(${s.x} ${s.y}) rotate(${f(T * 40 + s.phase * 30)}) scale(${f(v * 0.9)})`);
    }
    if (this.p.shimmerG) {
      const k = ((T * 0.35) % 1.6) - 0.3;
      this.set(this.p.shimmerG, 'gradientTransform', `translate(${f(k * 400 - 200)} 0)`);
    }
    for (const o of fx.orbit) {
      const a = T * 0.7 + o.phase;
      const x = 200 + Math.cos(a) * 165, y = 230 + Math.sin(a) * 60 - 30;
      const depth = Math.sin(a);
      const sc = 0.75 + depth * 0.2;
      this.set(o.el, 'transform', `translate(${f(x)} ${f(y)}) scale(${f(sc)})`);
      this.set(o.el, 'opacity', f(0.55 + depth * 0.4));
      const flip = Math.cos(T * 2.3 + o.phase * 3);
      if (o.spin) this.set(o.spin, 'transform', `scale(1 ${f(Math.max(0.05, Math.abs(flip)))})`);
      if (o.w) this.set(o.w, 'display', flip >= 0 ? '' : 'none');
      if (o.b) this.set(o.b, 'display', flip >= 0 ? 'none' : '');
    }
    fx.tendrils.forEach((el, i) => {
      this.set(el, 'transform', `translate(${f(Math.sin(T * 0.6 + i) * 10)} 0) skewX(${f(Math.sin(T * 0.8 + i * 1.7) * 8)})`);
    });
    if (this.p.pulse) {
      const pulse = 0.7 + 0.25 * Math.sin(T * 2.4) + fx.flare * 0.6 + m.glow * 0.2;
      this.set(this.p.pulse, 'opacity', f(Math.min(1, pulse)));
    }
    if (fx.glow.length) {
      const g = clamp(m.glow * 0.9 + fx.flare + (this.kind === 'megaboss' ? Math.max(0, -m.smL) * 0.6 : 0), 0, 1);
      for (const el of fx.glow) this.set(el, 'opacity', f(g));
    }
    if (this.p.rgb) {
      const hue = Math.round((T * 60) % 360);
      for (const el of this.list('rgb')) this.set(el, 'stroke', `hsl(${hue} 90% 60%)`);
    }
    const sw = Math.sin(T * 2.1 + this.seed) * 4 - (m.tilt || 0) * 1.5;
    for (const k of ['earringL', 'earringR']) {
      const el = this.p[k];
      if (el) {
        const cx = k === 'earringL' ? HX - this.g.cw + 1.5 : HX + this.g.cw - 1.5;
        this.set(el, 'transform', `rotate(${f(sw)} ${f(cx)} 176)`);
      }
    }
  }
}
