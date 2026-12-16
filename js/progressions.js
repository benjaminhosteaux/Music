/* Progressions d'accords : champ harmonique, bibliothèque, saisie libre, lecture audio */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;

  const DEFAULTS = { tonic: 7, mode: 'major', sevenths: false, progression: 'pop-axis', custom: '', tempo: 90, pattern: 'strum', click: false };
  const STRUM_PATTERN = { 0: 'D', 2: 'D', 3: 'U', 5: 'U', 6: 'D', 7: 'U' }; // D DU UDU sur 8 croches

  function mount(root, opts = {}) {
    const T = GA.Theory, UI = GA.UI, A = GA.Audio;
    const cfg = Object.assign({}, DEFAULTS, opts.config || {});
    const library = (GA.data && GA.data.progressions) || [];
    const compact = !!opts.compact;
    let seq = []; // [{name, roman, rootPc, quality, voicing, beats}]
    let playing = false, timerId = null, nextTime = 0, step = 0;
    const uiTimeouts = [];

    const flat = () => T.keyPrefersFlat(cfg.tonic, cfg.mode);
    const keyLabel = () => T.noteName(cfg.tonic, flat()) + (cfg.mode === 'minor' ? ' mineur' : ' majeur');

    /* ---------- Éléments ---------- */
    const keyBar = h('div', { class: 'toolbar' });
    const fieldEl = h('div', { class: 'card' });
    const libEl = h('div', { class: 'card' });
    const seqTitle = h('h3');
    const seqInfo = h('p', { class: 'muted' });
    const seqEl = h('div', { class: 'chord-row' });
    const playBtn = h('button', { type: 'button', class: 'btn primary big' }, '▶ Lecture');
    playBtn.addEventListener('click', () => (playing ? stop() : start()));
    const tempoVal = h('output', null, String(cfg.tempo));
    const tempo = h('input', { type: 'range', min: '40', max: '200', step: '1', value: String(cfg.tempo), 'aria-label': 'Tempo' });
    tempo.addEventListener('input', () => {
      cfg.tempo = Math.min(200, Math.max(40, Number(tempo.value) || 90));
      tempoVal.textContent = String(cfg.tempo);
    });
    const clickBox = h('input', { type: 'checkbox' });
    clickBox.checked = cfg.click;
    clickBox.addEventListener('change', () => (cfg.click = clickBox.checked));

    const player = h('div', { class: 'card' },
      seqTitle, seqInfo, seqEl,
      h('div', { class: 'toolbar flat' },
        playBtn,
        h('label', { class: 'field' }, h('span', null, 'Tempo : ', tempoVal, ' BPM'), tempo),
        UI.select([
          { value: 'block', label: 'Plaqué (1 fois par accord)' },
          { value: 'strum', label: 'Grattage (B BH HBH)' },
          { value: 'arp', label: 'Arpège' }
        ], cfg.pattern, (v) => (cfg.pattern = v), 'Rythme'),
        h('label', { class: 'chip' }, clickBox, h('span', null, 'Clic métronome'))
      ),
      h('p', { class: 'muted small' }, 'Lecture en boucle. B = vers le bas, H = vers le haut. Clique sur un accord pour l’écouter.')
    );

    if (!compact) root.append(keyBar, fieldEl, libEl);
    root.append(player);

    /* ---------- Tonalité ---------- */
    function buildKeyBar() {
      keyBar.innerHTML = '';
      const notes = [];
      for (let pc = 0; pc < 12; pc++) notes.push({ value: pc, label: T.noteNameBoth(pc) });
      const box7 = h('input', { type: 'checkbox' });
      box7.checked = cfg.sevenths;
      box7.addEventListener('change', () => { cfg.sevenths = box7.checked; renderField(); });
      keyBar.append(
        UI.select(notes, cfg.tonic, (v) => { cfg.tonic = Number(v); refresh(); }, 'Tonique'),
        UI.select([{ value: 'major', label: 'Majeur' }, { value: 'minor', label: 'Mineur' }], cfg.mode, (v) => { cfg.mode = v; refresh(); }, 'Mode'),
        h('label', { class: 'chip' }, box7, h('span', null, 'Accords à 4 sons (7e)'))
      );
    }

    function chordCard(c, extra) {
      const card = h('button', { type: 'button', class: 'chord-card' + (extra ? ' ' + extra : '') });
      card.innerHTML = '<span class="roman">' + c.roman + '</span><span class="cname">' + c.name + '</span>' + UI.chordDiagram(c.voicing, { label: c.name });
      card.addEventListener('click', () => A.chord(c.voicing.midis, 0, { strum: 0.03 }));
      return card;
    }

    function renderField() {
      if (compact) return;
      fieldEl.innerHTML = '';
      const row = h('div', { class: 'chord-row' });
      T.diatonic(cfg.tonic, cfg.mode, cfg.sevenths).forEach((d) => {
        const v = T.voicing(d.rootPc, d.quality);
        row.append(chordCard({ roman: d.roman, name: T.chordName(d.rootPc, d.quality, flat()), voicing: v }));
      });
      const steps = (cfg.mode === 'minor' ? T.SCALES.minor : T.SCALES.major).steps;
      fieldEl.append(
        h('h3', null, 'Champ harmonique de ' + keyLabel()),
        h('p', { class: 'muted' }, 'Gamme : ' + steps.map((s) => T.noteName(cfg.tonic + s, flat())).join(' – ')),
        row
      );
    }

    /* ---------- Bibliothèque + saisie ---------- */
    function renderLibrary() {
      if (compact) return;
      libEl.innerHTML = '';
      const opts2 = library.map((p) => ({ value: p.id, label: p.name }));
      opts2.push({ value: 'custom', label: '✎ Ma progression…' });
      const input = h('input', { type: 'text', placeholder: 'ex. I V vi IV  ou  ii7 V7 Imaj7', value: cfg.custom, 'aria-label': 'Ma progression en chiffres romains' });
      const err = h('div', { class: 'feedback', 'aria-live': 'polite' });
      const useBtn = h('button', { type: 'button', class: 'btn' }, 'Utiliser');
      const apply = () => {
        const r = T.parseProgression(input.value);
        if (!r.items.length) {
          err.className = 'feedback bad';
          err.textContent = 'Aucun degré reconnu. Exemple : I V vi IV';
          return;
        }
        err.className = 'feedback' + (r.errors.length ? ' bad' : '');
        err.textContent = r.errors.length ? 'Ignoré : ' + r.errors.join(', ') : '';
        cfg.custom = input.value;
        cfg.progression = 'custom';
        selBox.querySelector('select').value = 'custom';
        refresh();
      };
      useBtn.addEventListener('click', apply);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
      const selBox = UI.select(opts2, cfg.progression, (v) => {
        cfg.progression = v;
        if (v === 'custom' && !cfg.custom) { input.focus(); return; }
        refresh();
      }, 'Progression');
      libEl.append(
        h('h3', null, 'Progressions'),
        h('div', { class: 'toolbar flat' }, selBox),
        h('div', { class: 'field' }, h('span', null, 'Ma progression (chiffres romains)'), h('div', { class: 'row' }, input, useBtn)),
        err,
        h('details', { class: 'muted small' }, h('summary', null, 'Comment écrire une progression ?'),
          h('p', { html: 'Majuscule = accord majeur (<b>I</b>, <b>IV</b>), minuscule = mineur (<b>ii</b>, <b>vi</b>). ' +
            'Suffixes : <b>7</b> (V7, ii7), <b>maj7</b>, <b>°</b> (diminué), <b>ø7</b> (demi-diminué), <b>sus2</b>, <b>sus4</b>, <b>+</b>. ' +
            'Altération devant : <b>bVII</b>, <b>bVI</b>, <b>#iv°</b>. Durée en temps avec « : » (<b>I:8</b>). ' +
            'Les degrés sont toujours comptés depuis la tonique choisie.' }))
      );
    }

    /* ---------- Séquence ---------- */
    function currentProgression() {
      if (cfg.progression === 'custom') {
        return { name: 'Ma progression', degrees: cfg.custom, beatsPerChord: 4, description: '' };
      }
      return library.find((p) => p.id === cfg.progression) || library[0] || { name: 'I – V – vi – IV', degrees: 'I V vi IV', beatsPerChord: 4 };
    }

    function buildSeq() {
      const p = currentProgression();
      const parsed = T.parseProgression(p.degrees, p.beatsPerChord || 4);
      seq = parsed.items.map((it) => {
        const rootPc = T.mod(cfg.tonic + it.offset);
        return { roman: it.token, rootPc, quality: it.quality, beats: it.beats, name: T.chordName(rootPc, it.quality, flat()), voicing: T.voicing(rootPc, it.quality) };
      });
      seqTitle.textContent = p.name + ' — en ' + keyLabel();
      seqInfo.textContent = [p.description, p.styles ? 'Styles : ' + p.styles : ''].filter(Boolean).join(' · ');
      seqEl.innerHTML = '';
      seq.forEach((c, i) => {
        const card = chordCard(c);
        card.dataset.i = i;
        if (c.beats !== 4) card.querySelector('.roman').textContent += ' (' + c.beats + ' t.)';
        seqEl.append(card);
      });
      if (!seq.length) seqEl.append(h('p', { class: 'muted' }, 'Progression vide.'));
    }

    function refresh() {
      buildKeyBar();
      renderField();
      buildSeq();
      if (playing) { stop(); start(); }
    }

    /* ---------- Lecture ---------- */
    function highlight(i) {
      seqEl.querySelectorAll('.chord-card').forEach((c) => c.classList.toggle('current', Number(c.dataset.i) === i));
    }

    function start() {
      if (!seq.length) return;
      A.ensure();
      playing = true;
      playBtn.textContent = '■ Stop';
      step = 0;
      nextTime = A.now() + 0.12;
      timerId = setInterval(tick, 25);
      tick();
    }

    function stop() {
      playing = false;
      clearInterval(timerId);
      uiTimeouts.splice(0).forEach(clearTimeout);
      A.stopAll();
      playBtn.textContent = '▶ Lecture';
      highlight(-1);
    }

    function tick() {
      const now = A.now();
      while (nextTime < now + 0.15) {
        schedule(step, nextTime);
        nextTime += 30 / cfg.tempo; // une croche
        step++;
      }
    }

    function schedule(st, time) {
      const totalEighths = seq.reduce((a, c) => a + c.beats * 2, 0);
      let pos = st % totalEighths;
      let idx = 0;
      while (pos >= seq[idx].beats * 2) { pos -= seq[idx].beats * 2; idx++; }
      const c = seq[idx];
      const beatDur = 60 / cfg.tempo;
      const midis = c.voicing.midis;
      // Clic sur chaque temps, accent toutes les 4 temps
      if (cfg.click && st % 2 === 0) A.clickAt(time, (st / 2) % 4 === 0);
      if (pos === 0) {
        const delay = Math.max(0, (time - A.now()) * 1000);
        uiTimeouts.push(setTimeout(() => playing && highlight(idx), delay));
      }
      if (cfg.pattern === 'block') {
        if (pos === 0) A.chordAt(midis, time, { strum: 0.03, dur: c.beats * beatDur });
      } else if (cfg.pattern === 'strum') {
        const s = STRUM_PATTERN[pos % 8];
        if (s === 'D') A.chordAt(midis, time, { strum: 0.018, vel: pos % 8 === 0 ? 0.95 : 0.75, dur: beatDur * 1.2 });
        else if (s === 'U') A.chordAt(midis.slice(-4), time, { strum: 0.014, up: true, vel: 0.55, dur: beatDur * 0.9 });
      } else {
        const n = midis.length;
        const pat = [0, n - 3, n - 2, n - 1, n - 2, n - 3, Math.min(1, n - 1), n - 2];
        const k = Math.max(0, Math.min(n - 1, pat[pos % 8]));
        A.noteAt(midis.slice().sort((a, b) => a - b)[k], time, pos % 8 === 0 ? 0.95 : 0.7, beatDur * 2);
      }
    }

    buildKeyBar();
    renderField();
    renderLibrary();
    buildSeq();
    return {
      destroy() {
        stop();
      }
    };
  }

  GA.Modules = GA.Modules || {};
  GA.Modules.progressions = { mount, DEFAULTS };
})();
