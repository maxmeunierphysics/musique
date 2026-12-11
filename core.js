/* Atelier musique — noyau partagé : stockage, théorie, portée, son, métronome, micro.
   Tout tourne localement : aucune donnée n'est envoyée ni reçue. */
'use strict';
const M = window.M = { apps: [] };

/* Les sous-apps s'enregistrent ici : M.register({id, title, desc, color, icon, mount(el, ctx) -> cleanup}) */
M.register = app => { M.apps.push(app); };

/* ---------- stockage local (localStorage) ---------- */
M.store = {
  get(k, d) { try { const v = localStorage.getItem('am-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('am-' + k, JSON.stringify(v)); } catch (e) {} }
};
M.prefs = Object.assign({ fr: true }, M.store.get('prefs', {}));
M.savePrefs = () => M.store.set('prefs', M.prefs);

/* ---------- utilitaires ---------- */
M.el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids) if (c != null) e.append(c);
  return e;
};
M.rand = n => Math.floor(Math.random() * n);
M.pick = a => a[M.rand(a.length)];
M.pickW = pairs => { let t = 0; for (const [, w] of pairs) t += w; let r = Math.random() * t; for (const [v, w] of pairs) { if ((r -= w) < 0) return v; } return pairs[0][0]; };

/* ---------- théorie musicale ----------
   Une note = {l: lettre 0-6 (C..B), a: altération -2..2, o: octave} */
M.LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
M.LET_FR = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
M.STEP_PC = [0, 2, 4, 5, 7, 9, 11];
M.ACC_TXT = { '-2': '♭♭', '-1': '♭', '0': '', '1': '♯', '2': '♯♯' };
M.pc = n => ((M.STEP_PC[n.l] + n.a) % 12 + 12) % 12;
M.midi = n => 12 * (n.o + 1) + M.STEP_PC[n.l] + n.a;
M.diat = n => n.l + 7 * n.o;
M.name = (n, fr = M.prefs.fr) => (fr ? M.LET_FR : M.LET)[n.l] + M.ACC_TXT[n.a];
M.note = (s, o = 4) => { const m = /^([A-G])(##|bb|#|b)?$/.exec(s); const a = { '': 0, '#': 1, '##': 2, 'b': -1, 'bb': -2 }[m[2] || '']; return { l: M.LET.indexOf(m[1]), a, o }; };
M.add = (n, steps, semis) => {
  const d = M.diat(n) + steps, l = ((d % 7) + 7) % 7, o = Math.floor(d / 7);
  return { l, a: M.midi(n) + semis - (12 * (o + 1) + M.STEP_PC[l]), o };
};
M.PC_NAMES = { fr: ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], en: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] };
M.pcName = pc => M.PC_NAMES[M.prefs.fr ? 'fr' : 'en'][pc];

/* Accords : intervalles = [pas diatoniques, demi-tons] depuis la fondamentale */
M.CHORDS = {
  maj:  { sym: '',     name: 'majeur',            iv: [[0, 0], [2, 4], [4, 7]] },
  min:  { sym: 'm',    name: 'mineur',            iv: [[0, 0], [2, 3], [4, 7]] },
  dim:  { sym: 'dim',  name: 'diminué',           iv: [[0, 0], [2, 3], [4, 6]] },
  aug:  { sym: 'aug',  name: 'augmenté',          iv: [[0, 0], [2, 4], [4, 8]] },
  sus2: { sym: 'sus2', name: 'suspendu 2',        iv: [[0, 0], [1, 2], [4, 7]] },
  sus4: { sym: 'sus4', name: 'suspendu 4',        iv: [[0, 0], [3, 5], [4, 7]] },
  six:  { sym: '6',    name: 'sixte',             iv: [[0, 0], [2, 4], [4, 7], [5, 9]] },
  dom7: { sym: '7',    name: 'septième',          iv: [[0, 0], [2, 4], [4, 7], [6, 10]] },
  maj7: { sym: 'maj7', name: 'septième majeure',  iv: [[0, 0], [2, 4], [4, 7], [6, 11]] },
  m7:   { sym: 'm7',   name: 'mineur septième',   iv: [[0, 0], [2, 3], [4, 7], [6, 10]] },
  m7b5: { sym: 'm7♭5', name: 'demi-diminué',      iv: [[0, 0], [2, 3], [4, 6], [6, 10]] },
  dim7: { sym: 'dim7', name: 'diminué septième',  iv: [[0, 0], [2, 3], [4, 6], [6, 9]] }
};
M.IV_LABEL = (st, se) => ({ '0,0': '1', '1,2': '2', '2,3': '♭3', '2,4': '3', '3,5': '4', '4,6': '♭5', '4,7': '5', '4,8': '♯5', '5,9': '6', '6,9': '♭♭7', '6,10': '♭7', '6,11': '7' })[st + ',' + se] || '?';
M.chordNotes = (root, type) => M.CHORDS[type].iv.map(([s, t]) => M.add(root, s, t));
M.chordSym = (root, type) => { const y = M.CHORDS[type].sym; return M.name(root) + (M.prefs.fr && /^[a-z]/.test(y) ? '\u2009' : '') + y; };

/* Gammes : demi-tons sur 7 degrés (ou 5 pour les pentatoniques, avec pas diatoniques) */
M.SCALES = {
  major:   { name: 'majeure',            st: [0, 1, 2, 3, 4, 5, 6], se: [0, 2, 4, 5, 7, 9, 11] },
  minor:   { name: 'mineure naturelle',  st: [0, 1, 2, 3, 4, 5, 6], se: [0, 2, 3, 5, 7, 8, 10] },
  harm:    { name: 'mineure harmonique', st: [0, 1, 2, 3, 4, 5, 6], se: [0, 2, 3, 5, 7, 8, 11] },
  melo:    { name: 'mineure mélodique',  st: [0, 1, 2, 3, 4, 5, 6], se: [0, 2, 3, 5, 7, 9, 11] },
  pentMaj: { name: 'pentatonique majeure', st: [0, 1, 2, 4, 5], se: [0, 2, 4, 7, 9] },
  pentMin: { name: 'pentatonique mineure', st: [0, 2, 3, 4, 6], se: [0, 3, 5, 7, 10] }
};
M.scaleNotes = (tonic, type) => { const s = M.SCALES[type]; return [...s.st.map((st, i) => M.add(tonic, st, s.se[i])), M.add(tonic, 7, 12)]; };

/* Tonalités (≤ 6 altérations) */
M.KEYS = {
  major: ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'],
  minor: ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'D', 'G', 'C', 'F', 'Bb', 'Eb']
};
M.keyName = k => M.name(M.note(k.tonic)) + (k.mode === 'major' ? ' majeur' : ' mineur');

/* Accord diatonique sur le degré d (0-6) d'une tonalité ; en mineur, V est majeur (sensible) */
M.diatonic = (key, d, seventh) => {
  const scale = key.mode === 'major' ? M.SCALES.major : (d === 4 ? M.SCALES.harm : M.SCALES.minor);
  const tonic = M.note(key.tonic, 4);
  const deg = i => { const k = d + i, oct = Math.floor(k / 7), j = k % 7; return M.add(tonic, scale.st[j] + 7 * oct, scale.se[j] + 12 * oct); };
  const root = deg(0), ns = [deg(0), deg(2), deg(4)].concat(seventh ? [deg(6)] : []);
  const se = ns.map(n => M.midi(n) - M.midi(root)).join(',');
  const type = { '0,4,7': 'maj', '0,3,7': 'min', '0,3,6': 'dim', '0,4,8': 'aug', '0,4,7,10': 'dom7', '0,4,7,11': 'maj7', '0,3,7,10': 'm7', '0,3,6,10': 'm7b5', '0,3,6,9': 'dim7', '0,3,7,11': 'min' }[se] || 'maj';
  const R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d];
  const up = ['maj', 'aug', 'dom7', 'maj7'].includes(type);
  const suf = { maj: '', min: '', dim: '°', aug: '+', dom7: '7', maj7: 'maj7', m7: '7', m7b5: 'ø7', dim7: '°7' }[type];
  const fn = [0, 2, 5].includes(d) ? 'Tonique' : [1, 3].includes(d) ? 'Sous-dominante' : 'Dominante';
  return { root: { ...root, o: 4 }, type, roman: (up ? R : R.toLowerCase()) + suf, fn, d };
};

/* Mouvement de fondamentale entre deux accords */
M.motion = (a, b) => {
  const k = (((b.l - a.l) % 7) + 7) % 7;
  return ['même fondamentale', '↑ seconde', '↑ tierce', '↑ quarte (= ↓ quinte)', '↑ quinte (= ↓ quarte)', '↓ tierce', '↓ seconde'][k];
};

/* ---------- portée (police Bravura, SIL OFL 1.1) ----------
   1 em = 4 interlignes. L'origine des glyphes SMuFL est sur la ligne de base. */
M.GL = { gClef: '', fClef: '', head: '', whole: '', acc: { '-2': '', '-1': '', '0': '', '1': '', '2': '' } };
M.CLEFS = {
  treble: { bottom: 30, glyph: M.GL.gClef, anchor: 32 }, // ligne du bas = Mi4, clé sur Sol4
  bass:   { bottom: 18, glyph: M.GL.fClef, anchor: 24 }  // ligne du bas = Sol2, clé sur Fa3
};
const NS = 'http://www.w3.org/2000/svg';
M.svg = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
M.glyph = (g, x, y, s, fill = 'currentColor') => M.svg('text', { x, y, 'font-family': 'Bravura', 'font-size': 4 * s, fill }, g);
M.noteY = (d, clef, top, s) => top + 4 * s - (d - M.CLEFS[clef].bottom) * s / 2;

/* Dessine les 5 lignes et la clé ; renvoie un <g> */
M.drawStaff = (clef, x1, x2, top, s) => {
  const g = M.svg('g', { class: 'staff' });
  for (let i = 0; i < 5; i++) g.append(M.svg('line', { x1, x2, y1: top + i * s, y2: top + i * s, stroke: 'currentColor', 'stroke-width': Math.max(1, 0.13 * s) }));
  g.append(M.glyph(M.CLEFS[clef].glyph, x1 + 0.5 * s, M.noteY(M.CLEFS[clef].anchor, clef, top, s), s));
  return g;
};

/* Dessine une note ou un accord (notes triées) à l'abscisse x ; renvoie un <g> */
M.drawNotes = (notes, clef, x, top, s, opt = {}) => {
  const g = M.svg('g'), head = opt.whole ? M.GL.whole : M.GL.head, hw = (opt.whole ? 1.688 : 1.18) * s;
  const ns = [...notes].sort((a, b) => M.diat(a) - M.diat(b)), b = M.CLEFS[clef].bottom;
  // lignes supplémentaires
  const lo = Math.min(...ns.map(M.diat)), hi = Math.max(...ns.map(M.diat)), lw = Math.max(1, 0.16 * s);
  const ledger = d => g.append(M.svg('line', { x1: x - 0.4 * s, x2: x + hw + 0.4 * s + (opt.seconds ? hw : 0), y1: M.noteY(d, clef, top, s), y2: M.noteY(d, clef, top, s), stroke: 'currentColor', 'stroke-width': lw }));
  for (let d = b - 2; d >= lo; d -= 2) ledger(d);
  for (let d = b + 10; d <= hi; d += 2) ledger(d);
  // têtes de notes (décalées pour les secondes)
  let prev = -99, shifted = false, accCols = [];
  ns.forEach(n => {
    const d = M.diat(n);
    shifted = (d - prev === 1) && !shifted;
    prev = d;
    const y = M.noteY(d, clef, top, s), hx = x + (shifted ? hw : 0);
    g.append(M.glyph(head, hx, y, s, opt.color || 'currentColor'));
    if (n.a !== 0 || opt.naturals) {
      let col = 0; while (accCols.some(([c, dd]) => c === col && Math.abs(dd - d) < 6)) col++;
      accCols.push([col, d]);
      g.append(M.glyph(M.GL.acc[n.a], x - (1.3 + col * 1.15) * s, y, s, opt.color || 'currentColor'));
    }
  });
  return g;
};

/* ---------- son (synthèse Web Audio, aucun échantillon externe) ---------- */
M.audio = {
  ctx: null,
  init() {
    try { if (navigator.audioSession && !M.mic.on) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      const c = this.ctx = new AC();
      this.out = c.createDynamicsCompressor(); this.out.threshold.value = -12; this.out.connect(c.destination);
      const amps = [0, 1, 0.42, 0.26, 0.16, 0.1, 0.06, 0.035, 0.02, 0.012];
      this.wave = c.createPeriodicWave(new Float32Array(amps.length), new Float32Array(amps));
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  /* joue une note (piano synthétique) ; renvoie une fonction pour la relâcher */
  note(midi, { dur = 2.2, vel = 0.5, when = 0 } = {}) {
    const c = this.init(); if (!c) return () => {};
    const t = Math.max(c.currentTime, when), f = 440 * 2 ** ((midi - 69) / 12);
    const g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(16000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2.2), t + 1.2);
    const v = vel * Math.min(1, 0.55 + 220 / f * 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const oscs = [0, 3].map(cents => { const o = c.createOscillator(); o.setPeriodicWave(this.wave); o.frequency.value = f; o.detune.value = cents; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); return o; });
    lp.connect(g); g.connect(this.out);
    let done = false;
    return () => { if (done) return; done = true; const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0.0001, n, 0.08); oscs.forEach(o => { try { o.stop(n + 0.5); } catch (e) {} }); };
  },
  click(when, accent) {
    const c = this.init(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = accent ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(accent ? 0.6 : 0.35, when + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g); g.connect(this.out); o.start(when); o.stop(when + 0.06);
  }
};
/* débloque le son au premier toucher (exigence iOS) */
addEventListener('pointerdown', () => M.audio.init(), { once: true, capture: true });

/* ---------- métronome (planification précise Web Audio) ---------- */
M.metronome = ({ bpm = 80, beats = 4, onBeat, click = true }) => {
  const c = M.audio.init(); if (!c) return { stop() {}, set() {} };
  let next = c.currentTime + 0.12, beat = 0, timers = [], cfg = { bpm, beats, click };
  const tick = setInterval(() => {
    while (next < c.currentTime + 0.15) {
      const b = beat, t = next;
      if (cfg.click) M.audio.click(t, b % cfg.beats === 0);
      timers.push(setTimeout(() => onBeat && onBeat(b), Math.max(0, (t - c.currentTime) * 1000)));
      if (timers.length > 64) timers = timers.slice(-32);
      beat++; next += 60 / cfg.bpm;
    }
  }, 25);
  return { stop() { clearInterval(tick); timers.forEach(clearTimeout); }, set(o) { Object.assign(cfg, o); } };
};

/* ---------- micro : détection des notes jouées (100 % local) ----------
   Le son est analysé en mémoire (spectre -> 12 classes de hauteur), jamais enregistré ni transmis. */
M.mic = {
  on: false,
  async start() {
    const c = M.audio.init();
    if (!c || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Micro non disponible sur cet appareil');
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    this.src = c.createMediaStreamSource(this.stream);
    this.an = c.createAnalyser(); this.an.fftSize = 8192; this.an.smoothingTimeConstant = 0.55;
    this.src.connect(this.an);
    this.buf = new Float32Array(this.an.frequencyBinCount);
    this.on = true;
  },
  stop() {
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    try { this.src && this.src.disconnect(); } catch (e) {}
    this.stream = this.src = this.an = null; this.on = false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  },
  /* renvoie {chroma: 12 valeurs 0..1, level: dB du pic le plus fort} */
  chroma() {
    if (!this.an) return null;
    const b = this.buf, an = this.an; an.getFloatFrequencyData(b);
    const hz = an.context.sampleRate / an.fftSize, i0 = Math.ceil(55 / hz), i1 = Math.min(b.length - 2, Math.floor(2400 / hz));
    let peaks = [], level = -200;
    for (let i = i0; i <= i1; i++) {
      const v = b[i]; if (v > level) level = v;
      if (v < -82 || v <= b[i - 1] || v < b[i + 1]) continue;
      const p = 0.5 * (b[i - 1] - b[i + 1]) / (b[i - 1] - 2 * v + b[i + 1] || 1);
      peaks.push({ f: (i + p) * hz, a: 10 ** (v / 20) });
    }
    const maxA = Math.max(1e-9, ...peaks.map(p => p.a));
    peaks = peaks.filter(p => p.a > maxA * 0.06);
    const ch = new Array(12).fill(0);
    for (const p of peaks) {
      let w = p.a;
      for (const q of peaks) { if (q.f >= p.f * 0.97 || p.a > q.a * 0.5) continue; const r = p.f / q.f, n = Math.round(r); if (n >= 3 && n <= 9 && n !== 4 && n !== 8 && Math.abs(r - n) < 0.025 * n) { w *= 0.25; break; } }
      const m = 69 + 12 * Math.log2(p.f / 440), dev = Math.abs(m - Math.round(m));
      if (dev > 0.38) continue;
      ch[((Math.round(m) % 12) + 12) % 12] += w * (1 - dev * 1.6) * Math.sqrt(440 / Math.max(p.f, 80));
    }
    const mx = Math.max(...ch) || 1;
    return { chroma: ch.map(v => v / mx), level };
  }
};

/* ---------- police : attendre Bravura avant de dessiner ---------- */
M.ready = (document.fonts && document.fonts.load ? document.fonts.load('40px Bravura', '') : Promise.resolve()).catch(() => {});
