// Dev preview for web/js/art/cinematics.js (not shipped).
import { playCinematic, CINEMATIC_KINDS } from '../js/art/cinematics.js';
import { ROSTER } from '../js/art/characters.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
let lang = q.get('lang') === 'sv' ? 'sv' : 'en';
const setLang = (l) => {
  lang = l;
  $('en').classList.toggle('on', l === 'en');
  $('sv').classList.toggle('on', l === 'sv');
};
setLang(lang);
$('en').onclick = () => setLang('en');
$('sv').onclick = () => setLang('sv');

for (const r of ROSTER) {
  const o = document.createElement('option');
  o.value = r.id;
  o.textContent = r.name;
  $('opp').appendChild(o);
}
for (const v of ['garden', 'cafe', 'livingroom', 'gameroom', 'bar', 'club', 'lounge', 'penthouse']) {
  const o = document.createElement('option');
  o.value = v;
  o.textContent = v;
  $('venue').appendChild(o);
}
if (q.get('opp')) $('opp').value = q.get('opp');
if (q.get('venue')) $('venue').value = q.get('venue');
if (q.get('level')) $('level').value = q.get('level');

let busy = false;
async function play(kind) {
  if (busy) return;
  busy = true;
  const t0 = performance.now();
  const id = $('opp').value;
  const level = +$('level').value || 1;
  $('log').textContent = `playing ${kind}…`;
  await playCinematic($('stage'), kind, {
    lang,
    opponent: id,
    venue: $('venue').value || undefined,
    level,
    variantName: lang === 'sv' ? 'Klassisk Othello · 8×8' : 'Classic Othello · 8×8',
    xp: 100 + level * 25,
    playerName: q.get('name') || (lang === 'sv' ? 'Spelaren' : 'Player One'),
    reducedMotion: $('rm').checked,
  });
  const s = ((performance.now() - t0) / 1000).toFixed(1);
  $('log').textContent = `${kind} finished after ${s}s; container children: ${$('stage').childElementCount}`;
  window.__lastCine = { kind, seconds: +s, children: $('stage').childElementCount };
  busy = false;
}
for (const k of CINEMATIC_KINDS) {
  const b = document.createElement('button');
  b.textContent = k;
  b.onclick = () => play(k);
  $('kinds').appendChild(b);
}
window.__play = play;
if (q.get('play')) play(q.get('play'));
