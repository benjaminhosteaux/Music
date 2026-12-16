/* Sauvegarde locale (localStorage) + export / import */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const KEY = 'guitare-app-v1';

  const defaults = () => ({
    version: 1,
    settings: { notation: 'fr', theme: 'auto', timbre: 'acier', volume: 0.8, leftHanded: false },
    lessons: {},
    stats: {},
    practice: {}
  });

  function isObj(o) {
    return o && typeof o === 'object' && !Array.isArray(o);
  }

  function normalize(obj) {
    const d = defaults();
    if (!isObj(obj)) return d;
    return {
      version: 1,
      settings: Object.assign(d.settings, isObj(obj.settings) ? obj.settings : {}),
      lessons: isObj(obj.lessons) ? obj.lessons : {},
      stats: isObj(obj.stats) ? obj.stats : {},
      practice: isObj(obj.practice) ? obj.practice : {}
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? normalize(JSON.parse(raw)) : defaults();
    } catch (e) {
      return defaults();
    }
  }

  let state = load();
  const listeners = [];

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* stockage plein ou désactivé : on continue sans sauvegarder */
    }
  }

  function dayKey(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  const Store = {
    get: () => state,
    settings: () => state.settings,
    onChange(fn) {
      listeners.push(fn);
    },
    setSetting(k, v) {
      state.settings[k] = v;
      save();
      listeners.forEach((fn) => fn(k, v));
    },
    /** Enregistre une réponse : module = 'tab' | 'oreille' | 'manche', key = détail */
    record(module, key, ok) {
      const m = (state.stats[module] = state.stats[module] || {});
      ['_all', key].forEach((k) => {
        if (!k) return;
        const s = (m[k] = m[k] || { ok: 0, total: 0 });
        s.total++;
        if (ok) s.ok++;
      });
      const t = dayKey(new Date());
      state.practice[t] = (state.practice[t] || 0) + 1;
      save();
    },
    completeLesson(id) {
      state.lessons[id] = { done: true, date: dayKey(new Date()) };
      const t = dayKey(new Date());
      state.practice[t] = (state.practice[t] || 0) + 1;
      save();
    },
    isLessonDone(id) {
      return !!(state.lessons[id] && state.lessons[id].done);
    },
    todayCount() {
      return state.practice[dayKey(new Date())] || 0;
    },
    /** Nombre de jours de pratique consécutifs (aujourd'hui ou jusqu'à hier) */
    streak() {
      const d = new Date();
      if (!state.practice[dayKey(d)]) d.setDate(d.getDate() - 1);
      let n = 0;
      while (state.practice[dayKey(d)]) {
        n++;
        d.setDate(d.getDate() - 1);
      }
      return n;
    },
    daysPracticed() {
      return Object.keys(state.practice).length;
    },
    exportText() {
      return JSON.stringify({ app: 'guitare-app', exportedAt: new Date().toISOString(), data: state }, null, 2);
    },
    /** Remplace la progression par celle importée. Renvoie true si le contenu est valide. */
    importText(text) {
      let obj;
      try {
        obj = JSON.parse(text);
      } catch (e) {
        return false;
      }
      const data = isObj(obj) && isObj(obj.data) ? obj.data : obj;
      if (!isObj(data) || !(isObj(data.settings) || isObj(data.stats) || isObj(data.lessons))) return false;
      state = normalize(data);
      save();
      Object.keys(state.settings).forEach((k) => listeners.forEach((fn) => fn(k, state.settings[k])));
      return true;
    },
    reset() {
      const keep = state.settings;
      state = defaults();
      state.settings = keep;
      save();
    }
  };

  GA.Store = Store;
})();
