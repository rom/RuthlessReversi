// Ruthless Reversi — film sequences.
//
//   playCinematic(container, kind, opts) -> Promise   (resolves when finished or skipped)
//
// kinds: 'intro' (~15 s), 'venue' (~7 s), 'versus' (~3 s), 'victory' (~4 s),
//        'defeat' (~4 s), 'champion' (~6 s), 'finale' (~25 s)
// opts:  { lang: 'en'|'sv', t(key, vars), opponent, venue, level, variantName, xp,
//          playerName, reducedMotion }
//
// The container should be an empty, absolutely positioned, full-viewport element.
// It is filled with layers (backdrop, camera, actors, particles, vignette,
// letterbox, title cards, subtitles) and emptied again before the promise
// resolves. A click / tap / Enter / Space / Escape skips the sequence.
//
// Everything is procedural (SVG characters, Canvas particles, CSS camera moves).
// Venue backdrops come from ./scenes.js when that module is available; otherwise
// a painted gradient fallback is used.
//
// While a cinematic plays, window CustomEvents 'rr-cinematic' { kind, cue } are
// dispatched at key beats (start, title, hit, cheer, end) so an audio layer can
// follow along without this module knowing about it.

import { createActor, renderPortrait, getCharacter, quote, ROSTER } from './characters.js';

// ---------------------------------------------------------------- strings
const STR = {
  en: {
    skip: 'Tap or press Enter to skip',
    you: 'You',
    vs: 'VS',
    level: 'Level {level}',
    levelOf: 'Level {level} of 40',
    narr1: 'Somewhere between light and shadow…',
    narr2: '…every disc can turn.',
    narr3: 'Twenty rivals. Eight venues. Forty levels.',
    narr4: 'Three champions guard the way to the top.',
    noir1: 'So. Another challenger dares to climb.',
    noir2: 'Win forty levels and you may face me. Lose, and every disc you own becomes mine.',
    tagline: 'Flip or be flipped.',
    victory: 'Victory!',
    defeat: 'Defeat',
    cleared: 'Level {level} cleared',
    tryAgain: 'Shake it off and try again',
    xp: '+{xp} XP',
    champion: 'Champion defeated!',
    megaChampion: 'Mega champion defeated!',
    fallen: '{name} has fallen',
    finaleTitle: 'You are the Ruthless Champion!',
    finaleSub: 'Every disc on the board bows to you.',
    starring: 'Starring',
    credits: 'Credits',
    cGame: 'Game design & rules',
    cArt: 'Procedural character art',
    cVenues: 'Procedural venues',
    cMusic: 'Music & sound',
    cCode: 'Engine & server',
    cTeam: 'The Ruthless Reversi team',
    cMade: 'Made with Go and the open web — no pixels were harmed.',
    thanks: 'Thank you for playing',
    theEnd: 'The End?',
  },
  sv: {
    skip: 'Tryck eller tryck Enter för att hoppa över',
    you: 'Du',
    vs: 'MOT',
    level: 'Nivå {level}',
    levelOf: 'Nivå {level} av 40',
    narr1: 'Någonstans mellan ljus och skugga…',
    narr2: '…kan varje bricka vända.',
    narr3: 'Tjugo rivaler. Åtta platser. Fyrtio nivåer.',
    narr4: 'Tre mästare vaktar vägen mot toppen.',
    noir1: 'Så. Ännu en utmanare vågar klättra.',
    noir2: 'Vinn fyrtio nivåer så får du möta mig. Förlora, och varje bricka du äger blir min.',
    tagline: 'Vänd eller bli vänd.',
    victory: 'Seger!',
    defeat: 'Förlust',
    cleared: 'Nivå {level} avklarad',
    tryAgain: 'Skaka av dig och försök igen',
    xp: '+{xp} XP',
    champion: 'Mästaren besegrad!',
    megaChampion: 'Megamästaren besegrad!',
    fallen: '{name} har fallit',
    finaleTitle: 'Du är den skoningslösa mästaren!',
    finaleSub: 'Varje bricka på brädet bugar för dig.',
    starring: 'Medverkande',
    credits: 'Eftertexter',
    cGame: 'Speldesign & regler',
    cArt: 'Procedurell figurgrafik',
    cVenues: 'Procedurella miljöer',
    cMusic: 'Musik & ljud',
    cCode: 'Motor & server',
    cTeam: 'Ruthless Reversi-teamet',
    cMade: 'Skapat med Go och den öppna webben — inga pixlar kom till skada.',
    thanks: 'Tack för att du spelade',
    theEnd: 'Slut?',
  },
};
STR.sv.skip = 'Klicka eller tryck Enter för att hoppa över';

const VENUE_NAMES = {
  garden: ['The Cottage Garden', 'Stugträdgården'],
  cafe: ['Café Noir', 'Café Noir'],
  livingroom: ['The Living Room', 'Vardagsrummet'],
  gameroom: ['The Game Room', 'Spelrummet'],
  bar: ['The Corner Bar', 'Hörnbaren'],
  club: ['The Gentlemen\'s Club', 'Herrklubben'],
  lounge: ['The Jazz Lounge', 'Jazzloungen'],
  penthouse: ['The Penthouse', 'Takvåningen'],
};
const VENUE_GRAD = {
  garden: ['#bfe3a0', '#5f9a4a', '#233d1c'],
  cafe: ['#f3c58c', '#8a5532', '#2a160c'],
  livingroom: ['#f0c9a0', '#8d5c44', '#2e1a14'],
  gameroom: ['#a7b6ff', '#4a3f8f', '#140f2e'],
  bar: ['#ffb46b', '#7a3a1e', '#1d0d08'],
  club: ['#e8d2a0', '#5b3b24', '#1a100a'],
  lounge: ['#c58cff', '#4a2466', '#120818'],
  penthouse: ['#7fa8ff', '#25335e', '#070a18'],
};

// ---------------------------------------------------------------- style
let styled = false;
function injectStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const css = `
.rrc{position:absolute;inset:0;overflow:hidden;background:#05040a;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  user-select:none;-webkit-user-select:none;cursor:pointer;outline:none;opacity:0;transition:opacity .35s ease;contain:strict;-webkit-tap-highlight-color:transparent}
.rrc.on{opacity:1}
.rrc.off{opacity:0;transition-duration:.22s}
.rrc *{box-sizing:border-box}
.rrc-cam{position:absolute;inset:0;transform-origin:50% 55%;will-change:transform}
.rrc-bg,.rrc-fx,.rrc-front{position:absolute;inset:0;width:100%;height:100%;display:block}
.rrc-bg{background:#111}
.rrc-front{pointer-events:none}
.rrc-grad{position:absolute;inset:-10%;}
.rrc-actors{position:absolute;left:0;right:0;top:0;overflow:hidden}
.rrc-act{position:absolute;will-change:transform,opacity}
.rrc-shadow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.45),rgba(0,0,0,0));pointer-events:none}
.rrc-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 75% 70% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.72) 100%)}
.rrc-light{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;opacity:0;transition:opacity 1.2s ease}
.rrc-flash{position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0}
.rrc-bar{position:absolute;left:0;right:0;height:0;background:#000;transition:height .7s cubic-bezier(.6,0,.2,1);z-index:5}
.rrc-bar.t{top:0}.rrc-bar.b{bottom:0}
.rrc-cards{position:absolute;inset:0;pointer-events:none;z-index:6;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:0 4vw}
.rrc-card{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2vmin;opacity:0;transition:opacity .6s ease,transform .9s cubic-bezier(.2,.8,.2,1);transform:scale(1.08);padding:0 4vw}
.rrc-card.in{opacity:1;transform:none}
.rrc-card.out{opacity:0;transform:scale(.96)}
.rrc-title{font-family:Georgia,"Times New Roman",serif;font-weight:700;letter-spacing:.06em;line-height:1.02;
  font-size:clamp(28px,9vmin,180px);background:linear-gradient(180deg,#fff8de 0%,#ffd76a 45%,#b8781e 56%,#ffe9a8 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 .5vmin 1.2vmin rgba(0,0,0,.7))}
.rrc-title.silver{background:linear-gradient(180deg,#ffffff 0%,#d9dde6 45%,#6d7380 56%,#f2f4f8 100%);-webkit-background-clip:text;background-clip:text}
.rrc-title.red{background:linear-gradient(180deg,#ffd2c8 0%,#ff5a4a 45%,#8c1410 56%,#ff9a86 100%);-webkit-background-clip:text;background-clip:text}
.rrc-sub{font-size:clamp(14px,2.8vmin,56px);letter-spacing:.18em;text-transform:uppercase;color:#f3e6c4;text-shadow:0 .3vmin .8vmin #000}
.rrc-small{font-size:clamp(12px,2.1vmin,40px);letter-spacing:.08em;color:#e9e1cf;text-shadow:0 .3vmin .8vmin #000;opacity:.92}
.rrc-subs{position:absolute;left:6%;right:6%;bottom:calc(var(--bar,0px) + 3.5vmin);z-index:7;text-align:center;pointer-events:none;
  font-size:clamp(15px,3vmin,54px);line-height:1.3;color:#fff;text-shadow:0 0 .4vmin #000,0 .3vmin 1vmin #000,0 0 2vmin rgba(0,0,0,.8);
  opacity:0;transform:translateY(1vmin);transition:opacity .35s ease,transform .35s ease}
.rrc-subs.in{opacity:1;transform:none}
.rrc-subs b{display:block;font-size:.72em;letter-spacing:.16em;text-transform:uppercase;color:var(--who,#ffd76a);margin-bottom:.2em}
.rrc-subs i{font-style:italic;color:#e8e0ff}
.rrc-skip{position:absolute;right:2.2vmin;top:calc(var(--bar,0px) + 1.6vmin);z-index:8;font-size:clamp(11px,1.6vmin,28px);color:rgba(255,255,255,.62);
  letter-spacing:.06em;pointer-events:none;opacity:0;transition:opacity .6s ease 1s}
.rrc.on .rrc-skip{opacity:1}
.rrc-letters{display:flex;gap:.06em;justify-content:center;flex-wrap:wrap}
.rrc-letters span{display:inline-block;opacity:0;transform:rotateY(90deg) translateY(.2em);transition:opacity .4s ease,transform .7s cubic-bezier(.2,1.4,.4,1)}
.rrc-letters span.in{opacity:1;transform:none}
.rrc-por{position:absolute;will-change:transform,opacity}
.rrc-por svg,.rrc-ring svg{width:100%;height:100%;display:block}
.rrc-ring{border-radius:50%;overflow:hidden;box-shadow:0 0 0 .5vmin rgba(255,215,106,.9),0 1.5vmin 4vmin rgba(0,0,0,.7)}
.rrc-tag{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;text-align:center;font-family:Georgia,serif;
  font-size:clamp(12px,2.4vmin,44px);color:#fff;text-shadow:0 .2vmin .6vmin #000}
.rrc-tag small{display:block;font-family:system-ui,sans-serif;font-size:.62em;letter-spacing:.14em;text-transform:uppercase;color:#ffd76a}
.rrc-panel{position:absolute;inset:0;will-change:clip-path,transform}
.rrc-vs{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(3);opacity:0;z-index:4;font-family:Georgia,serif;font-weight:900;font-style:italic;
  font-size:clamp(40px,16vmin,300px);color:#fff;text-shadow:0 0 2vmin #ff3b2f,0 0 6vmin #ff8a00,0 1vmin 2vmin #000;transition:transform .35s cubic-bezier(.2,1.6,.4,1),opacity .2s}
.rrc-vs.in{transform:translate(-50%,-50%) scale(1);opacity:1}
.rrc-emblem{border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;font-weight:700;color:#ffd76a;
  background:radial-gradient(circle at 35% 30%,#4a4a52 0%,#18181c 45%,#000 100%);box-shadow:inset 0 -1.2vmin 2vmin rgba(0,0,0,.8),inset 0 .8vmin 1.4vmin rgba(255,255,255,.18),0 0 0 .5vmin #ffd76a,0 1.5vmin 4vmin rgba(0,0,0,.7)}
.rrc-trophy{position:absolute;left:50%;transform:translate(-50%,0);will-change:transform,opacity}
.rrc-rays{position:absolute;left:50%;top:50%;width:160vmax;height:160vmax;margin:-80vmax 0 0 -80vmax;pointer-events:none;opacity:0;transition:opacity 1s;
  background:repeating-conic-gradient(from 0deg,rgba(255,220,120,.16) 0deg 6deg,rgba(255,220,120,0) 6deg 18deg);
  -webkit-mask:radial-gradient(circle,#000 0%,rgba(0,0,0,.6) 30%,transparent 60%);mask:radial-gradient(circle,#000 0%,rgba(0,0,0,.6) 30%,transparent 60%)}
.rrc-roll{position:absolute;left:0;right:0;top:100%;text-align:center;will-change:transform;z-index:6}
.rrc-roll h3{font-family:Georgia,serif;font-size:clamp(14px,3vmin,56px);color:#ffd76a;letter-spacing:.14em;text-transform:uppercase;margin:6vmin 0 2vmin;font-weight:600}
.rrc-roll p{margin:.6vmin 0;font-size:clamp(12px,2.2vmin,40px);color:#eee}
.rrc-roll p span{color:#bba;font-size:.8em;display:block;letter-spacing:.06em}
.rrc-cast{display:inline-flex;align-items:center;gap:2vmin;text-align:left;margin:1.2vmin 0;min-width:min(80vw,70vmin)}
.rrc-cast .rrc-ring{width:clamp(44px,9vmin,170px);height:clamp(44px,9vmin,170px);flex:none}
.rrc-cast div{font-size:clamp(13px,2.4vmin,44px);color:#fff}
.rrc-cast div small{display:block;color:#ffd76a;font-size:.66em;letter-spacing:.1em;text-transform:uppercase}
.rrc-xp{font-family:Georgia,serif;font-weight:700;font-size:clamp(22px,6vmin,110px);color:#9ff0ff;text-shadow:0 0 1.5vmin #2ad0ff,0 .4vmin 1vmin #000}
@media (prefers-reduced-motion:reduce){.rrc-card{transition:opacity .4s ease;transform:none}}
`;
  const st = document.createElement('style');
  st.setAttribute('data-rr', 'cinematics');
  st.textContent = css;
  document.head.appendChild(st);
}

// ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function h(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));

// ---------------------------------------------------------------- particles
const CONFETTI = ['#ffd76a', '#ff5a7a', '#5ad1ff', '#8cff7a', '#c48cff', '#ffffff', '#ff9a3c'];

function makeFx(canvas, reduced) {
  const g = canvas.getContext('2d');
  let W = 1, H = 1, dpr = 1, raf = 0, last = 0, alive = true;
  const parts = [];
  const emitters = [];
  function size() {
    const r = canvas.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (r.width !== W || r.height !== H || d !== dpr) {
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = d;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
  }
  function add(p) {
    if (parts.length < 900) parts.push(p);
  }
  const U = () => Math.min(W, H) / 100; // 1 vmin in px
  const spawn = {
    confetti(x = rand(0, W), y = -20) {
      const u = U();
      add({ k: 'c', x, y, vx: rand(-1, 1) * u * 6, vy: rand(4, 12) * u, r: rand(0.5, 1.1) * u, a: rand(0, 6.3), va: rand(-8, 8),
        f: rand(0, 6.3), vf: rand(6, 14), col: pick(CONFETTI), life: 7, g: 6 * u, drag: 1.6 });
    },
    disc(x = rand(0, W), y = -30, big = 1) {
      const u = U();
      add({ k: 'd', x, y, vx: rand(-1, 1) * u * 3, vy: rand(8, 16) * u, r: rand(2.2, 3.6) * u * big, f: rand(0, 6.3), vf: rand(3, 8) * (Math.random() < 0.5 ? -1 : 1),
        tilt: rand(0.35, 0.6), life: 7, g: 14 * u, drag: 0.5 });
    },
    spark(x, y, col = '#ffe9a8', speed = 1) {
      const u = U(), a = rand(0, 6.3), s = rand(4, 26) * u * speed;
      add({ k: 's', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(0.25, 0.6) * u, col, life: rand(0.7, 1.5), g: 8 * u, drag: 1.8, tw: rand(0, 6) });
    },
    star(x = rand(0, W), y = rand(0, H)) {
      const u = U();
      add({ k: 't', x, y, vx: 0, vy: 0, r: rand(0.15, 0.45) * u, col: '#fff', life: rand(2, 5), g: 0, drag: 0, tw: rand(0, 6) });
    },
    smoke(x, y, dark = true) {
      const u = U();
      add({ k: 'm', x, y, vx: rand(-2, 2) * u, vy: rand(-5, -1.5) * u, r: rand(6, 14) * u, col: dark ? '20,16,30' : '235,235,245', life: rand(2.5, 4.5), g: 0, drag: 0.2, grow: rand(4, 9) * u });
    },
    dust(x = rand(0, W), y = rand(0, H)) {
      const u = U();
      add({ k: 'u', x, y, vx: rand(-1, 1) * u, vy: rand(-1.5, -0.2) * u, r: rand(0.12, 0.35) * u, col: '255,236,190', life: rand(3, 7), g: 0, drag: 0, tw: rand(0, 6) });
    },
    firework(x, y) {
      const cols = pick([['#ffd76a', '#fff3c0'], ['#ff5a7a', '#ffd0dc'], ['#5ad1ff', '#e0f7ff'], ['#8cff7a', '#eaffdf'], ['#c48cff', '#f0e0ff']]);
      for (let i = 0; i < 46; i++) spawn.spark(x, y, cols[i & 1], 1.2);
    },
  };
  function burst(type, n, ...args) {
    if (reduced) n = Math.ceil(n * 0.15);
    for (let i = 0; i < n; i++) spawn[type](...args);
  }
  /** continuous emitter: rate per second; returns a stop function */
  function emit(type, rate, argsFn) {
    const e = { type, rate: reduced ? rate * 0.15 : rate, acc: 0, argsFn, on: true };
    emitters.push(e);
    return () => (e.on = false);
  }
  function step(dt) {
    for (const e of emitters) {
      if (!e.on) continue;
      e.acc += e.rate * dt;
      while (e.acc >= 1) {
        e.acc -= 1;
        spawn[e.type](...(e.argsFn ? e.argsFn(W, H) : []));
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      p.age = (p.age || 0) + dt;
      if (p.life <= 0 || p.y > H + 80) {
        parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr;
      p.vy = p.k === 'c' || p.k === 'd' ? Math.min(p.vy, (p.k === 'c' ? 14 : 30) * U()) : p.vy * dr;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.va) p.a += p.va * dt;
      if (p.vf) p.f += p.vf * dt;
      if (p.grow) p.r += p.grow * dt;
      if (p.k === 'c') p.x += Math.sin(p.f * 0.7) * U() * 0.6;
    }
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      const fade = Math.min(1, p.life / 0.6, (p.age || 0) / 0.15 + 0.2);
      if (p.k === 'c') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.scale(1, Math.cos(p.f));
        g.globalAlpha = fade;
        g.fillStyle = p.col;
        g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        g.restore();
      } else if (p.k === 'd') {
        // a flipping Reversi disc seen at a tilt: black on one face, white on the other
        const c = Math.cos(p.f), face = c >= 0;
        const rx = p.r * Math.max(0.08, Math.abs(c)), ry = p.r * p.tilt + p.r * 0.5 * (1 - Math.abs(c));
        g.save();
        g.translate(p.x, p.y);
        g.globalAlpha = fade;
        g.fillStyle = face ? '#2a2a2e' : '#d8d8dc';
        g.beginPath();
        g.ellipse(0, p.r * 0.14, rx, ry, 0, 0, 6.283);
        g.fill();
        const gr = g.createRadialGradient(-rx * 0.35, -ry * 0.45, 0, 0, 0, Math.max(rx, ry));
        if (face) { gr.addColorStop(0, '#5a5a62'); gr.addColorStop(0.5, '#151518'); gr.addColorStop(1, '#000'); }
        else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#f1f1f3'); gr.addColorStop(1, '#a9a9b2'); }
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(0, 0, rx, ry, 0, 0, 6.283);
        g.fill();
        g.restore();
      } else if (p.k === 's' || p.k === 't') {
        const tw = p.k === 't' ? 0.5 + 0.5 * Math.sin((p.age || 0) * 5 + p.tw) : 1;
        g.globalAlpha = fade * tw;
        g.fillStyle = p.col;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, 6.283);
        g.fill();
        if (p.k === 's' || p.r > U() * 0.3) {
          g.globalAlpha = fade * tw * 0.25;
          g.beginPath();
          g.arc(p.x, p.y, p.r * 3.2, 0, 6.283);
          g.fill();
        }
        g.globalAlpha = 1;
      } else if (p.k === 'm') {
        const a = 0.22 * Math.min(1, p.life / 1.5) * Math.min(1, (p.age || 0) / 0.6);
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, `rgba(${p.col},${a})`);
        gr.addColorStop(1, `rgba(${p.col},0)`);
        g.fillStyle = gr;
        g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.k === 'u') {
        const tw = 0.5 + 0.5 * Math.sin((p.age || 0) * 2 + p.tw);
        g.fillStyle = `rgba(${p.col},${0.55 * tw * Math.min(1, p.life, p.age || 0)})`;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, 6.283);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  function frame(now) {
    raf = 0;
    if (!alive) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if ((Math.floor(now / 500) & 1) === 0 || W === 1) size();
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }
  size();
  raf = requestAnimationFrame(frame);
  return {
    spawn, burst, emit,
    get W() { return W; },
    get H() { return H; },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      parts.length = 0;
    },
  };
}

// ---------------------------------------------------------------- stage
class Stage {
  constructor(container, kind, opts, resolve) {
    injectStyle();
    this.kind = kind;
    this.opts = opts;
    this.lang = opts.lang === 'sv' ? 'sv' : 'en';
    this.reduced = opts.reducedMotion != null ? !!opts.reducedMotion
      : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.container = container;
    this.resolve = resolve;
    this.done = false;
    this.timers = new Set();
    this.actors = [];
    this.scenes = [];
    this.layouts = [];
    this.stops = [];

    while (container.firstChild) container.removeChild(container.firstChild);
    const root = (this.root = h('div', 'rrc', container));
    root.tabIndex = 0;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Ruthless Reversi');
    this.cam = h('div', 'rrc-cam', root);
    this.bgWrap = h('div', 'rrc-bgwrap', this.cam);
    this.bgWrap.style.cssText = 'position:absolute;inset:0';
    this.actorLayer = h('div', 'rrc-actors', this.cam);
    this.actorLayer.style.bottom = '0';
    this.frontWrap = h('div', '', this.cam);
    this.frontWrap.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    this.overLayer = h('div', '', root);
    this.overLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    this.light = h('div', 'rrc-light', root);
    const fxc = h('canvas', 'rrc-fx', root);
    fxc.style.pointerEvents = 'none';
    this.vig = h('div', 'rrc-vig', root);
    this.flashEl = h('div', 'rrc-flash', root);
    this.barT = h('div', 'rrc-bar t', root);
    this.barB = h('div', 'rrc-bar b', root);
    this.cards = h('div', 'rrc-cards', root);
    this.subs = h('div', 'rrc-subs', root);
    this.subs.setAttribute('aria-live', 'polite');
    h('div', 'rrc-skip', root, this.tr('skip'));
    this.fx = makeFx(fxc, this.reduced);

    this.onSkip = (e) => {
      if (e.type === 'keydown') {
        if (!['Enter', ' ', 'Spacebar', 'Escape', 'Esc'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
      }
      this.finish(true);
    };
    this.onResize = () => {
      this.measure();
      for (const fn of this.layouts) fn(this.W, this.H);
      for (const s of this.scenes) s.relayout && s.relayout();
    };
    root.addEventListener('click', this.onSkip);
    window.addEventListener('keydown', this.onSkip, true);
    window.addEventListener('resize', this.onResize);
    this.measure();
    requestAnimationFrame(() => root.classList.add('on'));
    try { root.focus({ preventScroll: true }); } catch { /* ignore */ }
    this.cue('start');
  }

  measure() {
    const r = this.container.getBoundingClientRect();
    this.W = Math.max(1, r.width || window.innerWidth);
    this.H = Math.max(1, r.height || window.innerHeight);
    this.isPortrait = this.W / this.H < 0.85;
    this.vmin = Math.min(this.W, this.H) / 100;
  }

  tr(key, vars) {
    const t = this.opts.t;
    if (typeof t === 'function') {
      try {
        const full = 'cinematic.' + key;
        const r = t(full, vars);
        if (r && r !== full && r !== key) return r;
      } catch { /* fall back */ }
    }
    return fmt((STR[this.lang] && STR[this.lang][key]) || STR.en[key] || key, vars);
  }

  cue(cue) {
    try {
      window.dispatchEvent(new CustomEvent('rr-cinematic', { detail: { kind: this.kind, cue } }));
    } catch { /* ignore */ }
  }

  /** resolves after ms — never resolves once the sequence has finished */
  wait(ms) {
    return new Promise((r) => {
      if (this.done) return;
      const id = setTimeout(() => {
        this.timers.delete(id);
        if (!this.done) r();
      }, ms);
      this.timers.add(id);
    });
  }
  later(ms, fn) {
    if (this.done) return;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.done) fn();
    }, ms);
    this.timers.add(id);
  }
  layout(fn) {
    this.layouts.push(fn);
    fn(this.W, this.H);
  }

  // ----- camera / lighting
  camera(tf, ms = 0, ease = 'cubic-bezier(.45,0,.25,1)') {
    if (this.reduced) {
      this.cam.style.transition = 'none';
      this.cam.style.transform = '';
      return;
    }
    this.cam.style.transition = ms ? `transform ${ms}ms ${ease}` : 'none';
    this.cam.style.transform = tf;
  }
  letterbox(on = true) {
    const b = on ? Math.round(this.H * (this.isPortrait ? 0.08 : 0.1)) : 0;
    this.barT.style.height = this.barB.style.height = b + 'px';
    this.root.style.setProperty('--bar', b + 'px');
  }
  flash(ms = 320, a = 0.85) {
    if (this.reduced) a *= 0.3;
    const f = this.flashEl;
    f.style.transition = 'none';
    f.style.opacity = a;
    void f.offsetWidth;
    f.style.transition = `opacity ${ms}ms ease-out`;
    f.style.opacity = 0;
  }
  shake(px = 10, ms = 400) {
    if (this.reduced) return;
    const el = this.root;
    const t0 = performance.now();
    const step = (now) => {
      if (this.done) return;
      const k = (now - t0) / ms;
      if (k >= 1) {
        el.style.transform = '';
        return;
      }
      const a = px * (1 - k);
      el.style.transform = `translate(${rand(-a, a).toFixed(1)}px,${rand(-a, a).toFixed(1)}px)`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  lighting(css, opacity = 1) {
    this.light.style.background = css;
    this.light.style.opacity = opacity;
  }

  // ----- backdrop
  gradient(venue, mood = 1, into = this.bgWrap) {
    const c = VENUE_GRAD[venue] || ['#555', '#222', '#000'];
    const d = h('div', 'rrc-grad', into);
    d.style.background = `radial-gradient(ellipse 70% 55% at 50% 38%,${c[0]} 0%,${c[1]} 45%,${c[2]} 100%)`;
    d.style.filter = `brightness(${mood})`;
    // a few soft bokeh lights to suggest a room
    const b = h('div', 'rrc-grad', into);
    let bok = '';
    for (let i = 0; i < 9; i++) {
      bok += `${i ? ',' : ''}radial-gradient(circle at ${rand(5, 95).toFixed(0)}% ${rand(8, 60).toFixed(0)}%,rgba(255,240,200,${rand(0.12, 0.3).toFixed(2)}) 0,rgba(255,240,200,0) ${rand(3, 9).toFixed(1)}vmin)`;
    }
    b.style.background = bok;
    b.style.mixBlendMode = 'screen';
    return d;
  }
  /** venue backdrop with an optional table; falls back to a gradient */
  async backdrop(venue, { tableTop = null, dim = 1, variant = 0, parent = null } = {}) {
    const into = parent || this.bgWrap;
    const fallback = () => this.gradient(venue, dim, into);
    let mod = null;
    try {
      mod = await import('./scenes.js');
    } catch {
      mod = null;
    }
    if (this.done) return null;
    if (!mod || typeof mod.createScene !== 'function') {
      fallback();
      return null;
    }
    try {
      const cv = h('canvas', 'rrc-bg', into);
      if (dim !== 1) cv.style.filter = `brightness(${dim})`;
      const scene = mod.createScene(cv, venue, { variant, reducedMotion: this.reduced });
      let front = null;
      if (tableTop != null && typeof mod.createTableFront === 'function') {
        const fc = h('canvas', 'rrc-front', this.frontWrap);
        if (dim !== 1) fc.style.filter = `brightness(${dim})`;
        front = mod.createTableFront(fc, venue, { variant, reducedMotion: this.reduced });
      }
      const lay = () => {
        const W = this.W, H = this.H;
        const tt = tableTop != null ? tableTop(W, H) : H * 0.98;
        const bw = Math.min(W * 0.62, (H - tt) * 2.4, H * 0.5);
        const l = { w: W, h: H, tableTop: tt, boardRect: { x: (W - bw) / 2, y: tableTop != null ? tt + (H - tt) * 0.12 : H * 1.2, w: bw, h: bw } };
        scene.setLayout && scene.setLayout(l);
        scene.resize && scene.resize();
        if (front) {
          front.setLayout && front.setLayout(l);
          front.resize && front.resize();
        }
      };
      const rec = { scene, front, relayout: lay };
      this.scenes.push(rec);
      lay();
      scene.start && scene.start();
      front && front.start && front.start();
      return rec;
    } catch (e) {
      console.warn('cinematics: scene failed, using fallback', e);
      fallback();
      return null;
    }
  }

  // ----- actors
  /** create a live actor in a positioned box; place(W,H) -> {x, y, w, h} (CSS px, top-left) */
  actor(id, pose, place, opts = {}) {
    const box = h('div', 'rrc-act', opts.layer || this.actorLayer);
    const a = createActor(id, { pose, mood: opts.mood || 'neutral', mirror: opts.mirror });
    box.appendChild(a.el);
    a.box = box;
    this.actors.push(a);
    this.layout((W, H) => {
      const r = place(W, H);
      Object.assign(box.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    });
    return a;
  }
  move(a, tf, ms = 0, ease = 'cubic-bezier(.45,0,.25,1)', opacity) {
    const s = a.box.style;
    s.transition = ms ? `transform ${ms}ms ${ease},opacity ${Math.min(ms, 600)}ms ease` : 'none';
    s.transform = tf;
    if (opacity != null) s.opacity = opacity;
  }

  // ----- text
  card(build, { cls = '', hold = 0, style = null } = {}) {
    const c = h('div', 'rrc-card ' + cls, this.cards);
    if (style) Object.assign(c.style, typeof style === 'function' ? style(this) : style);
    build(c);
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in')));
    this.cue('title');
    const out = () => {
      c.classList.remove('in');
      c.classList.add('out');
      setTimeout(() => c.remove(), 900);
    };
    if (hold) this.later(hold, out);
    return { el: c, out };
  }
  /** title whose letters flip in one by one */
  letters(parent, text, cls = 'rrc-title', stagger = 60) {
    const t = h('div', cls + ' rrc-letters', parent);
    const spans = [];
    for (const ch of text) {
      const s = h('span', '', t, ch === ' ' ? '\u00a0' : ch);
      spans.push(s);
    }
    spans.forEach((s, i) => this.later(120 + i * (this.reduced ? 0 : stagger), () => s.classList.add('in')));
    return t;
  }
  subtitle(text, who, ms = 2800, color) {
    if (!text) return Promise.resolve();
    const s = this.subs;
    s.textContent = '';
    if (who) h('b', '', s, who);
    if (who) h('span', '', s, text);
    else h('i', '', s, text);
    s.style.setProperty('--who', color || '#ffd76a');
    s.classList.add('in');
    clearTimeout(this.subT);
    this.subT = setTimeout(() => s.classList.remove('in'), ms);
    return this.wait(ms);
  }
  /** actor speaks: lip-sync + subtitle */
  speak(a, text, ms) {
    if (!text) return Promise.resolve();
    const dur = ms || clamp(900 + text.length * 55, 1600, 5200);
    const c = getCharacter(a.id);
    a.say(text, dur - 300);
    return this.subtitle(text, c.name, dur, speakerColour(c));
  }

  portrait(id, mood, parent, cls = 'rrc-por rrc-ring') {
    const d = h('div', cls, parent || this.overLayer);
    try {
      d.appendChild(renderPortrait(id, { mood, size: 256 }));
    } catch (e) {
      console.warn(e);
    }
    return d;
  }

  /** framed portrait with room for a caption below it (the ring clips, the wrapper does not) */
  ringed(id, mood, parent) {
    const outer = h('div', 'rrc-por', parent || this.overLayer);
    const ring = this.portrait(id, mood, outer, 'rrc-ring');
    ring.style.cssText = 'position:absolute;inset:0';
    return outer;
  }

  finish(skipped = false) {
    if (this.done) return;
    this.done = true;
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    clearTimeout(this.subT);
    this.root.removeEventListener('click', this.onSkip);
    window.removeEventListener('keydown', this.onSkip, true);
    window.removeEventListener('resize', this.onResize);
    this.cue(skipped ? 'skip' : 'end');
    this.root.classList.add('off');
    this.root.classList.remove('on');
    const teardown = () => {
      for (const a of this.actors) {
        try { a.destroy(); } catch { /* ignore */ }
      }
      for (const s of this.scenes) {
        try { s.scene.stop && s.scene.stop(); s.scene.destroy && s.scene.destroy(); } catch { /* ignore */ }
        try { s.front && s.front.destroy && s.front.destroy(); } catch { /* ignore */ }
      }
      for (const f of this.stops) {
        try { f(); } catch { /* ignore */ }
      }
      this.fx.destroy();
      while (this.container.firstChild) this.container.removeChild(this.container.firstChild);
      this.resolve();
    };
    setTimeout(teardown, skipped ? 230 : 360);
  }
}

// ---------------------------------------------------------------- layouts
/** a seated actor behind a table whose top is at tt */
function seatedBox(W, H, tt, scale = 1) {
  const k = Math.min((H * (W / H < 0.85 ? 0.52 : 0.6)) / 540, (W * 0.92) / 400) * scale;
  const w = 400 * k, hh = 540 * k;
  return { x: (W - w) / 2, y: tt + 10 * k - hh, w, h: hh, k };
}
function standingBox(W, H, floorY, heightFrac = 0.86) {
  const k = Math.min((H * heightFrac) / 1000, (W * 0.9) / 460);
  const w = 460 * k, hh = 1000 * k;
  return { x: (W - w) / 2, y: floorY - 990 * k, w, h: hh, k };
}
const tableTopFor = (W, H) => H * (W / H < 0.85 ? 0.7 : 0.76);

// ---------------------------------------------------------------- scripts
const SCRIPTS = {
  // ~15 s: the world, the champions, Madame Noir's challenge
  async intro(s) {
    const { fx } = s;
    // a night sky over an endless Reversi board; the venue fades in for Madame Noir
    const sky = h('div', 'rrc-grad', s.bgWrap);
    sky.style.background = 'radial-gradient(ellipse 80% 60% at 50% 30%,#2b1f4a 0%,#120c24 55%,#05040a 100%)';
    const board = boardFloor(s, s.bgWrap);
    s.letterbox(true);
    fx.emit('star', 26, (W, H) => [rand(0, W), rand(0, H * 0.55)]);
    fx.burst('star', 50);
    const rain = fx.emit('disc', 3);
    s.camera('scale(1.3) translateY(6%)');
    await s.wait(250);
    s.camera('scale(1.05) translateY(0)', 5200);
    s.subtitle(s.tr('narr1'), null, 2000);
    await s.wait(2000);
    s.subtitle(s.tr('narr2'), null, 1500);
    board.flipAll();
    s.lighting('radial-gradient(ellipse 60% 50% at 50% 35%,rgba(160,120,255,.35),rgba(0,0,0,0) 70%)', 1);
    await s.wait(1100);

    // the game title flips in, letter by letter
    s.flash(400, 0.5);
    s.cue('hit');
    fx.burst('disc', 30, undefined, undefined, 1.2);
    s.card((c) => {
      s.letters(c, 'RUTHLESS', 'rrc-title', 55);
      s.letters(c, 'REVERSI', 'rrc-title silver', 55);
    }, { hold: 2100 });
    await s.wait(2300);
    rain();
    // the champions
    s.subtitle(s.tr('narr3'), null, 2200);
    const champs = ['baron', 'duchess', 'ingrid'];
    const pors = champs.map((id, i) => {
      const p = s.ringed(id, 'smug');
      p.style.opacity = '0';
      p.style.transition = 'transform 1.1s cubic-bezier(.2,.9,.25,1), opacity .6s ease';
      const tag = h('div', 'rrc-tag', p);
      const c = getCharacter(id);
      tag.innerHTML = '';
      h('small', '', tag, c.title[s.lang].split('·')[0].trim());
      tag.appendChild(document.createTextNode(c.name));
      tag.style.top = '104%';
      s.layout((W, H) => {
        const sz = Math.min(W / 4.2, H * 0.27);
        const gap = Math.min(W * 0.06, sz * 0.4);
        const x = W / 2 + (i - 1) * (sz + gap) - sz / 2;
        Object.assign(p.style, { width: sz + 'px', height: sz + 'px', left: x + 'px', top: H * 0.3 + 'px' });
      });
      p.style.transform = `translateY(${30 + i * 8}vh) scale(.8)`;
      return p;
    });
    await s.wait(60);
    pors.forEach((p, i) => s.later(200 + i * 260, () => {
      p.style.opacity = '1';
      p.style.transform = 'none';
      s.cue('hit');
    }));
    await s.wait(1600);
    s.subtitle(s.tr('narr4'), null, 1500);
    await s.wait(1400);
    pors.forEach((p, i) => {
      p.style.transition = 'transform .7s cubic-bezier(.6,0,.8,.4), opacity .6s ease';
      p.style.transform = `translateY(-60vh) rotate(${(i - 1) * 8}deg)`;
      p.style.opacity = '0';
    });
    await s.wait(350);

    // Madame Noir
    board.el.style.transition = 'opacity 1.2s, filter 1.2s';
    board.el.style.opacity = '0.55';
    board.el.style.filter = 'saturate(.3) brightness(.7)';
    sky.style.transition = 'filter 1.2s';
    sky.style.filter = 'hue-rotate(20deg) brightness(.8)';
    s.lighting('radial-gradient(ellipse 45% 60% at 50% 40%,rgba(190,150,255,.32),rgba(0,0,0,0) 70%)', 1);
    s.camera('scale(1.0)', 900);
    const floor = (W, H) => H * (W / H < 0.85 ? 0.84 : 0.9);
    const noir = s.actor('noir', 'standing', (W, H) => {
      const b = standingBox(W, H, floor(W, H) + H * 0.25, 0.98);
      return b;
    }, { mood: 'smug' });
    s.move(noir, 'translateY(8%)', 0, undefined, 0);
    await s.wait(40);
    s.move(noir, 'none', 1100, 'cubic-bezier(.2,.8,.2,1)', 1);
    const smoke = fx.emit('smoke', 14, (W, H) => [W / 2 + rand(-W * 0.25, W * 0.25), H * rand(0.75, 1)]);
    s.stops.push(smoke);
    await s.wait(600);
    noir.lookAt(0, 0.1);
    noir.gesture('point');
    await s.speak(noir, s.tr('noir1'), 2100);
    noir.setMood('angry');
    s.flash(250, 0.35);
    s.shake(6, 350);
    await s.speak(noir, s.tr('noir2'), 3200);
    smoke();

    // final title
    noir.setMood('smug');
    s.move(noir, 'translateY(4%) scale(.96)', 1400, undefined, 0.35);
    s.lighting('radial-gradient(ellipse 60% 40% at 50% 50%,rgba(255,210,120,.3),rgba(0,0,0,0) 70%)', 1);
    s.flash(500, 0.6);
    s.cue('hit');
    fx.burst('disc', 40);
    s.card((c) => {
      h('div', 'rrc-title', c, 'Ruthless Reversi');
      h('div', 'rrc-sub', c, s.tr('tagline'));
    });
    await s.wait(2000);
  },

  // ~7 s: camera pans the venue, opponent walks in, sits, delivers the intro line
  async venue(s) {
    const o = s.opts;
    const id = o.opponent || 'greta';
    const c = getCharacter(id);
    const venue = o.venue || c.venue || 'garden';
    const scene = s.backdrop(venue, { tableTop: tableTopFor });
    s.letterbox(true);
    s.actorLayer.style.bottom = 'auto';
    s.layout((W, H) => (s.actorLayer.style.height = tableTopFor(W, H) + H * 0.012 + 'px'));
    s.camera('scale(1.28) translateX(9%)');
    await scene;
    await s.wait(80);
    s.camera('scale(1.06) translateX(-2%)', 3600);
    s.fx.emit('dust', 6);

    const vName = s.vname(venue);
    s.cards.style.justifyContent = 'flex-end';
    s.cards.style.paddingBottom = s.isPortrait ? '17vh' : '19vh';
    s.card((cd) => {
      h('div', 'rrc-sub', cd, o.level != null ? s.tr('level', { level: o.level }) : '');
      h('div', 'rrc-title', cd, vName).style.fontSize = 'clamp(26px,7vmin,130px)';
    }, { hold: 2000 });

    // walk in from the side, behind the table
    const stand = s.actor(id, 'standing', (W, H) => {
      const tt = tableTopFor(W, H);
      const seat = seatedBox(W, H, tt);
      // same pixel scale as the seated figure, waist a thigh-length above the table edge
      const k = seat.k;
      const ks = k * 0.94;
      return { x: (W - 460 * ks) / 2, y: tt - 70 * k - 540 * ks, w: 460 * ks, h: 1000 * ks };
    }, { mood: 'happy' });
    const fromRight = Math.random() < 0.5;
    s.move(stand, `translateX(${fromRight ? 70 : -70}vw)`, 0);
    stand.setWalking(true, 1);
    stand.lookAt(fromRight ? -0.6 : 0.6, 0);
    await s.wait(60);
    s.move(stand, 'translateX(0)', 2300, 'cubic-bezier(.3,.1,.35,1)');
    await s.wait(2200);
    stand.setWalking(false);
    stand.lookAt(0, 0);
    s.camera('scale(1.0)', 1500);
    stand.gesture('wave');
    await s.wait(1100);

    // sit down: the standing figure sinks while the seated one fades in
    const seat = s.actor(id, 'seated', (W, H) => seatedBox(W, H, tableTopFor(W, H)), { mood: 'smug' });
    s.move(seat, 'translateY(6%)', 0, undefined, 0);
    await s.wait(30);
    s.move(stand, 'translateY(9%)', 520, 'ease-in', 0);
    s.move(seat, 'none', 600, 'cubic-bezier(.2,.8,.3,1)', 1);
    await s.wait(650);
    stand.destroy();
    seat.lookAt(0, 0.15);

    s.card((cd) => {
      h('div', 'rrc-title silver', cd, c.name).style.fontSize = 'clamp(24px,6.5vmin,120px)';
      h('div', 'rrc-sub', cd, c.title[s.lang]);
    }, {
      hold: 2400,
      style: (st) => (st.isPortrait
        ? { top: '11vh', bottom: 'auto' }
        : { left: '4vw', right: 'auto', top: '34vh', alignItems: 'flex-start', textAlign: 'left', maxWidth: '34vw', padding: 0 }),
    });
    await s.wait(500);
    seat.gesture(c.champion ? 'point' : pick(['tap', 'shrug', 'think']));
    await s.speak(seat, quote(id, 'intro', s.lang));
  },

  // ~3 s: player vs opponent
  async versus(s) {
    const o = s.opts;
    const id = o.opponent || 'greta';
    const c = getCharacter(id);
    const accent = (c.colors && c.colors.primary) || '#a33';
    s.bgWrap.style.background = '#000';
    const left = h('div', 'rrc-panel', s.overLayer);
    const right = h('div', 'rrc-panel', s.overLayer);
    left.style.background = 'radial-gradient(ellipse at 25% 50%,#2a3c7a 0%,#0c1230 60%,#04060f 100%)';
    right.style.background = `radial-gradient(ellipse at 75% 50%,${accent} 0%,#2a0c10 65%,#0a0306 100%)`;
    const clipL = (k) => `polygon(0 0,${k * 58}% 0,${k * 42}% 100%,0 100%)`;
    const clipR = (k) => `polygon(${100 - k * 42}% 0,100% 0,100% 100%,${100 - k * 58}% 100%)`;
    left.style.clipPath = clipL(0);
    right.style.clipPath = clipR(0);
    // diagonal speed lines
    const lines = h('div', 'rrc-panel', s.overLayer);
    lines.style.background = 'repeating-linear-gradient(115deg,rgba(255,255,255,.06) 0 2px,rgba(255,255,255,0) 2px 46px)';
    lines.style.opacity = '0';
    lines.style.transition = 'opacity .4s';

    const player = h('div', 'rrc-por rrc-emblem', s.overLayer);
    const name = (o.playerName || s.tr('you')).trim();
    player.textContent = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
    const opp = s.ringed(id, 'smug');
    const tagP = h('div', 'rrc-tag', player);
    tagP.textContent = name;
    const tagO = h('div', 'rrc-tag', opp);
    h('small', '', tagO, c.title[s.lang].split('·')[0].trim());
    tagO.appendChild(document.createTextNode(c.name));
    for (const t of [tagP, tagO]) t.style.top = '106%';
    s.layout((W, H) => {
      const port = W / H < 0.85;
      const sz = port ? Math.min(W * 0.5, H * 0.26) : Math.min(W * 0.27, H * 0.46);
      Object.assign(player.style, {
        width: sz + 'px', height: sz + 'px', fontSize: sz * 0.36 + 'px',
        left: (port ? W * 0.5 - sz / 2 : W * 0.25 - sz / 2) + 'px', top: (port ? H * 0.12 : H * 0.5 - sz * 0.62) + 'px',
      });
      Object.assign(opp.style, {
        width: sz + 'px', height: sz + 'px',
        left: (port ? W * 0.5 - sz / 2 : W * 0.75 - sz / 2) + 'px', top: (port ? H * 0.56 : H * 0.5 - sz * 0.62) + 'px',
      });
    });
    player.style.transform = 'translateX(-70vw)';
    opp.style.transform = 'translateX(70vw)';
    for (const e of [player, opp]) e.style.transition = 'transform .55s cubic-bezier(.2,1.25,.4,1)';
    const vs = h('div', 'rrc-vs', s.overLayer, s.tr('vs'));

    const t0 = performance.now();
    const wipe = (now) => {
      if (s.done) return;
      const k = clamp((now - t0) / 420, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      left.style.clipPath = clipL(e);
      right.style.clipPath = clipR(e);
      if (k < 1) requestAnimationFrame(wipe);
    };
    requestAnimationFrame(wipe);
    s.cue('hit');
    await s.wait(250);
    player.style.transform = 'none';
    lines.style.opacity = '1';
    await s.wait(180);
    opp.style.transform = 'none';
    await s.wait(380);
    vs.classList.add('in');
    s.flash(260, 0.7);
    s.shake(8, 300);
    s.cue('hit');
    s.fx.burst('spark', 60, s.W / 2, s.H / 2, '#ffd76a');
    await s.wait(300);
    s.card((cd) => {
      h('div', 'rrc-sub', cd, o.level != null ? s.tr('levelOf', { level: o.level }) : '');
      if (o.variantName) h('div', 'rrc-small', cd, o.variantName);
    });
    s.cards.style.justifyContent = 'flex-end';
    s.cards.style.paddingBottom = s.isPortrait ? '4vh' : '9vh';
    await s.wait(1900);
  },

  // ~4 s: the opponent is defeated
  async victory(s) {
    await resultScene(s, true, false);
  },
  // ~4 s: the opponent gloats
  async defeat(s) {
    await resultScene(s, false, false);
  },
  // ~6 s: champion beaten, trophy
  async champion(s) {
    await resultScene(s, true, true);
  },

  // ~25 s: everyone, credits
  async finale(s) {
    const { fx } = s;
    s.gradient('club', 0.7);
    const sc = s.backdrop('club', { dim: 0.45 });
    s.letterbox(true);
    s.lighting('radial-gradient(ellipse 55% 45% at 50% 30%,rgba(255,210,130,.28),rgba(0,0,0,0) 70%)', 1);
    await sc;
    fx.emit('dust', 8);
    s.camera('scale(1.15)');
    s.camera('scale(1.0)', 5000);
    const noir = s.actor('noir', 'standing', (W, H) => {
      const b = standingBox(W, H, H * 1.1, 0.95);
      return { ...b, x: b.x + (W / H < 0.85 ? 0 : W * 0.18) };
    }, { mood: 'sad' });
    s.cue('cheer');
    s.flash(500, 0.6);
    fx.burst('confetti', 140);
    const conf = fx.emit('confetti', 22);
    s.card((cd) => {
      h('div', 'rrc-title', cd, s.tr('finaleTitle')).style.fontSize = 'clamp(24px,7vmin,140px)';
      h('div', 'rrc-sub', cd, s.tr('finaleSub'));
    }, { hold: 3800 });
    s.cards.style.justifyContent = 'flex-start';
    s.cards.style.paddingTop = '16vh';
    await s.wait(1200);
    noir.gesture('bow');
    await s.wait(1300);
    await s.speak(noir, quote('noir', 'lose', s.lang), 2800);
    conf();
    s.move(noir, 'translateX(-4vw)', 1200, undefined, 0);

    // credits roll with the whole cast
    s.cards.style.justifyContent = 'center';
    s.cards.style.paddingTop = '0';
    s.camera('scale(1.08)', 16000, 'linear');
    const roll = h('div', 'rrc-roll', s.overLayer);
    h('h3', '', roll, s.tr('starring'));
    for (const r of ROSTER) {
      const row = h('div', 'rrc-cast', roll);
      s.portrait(r.id, 'happy', row, 'rrc-ring');
      const tx = h('div', '', row);
      h('small', '', tx, r.title[s.lang].split('·').pop().trim());
      tx.appendChild(document.createTextNode(r.name));
      h('br', '', roll);
    }
    h('h3', '', roll, s.tr('credits'));
    for (const k of ['cGame', 'cArt', 'cVenues', 'cMusic', 'cCode']) {
      const p = h('p', '', roll);
      h('span', '', p, s.tr(k));
      p.appendChild(document.createTextNode(s.tr('cTeam')));
    }
    const made = h('p', '', roll, s.tr('cMade'));
    made.style.marginTop = '4vmin';
    await s.wait(60);
    const rollMs = 15500;
    const dist = roll.offsetHeight + s.H;
    roll.style.transition = s.reduced ? 'none' : `transform ${rollMs}ms linear`;
    roll.style.transform = `translateY(${-dist}px)`;
    if (s.reduced) roll.style.transform = `translateY(${-Math.min(dist, s.H * 0.9)}px)`;
    fx.emit('star', 6, (W, H) => [rand(0, W), rand(0, H)]);
    await s.wait(rollMs - 600);
    roll.remove();

    // group photo
    s.cue('cheer');
    s.flash(400, 0.8);
    const group = h('div', '', s.overLayer);
    group.style.cssText = 'position:absolute;inset:0';
    const ids = ROSTER.map((r) => r.id);
    const tiles = ids.map((id, i) => {
      const p = s.portrait(id, i % 3 === 0 ? 'smug' : 'happy', group);
      p.style.opacity = '0';
      p.style.transition = 'transform .7s cubic-bezier(.2,1.3,.4,1),opacity .4s';
      p.style.transform = 'scale(.3) translateY(20vh)';
      return p;
    });
    s.layout((W, H) => {
      const cols = W / H < 0.85 ? 4 : 10;
      const rows = Math.ceil(ids.length / cols);
      const sz = Math.min((W * 0.9) / cols, (H * 0.5) / rows) * 0.92;
      tiles.forEach((p, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const n = Math.min(cols, ids.length - r * cols);
        const x = W / 2 + (c - (n - 1) / 2) * sz * 1.06 - sz / 2;
        const y = H * 0.24 + r * sz * 1.08;
        Object.assign(p.style, { width: sz + 'px', height: sz + 'px', left: x + 'px', top: y + 'px' });
      });
    });
    tiles.forEach((p, i) => s.later(i * 45, () => {
      p.style.opacity = '1';
      p.style.transform = 'none';
    }));
    const fw = fx.emit('firework', 2.2, (W, H) => [rand(W * 0.15, W * 0.85), rand(H * 0.1, H * 0.4)]);
    fx.burst('confetti', 160);
    s.card((cd) => {
      h('div', 'rrc-title', cd, s.tr('thanks')).style.fontSize = 'clamp(24px,7vmin,130px)';
      h('div', 'rrc-sub', cd, s.tr('theEnd'));
    });
    s.cards.style.justifyContent = 'flex-end';
    s.cards.style.paddingBottom = '14vh';
    await s.wait(4200);
    fw();
  },
};

Stage.prototype.vname = function vname(venue) {
  return (VENUE_NAMES[venue] || [venue, venue])[this.lang === 'sv' ? 1 : 0];
};

/** shared victory / defeat / champion sequence */
async function resultScene(s, playerWon, champion) {
  const o = s.opts;
  const id = o.opponent || (champion ? 'baron' : 'greta');
  const c = getCharacter(id);
  const venue = o.venue || c.venue || 'garden';
  const { fx } = s;
  const scene = s.backdrop(venue, { tableTop: tableTopFor, dim: playerWon ? 0.8 : 0.6 });
  s.letterbox(true);
  s.actorLayer.style.bottom = 'auto';
  s.layout((W, H) => (s.actorLayer.style.height = tableTopFor(W, H) + H * 0.012 + 'px'));
  const a = s.actor(id, 'seated', (W, H) => seatedBox(W, H, tableTopFor(W, H)), { mood: playerWon ? 'surprised' : 'smug' });
  s.camera('scale(1.12) translateY(3%)');
  await scene;
  s.camera('scale(1.0)', champion ? 5200 : 3600);

  if (playerWon) {
    s.lighting('radial-gradient(ellipse 60% 50% at 50% 30%,rgba(255,220,140,.35),rgba(0,0,0,0) 70%)', 1);
    await s.wait(250);
    s.cue('cheer');
    s.flash(360, 0.55);
    a.gesture(champion ? 'facepalm' : 'defeat');
    a.setMood('sad');
    fx.burst('confetti', champion ? 180 : 110);
    const stopC = fx.emit('confetti', champion ? 34 : 18);
    const stopD = fx.emit('disc', champion ? 8 : 5);
    s.stops.push(stopC, stopD);
    s.card((cd) => {
      if (champion) {
        h('div', 'rrc-title', cd, s.tr(c.champion >= 2 ? 'megaChampion' : 'champion')).style.fontSize = 'clamp(26px,8vmin,150px)';
        h('div', 'rrc-sub', cd, s.tr('fallen', { name: c.name }));
      } else {
        h('div', 'rrc-title', cd, s.tr('victory'));
        if (o.level != null) h('div', 'rrc-sub', cd, s.tr('cleared', { level: o.level }));
      }
      if (o.xp != null) {
        const x = h('div', 'rrc-xp', cd, s.tr('xp', { xp: 0 }));
        countUp(s, x, +o.xp || 0, 1400, champion ? 1500 : 700);
      }
    });
    s.cards.style.justifyContent = 'flex-start';
    s.cards.style.paddingTop = s.isPortrait ? '13vh' : '12vh';
    await s.wait(700);
    const line = quote(id, 'lose', s.lang);
    s.subtitle(line, c.name, 2600, speakerColour(c));
    a.say(line, 1800);
    if (champion) {
      await s.wait(1300);
      trophy(s, c.champion >= 2);
      const fw = fx.emit('firework', 1.6, (W, H) => [rand(W * 0.1, W * 0.9), rand(H * 0.12, H * 0.45)]);
      s.stops.push(fw);
      await s.wait(3500);
    } else {
      await s.wait(2900);
    }
    stopC();
    stopD();
  } else {
    s.lighting('radial-gradient(ellipse 60% 55% at 50% 35%,rgba(255,60,60,.25),rgba(0,0,0,0) 70%)', 1);
    s.vig.style.background = 'radial-gradient(ellipse 70% 65% at 50% 45%,rgba(0,0,0,0) 45%,rgba(20,0,0,.85) 100%)';
    await s.wait(200);
    a.setMood('happy');
    a.gesture(c.champion ? 'celebrate' : pick(['fistpump', 'celebrate', 'clap']));
    s.cue('hit');
    s.shake(5, 300);
    const stopD = fx.emit('disc', 4);
    s.stops.push(stopD);
    s.card((cd) => {
      h('div', 'rrc-title red', cd, s.tr('defeat'));
      h('div', 'rrc-sub', cd, s.tr('tryAgain'));
    });
    s.cards.style.justifyContent = 'flex-start';
    s.cards.style.paddingTop = s.isPortrait ? '13vh' : '12vh';
    await s.wait(1100);
    a.setMood('smug');
    await s.speak(a, quote(id, 'win', s.lang), 2700);
    stopD();
  }
}

/** a glowing, endless Reversi board in perspective with discs that flip */
function boardFloor(s, parent) {
  const wrap = h('div', '', parent);
  wrap.style.cssText = 'position:absolute;inset:0;overflow:hidden;perspective:60vmin;perspective-origin:50% 0%';
  const b = h('div', '', wrap);
  const cell = 10; // vmin
  b.style.cssText = `position:absolute;left:50%;top:46%;width:${cell * 8}vmin;height:${cell * 8}vmin;margin-left:${-cell * 4}vmin;` +
    'transform-origin:50% 0;transform:rotateX(58deg);border-radius:1vmin;' +
    `background:repeating-linear-gradient(0deg,rgba(0,0,0,.6) 0 .45vmin,rgba(0,0,0,0) .45vmin ${cell}vmin),` +
    `repeating-linear-gradient(90deg,rgba(0,0,0,.6) 0 .45vmin,rgba(0,0,0,0) .45vmin ${cell}vmin),` +
    'radial-gradient(ellipse at 50% 20%,#2f8a52 0%,#145a32 45%,#08321c 100%);' +
    'box-shadow:0 0 0 1.2vmin #3a2412,0 0 0 1.6vmin #1a0f08,0 0 12vmin rgba(120,255,170,.25);' +
    '-webkit-mask:linear-gradient(to bottom,rgba(0,0,0,.15),#000 45%);mask:linear-gradient(to bottom,rgba(0,0,0,.15),#000 45%)';
  const discs = [];
  const start = { '3,3': 1, '4,4': 1, '3,4': 0, '4,3': 0, '2,3': 0, '5,4': 1, '2,2': 1, '5,5': 0, '1,6': 1, '6,1': 0, '3,5': 1, '4,2': 0 };
  for (const [k, white] of Object.entries(start)) {
    const [x, y] = k.split(',').map(Number);
    const d = h('div', '', b);
    d.style.cssText = `position:absolute;left:${(x + 0.12) * cell}vmin;top:${(y + 0.12) * cell}vmin;width:${cell * 0.76}vmin;height:${cell * 0.76}vmin;` +
      'border-radius:50%;transition:transform .35s ease-in,background .01s linear .17s;box-shadow:0 .7vmin .6vmin rgba(0,0,0,.5)';
    d.dataset.w = white;
    const paint = () => {
      d.style.background = d.dataset.w === '1'
        ? 'radial-gradient(circle at 38% 30%,#fff 0%,#eceef2 50%,#9a9ca8 100%)'
        : 'radial-gradient(circle at 38% 30%,#5a5a64 0%,#17171b 50%,#000 100%)';
    };
    paint();
    d.paint = paint;
    discs.push(d);
  }
  const flip = (d) => {
    d.dataset.w = d.dataset.w === '1' ? '0' : '1';
    d.style.transform = 'scaleX(0.05)';
    d.paint();
    s.later(180, () => (d.style.transform = 'none'));
  };
  if (!s.reduced) {
    const tick = () => {
      flip(pick(discs));
      s.later(rand(500, 1100), tick);
    };
    s.later(800, tick);
  }
  return {
    el: wrap,
    flipAll() {
      discs.forEach((d, i) => s.later(i * 70, () => flip(d)));
    },
  };
}

/** speaker colour: the character's accent, lifted so it reads on dark backdrops */
function speakerColour(c) {
  const hex = (c.colors && (c.colors.accent || c.colors.primary)) || '#ffd76a';
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffd76a';
  const n = parseInt(m[1], 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const l = 0.299 * r + 0.587 * g + 0.114 * b;
  const k = l < 150 ? (150 - l) / (255 - l) + 0.15 : 0.1;
  r = Math.round(r + (255 - r) * k);
  g = Math.round(g + (255 - g) * k);
  b = Math.round(b + (255 - b) * k);
  return `rgb(${r},${g},${b})`;
}

function countUp(s, el, to, ms, delay) {
  s.later(delay, () => {
    const t0 = performance.now();
    const step = (now) => {
      if (s.done) return;
      const k = clamp((now - t0) / ms, 0, 1);
      const v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      el.textContent = s.tr('xp', { xp: v });
      if (k < 1) requestAnimationFrame(step);
      else s.fx.burst('spark', 30, s.W / 2, el.getBoundingClientRect().top + el.offsetHeight / 2, '#9ff0ff');
    };
    requestAnimationFrame(step);
  });
}

/** a big gold trophy (SVG) rising with rotating rays */
function trophy(s, mega) {
  const rays = h('div', 'rrc-rays', s.overLayer);
  const wrap = h('div', 'rrc-trophy', s.overLayer);
  const g1 = mega ? '#f4f6fb' : '#fff3b0', g2 = mega ? '#9aa3b5' : '#e0a52a', g3 = mega ? '#4a5060' : '#7a4a0c';
  wrap.innerHTML = `<svg viewBox="0 0 200 240" width="100%" height="100%" aria-hidden="true">
<defs><linearGradient id="rrcTg" x1="0" x2="1"><stop offset="0" stop-color="${g3}"/><stop offset=".3" stop-color="${g2}"/><stop offset=".48" stop-color="${g1}"/><stop offset=".62" stop-color="${g2}"/><stop offset="1" stop-color="${g3}"/></linearGradient>
<radialGradient id="rrcTd"><stop offset="0" stop-color="#555"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
<path d="M52,30C20,30 14,52 18,70C24,96 48,104 64,108L66,96C50,92 32,86 30,68C28,54 34,44 52,44Z" fill="url(#rrcTg)"/>
<path d="M148,30C180,30 186,52 182,70C176,96 152,104 136,108L134,96C150,92 168,86 170,68C172,54 166,44 148,44Z" fill="url(#rrcTg)"/>
<path d="M44,18H156C156,96 132,128 110,136V160H90V136C68,128 44,96 44,18Z" fill="url(#rrcTg)" stroke="${g3}" stroke-width="2"/>
<ellipse cx="100" cy="18" rx="56" ry="7" fill="${g1}" stroke="${g3}" stroke-width="2"/>
<path d="M72,160H128L136,186H64Z" fill="url(#rrcTg)"/>
<rect x="52" y="186" width="96" height="34" rx="4" fill="#2a1a10" stroke="${g2}" stroke-width="3"/>
<rect x="66" y="194" width="68" height="16" rx="2" fill="url(#rrcTg)"/>
<circle cx="88" cy="68" r="15" fill="url(#rrcTd)" stroke="#000"/><circle cx="114" cy="68" r="15" fill="#f4f4f4" stroke="#999"/>
<circle cx="84" cy="62" r="4" fill="#fff" opacity=".35"/><circle cx="110" cy="62" r="4" fill="#fff"/>
<path d="M62,28C60,60 70,96 88,118" stroke="#fff" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>
</svg>`;
  s.layout((W, H) => {
    const port = W / H < 0.85;
    const hgt = port ? Math.min(H * 0.3, W * 0.45) : Math.min(H * 0.45, W * 0.3);
    Object.assign(wrap.style, { width: hgt / 1.2 + 'px', height: hgt + 'px', top: (port ? H * 0.56 : H * 0.36) + 'px', left: port ? '50%' : '20%' });
    Object.assign(rays.style, { left: port ? '50%' : '20%', top: (port ? H * 0.56 + hgt / 2 : H * 0.36 + hgt / 2) + 'px' });
  });
  wrap.style.opacity = '0';
  wrap.style.transform = 'translate(-50%,40vh) scale(.6)';
  wrap.style.transition = 'transform 1.1s cubic-bezier(.2,1.2,.35,1),opacity .5s';
  s.later(30, () => {
    wrap.style.opacity = '1';
    wrap.style.transform = 'translate(-50%,0) scale(1)';
    rays.style.opacity = '1';
  });
  // slow rotation of the rays
  const t0 = performance.now();
  const spin = (now) => {
    if (s.done) return;
    rays.style.transform = `rotate(${((now - t0) / 80) % 360}deg)`;
    requestAnimationFrame(spin);
  };
  if (!s.reduced) requestAnimationFrame(spin);
  s.later(900, () => {
    s.flash(300, 0.5);
    s.cue('hit');
    const r = wrap.getBoundingClientRect();
    s.fx.burst('spark', 70, r.left + r.width / 2, r.top + r.height * 0.3, mega ? '#ffffff' : '#ffe08a');
  });
}

// ---------------------------------------------------------------- entry point
export const CINEMATIC_KINDS = Object.keys(SCRIPTS);

/**
 * Play a film sequence in container. Resolves when it has finished or was
 * skipped; by then the container is empty again.
 */
export function playCinematic(container, kind, opts = {}) {
  if (!container) return Promise.resolve();
  return new Promise((resolve) => {
    let stage;
    try {
      stage = new Stage(container, kind, opts || {}, resolve);
    } catch (e) {
      console.error('cinematics:', e);
      while (container.firstChild) container.removeChild(container.firstChild);
      resolve();
      return;
    }
    const run = SCRIPTS[kind];
    if (!run) {
      stage.finish();
      return;
    }
    Promise.resolve()
      .then(() => run(stage))
      .then(() => stage.finish(), (e) => {
        console.error('cinematics:', e);
        stage.finish();
      });
  });
}
