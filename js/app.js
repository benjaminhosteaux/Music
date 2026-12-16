/* Application : chargement, navigation, accueil, réglages */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;
  const Store = GA.Store;

  const NAV = [
    { route: '', label: 'Accueil', icon: '🏠' },
    { route: 'parcours', label: 'Parcours', icon: '🧭' },
    { route: 'tab', label: 'Tablature', icon: '🔢' },
    { route: 'oreille', label: 'Oreille', icon: '👂' },
    { route: 'progressions', label: 'Progressions', icon: '🎼' },
    { route: 'manche', label: 'Manche', icon: '🎸' },
    { route: 'reglages', label: 'Réglages', icon: '⚙️' }
  ];

  /* ---------- Réglages appliqués ---------- */
  function applySettings() {
    const s = Store.settings();
    GA.Theory.notation = s.notation === 'en' ? 'en' : 'fr';
    GA.Audio.setTimbre(s.timbre);
    GA.Audio.setVolume(s.volume);
    const dark = s.theme === 'dark' || (s.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#14161a' : '#b45309');
  }
  if (window.matchMedia) {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applySettings);
  }

  /* ---------- Pages ---------- */
  function page(title, intro, moduleName) {
    return (root) => {
      root.append(h('h2', null, title), h('p', { class: 'muted' }, intro));
      return GA.Modules[moduleName].mount(root, {});
    };
  }

  function statLine(name, s) {
    const all = s && s._all;
    if (!all || !all.total) return h('li', null, name + ' : pas encore pratiqué');
    return h('li', null, name + ' : ', h('b', null, Math.round((all.ok * 100) / all.total) + ' %'), ' de réussite sur ' + all.total + ' réponses');
  }

  function weakSpots() {
    const st = Store.get().stats.oreille || {};
    const T = GA.Theory;
    const rows = Object.entries(st)
      .filter(([k, v]) => k !== '_all' && v.total >= 5)
      .map(([k, v]) => ({ k, rate: v.ok / v.total, v }))
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 3);
    return rows.map((r) => {
      const [type, val] = r.k.split(':');
      let label = val;
      if (type === 'int') label = 'Intervalle ' + (T.INTERVALS[Number(val)] || {}).name;
      else if (type === 'acc') label = 'Accord ' + ((T.CHORDS[val] || {}).name || val).toLowerCase();
      else if (type === 'deg') label = 'Degré ' + val;
      return label + ' : ' + Math.round(r.rate * 100) + ' %';
    });
  }

  function home(root) {
    const stats = Store.get().stats;
    const all = (GA.data && GA.data.lessons) || [];
    const done = all.filter((l) => Store.isLessonDone(l.id)).length;
    const next = GA.Modules.lessons.nextLesson();
    const streak = Store.streak();
    root.append(
      h('h2', null, 'Bonjour 🎸'),
      h('div', { class: 'stats-grid' },
        h('div', { class: 'stat' }, h('b', null, String(streak)), h('span', null, 'jour' + (streak > 1 ? 's' : '') + ' de suite')),
        h('div', { class: 'stat' }, h('b', null, String(Store.todayCount())), h('span', null, 'exercices aujourd’hui')),
        h('div', { class: 'stat' }, h('b', null, done + '/' + all.length), h('span', null, 'leçons terminées')),
        h('div', { class: 'stat' }, h('b', null, String(Store.daysPracticed())), h('span', null, 'jours de pratique'))
      ),
      next ? h('a', { class: 'card continue', href: '#/parcours/' + encodeURIComponent(next.id) },
        h('span', { class: 'muted small' }, 'Continuer le parcours'), h('b', null, next.title), h('span', { class: 'muted small' }, next.summary || ''))
        : all.length ? h('div', { class: 'card' }, '✔ Parcours terminé. Continue avec la boîte à outils !') : '',
      h('h3', null, 'Boîte à outils'),
      h('div', { class: 'tiles' }, NAV.slice(2, 6).map((n) => h('a', { class: 'tile', href: '#/' + n.route }, h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, n.icon), n.label))),
      h('h3', null, 'Tes résultats'),
      h('ul', { class: 'stat-list' }, statLine('Tablature', stats.tab), statLine('Oreille', stats.oreille), statLine('Manche', stats.manche))
    );
    const weak = weakSpots();
    if (weak.length) root.append(h('p', { class: 'muted' }, 'Points à travailler (oreille) : ' + weak.join(' · ')));
    return {};
  }

  function settings(root) {
    const s = Store.settings();
    const UI = GA.UI;
    const msg = h('div', { class: 'feedback', 'aria-live': 'polite' });
    const say = (type, text) => { msg.className = 'feedback ' + type; msg.textContent = text; };

    const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s.volume), 'aria-label': 'Volume' });
    vol.addEventListener('change', () => { Store.setSetting('volume', Number(vol.value)); GA.Audio.play(57); });
    const lefty = h('input', { type: 'checkbox' });
    lefty.checked = !!s.leftHanded;
    lefty.addEventListener('change', () => Store.setSetting('leftHanded', lefty.checked));
    const test = h('button', { type: 'button', class: 'btn' }, '🔊 Tester le son');
    test.addEventListener('click', () => GA.Audio.chord(GA.Theory.voicing(7, 'maj').midis, 0, { strum: 0.04 }));

    // Sauvegarde
    const exportBtn = h('button', { type: 'button', class: 'btn primary' }, '⬇ Exporter ma progression (fichier)');
    exportBtn.addEventListener('click', () => {
      const blob = new Blob([Store.exportText()], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: 'guitare-progression.json' });
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      say('ok', 'Fichier téléchargé. Ouvre-le sur ton autre appareil avec « Importer ».');
    });
    const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr-only', id: 'import-file' });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      if (!confirm('Remplacer la progression de cet appareil par celle du fichier ?')) { file.value = ''; return; }
      f.text().then((txt) => {
        if (Store.importText(txt)) { applySettings(); say('ok', 'Progression importée.'); }
        else say('bad', 'Fichier invalide : ce n’est pas un export de cette application.');
        file.value = '';
      });
    });
    const importLabel = h('label', { for: 'import-file', class: 'btn' }, '⬆ Importer un fichier');
    const area = h('textarea', { rows: '4', placeholder: 'Colle ici le code copié sur ton autre appareil', 'aria-label': 'Code de progression' });
    const copyBtn = h('button', { type: 'button', class: 'btn' }, '📋 Copier le code');
    copyBtn.addEventListener('click', () => {
      const txt = Store.exportText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => say('ok', 'Code copié. Colle-le sur ton autre appareil.'), () => { area.value = txt; area.select(); say('', 'Copie le texte sélectionné.'); });
      } else { area.value = txt; area.select(); say('', 'Copie le texte sélectionné.'); }
    });
    const pasteBtn = h('button', { type: 'button', class: 'btn' }, 'Importer le code collé');
    pasteBtn.addEventListener('click', () => {
      if (!area.value.trim()) return say('bad', 'Colle d’abord un code.');
      if (!confirm('Remplacer la progression de cet appareil ?')) return;
      if (Store.importText(area.value)) { applySettings(); say('ok', 'Progression importée.'); area.value = ''; }
      else say('bad', 'Code invalide.');
    });
    const resetBtn = h('button', { type: 'button', class: 'btn danger' }, 'Effacer ma progression');
    resetBtn.addEventListener('click', () => {
      if (confirm('Effacer toute la progression (leçons, scores, jours de pratique) ? Pense à exporter avant.')) {
        Store.reset();
        say('ok', 'Progression effacée.');
      }
    });

    root.append(
      h('h2', null, 'Réglages'),
      h('div', { class: 'card form' },
        h('div', { class: 'field' }, h('span', null, 'Nom des notes'),
          UI.seg('notation', [{ value: 'fr', label: 'Do Ré Mi' }, { value: 'en', label: 'C D E' }], s.notation, (v) => Store.setSetting('notation', v))),
        h('div', { class: 'field' }, h('span', null, 'Thème'),
          UI.seg('theme', [{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Clair' }, { value: 'dark', label: 'Sombre' }], s.theme, (v) => Store.setSetting('theme', v))),
        UI.select(Object.entries(GA.Audio.TIMBRES).map(([k, t]) => ({ value: k, label: t.label })), s.timbre, (v) => { Store.setSetting('timbre', v); test.click(); }, 'Son'),
        h('label', { class: 'field' }, h('span', null, 'Volume'), vol),
        h('div', { class: 'row' }, test),
        h('label', { class: 'chip' }, lefty, h('span', null, 'Mode gaucher (manche et diagrammes inversés)'))
      ),
      h('h3', null, 'Sauvegarde et transfert PC ⇄ téléphone'),
      h('div', { class: 'card form' },
        h('p', { class: 'muted' }, 'Ta progression est enregistrée dans ce navigateur. Pour la passer sur un autre appareil : exporte le fichier (ou copie le code), puis importe-le de l’autre côté. L’import remplace la progression de l’appareil.'),
        h('div', { class: 'row' }, exportBtn, importLabel, file),
        h('div', { class: 'row' }, copyBtn),
        area,
        h('div', { class: 'row' }, pasteBtn),
        msg,
        h('div', { class: 'row' }, resetBtn)
      ),
      h('p', { class: 'muted small' }, 'Astuce iPhone : si tu n’entends rien, vérifie que le bouton silencieux n’est pas activé.')
    );
    return {};
  }

  const ROUTES = {
    '': home,
    parcours: (root, arg) => GA.Modules.lessons.mount(root, { id: arg }),
    tab: page('Lecture de tablature', 'Associe les cases de la tablature aux notes, et inversement.', 'tab'),
    oreille: page('Entraînement de l’oreille', 'Écoute, puis choisis la bonne réponse. Les résultats sont enregistrés pour repérer tes points faibles.', 'ear'),
    progressions: page('Progressions d’accords', 'Choisis une tonalité et une progression, puis joue par-dessus la lecture.', 'progressions'),
    manche: page('Le manche', 'Explore les notes, gammes et arpèges, ou teste-toi avec le quiz.', 'manche'),
    reglages: settings
  };

  /* ---------- Navigation ---------- */
  let current = null;
  const main = () => document.getElementById('main');

  function route() {
    const raw = decodeURIComponent((location.hash || '').replace(/^#\/?/, ''));
    const [name, ...rest] = raw.split('/');
    const view = ROUTES[name] ? name : '';
    if (current && current.destroy) current.destroy();
    GA.Audio.stopAll();
    const m = main();
    m.innerHTML = '';
    current = ROUTES[view](m, rest.join('/') || null) || {};
    document.querySelectorAll('.nav a').forEach((a) => {
      const active = a.dataset.route === view;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const n = NAV.find((x) => x.route === view);
    document.title = (n && view ? n.label + ' · ' : '') + 'Guitare & Musique';
    m.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function buildNav() {
    const nav = document.querySelector('.nav');
    NAV.forEach((n) => nav.append(h('a', { href: '#/' + n.route, 'data-route': n.route }, h('span', { 'aria-hidden': 'true' }, n.icon), h('span', null, n.label))));
  }

  async function loadData() {
    GA.data = { lessons: [], progressions: [] };
    const get = (url) => fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });
    try {
      const [lessons, progressions] = await Promise.all([get('data/lessons.json'), get('data/progressions.json')]);
      GA.data.lessons = Array.isArray(lessons) ? lessons : [];
      GA.data.progressions = Array.isArray(progressions) ? progressions : [];
    } catch (e) {
      const b = document.getElementById('banner');
      b.hidden = false;
      b.textContent = 'Impossible de charger les leçons et progressions (data/*.json). Ouvre le site via GitHub Pages ou un petit serveur local (voir README), pas en double-cliquant sur index.html.';
    }
  }

  async function init() {
    applySettings();
    Store.onChange((k) => {
      applySettings();
      if (k === 'notation' || k === 'leftHanded') route();
    });
    buildNav();
    await loadData();
    window.addEventListener('hashchange', route);
    route();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
