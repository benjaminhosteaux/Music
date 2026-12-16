/* Parcours guidé : liste des leçons + lecteur de leçon */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const { h } = GA.UI;

  const EXERCISES = {
    tab: (el, ex, onAnswer) => GA.Modules.tab.mount(el, { config: ex.config, locked: true, onAnswer }),
    ear: (el, ex, onAnswer) => GA.Modules.ear.mount(el, { config: ex.config, locked: true, onAnswer }),
    manche: (el, ex, onAnswer) => GA.Modules.manche.mount(el, { view: ex.view || 'quiz', config: ex.config, locked: true, onAnswer }),
    progression: (el, ex) => GA.Modules.progressions.mount(el, { config: ex.config, compact: true })
  };

  function lessons() {
    return (GA.data && GA.data.lessons) || [];
  }

  function nextLesson() {
    return lessons().find((l) => !GA.Store.isLessonDone(l.id)) || null;
  }

  function list(root) {
    const all = lessons();
    const done = all.filter((l) => GA.Store.isLessonDone(l.id)).length;
    root.append(
      h('h2', null, 'Parcours guidé'),
      h('p', { class: 'muted' }, 'Des leçons courtes : un peu de théorie, puis un exercice. Tu peux les faire dans l’ordre ou piocher librement.'),
      h('div', { class: 'progress' }, h('div', { class: 'progress-fill', style: 'width:' + (all.length ? Math.round((done * 100) / all.length) : 0) + '%' })),
      h('p', { class: 'small muted' }, done + ' / ' + all.length + ' leçons terminées')
    );
    if (!all.length) {
      root.append(h('div', { class: 'card' }, 'Aucune leçon chargée. Vérifie le fichier data/lessons.json.'));
      return {};
    }
    const next = nextLesson();
    const ul = h('ol', { class: 'lesson-list' });
    all.forEach((l) => {
      const isDone = GA.Store.isLessonDone(l.id);
      ul.append(h('li', { class: isDone ? 'done' : next && next.id === l.id ? 'next' : '' },
        h('a', { href: '#/parcours/' + encodeURIComponent(l.id) },
          h('span', { class: 'lesson-status', 'aria-hidden': 'true' }, isDone ? '✔' : next && next.id === l.id ? '▶' : '○'),
          h('span', null, h('b', null, l.title), h('br'), h('span', { class: 'muted small' }, l.summary || '')),
          isDone ? h('span', { class: 'sr-only' }, ' (terminée)') : null)));
    });
    root.append(ul);
    return {};
  }

  function lesson(root, id) {
    const all = lessons();
    const idx = all.findIndex((l) => l.id === id);
    const l = all[idx];
    if (!l) {
      root.append(h('p', null, 'Leçon introuvable. '), h('a', { href: '#/parcours' }, '← Retour au parcours'));
      return {};
    }
    const ex = l.exercise || {};
    const goal = Number(ex.goal) || 0;
    let count = 0;
    let child = null;
    const wasDone = GA.Store.isLessonDone(l.id);

    const goalText = h('span');
    const goalFill = h('div', { class: 'progress-fill' });
    const doneBox = h('div', { class: 'feedback', 'aria-live': 'polite' });
    const nextL = all[idx + 1];
    const navNext = nextL ? h('a', { class: 'btn primary', href: '#/parcours/' + encodeURIComponent(nextL.id) }, 'Leçon suivante →') : h('a', { class: 'btn primary', href: '#/parcours' }, 'Retour au parcours');

    function finish() {
      GA.Store.completeLesson(l.id);
      doneBox.className = 'feedback ok';
      doneBox.innerHTML = '';
      doneBox.append('✔ Leçon terminée ! ', navNext);
    }

    function onAnswer(ok) {
      if (!ok || !goal) return;
      count = Math.min(goal, count + 1);
      goalText.textContent = count + ' / ' + goal + ' bonnes réponses';
      goalFill.style.width = Math.round((count * 100) / goal) + '%';
      if (count === goal) finish();
    }

    root.append(
      h('p', null, h('a', { href: '#/parcours' }, '← Parcours')),
      h('h2', null, l.title),
      h('div', { class: 'card lesson-content', html: (l.content || []).join('') })
    );

    const exBox = h('div');
    if (goal) {
      goalText.textContent = '0 / ' + goal + ' bonnes réponses';
      root.append(h('h3', null, 'Exercice'), h('p', { class: 'muted' }, ex.instructions || ''),
        h('div', { class: 'goal' }, h('div', { class: 'progress' }, goalFill), goalText), doneBox, exBox);
    } else {
      const btn = h('button', { type: 'button', class: 'btn primary' }, 'J’ai terminé cette leçon');
      btn.addEventListener('click', finish);
      root.append(h('h3', null, 'Pratique'), h('p', { class: 'muted' }, ex.instructions || ''), exBox, h('div', { class: 'row' }, btn), doneBox);
    }
    if (wasDone) {
      doneBox.className = 'feedback ok';
      doneBox.textContent = 'Tu as déjà terminé cette leçon. Tu peux la refaire autant que tu veux.';
    }
    const make = EXERCISES[ex.type];
    if (make) child = make(exBox, ex, onAnswer);
    else if (ex.type) exBox.append(h('p', { class: 'feedback bad' }, 'Type d’exercice inconnu : ' + ex.type));

    return { destroy() { if (child && child.destroy) child.destroy(); } };
  }

  function mount(root, opts = {}) {
    return opts.id ? lesson(root, opts.id) : list(root);
  }

  GA.Modules = GA.Modules || {};
  GA.Modules.lessons = { mount, nextLesson };
})();
