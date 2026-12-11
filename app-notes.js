/* Sous-app « Lecture de notes » : les notes défilent, on les trouve sur le clavier. */
'use strict';
{
const DEF = { clef: 'treble', range: 'staff', acc: false, speed: 1, zen: false, prog: true, labels: true };
const SPEEDS = [9, 6.5, 4.8, 3.6, 2.7];           // secondes pour traverser la portée
const SPEED_NAMES = ['Très lent', 'Lent', 'Moyen', 'Rapide', 'Très rapide'];
const GAP = 5.5;                                   // espacement entre notes (interlignes)

M.register({
  id: 'notes',
  title: 'Lecture de notes',
  desc: 'Les notes défilent sur la portée : trouve-les sur le clavier avant qu’elles n’arrivent.',
  color: 'linear-gradient(150deg,#ef6a3f,#c0331a)',
  icon: '<svg viewBox="0 0 84 84" fill="none" stroke="#fff" stroke-width="2"><path d="M4 18h76M4 26h76M4 34h76M4 42h76M4 50h76" opacity=".55"/><ellipse cx="34" cy="38" rx="6.5" ry="4.8" fill="#fff" transform="rotate(-20 34 38)"/><path d="M40 36V8" stroke-width="2.6"/><rect x="6" y="60" width="72" height="20" rx="3" fill="#fff" stroke="none"/><path d="M18 60v20M30 60v20M42 60v20M54 60v20M66 60v20" stroke="#c0331a" stroke-width="1.4"/><path d="M15 60h6v12h-6zM27 60h6v12h-6zM51 60h6v12h-6zM63 60h6v12h-6z" fill="#1b1a17" stroke="none"/></svg>',
  badge() { const b = M.store.get('notes-best', 0); return b ? 'Record : ' + b : ''; },
  css: `
.nt{display:flex;flex-direction:column;height:100%;padding:0 max(8px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(8px,env(safe-area-inset-left))}
.nt-stage{flex:1;position:relative;min-height:110px}
.nt-stage svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;color:var(--ink)}
.nt-kb{flex:0 0 40%;max-height:240px;min-height:120px;position:relative;display:flex;margin:4px 0 8px;touch-action:none}
.wk{flex:1;background:var(--key);border:1px solid #bdb6a8;border-radius:0 0 9px 9px;margin:0 1px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;font-size:13px;font-weight:600;color:#6b655b;box-shadow:inset 0 -6px 0 rgba(0,0,0,.07);cursor:pointer;transition:background .12s}
.bk{position:absolute;top:0;height:60%;background:linear-gradient(#34312c,#111);border-radius:0 0 7px 7px;z-index:2;box-shadow:0 3px 5px rgba(0,0,0,.35);cursor:pointer;transition:background .12s}
.wk.down{background:#ffd9cb}.bk.down{background:#6a2d1b}
.wk.ok,.bk.ok{background:var(--ok)!important;color:#fff}.wk.bad,.bk.bad{background:var(--bad)!important;color:#fff}
.wk.hint,.bk.hint{background:var(--gold)!important;color:#1b1a17}
.hud{display:flex;align-items:center;gap:12px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.hud .sc{font-size:19px}.hud .cb{color:var(--ac);font-size:14px}.hud .lv{color:var(--bad);font-size:17px;letter-spacing:1px}
.nt-n{color:var(--ink)}.nt-n.tg{color:var(--ac)}.nt-n.ok{color:var(--ok)}.nt-n.bad{color:var(--bad)}
.inner{transition:transform .45s ease-out,opacity .45s}
.inner.fly{transform:translateY(-26px);opacity:0}
.inner.shake{animation:ntshake .28s}
@keyframes ntshake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.bigsc{font-size:60px;font-weight:800;line-height:1;margin:8px 0 2px;color:var(--ac);font-variant-numeric:tabular-nums}
.stats{display:flex;gap:18px;flex-wrap:wrap;color:var(--mut);font-size:14px;margin:8px 0}
.stats b{color:var(--ink);font-size:18px;display:block}
.rev{font-size:15px;margin:8px 0 0}
.tip{font-size:13px;color:var(--mut);margin:10px 0 0}`,

  mount(body, ctx) {
    const st = Object.assign({}, DEF, M.store.get('notes-set', {}));
    const save = () => M.store.set('notes-set', st);
    const root = M.el('div', { class: 'nt' }), stage = M.el('div', { class: 'nt-stage' }), kb = M.el('div', { class: 'nt-kb' });
    const svg = M.svg('svg'); stage.append(svg); root.append(stage, kb); body.append(root);

    /* HUD dans la barre du haut */
    const sc = M.el('span', { class: 'sc', text: '0' }), cb = M.el('span', { class: 'cb' }), lv = M.el('span', { class: 'lv' });
    const pauseBtn = M.el('button', { class: 'ib', 'aria-label': 'Pause', onclick: () => pause() });
    pauseBtn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
    ctx.top.append(M.el('div', { class: 'hud' }, cb, sc, lv), pauseBtn);

    /* ---- géométrie ---- */
    let W = 0, H = 0, s = 12, hitX = 0, tops = {}, layer, notes = [], running = false, paused = false, raf = 0, last = 0;
    const clefsOn = () => st.clef === 'both' ? ['treble', 'bass'] : [st.clef];
    function layout() {
      const oldW = W;
      W = stage.clientWidth; H = stage.clientHeight;
      const grand = st.clef === 'both';
      s = Math.max(6, Math.min(H / (grand ? 21 : 13), W / 26, 20));
      if (grand) { const T = (H - 14 * s) / 2; tops = { treble: T, bass: T + 10 * s }; }
      else tops = { [st.clef]: (H - 4 * s) / 2 };
      hitX = 8 + 5.2 * s;
      svg.replaceChildren();
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const y0 = Math.min(...Object.values(tops)) - 1.5 * s, y1 = Math.max(...Object.values(tops)) + 5.5 * s;
      svg.append(M.svg('rect', { x: hitX - 0.9 * s, y: y0, width: 3 * s, height: y1 - y0, rx: s * 0.6, fill: 'var(--ac)', opacity: .1 }));
      for (const c of clefsOn()) svg.append(M.drawStaff(c, 8, W - 8, tops[c], s));
      if (st.clef === 'both') svg.append(M.svg('line', { x1: 8, x2: 8, y1: tops.treble, y2: tops.bass + 4 * s, stroke: 'currentColor', 'stroke-width': 2 }));
      layer = M.svg('g'); svg.append(layer);
      for (const n of notes) { if (oldW) n.x = n.x * W / oldW; build(n); }
    }
    function build(n) {
      n.outer = M.svg('g', { class: 'nt-n' + (n === notes[0] ? ' tg' : '') });
      n.inner = M.svg('g', { class: 'inner' });
      n.inner.append(M.drawNotes([n.n], n.clef, 0, tops[n.clef], s));
      n.outer.append(n.inner); layer.append(n.outer); place(n);
    }
    const place = n => n.outer.setAttribute('transform', `translate(${n.x.toFixed(1)},0)`);

    /* ---- génération des notes ---- */
    let prevD = null;
    function randomNote() {
      const clef = M.pick(clefsOn()), b = M.CLEFS[clef].bottom;
      const [lo, hi] = st.range === 'staff' ? [b - 1, b + 9] : [b - 5, b + 13];
      let d; do d = lo + M.rand(hi - lo + 1); while (d === prevD);
      prevD = d;
      const l = ((d % 7) + 7) % 7, o = Math.floor(d / 7);
      let a = 0;
      if (st.acc && Math.random() < 0.35) { a = M.pick([-1, 1]); if ((a === 1 && (l === 2 || l === 6)) || (a === -1 && (l === 0 || l === 3))) a = 0; }
      return { n: { l, a, o }, clef };
    }
    function spawn(x) { const n = Object.assign(randomNote(), { x }); notes.push(n); build(n); mark(); }
    const mark = () => notes.forEach((n, i) => n.outer.classList.toggle('tg', i === 0));

    /* ---- état de jeu ---- */
    let score = 0, combo = 0, lives = 3, ok = 0, wrong = 0, missed = 0, missMap = {}, t0 = 0;
    const speedNow = () => (W - hitX) / SPEEDS[st.speed] * (st.prog && !st.zen ? Math.min(2.2, 1 + 0.05 * Math.floor(ok / 8)) : 1);
    const mult = () => Math.min(4, 1 + Math.floor(combo / 8));
    function hud() {
      sc.textContent = score; cb.textContent = combo >= 8 ? '×' + mult() : '';
      lv.textContent = st.zen ? '' : '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
    }
    function frame(t) {
      if (!running || paused) return;
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      const v = speedNow();
      const lastN = notes[notes.length - 1];
      if ((!lastN || lastN.x < W - GAP * s) && notes.length < 12) spawn(Math.max(W + s, lastN ? lastN.x + GAP * s : 0));
      notes.forEach((n, i) => {
        let x = n.x - v * dt;
        if (st.zen) x = Math.max(x, i === 0 ? hitX : notes[i - 1].x + GAP * s);
        n.x = x; place(n);
      });
      const tg = notes[0];
      if (tg && !st.zen && tg.x <= hitX - 1.4 * s) miss(tg);
      raf = requestAnimationFrame(frame);
    }
    function retire(n, cls) {
      notes.splice(notes.indexOf(n), 1); mark();
      n.outer.classList.remove('tg'); n.outer.classList.add(cls);
      requestAnimationFrame(() => n.inner.classList.add('fly'));
      setTimeout(() => n.outer.remove(), cls === 'bad' ? 1100 : 480);
    }
    function miss(n) {
      missed++; combo = 0; lives--; note(n);
      n.inner.append(M.svg('text', { x: 0, y: Math.min(H - 4, tops[n.clef] + 7.5 * s), 'font-size': Math.max(13, 1.5 * s), 'font-weight': 800, fill: 'var(--bad)' }, M.name(n.n)));
      n.inner.style.transitionDelay = '.5s';
      flashKey(M.pc(n.n), 'hint', 900);
      retire(n, 'bad'); hud();
      if (lives <= 0) end();
    }
    const note = n => { const k = M.name(n.n); missMap[k] = (missMap[k] || 0) + 1; };

    /* ---- clavier ---- */
    let keys = [];
    function buildKb() {
      kb.replaceChildren(); keys = [];
      const octs = stage.clientWidth >= 640 ? 2 : 1;
      const base = st.clef === 'bass' ? 3 : st.clef === 'both' ? 3 : 4;
      const whites = [];
      for (let o = 0; o < octs; o++) for (let l = 0; l < 7; l++) whites.push({ l, o: base + o });
      whites.push({ l: 0, o: base + octs });
      const N = whites.length, bw = 0.62 / N * 100;
      whites.forEach((w, i) => {
        const n = { l: w.l, a: 0, o: w.o };
        const k = M.el('div', { class: 'wk', text: st.labels ? M.name(n) : '' });
        attach(k, n); kb.append(k);
        if (i < N - 1 && ![2, 6].includes(w.l)) {
          const bn = { l: w.l, a: 1, o: w.o };
          const b = M.el('div', { class: 'bk', style: `left:${((i + 1) / N * 100 - bw / 2).toFixed(3)}%;width:${bw.toFixed(3)}%` });
          attach(b, bn); kb.append(b);
        }
      });
    }
    function attach(el, n) {
      const pc = M.pc(n), midi = M.midi(n); keys.push({ el, pc });
      let rel = null;
      el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('down'); rel && rel(); rel = M.audio.note(midi); press(pc, el); });
      const up = () => { el.classList.remove('down'); if (rel) { rel(); rel = null; } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    }
    function flashKey(pc, cls, ms = 350, el) {
      const els = el ? [el] : keys.filter(k => k.pc === pc).map(k => k.el);
      els.forEach(e => { e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); });
    }
    function press(pc, el) {
      if (!running || paused) return;
      const tg = notes[0]; if (!tg) return;
      if (pc === M.pc(tg.n)) {
        ok++; combo++; score += 10 * mult();
        flashKey(pc, 'ok', 250, el); retire(tg, 'ok');
      } else {
        wrong++; combo = 0; note(tg);
        flashKey(pc, 'bad', 300, el);
        tg.inner.classList.remove('shake'); void tg.inner.getBBox; requestAnimationFrame(() => tg.inner.classList.add('shake'));
        if (!st.zen) { lives--; if (lives <= 0) { hud(); end(); return; } }
      }
      hud();
    }

    /* ---- panneaux ---- */
    let panel = null;
    const closePanel = () => { if (panel) { panel.remove(); panel = null; } };
    function seg(label, key, opts, after) {
      const g = M.el('span', { class: 'seg' });
      const sync = () => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(st[key]) === b.dataset.v));
      for (const [v, t] of opts) g.append(M.el('button', { 'data-v': String(v), text: t, onclick: () => { st[key] = typeof st[key] === 'boolean' ? v === true || v === 'true' : (typeof st[key] === 'number' ? +v : v); save(); sync(); after && after(); } }));
      sync();
      return M.el('div', { class: 'opt' }, M.el('span', { text: label }), g);
    }
    function settings() {
      const spLbl = M.el('span', { text: SPEED_NAMES[st.speed], style: 'min-width:86px;text-align:right;color:var(--mut);font-size:14px' });
      const sp = M.el('input', { type: 'range', min: 0, max: 4, step: 1, value: st.speed, oninput: e => { st.speed = +e.target.value; spLbl.textContent = SPEED_NAMES[st.speed]; save(); } });
      return [
        seg('Clé', 'clef', [['treble', 'Sol'], ['bass', 'Fa'], ['both', 'Les deux']], () => { layout(); buildKb(); }),
        seg('Notes', 'range', [['staff', 'Sur la portée'], ['ledger', '+ lignes supp.']]),
        seg('Altérations', 'acc', [[false, 'Non'], [true, '♯ et ♭']]),
        M.el('div', { class: 'opt' }, M.el('span', { text: 'Vitesse' }), M.el('span', { style: 'display:flex;align-items:center;gap:8px' }, sp, spLbl)),
        seg('Mode', 'zen', [[false, 'Défi (3 vies)'], [true, 'Zen (sans chrono)']]),
        seg('Accélération', 'prog', [[true, 'Progressive'], [false, 'Fixe']]),
        seg('Noms sur le clavier', 'labels', [[true, 'Oui'], [false, 'Non']], buildKb)
      ];
    }
    function startPanel() {
      closePanel();
      const best = M.store.get('notes-best', 0);
      panel = M.el('div', { class: 'panel' }, M.el('div', { class: 'card' },
        M.el('h3', { text: 'Lecture de notes' }),
        M.el('p', { class: 'sub', text: 'Touche la bonne note sur le clavier avant qu’elle n’atteigne la bande orange. Seul le nom compte, pas l’octave.' + (best ? ` Record : ${best}.` : '') }),
        ...settings(),
        innerHeight > innerWidth ? M.el('p', { class: 'tip', text: 'Astuce : tourne ton téléphone à l’horizontale pour un plus grand clavier.' }) : null,
        M.el('div', { class: 'row' }, M.el('button', { class: 'btn pri big', text: 'Jouer', onclick: start }))));
      body.append(panel);
    }
    function pause() {
      if (!running || paused) return;
      paused = true; cancelAnimationFrame(raf);
      closePanel();
      panel = M.el('div', { class: 'panel' }, M.el('div', { class: 'card' },
        M.el('h3', { text: 'Pause' }),
        M.el('p', { class: 'sub', text: `Score ${score} · ${ok} notes justes` }),
        M.el('div', { class: 'row' },
          M.el('button', { class: 'btn pri big', text: 'Reprendre', onclick: () => { closePanel(); paused = false; last = 0; raf = requestAnimationFrame(frame); } }),
          M.el('button', { class: 'btn big', text: 'Terminer', onclick: () => { paused = false; end(); } }))));
      body.append(panel);
    }
    function start() {
      closePanel();
      notes.forEach(n => n.outer.remove()); notes = [];
      score = combo = ok = wrong = missed = 0; lives = 3; missMap = {}; prevD = null; t0 = performance.now();
      layout(); buildKb(); hud();
      running = true; paused = false; last = 0;
      raf = requestAnimationFrame(frame);
    }
    function end() {
      running = false; cancelAnimationFrame(raf);
      const tot = ok + wrong + missed, acc = tot ? Math.round(ok / tot * 100) : 0, mins = (performance.now() - t0) / 60000;
      let best = M.store.get('notes-best', 0), rec = false;
      if (!st.zen && score > best) { best = score; rec = true; M.store.set('notes-best', best); }
      const rev = Object.entries(missMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0]);
      closePanel();
      panel = M.el('div', { class: 'panel' }, M.el('div', { class: 'card' },
        M.el('h3', { text: rec ? 'Nouveau record !' : 'Partie terminée' }),
        M.el('div', { class: 'bigsc', text: score }),
        M.el('div', { class: 'stats' },
          M.el('span', {}, M.el('b', { text: ok }), 'notes justes'),
          M.el('span', {}, M.el('b', { text: acc + ' %' }), 'précision'),
          M.el('span', {}, M.el('b', { text: mins > 0.1 ? Math.round(ok / mins) : '–' }), 'notes / min'),
          st.zen ? null : M.el('span', {}, M.el('b', { text: best }), 'record')),
        rev.length ? M.el('p', { class: 'rev', text: 'À revoir : ' + rev.join(', ') }) : null,
        M.el('div', { class: 'row' },
          M.el('button', { class: 'btn pri big', text: 'Rejouer', onclick: start }),
          M.el('button', { class: 'btn big', text: 'Réglages', onclick: startPanel }))));
      body.append(panel);
    }

    const onResize = () => { layout(); buildKb(); };
    addEventListener('resize', onResize);
    const onVis = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', onVis);
    layout(); buildKb(); hud(); startPanel();

    return () => { running = false; cancelAnimationFrame(raf); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); };
  }
});
}
