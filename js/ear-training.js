/* Entraînement de l'oreille : intervalles, types d'accords, degrés */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;

  const DEFAULTS = {
    mode: 'intervals',
    intervals: [4, 7, 12],
    direction: 'up',
    chords: ['maj', 'min'],
    chordStyle: 'strum',
    degrees: ['I', 'IV', 'V', 'vi'],
    cadence: true
  };
  const DEGREE_OPTIONS = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const PRESETS = [
    { label: 'Débutant', list: [4, 7, 12] },
    { label: 'Tierces et quintes', list: [3, 4, 7] },
    { label: 'Intermédiaire', list: [2, 3, 4, 5, 7, 9, 12] },
    { label: 'Tous', list: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }
  ];

  function mount(root, opts = {}) {
    const T = GA.Theory, UI = GA.UI, A = GA.Audio;
    const cfg = Object.assign({}, DEFAULTS, opts.config || {});
    let q = null, timer = null, alive = true;

    const settingsEl = h('div', { class: 'toolbar' });
    const promptEl = h('div', { class: 'prompt' });
    const answerEl = h('div', { class: 'answers' });
    const fb = UI.feedback();
    const score = UI.scoreBar();
    const playBtn = h('button', { type: 'button', class: 'btn primary big' }, '▶ Écouter');
    playBtn.addEventListener('click', () => play());
    const nextBtn = h('button', { type: 'button', class: 'btn', hidden: true }, 'Question suivante →');
    nextBtn.addEventListener('click', () => { newQuestion(); play(); });

    root.append(
      opts.locked ? '' : settingsEl,
      h('div', { class: 'card quiz' }, promptEl, h('div', { class: 'row' }, playBtn, nextBtn), answerEl, fb.el),
      score.el
    );

    function buildSettings() {
      settingsEl.innerHTML = '';
      settingsEl.append(h('div', { class: 'field' }, h('span', null, 'Exercice'),
        UI.seg('earmode', [
          { value: 'intervals', label: 'Intervalles' },
          { value: 'chords', label: 'Types d’accords' },
          { value: 'degrees', label: 'Degrés' }
        ], cfg.mode, (v) => { cfg.mode = v; buildSettings(); newQuestion(); })));

      if (cfg.mode === 'intervals') {
        const chipsBox = h('div');
        const drawChips = () => {
          chipsBox.innerHTML = '';
          chipsBox.append(UI.chips(T.INTERVALS.slice(1).map((i) => ({ value: i.st, label: i.short })), cfg.intervals, (v) => {
            cfg.intervals = v.map(Number); newQuestion();
          }));
        };
        drawChips();
        settingsEl.append(
          h('div', { class: 'field' }, h('span', null, 'Intervalles'), chipsBox,
            h('div', { class: 'row small' }, 'Préréglages :', PRESETS.map((p) => {
              const b = h('button', { type: 'button', class: 'btn tiny' }, p.label);
              b.addEventListener('click', () => { cfg.intervals = p.list.slice(); drawChips(); newQuestion(); });
              return b;
            }))),
          UI.select([
            { value: 'up', label: 'Montant' },
            { value: 'down', label: 'Descendant' },
            { value: 'harm', label: 'Harmonique (ensemble)' },
            { value: 'random', label: 'Aléatoire' }
          ], cfg.direction, (v) => { cfg.direction = v; newQuestion(); }, 'Sens')
        );
      } else if (cfg.mode === 'chords') {
        settingsEl.append(
          h('div', { class: 'field' }, h('span', null, 'Accords'),
            UI.chips(Object.entries(T.CHORDS).map(([k, c]) => ({ value: k, label: c.name })), cfg.chords, (v) => { cfg.chords = v; newQuestion(); })),
          UI.select([
            { value: 'strum', label: 'Gratté' },
            { value: 'arp', label: 'Arpégé puis gratté' }
          ], cfg.chordStyle, (v) => { cfg.chordStyle = v; }, 'Jeu')
        );
      } else {
        const c = h('input', { type: 'checkbox' });
        c.checked = cfg.cadence;
        c.addEventListener('change', () => { cfg.cadence = c.checked; });
        settingsEl.append(
          h('div', { class: 'field' }, h('span', null, 'Degrés (tonalité majeure)'),
            UI.chips(DEGREE_OPTIONS.map((d) => ({ value: d, label: d })), cfg.degrees, (v) => { cfg.degrees = v; newQuestion(); })),
          h('label', { class: 'chip' }, c, h('span', null, 'Cadence I–IV–V–I avant (sinon seulement l’accord I)'))
        );
      }
    }

    function options() {
      if (cfg.mode === 'intervals') return cfg.intervals.map(Number);
      if (cfg.mode === 'chords') return cfg.chords.filter((k) => T.CHORDS[k]);
      return cfg.degrees.filter((d) => T.parseRoman(d));
    }

    function label(v) {
      if (cfg.mode === 'intervals') {
        const i = T.INTERVALS[v];
        return i.short + ' – ' + i.name;
      }
      if (cfg.mode === 'chords') return T.CHORDS[v].name;
      return v;
    }

    function newQuestion() {
      clearTimeout(timer);
      if (!alive) return;
      fb.set('', '');
      nextBtn.hidden = true;
      answerEl.innerHTML = '';
      const list = options();
      if (list.length < 2) {
        promptEl.textContent = 'Sélectionne au moins deux réponses possibles.';
        q = null;
        return;
      }
      let answer;
      do answer = UI.pick(list);
      while (q && q.answer === answer && Math.random() < 0.6);
      q = { answer, done: false };
      if (cfg.mode === 'intervals') {
        const dir = cfg.direction === 'random' ? UI.pick(['up', 'down', 'harm']) : cfg.direction;
        const root = dir === 'down' ? UI.rand(57, 69) : UI.rand(48, 62);
        q.notes = [root, dir === 'down' ? root - answer : root + answer];
        q.dir = dir;
        promptEl.innerHTML = 'Quel est cet intervalle ? <span class="muted">(' + { up: 'montant', down: 'descendant', harm: 'harmonique' }[dir] + ')</span>';
      } else if (cfg.mode === 'chords') {
        q.root = UI.rand(45, 57);
        promptEl.innerHTML = 'Quel type d’accord entends-tu ?';
      } else {
        q.tonic = UI.rand(45, 56);
        promptEl.innerHTML = 'Après la référence dans la tonalité, quel est le <b>degré</b> du dernier accord ?';
      }
      list.forEach((v) => {
        const b = h('button', { type: 'button', class: 'btn answer-btn' }, label(v));
        b.addEventListener('click', () => answer_(v, b));
        b.dataset.v = v;
        answerEl.append(b);
      });
    }

    function play() {
      if (!q) return;
      A.stopAll();
      if (cfg.mode === 'intervals') {
        if (q.dir === 'harm') {
          A.play(q.notes[0], 0, 0.9);
          A.play(q.notes[1], 0, 0.9);
        } else {
          A.play(q.notes[0], 0, 0.9);
          A.play(q.notes[1], 0.8, 0.9);
        }
      } else if (cfg.mode === 'chords') {
        const notes = T.closeVoicing(q.root, q.answer);
        if (cfg.chordStyle === 'arp') {
          notes.forEach((m, i) => A.play(m, i * 0.32, 0.85));
          A.chord(notes, notes.length * 0.32 + 0.3, { strum: 0.035 });
        } else A.chord(notes, 0, { strum: 0.035 });
      } else {
        const ref = cfg.cadence ? ['I', 'IV', 'V', 'I'] : ['I'];
        let t = 0;
        ref.forEach((d) => {
          A.chord(degreeNotes(d), t, { strum: 0.025, vel: 0.75, dur: 0.75 });
          t += 0.8;
        });
        A.chord(degreeNotes(q.answer), t + 0.6, { strum: 0.03 });
      }
    }

    function degreeNotes(d) {
      const p = T.parseRoman(d);
      let root = q.tonic + p.offset;
      if (root > 57) root -= 12;
      return T.closeVoicing(root, p.quality);
    }

    function answer_(v, btn) {
      if (!q || q.done) return;
      q.done = true;
      const ok = String(v) === String(q.answer);
      const key = (cfg.mode === 'intervals' ? 'int:' : cfg.mode === 'chords' ? 'acc:' : 'deg:') + q.answer;
      GA.Store.record('oreille', key, ok);
      score.add(ok);
      if (opts.onAnswer) opts.onAnswer(ok);
      answerEl.querySelectorAll('button').forEach((b) => {
        b.disabled = true;
        if (b.dataset.v === String(q.answer)) b.classList.add('ok');
      });
      if (!ok) btn.classList.add('bad');
      let detail = label(q.answer);
      if (cfg.mode === 'intervals') {
        detail += ' (' + q.answer + ' demi-ton' + (q.answer > 1 ? 's' : '') + ' : ' + T.noteName(q.notes[0] % 12) + ' → ' + T.noteName(q.notes[1] % 12) + ')';
      } else if (cfg.mode === 'chords') {
        detail += ' (' + T.chordName(q.root % 12, q.answer) + ')';
      } else {
        const p = T.parseRoman(q.answer);
        const flat = T.keyPrefersFlat(q.tonic % 12);
        detail += ' (en ' + T.noteName(q.tonic % 12, flat) + ' majeur : ' + T.chordName((q.tonic + p.offset) % 12, p.quality, flat) + ')';
      }
      if (ok) {
        fb.set('ok', '✔ Bravo : ' + detail);
        timer = setTimeout(() => { newQuestion(); play(); }, 1300);
      } else {
        fb.set('bad', '✘ C’était : ' + detail + '. Réécoute avec ▶ puis passe à la suite.');
        nextBtn.hidden = false;
      }
    }

    if (!opts.locked) buildSettings();
    newQuestion();
    return {
      destroy() {
        alive = false;
        clearTimeout(timer);
        A.stopAll();
      }
    };
  }

  GA.Modules = GA.Modules || {};
  GA.Modules.ear = { mount, DEFAULTS };
})();
