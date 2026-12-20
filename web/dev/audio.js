// Developer page for auditioning music tracks and sound effects (not shipped).
import {
  audio, trackForLevel, describeTrack, TRACK_IDS, SFX_NAMES, renderTrack, renderSfx, toWav,
} from '../js/audio/engine.js';

const $ = (id) => document.getElementById(id);
const buttons = new Map();

function button(parent, label, onClick, title) {
  const b = document.createElement('button');
  b.textContent = label;
  if (title) b.title = title;
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

function showInfo() {
  const i = audio.trackInfo;
  $('info').textContent = i ? `${i.title.en} / ${i.title.sv}\n${i.style.en}\n${i.style.sv}` : '–';
  for (const [id, b] of buttons) b.classList.toggle('playing', id === audio.currentTrack);
}

async function play(id) {
  await audio.unlock();
  audio.playMusic(id);
  showInfo();
}

['title', 'map', 'demo', 'victory', 'defeat', 'finale'].forEach((id) => {
  buttons.set(id, button($('themes'), describeTrack(id).title.en, () => play(id), id));
});
let venue = null;
for (let level = 1; level <= 40; level++) {
  const d = describeTrack(trackForLevel(level));
  if (d.venue !== venue) {
    venue = d.venue;
    const v = document.createElement('span');
    v.className = 'venue';
    v.textContent = venue;
    $('levels').appendChild(v);
  }
  buttons.set(`level-${level}`, button($('levels'), `${level}. ${d.title.en}`, () => play(trackForLevel(level)), d.style.en));
}

SFX_NAMES.forEach((name) => button($('sfx'), name, async () => {
  await audio.unlock();
  audio.sfx(name, { index: Math.floor(Math.random() * 6), amount: Math.random() });
}));
$('cascade').addEventListener('click', async () => {
  await audio.unlock();
  for (let i = 0; i < 8; i++) setTimeout(() => audio.sfx('flip', { index: i, pan: (i - 4) / 6 }), i * 90);
});

$('unlock').addEventListener('click', () => audio.unlock());
$('stop').addEventListener('click', () => { audio.stopMusic({ fade: 1 }); setTimeout(showInfo, 50); });
$('suspend').addEventListener('click', () => audio.suspend());
$('resume').addEventListener('click', () => audio.resume());
$('mvol').addEventListener('input', (e) => audio.setMusicVolume(Number(e.target.value)));
$('svol').addEventListener('input', (e) => audio.setSfxVolume(Number(e.target.value)));
$('int').addEventListener('input', (e) => {
  audio.setIntensity(Number(e.target.value));
  $('intv').textContent = Number(e.target.value).toFixed(2);
});
$('mute').addEventListener('change', (e) => audio.setMuted(e.target.checked));

TRACK_IDS.forEach((id) => {
  const o = document.createElement('option');
  o.value = id;
  o.textContent = `${id} – ${describeTrack(id).title.en}`;
  $('rtrack').appendChild(o);
});

/** Peak / RMS statistics of a rendered buffer. */
function stats(buf) {
  let peak = 0;
  let sum = 0;
  let clipped = 0;
  const n = buf.length;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
      sum += d[i] * d[i];
    }
  }
  const rms = Math.sqrt(sum / (n * buf.numberOfChannels));
  const db = (x) => (20 * Math.log10(x + 1e-12)).toFixed(1);
  return { peakDb: db(peak), rmsDb: db(rms), clipped };
}

function download(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('render').addEventListener('click', async () => {
  const id = $('rtrack').value;
  const sec = Math.max(2, Math.min(180, Number($('rsec').value) || 20));
  $('stats').textContent = `rendering ${id}…`;
  const t0 = performance.now();
  const buf = await renderTrack(id, sec, { intensity: Number($('int').value) });
  const s = stats(buf);
  $('stats').textContent = `${id}: ${sec}s rendered in ${((performance.now() - t0) / 1000).toFixed(1)}s · peak ${s.peakDb} dBFS · RMS ${s.rmsDb} dBFS · clipped samples ${s.clipped}`;
  download(toWav(buf), `${id}.wav`);
});

(function pulse() {
  const b = audio.beat();
  $('beat').style.transform = `scale(${0.6 + b * 0.6})`;
  $('beat').style.opacity = String(0.35 + b * 0.65);
  requestAnimationFrame(pulse);
}());

// hooks for automated checks
window.audioLab = { audio, renderTrack, renderSfx, toWav, stats, describeTrack, TRACK_IDS, SFX_NAMES };
