/* Théorie musicale : notes, intervalles, gammes, accords, degrés, positions d'accords */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});

  const mod = (n, m = 12) => ((n % m) + m) % m;

  const NAMES = {
    fr: {
      sharp: ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
      flat: ['Do', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si']
    },
    en: {
      sharp: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
      flat: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
    }
  };
  const NATURAL = [true, false, true, false, true, true, false, true, false, true, false, true];

  // Accordage standard, index 0 = 6e corde (Mi grave) ... index 5 = 1re corde (Mi aigu)
  const TUNING = [40, 45, 50, 55, 59, 64];

  const INTERVALS = [
    { st: 0, short: '1', name: 'Unisson' },
    { st: 1, short: '2m', name: 'Seconde mineure' },
    { st: 2, short: '2M', name: 'Seconde majeure' },
    { st: 3, short: '3m', name: 'Tierce mineure' },
    { st: 4, short: '3M', name: 'Tierce majeure' },
    { st: 5, short: '4J', name: 'Quarte juste' },
    { st: 6, short: 'Triton', name: 'Triton' },
    { st: 7, short: '5J', name: 'Quinte juste' },
    { st: 8, short: '6m', name: 'Sixte mineure' },
    { st: 9, short: '6M', name: 'Sixte majeure' },
    { st: 10, short: '7m', name: 'Septième mineure' },
    { st: 11, short: '7M', name: 'Septième majeure' },
    { st: 12, short: '8', name: 'Octave' }
  ];
  const DEGREE_LABELS = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];

  const SCALES = {
    major: { name: 'Majeure (ionien)', steps: [0, 2, 4, 5, 7, 9, 11] },
    minor: { name: 'Mineure naturelle (éolien)', steps: [0, 2, 3, 5, 7, 8, 10] },
    harmMinor: { name: 'Mineure harmonique', steps: [0, 2, 3, 5, 7, 8, 11] },
    pentaMaj: { name: 'Pentatonique majeure', steps: [0, 2, 4, 7, 9] },
    pentaMin: { name: 'Pentatonique mineure', steps: [0, 3, 5, 7, 10] },
    blues: { name: 'Blues', steps: [0, 3, 5, 6, 7, 10] },
    dorian: { name: 'Dorien', steps: [0, 2, 3, 5, 7, 9, 10] },
    phrygian: { name: 'Phrygien', steps: [0, 1, 3, 5, 7, 8, 10] },
    lydian: { name: 'Lydien', steps: [0, 2, 4, 6, 7, 9, 11] },
    mixolydian: { name: 'Mixolydien', steps: [0, 2, 4, 5, 7, 9, 10] },
    locrian: { name: 'Locrien', steps: [0, 1, 3, 5, 6, 8, 10] }
  };

  const CHORDS = {
    maj: { name: 'Majeur', suffix: '', iv: [0, 4, 7] },
    min: { name: 'Mineur', suffix: 'm', iv: [0, 3, 7] },
    dim: { name: 'Diminué', suffix: '°', iv: [0, 3, 6] },
    aug: { name: 'Augmenté', suffix: '+', iv: [0, 4, 8] },
    sus2: { name: 'Sus2', suffix: 'sus2', iv: [0, 2, 7] },
    sus4: { name: 'Sus4', suffix: 'sus4', iv: [0, 5, 7] },
    dom7: { name: 'Septième (7)', suffix: '7', iv: [0, 4, 7, 10] },
    maj7: { name: 'Majeur 7 (maj7)', suffix: 'maj7', iv: [0, 4, 7, 11] },
    min7: { name: 'Mineur 7 (m7)', suffix: 'm7', iv: [0, 3, 7, 10] },
    m7b5: { name: 'Demi-diminué (m7♭5)', suffix: 'm7♭5', iv: [0, 3, 6, 10] }
  };

  const MAJOR_STEPS = SCALES.major.steps;
  const ROMAN_UP = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const ROMAN_LOW = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

  const Theory = {
    notation: 'fr',
    mod,
    NAMES,
    NATURAL,
    TUNING,
    INTERVALS,
    DEGREE_LABELS,
    SCALES,
    CHORDS,

    noteName(pc, flat = false) {
      return NAMES[Theory.notation][flat ? 'flat' : 'sharp'][mod(pc)];
    },
    /** "Do♯/Ré♭" pour les notes altérées, "Do" pour les naturelles */
    noteNameBoth(pc) {
      pc = mod(pc);
      if (NATURAL[pc]) return Theory.noteName(pc);
      return Theory.noteName(pc) + '/' + Theory.noteName(pc, true);
    },
    isNatural(pc) {
      return NATURAL[mod(pc)];
    },
    midiAt(string, fret) {
      return TUNING[string] + fret;
    },
    pcAt(string, fret) {
      return mod(TUNING[string] + fret);
    },
    midiToFreq(m) {
      return 440 * Math.pow(2, (m - 69) / 12);
    },
    /** "6e corde (Mi grave)" */
    stringLabel(s) {
      const n = 6 - s;
      const ord = n === 1 ? '1re' : n + 'e';
      const extra = s === 0 ? ' grave' : s === 5 ? ' aigu' : '';
      return ord + ' corde (' + Theory.noteName(TUNING[s] % 12) + extra + ')';
    },
    /** Nom court affiché à gauche d'une tablature */
    tabStringName(s) {
      if (Theory.notation === 'en') return s === 5 ? 'e' : NAMES.en.sharp[TUNING[s] % 12];
      return NAMES.fr.sharp[TUNING[s] % 12];
    },

    /** Tonalités qui s'écrivent avec des bémols */
    keyPrefersFlat(tonic, mode = 'major') {
      const majorTonic = mode === 'minor' ? mod(tonic + 3) : mod(tonic);
      return [5, 10, 3, 8, 1].includes(majorTonic);
    },

    chordName(rootPc, quality, flat = false) {
      const q = CHORDS[quality];
      return Theory.noteName(rootPc, flat) + (q ? q.suffix : '');
    },

    qualityFromIntervals(list) {
      const key = list.join(',');
      for (const [k, c] of Object.entries(CHORDS)) {
        if (c.iv.slice(1).join(',') === key) return k;
      }
      return null;
    },

    /** Champ harmonique : 7 accords d'une tonalité majeure ou mineure naturelle */
    diatonic(tonic, mode = 'major', sevenths = false) {
      const steps = (mode === 'minor' ? SCALES.minor : SCALES.major).steps;
      const out = [];
      for (let i = 0; i < 7; i++) {
        const r = steps[i];
        const iv = [2, 4].concat(sevenths ? [6] : []).map((k) => mod(steps[(i + k) % 7] - r));
        const quality = Theory.qualityFromIntervals(iv);
        out.push({
          degree: i,
          rootPc: mod(tonic + r),
          quality,
          roman: Theory.romanFor(i, r - MAJOR_STEPS[i], quality)
        });
      }
      return out;
    },

    romanFor(idx, accidental, quality) {
      const lower = ['min', 'dim', 'min7', 'm7b5'].includes(quality);
      let s = accidental < 0 ? '♭' : accidental > 0 ? '♯' : '';
      s += lower ? ROMAN_LOW[idx] : ROMAN_UP[idx];
      const suf = { maj: '', min: '', dim: '°', aug: '+', dom7: '7', maj7: 'maj7', min7: '7', m7b5: 'ø7', sus2: 'sus2', sus4: 'sus4' };
      return s + (suf[quality] || '');
    },

    /**
     * Lit un degré en chiffres romains, relatif à la tonique (échelle majeure de référence).
     * Exemples : I, ii, V7, IVmaj7, ii7, viiø7, vii°, bVII, bVI, iiø7, Vsus4
     * Option ":n" pour la durée en temps (ex. "I:8").
     */
    parseRoman(token) {
      if (!token) return null;
      let beats = null;
      const parts = String(token).trim().split(':');
      if (parts.length === 2) {
        beats = parseInt(parts[1], 10);
        if (!(beats > 0 && beats <= 32)) return null;
      } else if (parts.length > 2) return null;
      const m = /^([b♭#♯]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(parts[0]);
      if (!m) return null;
      const acc = m[1] === 'b' || m[1] === '♭' ? -1 : m[1] ? 1 : 0;
      const num = m[2];
      const upper = num === num.toUpperCase();
      const idx = (upper ? ROMAN_UP : ROMAN_LOW).indexOf(num);
      const suf = m[3].trim();
      let quality = null;
      if (suf === '') quality = upper ? 'maj' : 'min';
      else if (['°', 'o', 'dim'].includes(suf)) quality = 'dim';
      else if (['+', 'aug'].includes(suf)) quality = 'aug';
      else if (suf === '7') quality = upper ? 'dom7' : 'min7';
      else if (['maj7', 'M7', 'Δ', 'Δ7'].includes(suf)) quality = upper ? 'maj7' : null;
      else if (['ø', 'ø7', 'm7b5', 'm7♭5'].includes(suf)) quality = 'm7b5';
      else if (suf === 'm') quality = 'min';
      else if (suf === 'm7') quality = 'min7';
      else if (suf === 'sus2') quality = 'sus2';
      else if (suf === 'sus4' || suf === 'sus') quality = 'sus4';
      if (!quality) return null;
      return { token: parts[0], offset: mod(MAJOR_STEPS[idx] + acc), quality, beats };
    },

    /** Découpe "I V vi IV" ou "I - V - vi - IV" → {items, errors} */
    parseProgression(text, defaultBeats = 4) {
      const tokens = String(text || '').split(/[\s,\-–—|]+/).filter(Boolean);
      const items = [];
      const errors = [];
      tokens.forEach((t) => {
        const p = Theory.parseRoman(t);
        if (p) items.push(Object.assign({}, p, { beats: p.beats || defaultBeats }));
        else errors.push(t);
      });
      return { items, errors };
    }
  };

  /* ---------- Positions d'accords (frettes de la 6e à la 1re corde, -1 = étouffée) ---------- */
  const OPEN = {
    '0:maj': [-1, 3, 2, 0, 1, 0], '9:maj': [-1, 0, 2, 2, 2, 0], '7:maj': [3, 2, 0, 0, 0, 3],
    '4:maj': [0, 2, 2, 1, 0, 0], '2:maj': [-1, -1, 0, 2, 3, 2],
    '9:min': [-1, 0, 2, 2, 1, 0], '4:min': [0, 2, 2, 0, 0, 0], '2:min': [-1, -1, 0, 2, 3, 1],
    '0:dom7': [-1, 3, 2, 3, 1, 0], '9:dom7': [-1, 0, 2, 0, 2, 0], '7:dom7': [3, 2, 0, 0, 0, 1],
    '4:dom7': [0, 2, 0, 1, 0, 0], '2:dom7': [-1, -1, 0, 2, 1, 2], '11:dom7': [-1, 2, 1, 2, 0, 2],
    '9:min7': [-1, 0, 2, 0, 1, 0], '4:min7': [0, 2, 0, 0, 0, 0], '2:min7': [-1, -1, 0, 2, 1, 1],
    '0:maj7': [-1, 3, 2, 0, 0, 0], '9:maj7': [-1, 0, 2, 1, 2, 0], '2:maj7': [-1, -1, 0, 2, 2, 2],
    '5:maj7': [-1, -1, 3, 2, 1, 0], '4:maj7': [0, 2, 1, 1, 0, 0], '7:maj7': [3, 2, 0, 0, 0, 2],
    '9:sus2': [-1, 0, 2, 2, 0, 0], '9:sus4': [-1, 0, 2, 2, 3, 0], '2:sus2': [-1, -1, 0, 2, 3, 0],
    '2:sus4': [-1, -1, 0, 2, 3, 3], '4:sus4': [0, 2, 2, 2, 0, 0]
  };
  const N = null;
  // Formes mobiles : fondamentale sur la 6e corde (forme de Mi) ou sur la 5e corde (forme de La)
  const E_SHAPES = {
    maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], dom7: [0, 2, 0, 1, 0, 0],
    maj7: [0, N, 1, 1, 0, N], min7: [0, 2, 0, 0, 0, 0], m7b5: [0, N, 0, 0, -1, N], sus4: [0, 2, 2, 2, 0, 0],
    sus2: [0, 2, 4, 4, 0, 0], dim: [0, 1, 2, 0, N, N], aug: [0, 3, 2, 1, 1, 0]
  };
  const A_SHAPES = {
    maj: [N, 0, 2, 2, 2, 0], min: [N, 0, 2, 2, 1, 0], dom7: [N, 0, 2, 0, 2, 0], maj7: [N, 0, 2, 1, 2, 0],
    min7: [N, 0, 2, 0, 1, 0], m7b5: [N, 0, 1, 0, 1, N], sus2: [N, 0, 2, 2, 0, 0], sus4: [N, 0, 2, 2, 3, 0],
    dim: [N, 0, 1, 2, 1, N], aug: [N, 0, -1, -2, -2, N]
  };

  function buildVoicing(frets) {
    const fretted = frets.filter((f) => f > 0);
    const maxF = fretted.length ? Math.max(...fretted) : 0;
    const minF = fretted.length ? Math.min(...fretted) : 0;
    const base = maxF <= 4 ? 1 : minF;
    let barre = null;
    if (minF > 0) {
      const idx = frets.map((f, i) => (f === minF ? i : -1)).filter((i) => i >= 0);
      if (idx.length >= 2) {
        const a = idx[0], b = idx[idx.length - 1];
        let ok = true;
        for (let i = a; i <= b; i++) if (frets[i] < minF) ok = false;
        if (ok && b - a >= 2) barre = { fret: minF, from: a, to: b };
      }
    }
    const midis = frets.map((f, i) => (f < 0 ? null : TUNING[i] + f));
    return { frets: frets.slice(), base, barre, midis: midis.filter((m) => m !== null) };
  }

  Theory.voicing = function (rootPc, quality) {
    rootPc = mod(rootPc);
    const open = OPEN[rootPc + ':' + quality];
    if (open) return buildVoicing(open);
    const cands = [];
    [[E_SHAPES, 4], [A_SHAPES, 9]].forEach(([shapes, openPc]) => {
      const off = shapes[quality];
      if (!off) return;
      let r = mod(rootPc - openPc);
      const minOff = Math.min(...off.filter((o) => o !== null));
      if (r + minOff < 0) r += 12;
      cands.push(off.map((o) => (o === null ? -1 : r + o)));
    });
    if (!cands.length) {
      // Repli : accord serré joué sur les cordes 4-3-2 (rare)
      return { frets: [-1, -1, -1, -1, -1, -1], base: 1, barre: null, midis: CHORDS[quality].iv.map((i) => 48 + rootPc + i) };
    }
    cands.sort((a, b) => Math.max(...a) - Math.max(...b));
    return buildVoicing(cands[0]);
  };

  /** Notes MIDI d'un accord en position serrée (pour l'oreille) */
  Theory.closeVoicing = function (rootMidi, quality) {
    const iv = CHORDS[quality].iv;
    const notes = iv.map((i) => rootMidi + i);
    if (iv.length === 3) notes.push(rootMidi + 12);
    return notes;
  };

  GA.Theory = Theory;
})();
