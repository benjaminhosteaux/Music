/* Manche de guitare interactif (SVG) */
(function () {
  'use strict';
  const GA = (window.GA = window.GA || {});

  /**
   * GA.Fretboard(container, { frets: 12, onClick(s, f, midi), playOnClick: true })
   * Cordes : index 0 = 6e corde (Mi grave), affichée en bas comme sur une tablature.
   */
  function Fretboard(container, opts = {}) {
    const T = GA.Theory;
    const F = opts.frets || 12;
    const left = !!GA.Store.settings().leftHanded;
    const sp = 26, top = 18, nutX = 46, openX = 22;
    const L = 58 * F;
    const total = 1 - Math.pow(2, -F / 12);
    const fretX = [nutX];
    for (let f = 1; f <= F; f++) {
      const real = ((Math.pow(2, -(f - 1) / 12) - Math.pow(2, -f / 12)) / total) * L;
      fretX.push(fretX[f - 1] + (real + L / F) / 2);
    }
    const W = fretX[F] + 14;
    const H = top * 2 + sp * 5 + 18;
    const X = (x) => (left ? W - x : x);
    const Y = (s) => top + (5 - s) * sp;
    const cx = (f) => (f === 0 ? openX : (fretX[f - 1] + fretX[f]) / 2);

    let markers = [];
    let s = '<svg class="fb-svg" viewBox="0 0 ' + W + ' ' + H + '" style="min-width:' + Math.round(W * 0.92) + 'px">';
    s += '<rect x="' + Math.min(X(nutX), X(fretX[F])) + '" y="' + (top - 8) + '" width="' + (fretX[F] - nutX) + '" height="' + (sp * 5 + 16) + '" class="fb-wood"/>';
    [3, 5, 7, 9, 15, 17, 19, 21].forEach((f) => {
      if (f <= F) s += '<circle cx="' + X(cx(f)) + '" cy="' + (top + sp * 2.5) + '" r="5" class="fb-inlay"/>';
    });
    [12, 24].forEach((f) => {
      if (f <= F) {
        s += '<circle cx="' + X(cx(f)) + '" cy="' + (top + sp * 1.5) + '" r="5" class="fb-inlay"/>';
        s += '<circle cx="' + X(cx(f)) + '" cy="' + (top + sp * 3.5) + '" r="5" class="fb-inlay"/>';
      }
    });
    for (let f = 0; f <= F; f++) {
      s += '<line x1="' + X(fretX[f]) + '" y1="' + (top - 8) + '" x2="' + X(fretX[f]) + '" y2="' + (top + sp * 5 + 8) + '" class="' + (f === 0 ? 'fb-nut' : 'fb-fret') + '"/>';
      if (f > 0) s += '<text x="' + X(cx(f)) + '" y="' + (H - 4) + '" class="fb-num">' + f + '</text>';
    }
    s += '<text x="' + X(openX) + '" y="' + (H - 4) + '" class="fb-num">0</text>';
    for (let st = 0; st < 6; st++) {
      s += '<line x1="' + X(openX - 10) + '" y1="' + Y(st) + '" x2="' + X(fretX[F]) + '" y2="' + Y(st) + '" class="fb-string" style="stroke-width:' + (0.8 + (5 - st) * 0.35) + '"/>';
    }
    // zones cliquables
    for (let st = 0; st < 6; st++) {
      for (let f = 0; f <= F; f++) {
        const xa = f === 0 ? 0 : fretX[f - 1];
        const xb = f === 0 ? nutX : fretX[f];
        const x = Math.min(X(xa), X(xb));
        s += '<rect class="fb-hit" data-s="' + st + '" data-f="' + f + '" x="' + x + '" y="' + (Y(st) - sp / 2) + '" width="' + Math.abs(xb - xa) + '" height="' + sp + '"/>';
      }
    }
    s += '<g class="fb-markers"></g></svg>';

    const wrap = GA.h('div', { class: 'fb-wrap' });
    wrap.innerHTML = s;
    container.append(wrap);
    const svg = wrap.querySelector('svg');
    const layer = svg.querySelector('.fb-markers');

    svg.addEventListener('click', (e) => {
      const r = e.target.closest('.fb-hit');
      if (!r) return;
      const st = Number(r.dataset.s), f = Number(r.dataset.f);
      const midi = T.midiAt(st, f);
      if (opts.playOnClick !== false) GA.Audio.play(midi);
      if (opts.onClick) opts.onClick(st, f, midi);
    });

    function render() {
      let m = '';
      markers.forEach((k) => {
        const x = X(cx(k.f)), y = Y(k.s);
        const label = k.label == null ? '' : String(k.label);
        const fs = label.length > 3 ? 8 : label.length > 2 ? 9 : 10.5;
        m += '<g class="fb-m ' + (k.cls || 'tone') + '"><circle cx="' + x + '" cy="' + y + '" r="11.5"/>';
        if (label) m += '<text x="' + x + '" y="' + (y + 3.6) + '" style="font-size:' + fs + 'px">' + label + '</text>';
        m += '</g>';
      });
      layer.innerHTML = m;
    }

    return {
      el: wrap,
      setMarkers(list) {
        markers = list.slice();
        render();
      },
      addMarker(k) {
        markers = markers.filter((x) => !(x.s === k.s && x.f === k.f)).concat([k]);
        render();
      },
      removeMarker(st, f) {
        markers = markers.filter((x) => !(x.s === st && x.f === f));
        render();
      },
      clear() {
        markers = [];
        render();
      },
      /** Marqueur temporaire */
      flash(k, ms = 700) {
        const before = markers.slice();
        this.addMarker(k);
        setTimeout(() => {
          if (!wrap.isConnected) return;
          markers = before.concat(markers.filter((x) => x !== k && !before.includes(x) && !(x.s === k.s && x.f === k.f)));
          render();
        }, ms);
      }
    };
  }

  GA.Fretboard = Fretboard;
})();
