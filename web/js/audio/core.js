// Ruthless Reversi: audio core.
//
// Context-independent building blocks shared by the music and the sound
// effects: the mixer graph, generated reverb impulses, noise buffers, cached
// periodic waves, a soft-clip curve and the short-lived `voice` helper that
// releases its nodes when it has finished playing.
//
// Nothing in here keeps global context state: every function takes the
// AudioContext (or derives it from a destination node), so the live game and
// an OfflineAudioContext used for rendering/tests can coexist.
//
//   track ─► part bus ─► track fade ─► track tone ─► musicBus ─► air ─► duck ─┐
//      └─► reverb send ─► musicVerb ─► musicBus                              │
//   sfx ─► sfxBus ────────────────────────────────────────────────────────────┼─► master
//      └─► sfxVerb ─► sfxBus                                                  │
//   master ─► glue compressor ─► limiter ─► soft clip ─► out (mute) ─► destination

const caches = new WeakMap(); // ctx -> { noise, waves, curve, ambience }

function cache(ctx) {
  let c = caches.get(ctx);
  if (!c) {
    c = { noise: null, waves: new Map(), buffers: new Map() };
    caches.set(ctx, c);
  }
  return c;
}

/** Perceptual slider value (0..1) to gain: quadratic feels even. */
export const volToGain = (v) => {
  const x = Math.min(1, Math.max(0, Number(v) || 0));
  return x * x;
};

/** xorshift32 seeded noise in -1..1 (deterministic so renders are repeatable). */
export function noiseGen(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

/**
 * Stereo reverb impulse: exponentially decaying noise whose high end dies
 * faster than the low end (a one-pole low-pass that closes over time), a
 * pre-delay and a few early reflections that differ per side for width.
 */
export function makeImpulse(ctx, seconds, decay, { predelay = 0.012, bright = 0.85, seed = 1 } = {}) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buf = ctx.createBuffer(2, len, rate);
  const pre = Math.floor(predelay * rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const rnd = noiseGen(seed * 7919 + ch * 104729 + 17);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      const coef = bright - (bright - 0.08) * Math.sqrt(x);
      lp += coef * (rnd() - lp);
      d[i] = lp * Math.pow(1 - x, decay) * Math.exp(-3 * x);
    }
    const taps = ch ? [0.013, 0.021, 0.034, 0.049, 0.067] : [0.011, 0.025, 0.031, 0.043, 0.061];
    taps.forEach((tap, k) => {
      const i = pre + Math.floor(tap * rate);
      if (i < len) d[i] += (k % 2 ? -0.42 : 0.5) / (1 + k * 0.8);
    });
    for (let i = 0; i < 96 && i + pre < len; i++) d[i + pre] *= i / 96;
    // normalise the energy (sum of squares = output power gain for a noisy
    // input) so the send level means the same for every room
    let e = 0;
    for (let i = 0; i < len; i++) e += d[i] * d[i];
    const k = Math.sqrt(0.4 / (e + 1e-12));
    for (let i = 0; i < len; i++) d[i] *= k;
  }
  return buf;
}

/** Soft-clip transfer curve: linear up to `knee`, then a smooth tanh shoulder. */
export function softClipCurve(knee = 0.75, ceiling = 0.97) {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    let y = a;
    if (a > knee) y = knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

/** Warm saturation curve for organ / guitar drive. */
export function driveCurve(amount = 2) {
  const n = 1024;
  const curve = new Float32Array(n);
  const k = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x) / k;
  }
  return curve;
}

/**
 * Build the mixer for a context. Returns the node handles music.js and
 * sfx.js route into. `settings` = { musicVol, sfxVol, muted }.
 */
export function createMixer(ctx, settings = {}) {
  const g = (v = 1) => {
    const n = ctx.createGain();
    n.gain.value = v;
    return n;
  };
  const out = g(settings.muted ? 0 : 1);
  const master = g(0.8);

  const glue = ctx.createDynamicsCompressor(); // gentle bus glue
  glue.threshold.value = -18;
  glue.knee.value = 10;
  glue.ratio.value = 2.2;
  glue.attack.value = 0.015;
  glue.release.value = 0.3;
  const limiter = ctx.createDynamicsCompressor(); // fast peak control
  limiter.threshold.value = -4;
  limiter.knee.value = 1;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.12;
  const clip = ctx.createWaveShaper(); // catches what the limiter's attack lets through
  clip.curve = softClipCurve();
  clip.oversample = '2x';
  master.connect(glue).connect(limiter).connect(clip).connect(out).connect(ctx.destination);

  const musicBus = g(volToGain(settings.musicVol ?? 0.8));
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 5000;
  air.gain.value = 1.5;
  const lowcut = ctx.createBiquadFilter(); // rumble below the bass range
  lowcut.type = 'highpass';
  lowcut.frequency.value = 34;
  lowcut.Q.value = 0.6;
  const musicDuck = g(1);
  musicBus.connect(lowcut).connect(air).connect(musicDuck).connect(master);

  const sfxBus = g(volToGain(settings.sfxVol ?? 0.9));
  sfxBus.connect(master);

  const musicVerb = ctx.createConvolver();
  musicVerb.normalize = false;
  musicVerb.buffer = makeImpulse(ctx, 2.4, 2.2, { predelay: 0.018, seed: 3 });
  const musicVerbIn = g(0.55);
  musicVerbIn.connect(musicVerb).connect(musicBus);

  const sfxVerb = ctx.createConvolver();
  sfxVerb.normalize = false;
  sfxVerb.buffer = makeImpulse(ctx, 1.5, 2.8, { predelay: 0.008, seed: 5 });
  const sfxVerbIn = g(0.5);
  sfxVerbIn.connect(sfxVerb).connect(sfxBus);

  return { ctx, out, master, musicBus, musicDuck, sfxBus, musicVerbIn, sfxVerbIn, glue, limiter };
}

/** Temporarily lower the music under a big effect. depth = fraction removed. */
export function duck(mixer, depth = 0.5, hold = 0.6, release = 0.8) {
  if (!mixer) return;
  const p = mixer.musicDuck.gain;
  const t = mixer.ctx.currentTime;
  p.cancelScheduledValues(t);
  p.setValueAtTime(p.value, t);
  p.setTargetAtTime(1 - depth, t, 0.03);
  p.setTargetAtTime(1, t + hold, release / 3);
}

/** Smoothly move an AudioParam to value. */
export function rampParam(ctx, param, value, tau = 0.04) {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.setTargetAtTime(value, t, tau);
}

/** 2 s of mono white noise, shared by every noise voice of a context. */
export function noiseBuffer(ctx) {
  const c = cache(ctx);
  if (!c.noise) {
    const len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    const rnd = noiseGen(22222);
    for (let i = 0; i < len; i++) d[i] = rnd();
    c.noise = b;
  }
  return c.noise;
}

/**
 * Cached PeriodicWave from a harmonic amplitude table (index 1 = fundamental).
 * One oscillator then gives a piano, reed, organ or pulse timbre.
 */
export function periodicWave(ctx, name, harmonics) {
  const c = cache(ctx);
  let w = c.waves.get(name);
  if (!w) {
    const n = harmonics.length;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i++) imag[i] = harmonics[i];
    w = ctx.createPeriodicWave(real, imag);
    c.waves.set(name, w);
  }
  return w;
}

/** Per-context buffer cache: makeBuffer(ctx, key, () => AudioBuffer). */
export function cachedBuffer(ctx, key, make) {
  const c = cache(ctx);
  let b = c.buffers.get(key);
  if (!b) {
    b = make(ctx);
    c.buffers.set(key, b);
  }
  return b;
}

/**
 * One short-lived voice. Sources are started/stopped at the given times and
 * every node is disconnected when the last source ends, so nothing leaks.
 */
export function voice(dest, gain = 0) {
  const ctx = dest.context;
  const out = ctx.createGain();
  out.gain.value = gain;
  out.connect(dest);
  const nodes = [out];
  let last = null;
  let lastStop = -1;
  return {
    ctx,
    out,
    node(n) {
      nodes.push(n);
      return n;
    },
    src(s, start, stop, offset) {
      const st = Math.max(start, 0);
      if (offset === undefined) s.start(st);
      else s.start(st, offset);
      s.stop(Math.max(stop, st + 0.001));
      nodes.push(s);
      if (stop >= lastStop) {
        lastStop = stop;
        last = s;
      }
      return s;
    },
    done() {
      if (last) {
        last.onended = () => {
          for (const n of nodes) n.disconnect();
        };
      }
      return lastStop;
    },
  };
}
