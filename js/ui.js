/* Petits outils d'interface réutilisables */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});
  const T = () => GA.Theory;

  /** Création d'élément : h('div', {class:'x', onClick: fn}, enfants...) */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    let value;
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'value') value = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) {
          el.setAttribute(k, '');
          if (k in el) el[k] = true;
        } else el.setAttribute(k, v);
      }
    }
    kids.flat(Infinity).forEach((c) => {
      if (c == null || c === false) return;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    if (value !== undefined) el.value = value;
    return el;
  }

  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /** Groupe de boutons radio segmentés */
  function seg(name, options, value, onChange) {
    const wrap = h('div', { class: 'seg', role: 'radiogroup' });
    options.forEach((o) => {
      const id = 'seg-' + name + '-' + o.value + '-' + Math.random().toString(36).slice(2, 7);
      const input = h('input', { type: 'radio', name: name, id, value: String(o.value) });
      input.checked = String(o.value) === String(value);
      input.addEventListener('change', () => input.checked && onChange(o.value));
      wrap.append(input, h('label', { for: id }, o.label));
    });
    return wrap;
  }
  let segUid = 0;
  const _seg = seg;
  function segUnique(name, options, value, onChange) {
    segUid++;
    return _seg(name + '-' + segUid, options, value, onChange);
  }

  /** Cases à cocher en forme de pastilles */
  function chips(options, selected, onChange) {
    const set = new Set(selected.map(String));
    const wrap = h('div', { class: 'chips' });
    options.forEach((o) => {
      const input = h('input', { type: 'checkbox', value: String(o.value) });
      input.checked = set.has(String(o.value));
      input.addEventListener('change', () => {
        if (input.checked) set.add(String(o.value));
        else set.delete(String(o.value));
        onChange(options.filter((x) => set.has(String(x.value))).map((x) => x.value));
      });
      wrap.append(h('label', { class: 'chip' }, input, h('span', null, o.label)));
    });
    return wrap;
  }

  function select(options, value, onChange, label) {
    const sel = h('select', { 'aria-label': label || null });
    options.forEach((o) => sel.append(h('option', { value: String(o.value) }, o.label)));
    sel.value = String(value);
    sel.addEventListener('change', () => {
      const o = options.find((x) => String(x.value) === sel.value);
      onChange(o ? o.value : sel.value);
    });
    return label ? h('label', { class: 'field' }, h('span', null, label), sel) : sel;
  }

  /** Grille des 12 notes. onPick(pc) */
  function noteButtons(onPick, opts = {}) {
    const grid = h('div', { class: 'note-grid' });
    const btns = [];
    for (let pc = 0; pc < 12; pc++) {
      if (opts.naturalsOnly && !T().isNatural(pc)) continue;
      const b = h('button', { type: 'button', class: 'btn note-btn' + (T().isNatural(pc) ? '' : ' alt') }, T().noteNameBoth(pc));
      b.addEventListener('click', () => onPick(pc, b));
      b.dataset.pc = pc;
      btns.push(b);
      grid.append(b);
    }
    return {
      el: grid,
      mark(pc, cls) {
        const b = btns.find((x) => Number(x.dataset.pc) === T().mod(pc));
        if (b) b.classList.add(cls);
      },
      reset() {
        btns.forEach((b) => {
          b.classList.remove('ok', 'bad');
          b.disabled = false;
        });
      },
      disable() {
        btns.forEach((b) => (b.disabled = true));
      }
    };
  }

  /** Score : bonnes réponses / total + série */
  function scoreBar() {
    const el = h('div', { class: 'score', 'aria-live': 'polite' });
    let ok = 0, total = 0, streak = 0, best = 0;
    function render() {
      const pct = total ? Math.round((ok * 100) / total) : 0;
      el.innerHTML = '';
      el.append(
        h('span', null, h('b', null, ok + ' / ' + total), ' bonnes réponses'),
        h('span', null, h('b', null, pct + ' %'), ' de réussite'),
        h('span', null, 'Série : ', h('b', null, String(streak)), best > 1 ? ' (record ' + best + ')' : '')
      );
    }
    render();
    return {
      el,
      add(good) {
        total++;
        if (good) {
          ok++;
          streak++;
          best = Math.max(best, streak);
        } else streak = 0;
        render();
      }
    };
  }

  function feedback() {
    const el = h('div', { class: 'feedback', 'aria-live': 'polite' });
    return {
      el,
      set(type, html) {
        el.className = 'feedback ' + (type || '');
        el.innerHTML = html || '';
      }
    };
  }

  /** Diagramme d'accord SVG (chaîne) */
  function chordDiagram(v, opts = {}) {
    const left = GA.Store.settings().leftHanded;
    const W = 84, H = 104, x0 = 16, y0 = 24, dx = 11, dy = 15, frets = 5;
    const X = (s) => (left ? x0 + (5 - s) * dx : x0 + s * dx);
    let s = '<svg class="chord-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (opts.label || 'diagramme') + '">';
    // cases
    for (let f = 0; f <= frets; f++) {
      const y = y0 + f * dy;
      const nut = f === 0 && v.base === 1;
      s += '<line x1="' + x0 + '" y1="' + y + '" x2="' + (x0 + 5 * dx) + '" y2="' + y + '" class="' + (nut ? 'cd-nut' : 'cd-fret') + '"/>';
    }
    for (let i = 0; i < 6; i++) {
      s += '<line x1="' + X(i) + '" y1="' + y0 + '" x2="' + X(i) + '" y2="' + (y0 + frets * dy) + '" class="cd-string"/>';
    }
    if (v.base > 1) s += '<text x="' + (left ? x0 + 5 * dx + 4 : 1) + '" y="' + (y0 + dy * 0.7) + '" class="cd-base">' + v.base + '</text>';
    if (v.barre) {
      const xa = X(v.barre.from), xb = X(v.barre.to);
      const y = y0 + (v.barre.fret - v.base + 0.5) * dy;
      s += '<rect x="' + (Math.min(xa, xb) - 5) + '" y="' + (y - 5) + '" width="' + (Math.abs(xb - xa) + 10) + '" height="10" rx="5" class="cd-dot"/>';
    }
    v.frets.forEach((f, i) => {
      const x = X(i);
      if (f < 0) s += '<text x="' + x + '" y="' + (y0 - 6) + '" class="cd-mark">×</text>';
      else if (f === 0) s += '<circle cx="' + x + '" cy="' + (y0 - 9) + '" r="3.2" class="cd-open"/>';
      else if (!(v.barre && f === v.barre.fret)) {
        s += '<circle cx="' + x + '" cy="' + (y0 + (f - v.base + 0.5) * dy) + '" r="4.6" class="cd-dot"/>';
      }
    });
    s += '</svg>';
    return s;
  }

  /** Tablature SVG. notes = [{s, f, cls}] ; options : highlightString */
  function tabSVG(notes, opts = {}) {
    const sp = 18, top = 14, left = 34, step = 46;
    const W = Math.max(190, left + 24 + notes.length * step);
    const H = top * 2 + sp * 5;
    const y = (s) => top + (5 - s) * sp;
    let out = '<svg class="tab-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tablature">';
    for (let s = 0; s < 6; s++) {
      const hl = opts.highlightString === s;
      out += '<text x="6" y="' + (y(s) + 4) + '" class="tab-name' + (hl ? ' hl' : '') + '">' + T().tabStringName(s) + '</text>';
      out += '<line x1="' + left + '" y1="' + y(s) + '" x2="' + (W - 6) + '" y2="' + y(s) + '" class="tab-line' + (hl ? ' hl' : '') + '"/>';
    }
    out += '<line x1="' + left + '" y1="' + y(5) + '" x2="' + left + '" y2="' + y(0) + '" class="tab-line"/>';
    notes.forEach((n, i) => {
      const x = left + 30 + i * step;
      const label = n.f === '?' ? '?' : String(n.f);
      const w = label.length > 1 ? 20 : 13;
      out += '<rect x="' + (x - w / 2) + '" y="' + (y(n.s) - 9) + '" width="' + w + '" height="18" rx="4" class="tab-box ' + (n.cls || '') + '"/>';
      out += '<text x="' + x + '" y="' + (y(n.s) + 5) + '" class="tab-num ' + (n.cls || '') + '">' + label + '</text>';
    });
    out += '</svg>';
    return out;
  }

  GA.h = h;
  GA.UI = { h, rand, pick, shuffle, seg: segUnique, chips, select, noteButtons, scoreBar, feedback, chordDiagram, tabSVG };
})();
