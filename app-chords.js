/* Sous-app « Accords & gammes » : générateur d'accords/gammes à jouer sur un vrai piano,
   avec progressions (chiffrage romain), métronome ou détection au micro. */
'use strict';
{
const DEF = {
  content: 'chords', mode: 'prog', types: ['maj', 'min'], roots: 'natural', prog: 'random', key: 'random',
  walkMode: 'major', sevenths: false, scaleTypes: ['major', 'minor'], show: 'both', clef: 'treble',
  adv: 'manual', bpm: 72, beats: 4, tol: 0.5
};
/* Progressions : degrés 0-6 (ou [degré, type imposé]) ; sev = toujours en septièmes */
const PROGS = [
  { n: 'Pop', m: 'major', d: [0, 4, 5, 3] },
  { n: 'Années 50', m: 'major', d: [0, 5, 3, 4] },
  { n: 'Cadence parfaite', m: 'major', d: [0, 3, 4, 0] },
  { n: 'Mélancolique', m: 'major', d: [5, 3, 0, 4] },
  { n: 'Royal Road', m: 'major', d: [3, 4, 2, 5] },
  { n: 'Canon de Pachelbel', m: 'major', d: [0, 4, 5, 2, 3, 0, 3, 4] },
  { n: 'Cycle des quintes', m: 'major', d: [0, 3, 6, 2, 5, 1, 4, 0] },
  { n: 'ii–V–I jazz', m: 'major', d: [1, 4, 0], sev: true },
  { n: 'Turnaround jazz', m: 'major', d: [0, 5, 1, 4], sev: true },
  { n: 'Blues (12 mesures)', m: 'major', d: [[0, 'dom7'], [0, 'dom7'], [0, 'dom7'], [0, 'dom7'], [3, 'dom7'], [3, 'dom7'], [0, 'dom7'], [0, 'dom7'], [4, 'dom7'], [3, 'dom7'], [0, 'dom7'], [4, 'dom7']] },
  { n: 'Mineur classique', m: 'minor', d: [0, 3, 4, 0] },
  { n: 'Cadence andalouse', m: 'minor', d: [0, 6, 5, 4] },
  { n: 'Épique', m: 'minor', d: [0, 5, 2, 6] },
  { n: 'Ballade mineure', m: 'minor', d: [0, 5, 3, 4] },
  { n: 'ii°–V–i jazz', m: 'minor', d: [1, 4, 0], sev: true }
];
/* Enchaînement guidé : probabilités des accords suivants (harmonie fonctionnelle) */
const WALK = {
  major: { 0: [[3, 3], [4, 3], [5, 3], [1, 2], [2, 1]], 1: [[4, 6], [6, 1], [3, 1]], 2: [[5, 4], [3, 2]], 3: [[4, 4], [0, 2], [1, 2], [6, 1]], 4: [[0, 6], [5, 2]], 5: [[1, 3], [3, 3], [4, 2]], 6: [[0, 4], [2, 1]] },
  minor: { 0: [[3, 3], [4, 3], [5, 3], [6, 2], [2, 1]], 1: [[4, 6]], 2: [[5, 3], [3, 2], [6, 2]], 3: [[4, 4], [0, 2], [6, 2], [1, 1]], 4: [[0, 6], [5, 2]], 5: [[3, 2], [2, 2], [6, 2], [4, 2]], 6: [[2, 4], [0, 2], [5, 1]] }
};
const TONICS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db'];
const ROOTS_NAT = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], ROOTS_ALL = [...ROOTS_NAT, 'C#', 'Db', 'Eb', 'F#', 'Gb', 'Ab', 'Bb'];
const FN_COLOR = { 'Tonique': 'var(--ok)', 'Sous-dominante': 'var(--gold)', 'Dominante': 'var(--ac)' };

const ICON = '<svg viewBox="0 0 84 84" fill="none" stroke="#fff" stroke-width="2"><path d="M4 14h76M4 22h76M4 30h76M4 38h76M4 46h76" opacity=".55"/><ellipse cx="38" cy="42" rx="6.5" ry="4.8" fill="#fff"/><ellipse cx="38" cy="34" rx="6.5" ry="4.8" fill="#fff"/><ellipse cx="38" cy="26" rx="6.5" ry="4.8" fill="#fff"/><text x="6" y="76" fill="#fff" stroke="none" font-size="22" font-weight="800" font-family="ui-rounded,system-ui,sans-serif">vi–IV</text></svg>';

M.register({
  id: 'accords',
  title: 'Accords & gammes',
  desc: 'Un accord ou une gamme s’affiche, tu le joues au piano. Progressions, chiffrage romain, métronome ou micro.',
  color: 'linear-gradient(150deg,#1fb39a,#0d7f6c)',
  icon: ICON,
  css: `
.ch{height:100%;display:flex;flex-direction:column;padding:0 max(12px,env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
.ch-main{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:6px 0;border-radius:18px;cursor:pointer}
.ch-main::before,.ch-main::after{content:'';flex:1}
.ch-info{display:flex;flex-direction:column;align-items:center;gap:8px}
.ch-ctx{color:var(--mut);font-size:14px;font-weight:650}
.ch-rn{display:flex;gap:10px;align-items:center;justify-content:center}
.ch-rn b{font:700 34px/1 Georgia,"Times New Roman",serif;color:var(--ink)}
.ch-rn span{font-size:12px;font-weight:800;padding:4px 10px;border-radius:10px;color:#fff}
.ch-sym{font-size:clamp(60px,16vw,140px);font-weight:800;line-height:.95;letter-spacing:-.02em}
.ch-sym.sm{font-size:clamp(34px,8vw,60px);line-height:1.05}
.ch-name{color:var(--mut);font-size:14px;margin-top:-2px}
.ch-tones{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.tone{display:flex;flex-direction:column;align-items:center;min-width:48px;padding:5px 9px;border-radius:12px;background:var(--card);border:1px solid var(--line);transition:background .15s}
.tone b{font-size:17px}.tone i{font-style:normal;font-size:12px;color:var(--mut);font-weight:800}
.tone.ok{background:var(--ok);border-color:var(--ok);color:#fff}.tone.ok i{color:#fff}
.tone.cur{outline:3px solid var(--ac);outline-offset:1px}
.ch-staff{width:100%;max-width:560px;color:var(--ink)}
.ch-staff svg{width:100%;height:auto;display:block}
.ch-mo{font-size:14px;color:var(--mut);max-width:40ch}
.ch-next{font-size:14px;color:var(--mut)}.ch-next b{color:var(--ink)}
.ch-main.flash{animation:chok .7s}
@keyframes chok{0%{background:color-mix(in srgb,var(--ok) 35%,transparent)}100%{background:transparent}}
.ch-bar{flex:none;display:flex;flex-direction:column;gap:10px;align-items:center;padding-top:10px;border-top:1px solid var(--line)}
.ch-ctl{display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center}
.bpm{display:flex;align-items:center;gap:4px;font-weight:800;font-variant-numeric:tabular-nums}
.bpm button{width:40px;height:40px;border-radius:20px;border:1px solid var(--line);background:var(--card);font-size:20px;cursor:pointer}
.bpm span{min-width:74px;text-align:center}
.dots{display:flex;gap:7px}.dots i{width:13px;height:13px;border-radius:50%;background:var(--line);transition:background .08s}.dots i.on{background:var(--ac)}
.bars{display:flex;gap:3px;align-items:flex-end;height:52px}
.bars div{width:20px;display:flex;flex-direction:column;align-items:center;gap:2px;height:100%;justify-content:flex-end}
.bars span{width:100%;background:var(--mut);border-radius:3px 3px 0 0;min-height:2px;opacity:.6}
.bars div.t span{background:var(--ac);opacity:1}
.bars small{font-size:9px;color:var(--mut);white-space:nowrap}
.mstat{font-weight:700;font-size:15px;min-height:22px}
.hint2{font-size:12px;color:var(--mut)}
@media (max-height:520px){.ch-main{flex-direction:row;align-items:center;justify-content:center;gap:4vw}.ch-info{gap:4px;flex:none;max-width:52%}.ch-staff{flex:1}.ch-sym{font-size:min(19vh,88px)}.ch-sym.sm{font-size:min(10vh,44px)}.ch-rn b{font-size:24px}.ch-main{gap:4px}.ch-staff{max-width:min(560px,90vh)}.ch-bar{flex-direction:row;flex-wrap:wrap;justify-content:center;padding-top:6px}.btn.big{min-height:46px}}`,

  mount(body, ctx) {
    const st = Object.assign({}, DEF, M.store.get('chords-set', {}));
    const save = () => M.store.set('chords-set', st);
    const main = M.el('div', { class: 'ch-main' }), bar = M.el('div', { class: 'ch-bar' });
    body.append(M.el('div', { class: 'ch' }, main, bar));

    const hearBtn = M.el('button', { class: 'ib', 'aria-label': 'Écouter', onclick: () => hear() });
    hearBtn.innerHTML = '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
    const setBtn = M.el('button', { class: 'ib', 'aria-label': 'Réglages', onclick: () => settings() });
    setBtn.innerHTML = '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>';
    ctx.top.append(hearBtn, setBtn);

    /* ---- génération ---- */
    const roots = () => st.roots === 'all' ? ROOTS_ALL : ROOTS_NAT;
    const chordItem = (root, type, extra = {}) => ({ kind: 'chord', root: { ...root, o: 4 }, type, ...extra });
    function romanFor(d, type) { const R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d]; return type === 'dom7' ? R + '7' : R; }
    function fromDeg(key, x, sev) {
      const [d, ov] = Array.isArray(x) ? x : [x, null];
      const dc = M.diatonic(key, d, sev);
      return chordItem(dc.root, ov || dc.type, { roman: ov ? romanFor(d, ov) : dc.roman, fn: dc.fn });
    }
    function pickKey(mode) {
      let t = st.key === 'random' ? M.pick(M.KEYS[mode]) : st.key;
      if (mode === 'minor') t = { Db: 'C#', Gb: 'F#', Ab: 'G#' }[t] || t;
      else t = { 'C#': 'Db', 'G#': 'Ab', 'D#': 'Eb' }[t] || t;
      return { tonic: t, mode };
    }
    const progLabel = p => { const k = { tonic: p.m === 'major' ? 'C' : 'A', mode: p.m }; return p.n + ' (' + [...new Set(p.d.map(x => fromDeg(k, x, p.sev || st.sevenths).roman))].join('–') + ')'; };
    function makeGen() {
      if (st.content === 'scales') {
        let last = '';
        return () => { let t, k; do { t = M.note(M.pick(roots()), 4); k = M.pick(st.scaleTypes.length ? st.scaleTypes : ['major']); } while (M.name(t) + k === last); last = M.name(t) + k; return { kind: 'scale', tonic: t, type: k, ctx: 'Gammes' }; };
      }
      if (st.mode === 'random') {
        let last = '';
        return () => { let r, t; do { r = M.note(M.pick(roots()), 4); t = M.pick(st.types.length ? st.types : ['maj']); } while (M.chordSym(r, t) === last); last = M.chordSym(r, t); return chordItem(r, t, { ctx: 'Accords aléatoires' }); };
      }
      if (st.mode === 'prog') {
        let q = [];
        return () => {
          if (!q.length) {
            const p = st.prog === 'random' ? M.pick(PROGS) : PROGS[+st.prog] || PROGS[0];
            const key = pickKey(p.m), items = p.d.map(x => fromDeg(key, x, p.sev || st.sevenths));
            const label = M.keyName(key) + ' · ' + p.n;
            for (let r = 0; r < 2; r++) items.forEach((it, i) => q.push({ ...it, ctx: label, pos: i + 1, len: items.length }));
          }
          return q.shift();
        };
      }
      let key = null, count = 0, d = 0;
      return () => {
        if (!key || (st.key === 'random' && count > 0 && count % 16 === 0)) { key = pickKey(st.walkMode); d = 0; }
        else d = M.pickW(WALK[key.mode][d]);
        count++;
        return { ...fromDeg(key, d, st.sevenths), ctx: M.keyName(key) + ' · enchaînement guidé' };
      };
    }
    let gen, cur, nxt, prev, reveal = false, idx = 0, running = null;
    const notesOf = (it, o) => it.kind === 'chord' ? M.chordNotes({ ...it.root, o }, it.type) : M.scaleNotes({ ...it.tonic, o }, it.type);
    const bassOct = n => n.l <= 2 ? 3 : 2;
    const label = it => it.kind === 'chord' ? M.chordSym(it.root, it.type) : M.name(it.tonic) + ' ' + M.SCALES[it.type].name;
    function reset() { gen = makeGen(); prev = null; cur = gen(); nxt = gen(); idx = 0; reveal = false; render(); }
    function advance() { prev = cur; cur = nxt; nxt = gen(); idx = 0; reveal = false; render(); }

    /* ---- affichage ---- */
    function render() {
      main.replaceChildren();
      const it = cur, showL = st.show !== 'staff' || reveal, active = !!running, info = M.el('div', { class: 'ch-info' });
      main.append(info);
      info.append(M.el('div', { class: 'ch-ctx', text: it.ctx + (it.pos ? ` · ${it.pos}/${it.len}` : '') }));
      if (it.roman) info.append(M.el('div', { class: 'ch-rn' }, M.el('b', { text: it.roman }), M.el('span', { text: it.fn, style: `background:${FN_COLOR[it.fn]}` })));
      if (showL) {
        if (it.kind === 'chord') {
          info.append(M.el('div', { class: 'ch-sym', text: M.chordSym(it.root, it.type) }), M.el('div', { class: 'ch-name', text: 'accord ' + M.CHORDS[it.type].name }));
          const ns = notesOf(it, 4), iv = M.CHORDS[it.type].iv;
          info.append(M.el('div', { class: 'ch-tones' }, ...ns.map((n, i) => M.el('div', { class: 'tone' }, M.el('b', { text: M.name(n) }), M.el('i', { text: M.IV_LABEL(...iv[i]) })))));
        } else {
          info.append(M.el('div', { class: 'ch-sym sm', text: label(it) }));
          const ns = notesOf(it, 4);
          info.append(M.el('div', { class: 'ch-tones' }, ...ns.map((n, i) => M.el('div', { class: 'tone' + (active && i < idx ? ' ok' : '') + (active && i === idx ? ' cur' : '') }, M.el('b', { text: M.name(n) }), M.el('i', { text: i === ns.length - 1 ? '8' : String(M.SCALES[it.type].st[i] + 1) })))));
        }
      } else info.append(M.el('button', { class: 'chip', text: 'Afficher le nom', onclick: e => { e.stopPropagation(); reveal = true; render(); } }));
      if (st.show !== 'letters') main.append(staff(it, active));
      if (it.kind === 'chord' && prev && prev.kind === 'chord' && showL) info.append(M.el('div', { class: 'ch-mo', text: `Depuis ${M.chordSym(prev.root, prev.type)} : fondamentale ${M.motion(prev.root, it.root)}` }));
      if (nxt && st.show !== 'staff') info.append(M.el('div', { class: 'ch-next' }, 'Ensuite : ', M.el('b', { text: label(nxt) }), nxt.roman ? ` (${nxt.roman})` : ''));
    }
    function staff(it, active) {
      const box = M.el('div', { class: 'ch-staff' });
      const Wd = Math.max(260, Math.min(560, (main.clientWidth || 340) * (innerHeight <= 520 ? 0.44 : 1))), grand = st.clef === 'grand', isScale = it.kind === 'scale';
      const n0 = isScale ? it.tonic : it.root;
      const s = Math.min(isScale ? 13 : 15, Wd / (isScale ? 7 + 9 * 3.2 : 14));
      const H = (grand ? 21 : 13) * s, tops = grand ? { treble: 3.5 * s, bass: 13.5 * s } : { [st.clef]: 4.5 * s };
      const svg = M.svg('svg', { viewBox: `0 0 ${Wd} ${H}`, role: 'img', 'aria-label': label(it) });
      for (const c of Object.keys(tops)) svg.append(M.drawStaff(c, 4, Wd - 4, tops[c], s));
      if (grand) svg.append(M.svg('line', { x1: 4, x2: 4, y1: tops.treble, y2: tops.bass + 4 * s, stroke: 'currentColor', 'stroke-width': 2 }));
      const mainClef = grand ? 'treble' : st.clef, o = mainClef === 'treble' ? 4 : bassOct(n0);
      if (!isScale) {
        const x = Wd / 2 - s;
        svg.append(M.drawNotes(notesOf(it, o), mainClef, x, tops[mainClef], s, { whole: true }));
        if (grand) svg.append(M.drawNotes([{ ...it.root, o: bassOct(it.root) }], 'bass', x, tops.bass, s, { whole: true }));
      } else {
        const ns = notesOf(it, o), step = Math.min(3.6 * s, (Wd - 7.5 * s) / ns.length);
        ns.forEach((n, i) => svg.append(M.drawNotes([n], mainClef, 6.5 * s + i * step, tops[mainClef], s, { whole: true, color: active && i < idx ? 'var(--ok)' : active && i === idx ? 'var(--ac)' : null })));
      }
      box.append(svg);
      return box;
    }
    function hear() {
      if (M.mic.on) { ctx.toast('Coupe le micro pour écouter'); return; }
      const c = M.audio.init(); if (!c) return;
      if (cur.kind === 'chord') {
        M.audio.note(M.midi({ ...cur.root, o: 3 }), { dur: 2.6, vel: 0.4 });
        notesOf(cur, 4).forEach(n => M.audio.note(M.midi(n), { dur: 2.6, vel: 0.32 }));
      } else notesOf(cur, 4).forEach((n, i) => M.audio.note(M.midi(n), { when: c.currentTime + i * 0.32, dur: 0.9, vel: 0.45 }));
    }
    main.addEventListener('click', () => { if (st.adv === 'manual') advance(); });

    /* ---- barre de contrôle ---- */
    let metro = null, raf = 0, wl = null, dotsEl = null, barsEl = null, statEl = null;
    const lock = async () => { try { wl = await navigator.wakeLock?.request('screen'); } catch (e) {} };
    function stopAll() {
      if (metro) { metro.stop(); metro = null; }
      if (M.mic.on) M.mic.stop();
      cancelAnimationFrame(raf); running = null; idx = 0;
      try { wl && wl.release(); } catch (e) {} wl = null;
    }
    function segEl(opts, val, on) {
      const g = M.el('span', { class: 'seg' });
      for (const [v, t] of opts) g.append(M.el('button', { text: t, 'aria-pressed': String(String(v) === String(val)), onclick: () => on(v) }));
      return g;
    }
    function renderBar() {
      bar.replaceChildren(); dotsEl = barsEl = statEl = null;
      bar.append(segEl([['manual', 'Manuel'], ['metro', 'Métronome'], ['mic', 'Micro']], st.adv, v => { stopAll(); st.adv = v; save(); renderBar(); render(); }));
      const row = M.el('div', { class: 'ch-ctl' });
      if (st.adv === 'manual') {
        row.append(M.el('button', { class: 'btn pri big', text: 'Suivant ›', onclick: advance }), M.el('span', { class: 'hint2', text: 'ou touche l’accord' }));
      } else if (st.adv === 'metro') {
        const v = M.el('span', { text: st.bpm + ' bpm' });
        const setB = d => { st.bpm = Math.max(30, Math.min(220, st.bpm + d)); v.textContent = st.bpm + ' bpm'; save(); metro && metro.set({ bpm: st.bpm }); };
        const n = cur.kind === 'scale' ? 8 : st.beats;
        dotsEl = M.el('span', { class: 'dots' }, ...Array.from({ length: n }, () => M.el('i')));
        row.append(
          M.el('button', { class: 'btn pri big', text: running === 'metro' ? 'Stop' : 'Démarrer', onclick: () => running === 'metro' ? (stopAll(), renderBar(), render()) : startMetro() }),
          M.el('span', { class: 'bpm' }, M.el('button', { text: '−', 'aria-label': 'Plus lent', onclick: () => setB(-4) }), v, M.el('button', { text: '+', 'aria-label': 'Plus rapide', onclick: () => setB(4) })),
          cur.kind === 'chord' ? M.el('span', { style: 'display:flex;align-items:center;gap:6px;font-size:14px' }, 'Temps', segEl([[1, '1'], [2, '2'], [4, '4'], [8, '8']], st.beats, b => { st.beats = b; save(); const r = running; stopAll(); renderBar(); if (r) startMetro(); })) : M.el('span', { class: 'hint2', text: 'une note par temps' }),
          dotsEl);
      } else {
        statEl = M.el('div', { class: 'mstat', text: running === 'mic' ? 'J’écoute… joue ' + label(cur) : 'Le son est analysé sur l’iPhone, jamais enregistré ni envoyé.' });
        barsEl = M.el('div', { class: 'bars' }, ...Array.from({ length: 12 }, (_, p) => M.el('div', {}, M.el('span'), M.el('small', { text: M.pcName(p) }))));
        row.append(M.el('button', { class: 'btn pri big', text: running === 'mic' ? 'Couper le micro' : 'Activer le micro', onclick: () => running === 'mic' ? (stopAll(), renderBar(), render()) : startMic() }));
        bar.append(row, statEl, barsEl); return;
      }
      bar.append(row);
    }
    function startMetro() {
      stopAll(); running = 'metro'; renderBar(); lock();
      metro = M.metronome({ bpm: st.bpm, beats: cur.kind === 'scale' ? 8 : st.beats, onBeat: b => {
        const n = cur.kind === 'scale' ? 8 : st.beats, k = b % n;
        if (b > 0 && k === 0) advance();
        if (dotsEl) [...dotsEl.children].forEach((d, i) => d.classList.toggle('on', i === k));
        if (cur.kind === 'scale') { idx = k; render(); }
      } });
    }
    async function startMic() {
      stopAll();
      try { await M.mic.start(); }
      catch (e) { ctx.toast(e && e.name === 'NotAllowedError' ? 'Accès au micro refusé. Autorise-le dans les Réglages.' : 'Micro indisponible : ' + (e && e.message || e), 4500); renderBar(); return; }
      running = 'mic'; renderBar(); render(); lock();
      let hold = 0, cool = 0;
      const loop = () => {
        if (running !== 'mic') return;
        const r = M.mic.chroma(), now = performance.now();
        if (r) {
          const T = new Set(cur.kind === 'chord' ? notesOf(cur, 4).map(M.pc) : [M.pc(notesOf(cur, 4)[idx] || cur.tonic)]);
          if (barsEl) [...barsEl.children].forEach((d, p) => { d.firstChild.style.height = Math.round(r.chroma[p] * 100) + '%'; d.classList.toggle('t', T.has(p)); });
          if (now > cool && r.level > -62) {
            if (cur.kind === 'chord') {
              const minT = 0.42 - 0.27 * st.tol, maxO = 0.45 + 0.4 * st.tol;
              let ok = true;
              for (let p = 0; p < 12 && ok; p++) { const v = r.chroma[p]; if (T.has(p) ? v < minT : v > maxO) ok = false; }
              if (ok) { hold = hold || now; if (now - hold > 240) success(); } else hold = 0;
            } else {
              const exp = [...T][0];
              if (r.chroma[exp] >= 0.999) {
                hold = hold || now;
                if (now - hold > 110) { idx++; hold = 0; cool = now + 160; if (idx >= notesOf(cur, 4).length) success(); else render(); }
              } else hold = 0;
            }
          } else hold = 0;
        }
        raf = requestAnimationFrame(loop);
      };
      const success = () => {
        hold = 0; cool = performance.now() + 1200;
        if (statEl) statEl.textContent = '✓ Bravo !';
        main.classList.remove('flash'); void main.offsetWidth; main.classList.add('flash');
        setTimeout(() => { if (running === 'mic') { advance(); if (statEl) statEl.textContent = 'J’écoute… joue ' + label(cur); } }, 550);
      };
      raf = requestAnimationFrame(loop);
    }

    /* ---- réglages ---- */
    let panel = null;
    function settings() {
      stopAll(); renderBar();
      if (panel) panel.remove();
      const card = M.el('div', { class: 'card' });
      panel = M.el('div', { class: 'panel', onclick: e => { if (e.target === panel) close(); } }, card);
      const close = () => { panel.remove(); panel = null; save(); reset(); renderBar(); };
      const opt = (lbl, ...kids) => M.el('div', { class: 'opt' }, M.el('span', { text: lbl }), ...kids);
      const seg = (key, opts) => segEl(opts, st[key], v => { st[key] = v; draw(); });
      const chips = (key, opts) => M.el('div', { class: 'chips' }, ...opts.map(([v, t]) => M.el('button', { class: 'chip', text: t, 'aria-pressed': String(st[key].includes(v)), onclick: () => { st[key] = st[key].includes(v) ? st[key].filter(x => x !== v) : [...st[key], v]; draw(); } })));
      const sel = (key, opts) => { const s = M.el('select', { onchange: e => { st[key] = e.target.value; } }); for (const [v, t] of opts) { const o = M.el('option', { value: v, text: t }); if (String(st[key]) === String(v)) o.selected = true; s.append(o); } return s; };
      function draw() {
        const isC = st.content === 'chords', m = st.mode;
        card.replaceChildren(
          M.el('h3', { text: 'Réglages' }),
          M.el('p', { class: 'sub', text: 'Les changements s’appliquent en fermant ce panneau.' }),
          opt('Contenu', seg('content', [['chords', 'Accords'], ['scales', 'Gammes']])),
          isC ? opt('Mode', seg('mode', [['random', 'Aléatoire'], ['prog', 'Progressions'], ['walk', 'Enchaînement guidé']])) : null,
          isC && m === 'random' ? opt('Types d’accords', chips('types', Object.entries(M.CHORDS).map(([k, c]) => [k, (c.sym || 'maj') + ' · ' + c.name]))) : null,
          !isC ? opt('Types de gammes', chips('scaleTypes', Object.entries(M.SCALES).map(([k, s]) => [k, s.name]))) : null,
          (!isC || m === 'random') ? opt('Fondamentales', seg('roots', [['natural', 'Naturelles'], ['all', 'Avec ♯ et ♭']])) : null,
          isC && m === 'prog' ? opt('Progression', sel('prog', [['random', 'Au hasard'], ...PROGS.map((p, i) => [i, (p.m === 'major' ? '' : '(mineur) ') + progLabel(p)])])) : null,
          isC && m === 'walk' ? opt('Mode', seg('walkMode', [['major', 'Majeur'], ['minor', 'Mineur']])) : null,
          isC && m !== 'random' ? opt('Tonalité', sel('key', [['random', 'Aléatoire'], ...TONICS.map(t => [t, M.name(M.note(t))])])) : null,
          isC && m !== 'random' ? opt('Septièmes', seg('sevenths', [[false, 'Non'], [true, 'Oui']])) : null,
          opt('Affichage', seg('show', [['letters', 'Lettres'], ['staff', 'Portée'], ['both', 'Les deux']])),
          st.show !== 'letters' ? opt('Portée', seg('clef', [['treble', 'Clé de sol'], ['bass', 'Clé de fa'], ['grand', 'Grande portée']])) : null,
          opt('Noms des notes', segEl([[true, 'Do Ré Mi'], [false, 'C D E']], M.prefs.fr, v => { M.prefs.fr = v; M.savePrefs(); draw(); })),
          opt('Tolérance du micro', M.el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st.tol, oninput: e => { st.tol = +e.target.value; } })),
          M.el('div', { class: 'row' }, M.el('button', { class: 'btn pri big', text: 'OK', onclick: close })));
      }
      draw(); body.append(panel);
    }

    const onVis = () => { if (document.hidden && running) { stopAll(); renderBar(); render(); } };
    document.addEventListener('visibilitychange', onVis);
    const onResize = () => render();
    addEventListener('resize', onResize);
    reset(); renderBar();
    return () => { stopAll(); if (panel) panel.remove(); document.removeEventListener('visibilitychange', onVis); removeEventListener('resize', onResize); };
  }
});
}
