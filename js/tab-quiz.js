/* Lecture de tablature : case → note, note → case, riff */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;

  const DEFAULTS = { mode: 'tab2note', strings: [0, 1, 2, 3, 4, 5], minFret: 0, maxFret: 5, naturalsOnly: false, riffLength: 4 };
  const RANGES = [
    { value: '0-0', label: 'Cordes à vide' },
    { value: '0-3', label: 'Cases 0 à 3' },
    { value: '0-5', label: 'Cases 0 à 5' },
    { value: '0-7', label: 'Cases 0 à 7' },
    { value: '5-9', label: 'Cases 5 à 9' },
    { value: '0-12', label: 'Cases 0 à 12' }
  ];

  function mount(root, opts = {}) {
    const T = GA.Theory, UI = GA.UI;
    const cfg = Object.assign({}, DEFAULTS, opts.config || {});
    let q = null; // question en cours
    let timer = null;
    let alive = true;

    const settingsEl = h('div', { class: 'toolbar' });
    const promptEl = h('div', { class: 'prompt' });
    const tabEl = h('div', { class: 'tab-wrap' });
    const answerEl = h('div', { class: 'answers' });
    const fb = UI.feedback();
    const score = UI.scoreBar();
    const nextBtn = h('button', { type: 'button', class: 'btn primary', hidden: true }, 'Question suivante →');
    nextBtn.addEventListener('click', () => newQuestion());
    const playBtn = h('button', { type: 'button', class: 'btn' }, '🔊 Écouter');
    playBtn.addEventListener('click', () => playQuestion());

    root.append(
      opts.locked ? '' : settingsEl,
      h('div', { class: 'card quiz' }, promptEl, tabEl, h('div', { class: 'row' }, playBtn), answerEl, fb.el, h('div', { class: 'row' }, nextBtn)),
      score.el
    );

    function buildSettings() {
      settingsEl.innerHTML = '';
      settingsEl.append(
        h('div', { class: 'field' }, h('span', null, 'Exercice'),
          UI.seg('tabmode', [
            { value: 'tab2note', label: 'Case → note' },
            { value: 'note2tab', label: 'Note → case' },
            { value: 'riff', label: 'Riff (' + cfg.riffLength + ' notes)' }
          ], cfg.mode, (v) => { cfg.mode = v; newQuestion(); })),
        UI.select(RANGES, cfg.minFret + '-' + cfg.maxFret, (v) => {
          const [a, b] = String(v).split('-').map(Number);
          cfg.minFret = a; cfg.maxFret = b; newQuestion();
        }, 'Cases'),
        h('div', { class: 'field' }, h('span', null, 'Cordes'),
          UI.chips([5, 4, 3, 2, 1, 0].map((s) => ({ value: s, label: T.tabStringName(s) + ' (' + (6 - s) + ')' })), cfg.strings, (v) => {
            cfg.strings = v.map(Number); newQuestion();
          })),
        h('label', { class: 'chip' },
          (() => {
            const c = h('input', { type: 'checkbox' });
            c.checked = cfg.naturalsOnly;
            c.addEventListener('change', () => { cfg.naturalsOnly = c.checked; newQuestion(); });
            return c;
          })(),
          h('span', null, 'Notes naturelles seulement'))
      );
    }

    function positions() {
      const out = [];
      cfg.strings.forEach((s) => {
        for (let f = cfg.minFret; f <= cfg.maxFret; f++) {
          if (cfg.naturalsOnly && !T.isNatural(T.pcAt(s, f))) continue;
          out.push({ s, f });
        }
      });
      return out;
    }

    function newQuestion() {
      clearTimeout(timer);
      if (!alive) return;
      nextBtn.hidden = true;
      fb.set('', '');
      answerEl.innerHTML = '';
      const pos = positions();
      if (!cfg.strings.length || !pos.length) {
        promptEl.textContent = 'Choisis au moins une corde.';
        tabEl.innerHTML = '';
        q = null;
        return;
      }
      let p;
      let guard = 0;
      do {
        p = UI.pick(pos);
        guard++;
      } while (q && q.items && q.items.length === 1 && q.items[0].s === p.s && q.items[0].f === p.f && pos.length > 1 && guard < 20);

      if (cfg.mode === 'riff') {
        const items = [];
        for (let i = 0; i < cfg.riffLength; i++) items.push(Object.assign({}, UI.pick(pos)));
        q = { mode: 'riff', items, index: 0, errors: 0 };
        promptEl.innerHTML = 'Donne les notes du riff <b>dans l’ordre</b>, de gauche à droite.';
        answerEl.append(noteGrid());
      } else if (cfg.mode === 'note2tab') {
        q = { mode: 'note2tab', items: [p], pc: T.pcAt(p.s, p.f), done: false };
        promptEl.innerHTML = 'Où se trouve <b>' + T.noteNameBoth(q.pc) + '</b> sur la <b>' + T.stringLabel(p.s) + '</b> ?';
        const grid = h('div', { class: 'fret-grid' });
        for (let f = cfg.minFret; f <= cfg.maxFret; f++) {
          const b = h('button', { type: 'button', class: 'btn fret-btn' }, String(f));
          b.addEventListener('click', () => answerFret(f, b, grid));
          grid.append(b);
        }
        answerEl.append(h('div', { class: 'hint' }, 'Choisis le numéro de case :'), grid);
      } else {
        q = { mode: 'tab2note', items: [p], done: false };
        promptEl.innerHTML = 'Quelle est cette note ?';
        answerEl.append(noteGrid());
      }
      drawTab();
    }

    function noteGrid() {
      q.grid = UI.noteButtons((pc, btn) => answerNote(pc, btn), { naturalsOnly: cfg.naturalsOnly });
      return q.grid.el;
    }

    function drawTab() {
      if (!q) return;
      if (q.mode === 'note2tab') {
        tabEl.innerHTML = UI.tabSVG([{ s: q.items[0].s, f: '?', cls: 'cur' }], { highlightString: q.items[0].s });
      } else if (q.mode === 'riff') {
        tabEl.innerHTML = UI.tabSVG(q.items.map((it, i) => ({ s: it.s, f: it.f, cls: it.cls || (i === q.index ? 'cur' : '') })));
      } else {
        tabEl.innerHTML = UI.tabSVG([{ s: q.items[0].s, f: q.items[0].f, cls: q.items[0].cls || 'cur' }]);
      }
    }

    function playQuestion() {
      if (!q) return;
      if (q.mode === 'note2tab') {
        GA.Audio.play(T.midiAt(q.items[0].s, q.items[0].f));
      } else {
        q.items.forEach((it, i) => GA.Audio.play(T.midiAt(it.s, it.f), i * 0.45));
      }
    }

    function result(ok, key) {
      GA.Store.record('tab', key, ok);
      score.add(ok);
      if (opts.onAnswer) opts.onAnswer(ok);
    }

    function answerNote(pc, btn) {
      if (!q || q.done) return;
      const it = q.items[q.mode === 'riff' ? q.index : 0];
      const good = T.pcAt(it.s, it.f);
      const ok = pc === good;
      GA.Audio.play(T.midiAt(it.s, it.f));
      result(ok, 'corde' + (6 - it.s));
      const where = T.stringLabel(it.s) + ', case ' + it.f;
      if (q.mode === 'riff') {
        it.cls = ok ? 'ok' : 'bad';
        if (!ok) q.errors++;
        fb.set(ok ? 'ok' : 'bad', (ok ? '✔ ' : '✘ C’était ') + '<b>' + T.noteNameBoth(good) + '</b> (' + where + ')');
        q.index++;
        drawTab();
        if (q.index >= q.items.length) {
          q.done = true;
          q.grid.disable();
          const msg = q.errors ? q.errors + ' erreur(s) sur ce riff.' : 'Riff parfait !';
          fb.set(q.errors ? 'bad' : 'ok', msg + ' ' + q.items.map((x) => T.noteName(T.pcAt(x.s, x.f))).join(' – '));
          playQuestion();
          if (q.errors) nextBtn.hidden = false;
          else timer = setTimeout(newQuestion, 1800);
        }
        return;
      }
      q.done = true;
      q.grid.disable();
      q.grid.mark(good, 'ok');
      if (!ok) q.grid.mark(pc, 'bad');
      it.cls = ok ? 'ok' : 'bad';
      drawTab();
      if (ok) {
        fb.set('ok', '✔ Bravo : <b>' + T.noteNameBoth(good) + '</b> (' + where + ')');
        timer = setTimeout(newQuestion, 900);
      } else {
        fb.set('bad', '✘ C’était <b>' + T.noteNameBoth(good) + '</b> (' + where + ')');
        nextBtn.hidden = false;
        nextBtn.focus();
      }
    }

    function answerFret(f, btn, grid) {
      if (!q || q.done) return;
      q.done = true;
      const s = q.items[0].s;
      const valid = [];
      for (let k = cfg.minFret; k <= cfg.maxFret; k++) if (T.pcAt(s, k) === q.pc) valid.push(k);
      const ok = valid.includes(f);
      GA.Audio.play(T.midiAt(s, f));
      result(ok, 'corde' + (6 - s));
      grid.querySelectorAll('button').forEach((b) => {
        b.disabled = true;
        if (valid.includes(Number(b.textContent))) b.classList.add('ok');
      });
      if (!ok) btn.classList.add('bad');
      tabEl.innerHTML = UI.tabSVG(valid.map((k) => ({ s, f: k, cls: 'ok' })), { highlightString: s });
      const list = valid.join(' ou ');
      if (ok) {
        fb.set('ok', '✔ Oui, ' + T.noteNameBoth(q.pc) + ' est en case ' + list + '.');
        timer = setTimeout(newQuestion, 900);
      } else {
        fb.set('bad', '✘ ' + T.noteNameBoth(q.pc) + ' est en case ' + list + ' (tu as choisi la case ' + f + ', c’est ' + T.noteNameBoth(T.pcAt(s, f)) + ').');
        nextBtn.hidden = false;
        nextBtn.focus();
      }
    }

    if (!opts.locked) buildSettings();
    newQuestion();
    return {
      destroy() {
        alive = false;
        clearTimeout(timer);
      }
    };
  }

  GA.Modules = GA.Modules || {};
  GA.Modules.tab = { mount, DEFAULTS };
})();
