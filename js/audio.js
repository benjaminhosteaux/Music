/* Son de corde pincée (synthèse Karplus-Strong), aucun fichier audio nécessaire */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});

  // perSec : amortissement par seconde ; bright : brillance de l'attaque ; lp : filtre passe-bas
  const TIMBRES = {
    nylon: { label: 'Guitare classique (nylon)', perSec: 0.22, bright: 0.3, lp: 2600, dur: 2.6, gain: 1.0 },
    acier: { label: 'Guitare folk (acier)', perSec: 0.35, bright: 0.8, lp: 6500, dur: 3.2, gain: 0.85 },
    electrique: { label: 'Guitare électrique (clean)', perSec: 0.5, bright: 0.55, lp: 3600, dur: 3.6, gain: 0.85 }
  };

  let ctx = null, bus = null, lp = null, master = null;
  let timbre = 'acier';
  let volume = 0.8;
  const cache = new Map();
  const active = new Set();

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      bus = ctx.createGain();
      lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = TIMBRES[timbre].lp;
      master = ctx.createGain();
      master.gain.value = volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      bus.connect(lp);
      lp.connect(master);
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function buffer(midi) {
    const key = timbre + ':' + midi;
    if (cache.has(key)) return cache.get(key);
    const t = TIMBRES[timbre];
    const sr = ctx.sampleRate;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const n = Math.max(2, Math.floor(sr / f - 0.5));
    const f0 = sr / (n + 0.5); // fréquence réelle de la boucle ; corrigée par playbackRate
    const len = Math.floor(sr * t.dur);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    // Excitation : bruit filtré (plus ou moins brillant)
    let prev = 0, mean = 0;
    for (let i = 0; i < n; i++) {
      prev += t.bright * (Math.random() * 2 - 1 - prev);
      d[i] = prev;
      mean += prev;
    }
    mean /= n;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      d[i] -= mean;
      peak = Math.max(peak, Math.abs(d[i]));
    }
    const norm = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < n; i++) d[i] *= norm;
    // Boucle Karplus-Strong
    const rho = Math.pow(t.perSec, 1 / f0);
    for (let i = n; i < len; i++) {
      d[i] = rho * 0.5 * (d[i - n] + (i - n - 1 >= 0 ? d[i - n - 1] : 0));
    }
    // Fondu de fin pour éviter les clics
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    const entry = { buffer: buf, rate: f / f0 };
    cache.set(key, entry);
    return entry;
  }

  /** Joue une note à un instant absolu (secondes, horloge audio) */
  function noteAt(midi, time, vel = 1, dur = 0) {
    const c = ensure();
    if (!c) return;
    const b = buffer(midi);
    const src = c.createBufferSource();
    src.buffer = b.buffer;
    src.playbackRate.value = b.rate;
    const g = c.createGain();
    const level = 0.45 * vel * TIMBRES[timbre].gain;
    g.gain.value = level;
    src.connect(g);
    g.connect(bus);
    const t0 = Math.max(time, c.currentTime);
    src.start(t0);
    if (dur > 0) {
      g.gain.setValueAtTime(level, t0 + dur);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.08);
      src.stop(t0 + dur + 0.1);
    }
    active.add(src);
    src.onended = () => active.delete(src);
  }

  const Audio = {
    TIMBRES,
    ensure,
    now() {
      const c = ensure();
      return c ? c.currentTime : 0;
    },
    setTimbre(t) {
      if (!TIMBRES[t]) return;
      timbre = t;
      if (lp) lp.frequency.value = TIMBRES[t].lp;
    },
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number(v) || 0));
      if (master) master.gain.value = volume;
    },
    noteAt,
    /** Joue une note après `delay` secondes */
    play(midi, delay = 0, vel = 1, dur = 0) {
      const c = ensure();
      if (!c) return;
      noteAt(midi, c.currentTime + 0.01 + delay, vel, dur);
    },
    /** Joue un accord gratté (vers le haut ou le bas) */
    chordAt(midis, time, opts = {}) {
      const strum = opts.strum == null ? 0.03 : opts.strum;
      const list = midis.slice().sort((a, b) => a - b);
      if (opts.up) list.reverse();
      list.forEach((m, i) => noteAt(m, time + i * strum, opts.vel || 0.9, opts.dur || 0));
    },
    chord(midis, delay = 0, opts = {}) {
      const c = ensure();
      if (!c) return;
      Audio.chordAt(midis, c.currentTime + 0.01 + delay, opts);
    },
    /** Clic de métronome */
    clickAt(time, accent) {
      const c = ensure();
      if (!c) return;
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = accent ? 1600 : 1100;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.2, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
      o.connect(g);
      g.connect(master);
      o.start(time);
      o.stop(time + 0.05);
    },
    stopAll() {
      active.forEach((s) => {
        try {
          s.stop();
        } catch (e) { /* déjà arrêtée */ }
      });
      active.clear();
    }
  };

  GA.Audio = Audio;
})();
