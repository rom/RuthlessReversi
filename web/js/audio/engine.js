// Ruthless Reversi: public audio facade.
//
//   import { audio, trackForLevel, describeTrack } from './audio/engine.js';
//   audio.unlock();                         // from a click / key / touch handler
//   audio.playMusic(trackForLevel(12));     // crossfades, loops forever
//   audio.setIntensity(0.8);                // tense endgame: more layers
//   audio.sfx('flip', { index: 3 });        // fourth disc of a flip cascade
//
// Everything is synthesised at runtime with the Web Audio API: no audio
// files, no fetches, no eval. Calls made before unlock() are harmless no-ops,
// except playMusic(), whose request is remembered and started on unlock.
// The first pointer/key/touch gesture on the page also unlocks the audio.

import { createMixer, rampParam, volToGain } from './core.js';
import { MusicPlayer } from './music.js';
import { playSfx, SFX_NAMES } from './sfx.js';
import { buildDef, normaliseTrackId, TRACK_IDS } from './styles.js';

const S = {
  ctx: null,
  mixer: null,
  player: null,
  musicVol: 0.7,
  sfxVol: 0.85,
  muted: false,
  userSuspended: false,
  pending: null, // { id, fade } requested before unlock
  intensity: 0.4,
};

const pageHidden = () => typeof document !== 'undefined' && document.hidden;

function create() {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return false;
  try {
    S.ctx = new AC({ latencyHint: 'interactive' });
  } catch {
    try {
      S.ctx = new AC();
    } catch {
      return false;
    }
  }
  S.mixer = createMixer(S.ctx, S);
  S.player = new MusicPlayer(S.ctx, S.mixer);
  S.player.setIntensity(S.intensity);
  return true;
}

function startPending() {
  if (!S.pending || !S.player) return;
  const { id, fade } = S.pending;
  S.pending = null;
  S.player.play(id, { fade });
}

/** Create (once) and resume the AudioContext. Call from a user gesture. */
function unlock() {
  if (!S.ctx && !create()) return Promise.resolve(false);
  startPending();
  if (S.userSuspended || pageHidden() || S.ctx.state === 'running') return Promise.resolve(S.ctx.state === 'running');
  return S.ctx.resume().then(() => S.ctx.state === 'running', () => false);
}

export const audio = {
  unlock,

  /** 0..1 (perceptual curve). Remembered before unlock. */
  setMusicVolume(v) {
    S.musicVol = Math.min(1, Math.max(0, Number(v) || 0));
    if (S.mixer) rampParam(S.ctx, S.mixer.musicBus.gain, volToGain(S.musicVol));
  },
  setSfxVolume(v) {
    S.sfxVol = Math.min(1, Math.max(0, Number(v) || 0));
    if (S.mixer) rampParam(S.ctx, S.mixer.sfxBus.gain, volToGain(S.sfxVol));
  },
  getMusicVolume() { return S.musicVol; },
  getSfxVolume() { return S.sfxVol; },

  setMuted(m) {
    S.muted = !!m;
    if (S.mixer) rampParam(S.ctx, S.mixer.out.gain, S.muted ? 0 : 1, 0.03);
  },
  isMuted() { return S.muted; },

  /** Pause all audio (game paused, launcher froze the game). Survives tab visibility changes. */
  suspend() {
    S.userSuspended = true;
    if (S.ctx && S.ctx.state === 'running') S.ctx.suspend().catch(() => {});
  },
  resume() {
    S.userSuspended = false;
    if (S.ctx && !pageHidden() && S.ctx.state !== 'closed') S.ctx.resume().catch(() => {});
  },

  /**
   * Play a track ('level-1'..'level-40', 'title', 'map', 'demo', 'victory',
   * 'defeat', 'finale'). Crossfades from the current one; no-op if that track
   * is already playing. Before unlock the request is remembered.
   */
  playMusic(trackId, { fade = 1.5 } = {}) {
    const id = normaliseTrackId(trackId);
    if (!id) return;
    if (!S.player) {
      S.pending = { id, fade };
      return;
    }
    S.pending = null;
    S.player.play(id, { fade });
  },
  stopMusic({ fade = 1 } = {}) {
    S.pending = null;
    if (S.player) S.player.stop({ fade });
  },
  /** 0..1: how tense the game is. Adds/removes layers at the next bar line. */
  setIntensity(x) {
    S.intensity = Math.min(1, Math.max(0, Number(x) || 0));
    if (S.player) S.player.setIntensity(S.intensity);
  },
  /** Play a sound effect; see SFX_NAMES. opts: index, amount, pan, volume. */
  sfx(name, opts = {}) {
    if (!S.ctx || S.ctx.state !== 'running') return;
    playSfx(S.ctx, S.mixer, name, opts);
  },

  /** True once the AudioContext exists and runs. */
  get ready() {
    return !!S.ctx && S.ctx.state === 'running';
  },
  /** Id of the playing (or pending) track, or null. */
  get currentTrack() {
    if (S.player && S.player.current) return S.player.current.def.id;
    return S.pending ? S.pending.id : null;
  },
  /** Metadata of the playing track (title, style, key, bpm…) or null. */
  get trackInfo() {
    const id = this.currentTrack;
    return id ? describeTrack(id) : null;
  },
  /** 0..1 pulse on each beat of the current music, for visuals. */
  beat() {
    return S.player ? S.player.beat() : 0;
  },
  /** The AudioContext (null before unlock), for advanced use. */
  get context() {
    return S.ctx;
  },
  trackIds: TRACK_IDS,
  sfxNames: SFX_NAMES,
};

/** Track id for a campaign level (1..40). */
export function trackForLevel(level) {
  const n = Math.max(1, Math.min(40, Math.round(Number(level) || 1)));
  return `level-${n}`;
}

/**
 * Human description of a track: { title:{en,sv}, style:{en,sv}, styleName,
 * venue, level, champion, bpm, key, lead }.
 */
export function describeTrack(trackId) {
  const def = buildDef(normaliseTrackId(trackId) || 'title');
  return JSON.parse(JSON.stringify(def.info));
}

export { TRACK_IDS, SFX_NAMES };

// ---------------------------------------------------------------------------
// Offline rendering (tests, previews): render a track or an effect into an
// AudioBuffer with an OfflineAudioContext, independent of the live context.
// ---------------------------------------------------------------------------

export async function renderTrack(trackId, seconds = 30, {
  intensity = 0.5, sampleRate = 44100, intensityAt = null, only = null, from = 0,
} = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const mixer = createMixer(ctx, { musicVol: 0.8, sfxVol: 0.9 });
  const player = new MusicPlayer(ctx, mixer, { offline: true });
  // debug: keep only parts whose kind or instrument is listed (stems)
  if (only) player.partFilter = (p) => only.includes(p.kind) || only.includes(p.inst);
  await player.ready();
  player.setIntensity(intensity);
  player.play(trackId, { fade: 0.05 });
  if (from && player.current) player.current.si = Math.min(from, player.current.def.sections.length - 1); // debug: start later in the form
  // schedule in one-second slices while rendering (keeps the graph small)
  const slice = 1;
  for (let t = slice; t < seconds; t += slice) {
    ctx.suspend(t - 0.5).then(() => {
      if (intensityAt) player.setIntensity(intensityAt(t));
      player.pump(t + slice);
      ctx.resume();
    });
  }
  player.pump(slice + 0.5);
  const buf = await ctx.startRendering();
  player.dispose();
  return buf;
}

export async function renderSfx(name, opts = {}, { seconds = 4, sampleRate = 44100 } = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const mixer = createMixer(ctx, { musicVol: 0.8, sfxVol: 0.9 });
  const player = new MusicPlayer(ctx, mixer, { offline: true }); // renders the drum kit
  await player.ready();
  ctx.suspend(0.05).then(() => {
    playSfx(ctx, mixer, name, opts);
    ctx.resume();
  });
  return ctx.startRendering();
}

/** 16-bit PCM WAV bytes for an AudioBuffer (for download / analysis). */
export function toWav(buf) {
  const ch = buf.numberOfChannels;
  const n = buf.length;
  const bytes = 44 + n * ch * 2;
  const dv = new DataView(new ArrayBuffer(bytes));
  const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  dv.setUint32(4, bytes - 8, true);
  w(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, ch, true);
  dv.setUint32(24, buf.sampleRate, true);
  dv.setUint32(28, buf.sampleRate * ch * 2, true);
  dv.setUint16(32, ch * 2, true);
  dv.setUint16(34, 16, true);
  w(36, 'data');
  dv.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const x = Math.max(-1, Math.min(1, data[c][i]));
      dv.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(dv.buffer);
}

// ---------------------------------------------------------------------------
// Browser glue: unlock on the first gesture, pause while the page is hidden
// or frozen (e.g. by an arcade launcher), resume afterwards.
// ---------------------------------------------------------------------------

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const events = ['pointerdown', 'keydown', 'touchend'];
  const onGesture = () => {
    unlock().then((ok) => {
      if (ok) events.forEach((e) => window.removeEventListener(e, onGesture, true));
    });
  };
  events.forEach((e) => window.addEventListener(e, onGesture, { capture: true, passive: true }));

  const sync = () => {
    if (!S.ctx || S.ctx.state === 'closed') return;
    if (pageHidden()) S.ctx.suspend().catch(() => {});
    else if (!S.userSuspended) S.ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('freeze', () => S.ctx && S.ctx.suspend().catch(() => {}));
  document.addEventListener('resume', sync);
  window.addEventListener('pageshow', sync);
}
