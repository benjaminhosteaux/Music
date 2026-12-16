/* Manche : explorateur (notes, gammes, arpèges) + quiz */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;

  const EXPLORER_DEFAULTS = { display: 'scale', root: 9, scale: 'pentaMin', chord: 'min7', labels: 'notes', frets: 15 };
  const QUIZ_DEFAULTS = { mode: 'find', strings: [0, 1, 2, 3, 4, 5], minFret: 0, maxFret: 12, naturalsOnly: false };

  /* ================= Explorateur ================= */
  function explorer(root, opts) {
    const T = GA.Theory, UI = GA.UI, A = GA.Audio;
    const cfg = Object.assign({}, EXPLORER_DEFAULTS, opts.config || {});
    const bar = h('div', { class: 'toolbar' });
    const info = h('p', { class: 'muted' });
    const fbBox = h('div');
    const legend = h('div', { class: 'legend' },
      h('span', null, h('i', { class: 'dot root' }), 'Tonique'),
      h('span', null, h('i', { class: 'dot tone' }), 'Autres notes'));
    root.append(opts.locked ? '' : bar, h('div', { class: 'card' }, info, fbBox, legend, h('div', { class: 'row' }, playBtn())));
    let fb = null;

    function playBtn() {
      const b = h('button', { type: 'button', class: 'btn' }, '▶ Jouer');
      b.addEventListener('click', () => {
        A.stopAll();
        const pcs = steps();
        if (!pcs) return;
        const base = 40 + T.mod(cfg.root - 4); // première tonique sur la 6e corde
        const notes = pcs.map((s) => base + s).concat([base + 12]);
        const seq = notes.concat(notes.slice(0, -1).reverse());
        seq.forEach((m, i) => A.play(m, i * 0.28, 0.85, 0.5));
      });
      return b;
    }

    function steps() {
      if (cfg.display === 'scale') return T.SCALES[cfg.scale].steps;
      if (cfg.display === 'chord') return T.CHORDS[cfg.chord].iv;
      return null;
    }

    function buildBar() {
      bar.innerHTML = '';
      const notes = [];
      for (let pc = 0; pc < 12; pc++) notes.push({ value: pc, label: T.noteNameBoth(pc) });
      bar.append(
        UI.select([
          { value: 'all', label: 'Toutes les notes' },
          { value: 'naturals', label: 'Notes naturelles' },
          { value: 'scale', label: 'Une gamme' },
          { value: 'chord', label: 'Un arpège (accord)' }
        ], cfg.display, (v) => { cfg.display = v; buildBar(); draw(); }, 'Afficher'),
        cfg.display === 'scale' || cfg.display === 'chord' ? UI.select(notes, cfg.root, (v) => { cfg.root = Number(v); draw(); }, 'Tonique') : '',
        cfg.display === 'scale' ? UI.select(Object.entries(T.SCALES).map(([k, s]) => ({ value: k, label: s.name })), cfg.scale, (v) => { cfg.scale = v; draw(); }, 'Gamme') : '',
        cfg.display === 'chord' ? UI.select(Object.entries(T.CHORDS).map(([k, c]) => ({ value: k, label: c.name })), cfg.chord, (v) => { cfg.chord = v; draw(); }, 'Accord') : '',
        cfg.display === 'scale' || cfg.display === 'chord' ? UI.select([{ value: 'notes', label: 'Noms des notes' }, { value: 'degrees', label: 'Degrés (1, ♭3, 5…)' }], cfg.labels, (v) => { cfg.labels = v; draw(); }, 'Étiquettes') : '',
        UI.select([{ value: 12, label: '12 cases' }, { value: 15, label: '15 cases' }, { value: 22, label: '22 cases' }], cfg.frets, (v) => { cfg.frets = Number(v); draw(); }, 'Longueur')
      );
    }

    function draw() {
      fbBox.innerHTML = '';
      fb = GA.Fretboard(fbBox, { frets: cfg.frets });
      const st = steps();
      const flat = T.keyPrefersFlat(cfg.root, cfg.display === 'scale' && /min|dorian|phryg|locr|blues/i.test(cfg.scale) ? 'minor' : 'major');
      const markers = [];
      for (let s = 0; s < 6; s++) {
        for (let f = 0; f <= cfg.frets; f++) {
          const pc = T.pcAt(s, f);
          if (cfg.display === 'all' || (cfg.display === 'naturals' && T.isNatural(pc))) {
            markers.push({ s, f, label: T.noteName(pc), cls: T.isNatural(pc) ? 'tone' : 'alt' });
          } else if (st) {
            const iv = T.mod(pc - cfg.root);
            if (st.includes(iv)) {
              markers.push({ s, f, label: cfg.labels === 'degrees' ? T.DEGREE_LABELS[iv] : T.noteName(pc, flat), cls: iv === 0 ? 'root' : 'tone' });
            }
          }
        }
      }
      fb.setMarkers(markers);
      if (st) {
        const name = cfg.display === 'scale' ? 'Gamme ' + T.SCALES[cfg.scale].name.toLowerCase() + ' de ' + T.noteName(cfg.root, flat)
          : 'Arpège de ' + T.chordName(cfg.root, cfg.chord, flat);
        info.innerHTML = '<b>' + name + '</b> : ' + st.map((x) => T.noteName(cfg.root + x, flat) + ' <span class="muted">(' + T.DEGREE_LABELS[x] + ')</span>').join(' · ');
      } else {
        info.textContent = cfg.display === 'all' ? 'Toutes les notes du manche. Clique sur une case pour l’entendre.' : 'Les notes naturelles (sans dièse ni bémol).';
      }
      legend.hidden = !st;
    }

    if (!opts.locked) buildBar();
    draw();
    return { destroy() { A.stopAll(); } };
  }

  /* ================= Quiz ================= */
  function quiz(root, opts) {
    const T = GA.Theory, UI = GA.UI;
    const cfg = Object.assign({}, QUIZ_DEFAULTS, opts.config || {});
    const bar = h('div', { class: 'toolbar' });
    const promptEl = h('div', { class: 'prompt' });
    const fbBox = h('div');
    const answerEl = h('div', { class: 'answers' });
    const fbk = UI.feedback();
    const score = UI.scoreBar();
    const nextBtn = h('button', { type: 'button', class: 'btn primary', hidden: true }, 'Question suivante →');
    nextBtn.addEventListener('click', () => newQuestion());
    root.append(opts.locked ? '' : bar, h('div', { class: 'card quiz' }, promptEl, fbBox, answerEl, fbk.el, h('div', { class: 'row' }, nextBtn)), score.el);

    let q = null, timer = null, alive = true;
    const fb = GA.Fretboard(fbBox, { frets: Math.max(12, cfg.maxFret), onClick: clicked, playOnClick: true });

    function buildBar() {
      bar.innerHTML = '';
      const nat = h('input', { type: 'checkbox' });
      nat.checked = cfg.naturalsOnly;
      nat.addEventListener('change', () => { cfg.naturalsOnly = nat.checked; newQuestion(); });
      bar.append(
        h('div', { class: 'field' }, h('span', null, 'Exercice'),
          UI.seg('fbmode', [
            { value: 'find', label: 'Trouve la note' },
            { value: 'all', label: 'Toutes les positions' },
            { value: 'name', label: 'Nomme la note' }
          ], cfg.mode, (v) => { cfg.mode = v; newQuestion(); })),
        UI.select([{ value: 5, label: 'Cases 0 à 5' }, { value: 7, label: 'Cases 0 à 7' }, { value: 12, label: 'Cases 0 à 12' }], cfg.maxFret, (v) => { cfg.maxFret = Number(v); newQuestion(); }, 'Zone'),
        h('div', { class: 'field' }, h('span', null, 'Cordes'),
          UI.chips([5, 4, 3, 2, 1, 0].map((s) => ({ value: s, label: T.tabStringName(s) + ' (' + (6 - s) + ')' })), cfg.strings, (v) => { cfg.strings = v.map(Number); newQuestion(); })),
        h('label', { class: 'chip' }, nat, h('span', null, 'Notes naturelles seulement'))
      );
    }

    function validPc(pc) {
      return !cfg.naturalsOnly || T.isNatural(pc);
    }

    function newQuestion() {
      clearTimeout(timer);
      if (!alive) return;
      fb.clear();
      fbk.set('', '');
      nextBtn.hidden = true;
      answerEl.innerHTML = '';
      if (!cfg.strings.length) { promptEl.textContent = 'Choisis au moins une corde.'; q = null; return; }
      const pos = [];
      cfg.strings.forEach((s) => { for (let f = cfg.minFret; f <= cfg.maxFret; f++) if (validPc(T.pcAt(s, f))) pos.push({ s, f }); });
      if (!pos.length) { promptEl.textContent = 'Aucune case possible avec ces réglages.'; q = null; return; }
      let p, guard = 0;
      do { p = UI.pick(pos); guard++; } while (q && q.p && q.p.s === p.s && q.p.f === p.f && guard < 20 && pos.length > 1);
      const pc = T.pcAt(p.s, p.f);
      q = { p, pc, done: false, found: [], errors: 0 };
      if (cfg.mode === 'find') {
        q.targets = [];
        for (let f = cfg.minFret; f <= cfg.maxFret; f++) if (T.pcAt(p.s, f) === pc) q.targets.push({ s: p.s, f });
        promptEl.innerHTML = 'Clique sur <b>' + T.noteNameBoth(pc) + '</b> sur la <b>' + T.stringLabel(p.s) + '</b> <span class="muted">(cases ' + cfg.minFret + ' à ' + cfg.maxFret + ')</span>';
      } else if (cfg.mode === 'all') {
        q.targets = [];
        cfg.strings.forEach((s) => { for (let f = cfg.minFret; f <= cfg.maxFret; f++) if (T.pcAt(s, f) === pc) q.targets.push({ s, f }); });
        promptEl.innerHTML = 'Trouve <b>tous les ' + T.noteNameBoth(pc) + '</b> entre les cases ' + cfg.minFret + ' et ' + cfg.maxFret + ' <span class="muted" data-count>(0 / ' + q.targets.length + ')</span>';
      } else {
        promptEl.innerHTML = 'Quelle est la note indiquée sur le manche ?';
        fb.setMarkers([{ s: p.s, f: p.f, label: '?', cls: 'target' }]);
        q.grid = UI.noteButtons((v, b) => named(v), { naturalsOnly: cfg.naturalsOnly });
        answerEl.append(q.grid.el);
      }
    }

    function record(ok) {
      GA.Store.record('manche', cfg.mode + ':corde' + (6 - q.p.s), ok);
      score.add(ok);
      if (opts.onAnswer) opts.onAnswer(ok);
    }

    function clicked(s, f) {
      if (!q || q.done || cfg.mode === 'name') return;
      const isTarget = q.targets.some((t) => t.s === s && t.f === f);
      if (cfg.mode === 'find') {
        if (s !== q.p.s && !isTarget) {
          fb.flash({ s, f, label: T.noteName(T.pcAt(s, f)), cls: 'bad' });
          fbk.set('bad', 'Ce n’est pas la bonne corde : cherche sur la ' + T.stringLabel(q.p.s) + '.');
          return; // pas compté, simple rappel
        }
        q.done = true;
        record(isTarget);
        fb.setMarkers(q.targets.map((t) => ({ s: t.s, f: t.f, label: T.noteName(q.pc), cls: 'ok' }))
          .concat(isTarget ? [] : [{ s, f, label: T.noteName(T.pcAt(s, f)), cls: 'bad' }]));
        if (isTarget) {
          fbk.set('ok', '✔ Oui : case ' + f + '.');
          timer = setTimeout(newQuestion, 900);
        } else {
          fbk.set('bad', '✘ Case ' + f + ' = ' + T.noteNameBoth(T.pcAt(s, f)) + '. ' + T.noteNameBoth(q.pc) + ' est en case ' + q.targets.map((t) => t.f).join(' et ') + '.');
          nextBtn.hidden = false;
        }
        return;
      }
      // mode "toutes les positions"
      if (isTarget) {
        if (!q.found.some((t) => t.s === s && t.f === f)) {
          q.found.push({ s, f });
          fb.addMarker({ s, f, label: T.noteName(q.pc), cls: 'ok' });
        }
      } else {
        q.errors++;
        fb.flash({ s, f, label: T.noteName(T.pcAt(s, f)), cls: 'bad' });
      }
      const c = promptEl.querySelector('[data-count]');
      if (c) c.textContent = '(' + q.found.length + ' / ' + q.targets.length + (q.errors ? ', ' + q.errors + ' erreur' + (q.errors > 1 ? 's' : '') : '') + ')';
      if (q.found.length === q.targets.length) {
        q.done = true;
        const ok = q.errors === 0;
        record(ok);
        fbk.set(ok ? 'ok' : 'bad', ok ? '✔ Toutes les positions trouvées sans erreur !' : 'Toutes trouvées, avec ' + q.errors + ' erreur(s).');
        if (ok) timer = setTimeout(newQuestion, 1400);
        else nextBtn.hidden = false;
      }
    }

    function named(pc) {
      if (!q || q.done) return;
      q.done = true;
      const ok = pc === q.pc;
      GA.Audio.play(T.midiAt(q.p.s, q.p.f));
      record(ok);
      q.grid.disable();
      q.grid.mark(q.pc, 'ok');
      if (!ok) q.grid.mark(pc, 'bad');
      fb.setMarkers([{ s: q.p.s, f: q.p.f, label: T.noteName(q.pc), cls: ok ? 'ok' : 'bad' }]);
      const where = T.stringLabel(q.p.s) + ', case ' + q.p.f;
      if (ok) {
        fbk.set('ok', '✔ ' + T.noteNameBoth(q.pc) + ' (' + where + ')');
        timer = setTimeout(newQuestion, 900);
      } else {
        fbk.set('bad', '✘ C’était ' + T.noteNameBoth(q.pc) + ' (' + where + ')');
        nextBtn.hidden = false;
      }
    }

    if (!opts.locked) buildBar();
    newQuestion();
    return { destroy() { alive = false; clearTimeout(timer); } };
  }

  /** Page / intégration : opts.view = 'explorer' | 'quiz' */
  function mount(root, opts = {}) {
    if (opts.view) return (opts.view === 'quiz' ? quiz : explorer)(root, opts);
    const UI = GA.UI;
    let current = null;
    const body = h('div');
    const show = (v) => {
      if (current) current.destroy();
      body.innerHTML = '';
      current = (v === 'quiz' ? quiz : explorer)(body, {});
    };
    root.append(h('div', { class: 'tabs' }, UI.seg('manche-view', [
      { value: 'explorer', label: 'Explorer' },
      { value: 'quiz', label: 'Quiz' }
    ], 'explorer', show)), body);
    show('explorer');
    return { destroy() { if (current) current.destroy(); } };
  }

  GA.Modules = GA.Modules || {};
  GA.Modules.manche = { mount };
})();
