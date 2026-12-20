// Development preview: every actor with buttons for each mood, gesture and say().
import { ROSTER, MOODS, GESTURES, QUOTE_KINDS, createActor, renderPortrait, quote } from '../js/art/characters.js';

const params = new URLSearchParams(location.search);
const pose = params.get('pose') === 'standing' ? 'standing' : 'seated';
const only = params.get('only');
const lang = params.get('lang') === 'sv' ? 'sv' : 'en';
if (params.get('cell')) document.documentElement.style.setProperty('--cell', params.get('cell') + 'px');

const grid = document.getElementById('grid');
const bar = document.getElementById('bar');
const actors = [];
let selected = null; // null = all

for (const c of ROSTER) {
  if (only && !only.split(',').includes(c.id)) continue;
  const cell = document.createElement('div');
  cell.className = 'cell ' + pose;
  cell.dataset.id = c.id;
  const stage = document.createElement('div');
  stage.className = 'stage';
  const a = createActor(c.id, { pose });
  stage.appendChild(a.el);
  const table = document.createElement('div');
  table.className = 'table';
  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = `${c.name} · ${c.venue}${c.champion ? ' ★'.repeat(c.champion) : ''}`;
  cell.append(stage, table, name);
  cell.addEventListener('click', () => {
    selected = selected === a ? null : a;
    for (const el of grid.children) el.classList.toggle('sel', selected && el === cell);
  });
  grid.appendChild(cell);
  actors.push(a);
}
const targets = () => (selected ? [selected] : actors);

function btn(label, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', fn);
  bar.appendChild(b);
  return b;
}
const sep = () => { const s = document.createElement('span'); s.className = 'sep'; bar.appendChild(s); };

for (const m of MOODS) btn(m, () => targets().forEach((a) => a.setMood(m)));
sep();
for (const g of GESTURES) btn(g, () => targets().forEach((a) => a.gesture(g)));
sep();
const sel = document.createElement('select');
for (const k of QUOTE_KINDS) sel.append(new Option(k, k));
bar.appendChild(sel);
btn('say', () => targets().forEach((a) => {
  const line = quote(a.id, sel.value, lang);
  a.say(line);
  console.log(a.id, line);
}));
sep();
btn('look ←', () => targets().forEach((a) => a.lookAt(-0.9, 0)));
btn('look →', () => targets().forEach((a) => a.lookAt(0.9, 0)));
btn('look ↓', () => targets().forEach((a) => a.lookAt(0, 0.9)));
btn('look free', () => targets().forEach((a) => a.lookAt(null)));
if (pose === 'standing') {
  let w = false;
  btn('walk', () => { w = !w; targets().forEach((a) => a.setWalking(w)); });
}
let paused = false;
btn('pause', () => { paused = !paused; actors.forEach((a) => a.setPaused(paused)); });
const link = document.createElement('a');
link.href = pose === 'standing' ? '?' : '?pose=standing';
link.textContent = pose === 'standing' ? 'seated' : 'standing';
link.style.color = '#ffd76a';
bar.appendChild(link);

const strip = document.getElementById('portraits');
for (const c of ROSTER) {
  for (const mood of params.get('pm') ? MOODS : ['neutral']) {
    const fig = document.createElement('figure');
    fig.appendChild(renderPortrait(c.id, { mood, size: 96 }));
    const cap = document.createElement('figcaption');
    cap.textContent = c.id + (params.get('pm') ? ' ' + mood : '');
    fig.appendChild(cap);
    strip.appendChild(fig);
  }
}
window.__actors = actors;
