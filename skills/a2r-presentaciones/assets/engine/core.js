// Core: tokens A2R, easing, tipografía y primitivas de dibujo. Es el motor fijo de las presentaciones A2R:
// no se toca por presentación; el contenido vive en deck.js.
// Logical stage: 1920×1080. Every slide draws in that space; main.js scales it to the screen.
const W = 1920, H = 1080;

// A2R palette (brandbook, June 2025). blueLite / blueDeep / blueNight come from the brand's own shader presets
// (highlightColor #739AF8) and its reduced-motion gradient (#1e50c8 → #162d6b).
const C = {
  blue: '#2764F4', blueLite: '#739AF8', blueDeep: '#1E50C8', blueNight: '#162D6B',
  silver: '#FBFCFD', black: '#111218', white: '#FFFFFF',
  g200: '#F1F1F1', g300: '#E6E6E9', g400: '#D0D0D4', g500: '#C6C6CA', g600: '#9F9FA4', g700: '#6F6F75', g800: '#35363B', g900: '#1E1F24', g950: '#121316',
  green: '#A1E8C9', yellow: '#F7FF8E', orange: '#FFCDBF',
};

// Themes: what text, lines and panels look like on each background. A slide declares theme: 'dark' | 'blue' | 'light'
// (or an array per step); main.js sets TH before calling its draw, so the same primitives adapt to the room.
const THEMES = {
  dark: { name: 'dark', ink: C.silver, ink2: C.g500, dim: C.g600, faint: C.g700, hi: C.blue, hiText: C.blueLite, line: C.g800, panel: 'rgba(30,31,36,0.86)', panelLine: 'rgba(255,255,255,0.10)', node: C.silver, bg: C.black },
  blue: { name: 'blue', ink: C.white, ink2: C.white, dim: C.white, faint: C.white, hi: C.white, hiText: C.white, line: 'rgba(255,255,255,0.22)', panel: 'rgba(17,18,24,0.30)', panelLine: 'rgba(255,255,255,0.28)', node: C.white, bg: C.blue },
  light: { name: 'light', ink: C.black, ink2: C.g800, dim: C.g700, faint: C.g600, hi: C.blue, hiText: C.blue, line: C.g300, panel: C.white, panelLine: C.g300, node: C.black, bg: C.silver },
};
let TH = THEMES.dark;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  lin: x => x,
  oc: x => 1 - (1 - x) ** 3,
  ic: x => x ** 3,
  ioc: x => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  oq: x => 1 - (1 - x) ** 5,
  oe: x => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)),
  ie: x => (x <= 0 ? 0 : 2 ** (10 * x - 10)),
  ioe: x => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2),
  ob: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  ob2: x => { const c1 = 2.6, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  el: x => (x === 0 ? 0 : x === 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
  ios: x => -(Math.cos(Math.PI * x) - 1) / 2,
};
const ease = (t, a, b, fn = E.oe) => fn(seg(t, a, b));
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// hash(n): the second value of rng(n * 9301 + 49297), inlined (no closure per call: it runs ~100k times a frame).
function hash(n) {
  let a = (n * 9301 + 49297) >>> 0;
  a = (a + 0x6d2b79f5) | 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Value noise. The lattice values hash(k + seed · 101) are read from a table per seed (built once) instead of hashed
// every call: the particles ask for it ~50k times a frame. Same values; past the table it falls back to hashing.
const _nt = new Map(), NT = 65536;
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  let tb = _nt.get(seed);
  if (!tb) { tb = new Float64Array(NT + 1); for (let k = 0; k <= NT; k++) tb[k] = hash(k + seed * 101); _nt.set(seed, tb); }
  if (i >= 0 && i < NT) return (tb[i] + (tb[i + 1] - tb[i]) * u) * 2 - 1;
  return lerp(hash(i + seed * 101), hash(i + 1 + seed * 101), u) * 2 - 1;
}

// Typography: Faculty Glyphic (display, Regular only), Plus Jakarta Sans (text), JetBrains Mono (code and data).
const F = {
  d: s => `400 ${s}px "Faculty Glyphic", Georgia, serif`,
  s: (s, w = 400, i = false) => `${i ? 'italic ' : ''}${w} ${s}px "Plus Jakarta Sans", system-ui, sans-serif`,
  m: (s, w = 400) => `${w} ${s}px "JetBrains Mono", ui-monospace, monospace`,
};
const sizeOf = f => +(/(\d+(?:\.\d+)?)px/.exec(f)[1]);

function T(ctx, s, x, y, f, col, o = {}) {
  if (o.fit) f = fitF(ctx, s, f, o.fit, o.ls || 0);
  ctx.save();
  ctx.font = f; ctx.fillStyle = col; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  ctx.letterSpacing = (o.ls || 0) + 'px';
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.glow) { ctx.shadowColor = o.glowCol || col; ctx.shadowBlur = o.glow; }
  ctx.fillText(s, x, y);
  ctx.restore();
}
const _mwc = new Map();
function mw(ctx, s, f, ls = 0) {
  const k = f + '|' + ls + '|' + s; let v = _mwc.get(k); if (v !== undefined) return v;
  ctx.save(); ctx.font = f; ctx.letterSpacing = ls + 'px'; v = ctx.measureText(s).width; ctx.restore();
  if (_mwc.size > 20000) _mwc.clear(); _mwc.set(k, v); return v;
}
const scaleFont = (f, k) => f.replace(/(\d+(?:\.\d+)?)px/, (_, n) => (+n * k).toFixed(1) + 'px');
function fitF(ctx, s, f, maxW, ls = 0) { const w = mw(ctx, s, f, ls); return w > maxW ? scaleFont(f, maxW / w * 0.99) : f; }
function fitSegs(ctx, segs, maxW) {
  const w = layoutRich(ctx, segs, 0).width; if (w <= maxW) return segs;
  const k = maxW / w * 0.99; return segs.map(g => ({ ...g, f: scaleFont(g.f, k) }));
}
// Uppercase overline / label in Plus Jakarta Sans (brand: overlines and buttons are always uppercase).
function over(ctx, s, x, y, col = TH.dim, o = {}) { T(ctx, s.toUpperCase(), x, y, F.s(o.size || 18, o.w || 600), col, { ls: o.ls ?? 3.2, align: o.align, alpha: o.alpha }); }

// Rich segments [{s, f, c, ls}] → words with positions.
function layoutRich(ctx, segs, x, align = 'left') {
  const words = []; let cx = 0;
  segs.forEach((sg, si) => {
    for (const p of sg.s.split(/(\s+)/)) {
      if (!p) continue;
      const w = mw(ctx, p, sg.f, sg.ls || 0);
      if (!/^\s+$/.test(p)) words.push({ s: p, f: sg.f, c: sg.c, ls: sg.ls || 0, x: cx, w, glow: sg.glow, hi: sg.hi, si });
      cx += w;
    }
  });
  const off = align === 'center' ? -cx / 2 : align === 'right' ? -cx : 0;
  for (const w of words) w.x += x + off;
  return { words, width: cx, left: x + off };
}

// Word-by-word animated line. t: seconds since its cue; mode: mask | rise | fade | blur
function rich(ctx, segs, x, y, t, o = {}) {
  const { align = 'left', stagger = 0.055, dur = 0.85, mode = 'mask', fn = E.oe, delay = 0 } = o;
  if (o.maxW) segs = fitSegs(ctx, segs, o.maxW);
  const L = layoutRich(ctx, segs, x, align);
  L.words.forEach((w, i) => {
    const p = fn(seg(t, delay + i * stagger, delay + i * stagger + dur));
    if (p <= 0) return;
    const sz = sizeOf(w.f);
    ctx.save();
    if (mode === 'mask') {
      // marca: el texto entra deslizándose en horizontal dentro de su máscara (película de marca A2R)
      ctx.beginPath(); ctx.rect(w.x - sz * 0.15, y - sz * 1.15, w.w + sz * 0.3, sz * 1.62); ctx.clip();
      ctx.globalAlpha *= clamp(p * 1.8);
      T(ctx, w.s, w.x + (1 - p) * sz * 0.9, y, w.f, w.c, { ls: w.ls, glow: w.glow });
    } else if (mode === 'rise') {
      ctx.globalAlpha *= p; T(ctx, w.s, w.x, y + (1 - p) * sz * 0.6, w.f, w.c, { ls: w.ls, glow: w.glow });
    } else if (mode === 'blur') {
      ctx.globalAlpha *= p;   // marca: sin desenfoque, el texto siempre nítido
      T(ctx, w.s, w.x + (1 - p) * 30, y, w.f, w.c, { ls: w.ls, glow: w.glow });
    } else { ctx.globalAlpha *= p; T(ctx, w.s, w.x, y, w.f, w.c, { ls: w.ls, glow: w.glow }); }
    ctx.restore();
  });
  // highlighted runs get one box-frame selection that settles on them (the brand's editing frame)
  if (o.select !== false) {
    const ws = L.words; let a = 0;
    while (a < ws.length) {
      if (!ws[a].hi) { a++; continue; }
      let b = a; while (b + 1 < ws.length && ws[b + 1].hi && ws[b + 1].si === ws[a].si) b++;
      const sz = sizeOf(ws[a].f), x0 = ws[a].x - sz * 0.08, x1 = ws[b].x + ws[b].w + sz * 0.08;
      const q = E.oc(seg(t, delay + b * stagger + 0.35, delay + b * stagger + 0.95));
      if (q > 0) selectBox(ctx, x0, y - sz * 0.86, x1 - x0, sz * 1.12, q, ws[a].c, o.now);
      a = b + 1;
    }
  }
  return L;
}

// Title helper: '*' toggles the highlight colour (brand: highlight keywords in Core Blue; white on blue).
function emph(str, size, base, acc) {
  base = base || (TH.base || TH.ink); acc = acc || TH.hiText || TH.hi;   // marca: en oscuro, azul claro legible (6,9:1)
  return str.split('*').map((s, i) => ({ s, f: F.d(size), c: i % 2 ? acc : base, hi: i % 2 === 1 })).filter(x => x.s);
}

// Wrap a plain string into lines for a font and width.
function wrap(ctx, s, f, width) {
  const out = [];
  for (const para of s.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    for (const w of words) { const tryL = line ? line + ' ' + w : w; if (mw(ctx, tryL, f) > width && line) { out.push(line); line = w; } else line = tryL; }
    out.push(line);
  }
  return out;
}
// A wrapped paragraph revealed line by line. Returns its height.
function para(ctx, s, x, y, width, f, col, t, o = {}) {
  const lh = o.lh || sizeOf(f) * 1.5, lines = wrap(ctx, s, f, width);
  lines.forEach((ln, i) => {
    const p = E.oe(seg(t, (o.delay || 0) + i * (o.stagger ?? 0.07), (o.delay || 0) + i * (o.stagger ?? 0.07) + 0.8));
    if (p <= 0) return;
    ctx.save(); ctx.globalAlpha *= p;
    T(ctx, ln, x, y + i * lh + (1 - p) * 18, f, col, { align: o.align });
    ctx.restore();
  });
  return lines.length * lh;
}
// Body copy in the brand paragraph style.
function body(ctx, s, x, y, width, t, o = {}) { return para(ctx, s, x, y, width, F.s(o.size || 26, o.w || 400), o.col || TH.ink2, t, { delay: o.delay ?? 0.45, lh: o.lh, align: o.align }); }

// Decoding text: characters scramble before settling (mono labels, data).
const GLY = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/';
function decode(ctx, s, x, y, f, col, t, o = {}) {
  if (o.fit) f = fitF(ctx, s, f, o.fit, o.ls || 0);
  const dur = o.dur ?? 0.6, per = o.per ?? 0.025, now = o.now ?? t;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const p = seg(t, i * per, i * per + dur);
    if (p <= 0) break;
    out += p >= 1 || s[i] === ' ' ? s[i] : GLY[Math.floor(hash(i * 13 + Math.floor(now * 30)) * GLY.length)];
  }
  T(ctx, out, x, y, f, col, { ls: o.ls || 0, align: o.align, glow: o.glow });
}

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// ── The Box Frame (brandbook pp. 36-37): an outline with four square nodes, the editing frame used to select text.
// p 0..1 draws it in: the nodes snap to the corners, then the edges run between them.
function boxFrame(ctx, x, y, w, h, p, o = {}) {
  if (p <= 0) return;
  const col = o.col || TH.node, X = o.node || 9, lw = o.lw || 1.4;
  const pn = E.ob(seg(p, 0, 0.45)), pl = E.ioc(seg(p, 0.25, 1));
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.fill) { ctx.save(); ctx.globalAlpha *= pl; ctx.fillStyle = o.fill; ctx.fillRect(x, y, w, h); ctx.restore(); }
  ctx.strokeStyle = o.lineCol || col; ctx.lineWidth = lw; ctx.globalAlpha *= o.lineAlpha ?? 0.9;
  ctx.beginPath();
  // edges grow out of each node toward the middle of the side
  const hw = w / 2 * pl, hh = h / 2 * pl;
  ctx.moveTo(x, y); ctx.lineTo(x + hw, y); ctx.moveTo(x + w, y); ctx.lineTo(x + w - hw, y);
  ctx.moveTo(x, y + h); ctx.lineTo(x + hw, y + h); ctx.moveTo(x + w, y + h); ctx.lineTo(x + w - hw, y + h);
  ctx.moveTo(x, y); ctx.lineTo(x, y + hh); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h - hh);
  ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + hh); ctx.moveTo(x + w, y + h); ctx.lineTo(x + w, y + h - hh);
  ctx.stroke();
  ctx.globalAlpha /= o.lineAlpha ?? 0.9;
  ctx.fillStyle = col;
  const s = X * pn;
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
  ctx.restore();
}
// A selection frame that "grabs" a word: thin, with nodes, a soft fill flash.
function selectBox(ctx, x, y, w, h, p, col, now) {
  ctx.save();
  const flash = Math.max(0, 1 - p * 1.4);
  if (flash > 0) { ctx.globalAlpha *= 0.18 * flash; ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.globalAlpha /= 0.18 * flash || 1; }
  boxFrame(ctx, x, y, w, h, p, { col, node: 7, lw: 1.1, lineAlpha: 0.55 });
  ctx.restore();
}

// Card: a panel with the box frame on its corners (brand: corner-square border style for boxes and cards).
function card(ctx, x, y, w, h, p, o = {}) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(p * 2);
  if (o.shadow !== false && TH.name !== 'light') { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16; }
  ctx.fillStyle = o.fill || TH.panel; ctx.fillRect(x, y, w, h);
  ctx.shadowColor = 'transparent';
  if (o.blur) { /* reserved */ }
  ctx.restore();
  boxFrame(ctx, x, y, w, h, p, { col: o.col || TH.node, lineCol: o.lineCol || TH.panelLine, node: o.node || 8, lineAlpha: 1 });
}

// Tag (brand: outlined pill, uppercase Plus Jakarta Sans, transparent fill). Returns its width.
function tag(ctx, x, y, label, p, o = {}) {
  if (p <= 0) return 0;
  const f = o.f || F.s(o.size || 16, 600), ls = o.ls ?? 2.4, h = o.h || 40, tw = mw(ctx, label.toUpperCase(), f, ls) + (o.pad ?? 44);
  const col = o.col || TH.ink;
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.6);
  const sc = 0.85 + 0.15 * E.ob(clamp(p)); const ox = o.align === 'center' ? x - tw / 2 : o.align === 'right' ? x - tw : x;
  ctx.translate(ox + tw / 2, y); ctx.scale(sc, sc); ctx.translate(-tw / 2, 0);
  rrect(ctx, 0, -h / 2, tw, h, h / 2);
  if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); } else if (o.bg) { ctx.fillStyle = o.bg; ctx.fill(); }
  if (!o.fill) { ctx.strokeStyle = o.stroke || col; ctx.lineWidth = 1.3; ctx.stroke(); }
  T(ctx, label.toUpperCase(), tw / 2, sizeOf(f) * 0.36, f, o.fill ? (o.textCol || C.black) : col, { ls, align: 'center' });
  ctx.restore();
  return tw;
}

// Kicker (overline with a node) + title, animated in from t. Returns the title layout.
function head(ctx, t, kicker, title, o = {}) {
  const x = o.x ?? 120, y = o.y ?? 150, size = o.size || 64;
  const pk = ease(t, 0, 0.7);
  if (kicker) {
    ctx.save(); ctx.globalAlpha *= pk;
    const n = 10 * E.ob(clamp(t * 2.2));
    ctx.fillStyle = o.kc || TH.hi === C.white ? (o.kc || C.white) : (o.kc || C.blue); ctx.fillRect(x, y - 33, n, n);
    decode(ctx, kicker.toUpperCase(), x + (o.align === 'center' ? 0 : 26), y - 22, F.s(18, 600), o.kc || TH.dim, t, { ls: 3.6, per: 0.018, align: o.align });
    ctx.restore();
  }
  const segs = typeof title === 'string' ? emph(title, size) : title;
  const lines = Array.isArray(segs[0]) ? segs : [segs];
  let L = null; const rows = [];
  lines.forEach((ln, i) => { const yy = y + size + 10 + i * size * 1.18; L = rich(ctx, ln, x, yy, t, { delay: 0.12 + i * 0.12, stagger: 0.05, dur: 0.85, align: o.align, maxW: o.maxW || W - x - 100, now: o.now }); rows.push({ words: L.words, y: yy }); });
  if (L) L.rows = rows;   // todas las líneas, para las marcas a mano
  return L;
}
// Two-line title: "line one|line *two*".
const title2 = (s, size) => s.split('|').map(l => emph(l, size));

// A window-like panel (code / app / terminal).
function panel(ctx, x, y, w, h, title, o = {}) {
  ctx.save();
  if (TH.name !== 'light') { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 18; }
  rrect(ctx, x, y, w, h, o.r ?? 14); ctx.fillStyle = o.bg || (TH.name === 'light' ? C.white : 'rgba(17,18,24,0.93)'); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = o.stroke || (TH.name === 'light' ? C.g300 : 'rgba(255,255,255,0.09)'); ctx.lineWidth = 1.4; ctx.stroke();
  if (title !== null) {
    for (let i = 0; i < 3; i++) { ctx.fillStyle = TH.name === 'light' ? C.g400 : C.g700; ctx.beginPath(); ctx.arc(x + 26 + i * 20, y + 25, 5.5, 0, TAU); ctx.fill(); }
    if (title) T(ctx, title, x + 96, y + 31, F.m(16, 500), TH.name === 'light' ? C.g700 : C.g600);
    ctx.fillStyle = TH.name === 'light' ? C.g300 : 'rgba(255,255,255,0.07)'; ctx.fillRect(x, y + 50, w, 1);
  }
  ctx.restore();
}

// Syntax colours for code panels (dark panels): keys, strings, numbers, comments, keywords.
const SY = { k: '#739AF8', s: '#A1E8C9', n: '#F7FF8E', c: '#6F6F75', p: '#C6C6CA', w: '#FBFCFD', o: '#FFCDBF', b: '#2764F4' };
// Typed code: lines = [[ [text, color], ... ], ...]. t: seconds since start; cps chars per second.
function code(ctx, lines, x, y, t, o = {}) {
  if (o.maxW) { const g = o.gutter ?? 46, longest = Math.max(...lines.map(l => mw(ctx, l.map(p => p[0]).join(''), F.m(o.size || 22, 400)))); if (g + longest > o.maxW) o = { ...o, size: (o.size || 22) * (o.maxW - g) / longest * 0.98 }; }
  const f = F.m(o.size || 22, 400), lh = o.lh || (o.size || 22) * 1.62, cps = o.cps || 70;
  let budget = Math.max(0, t) * cps, lastX = x, lastY = y, done = true;
  lines.forEach((ln, i) => {
    let cx = x + (o.gutter ?? 46); const ly = y + i * lh;
    if (o.gutter !== 0 && budget > 0) T(ctx, String(i + 1).padStart(2, ' '), x, ly, F.m((o.size || 22) - 4), C.g700);
    for (const [s, c] of ln) {
      if (budget <= 0) { done = false; break; }
      const take = s.slice(0, Math.ceil(budget)); budget -= s.length;
      T(ctx, take, cx, ly, f, c || SY.p); cx += mw(ctx, take, f); lastX = cx; lastY = ly;
    }
    if (budget > 0) budget -= 4;
  });
  if (o.cursor !== false && (Math.floor((o.now ?? t) * 2.2) % 2 === 0 || !done)) { ctx.fillStyle = o.cursorCol || C.blue; ctx.fillRect(lastX + 3, lastY - (o.size || 22) * 0.85, 3, (o.size || 22) * 1.05); }
  return done;
}
// Tiny syntax highlighter for one-line strings: "key": "value", numbers, punctuation. Good for JSON/YAML/Liquid.
function hl(line) {
  const out = []; const re = /(\/\/.*$|#.*$)|("(?:[^"\\]|\\.)*"\s*:)|("(?:[^"\\]|\\.)*")|(\{%-?|-?%\}|\{\{|\}\})|\b(true|false|null|if|else|elsif|endif|for|endfor|in|unless|endunless|assign|case|when|endcase|const|let|await|async|function|return|new|import|from|export|window|POST|GET|PUT|DELETE|PATCH)\b|(\b\d+(?:\.\d+)?\b)|([^"#/{}%\d]+|.)/g;
  let m; while ((m = re.exec(line))) {
    if (m[1]) out.push([m[1], SY.c]); else if (m[2]) out.push([m[2], SY.k]); else if (m[3]) out.push([m[3], SY.s]);
    else if (m[4]) out.push([m[4], SY.o]); else if (m[5]) out.push([m[5], SY.k]); else if (m[6]) out.push([m[6], SY.n]); else out.push([m[7], SY.p]);
  }
  return out;
}
const hlLines = src => src.split('\n').map(hl);

// Arrow with flowing pulses (p: draw-in 0..1, now: for flow).
function flowArrow(ctx, x1, y1, x2, y2, p, now, col = C.blue, o = {}) {
  if (p <= 0) return;
  const bend = o.bend || 0;
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const pt = u => [(1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2];
  const e = E.ioc(clamp(p)), N = 48;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = o.w || 2; ctx.globalAlpha *= o.alpha ?? 0.4;
  if (o.dash) ctx.setLineDash(o.dash);
  ctx.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = pt(i / N * e); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha /= o.alpha ?? 0.4;
  if (e >= 1 && o.n !== 0) {
    for (let k = 0; k < (o.n || 3); k++) {
      const u = ((now * (o.speed || 0.45) + k / (o.n || 3) + (o.phase || 0)) % 1);
      const [x, y] = pt(u);
      ctx.globalAlpha = Math.sin(u * Math.PI) * (o.pulse ?? 1);
      glow(ctx, x, y, o.glowR || 14, o.glowCol || col, 1);
      ctx.fillStyle = o.dot || '#fff'; ctx.fillRect(x - 2.5, y - 2.5, 5, 5);   // square packets: the brand's node
      ctx.globalAlpha = 1;
    }
  }
  if (o.head !== false) {
    const [hx, hy] = pt(e), [px, py] = pt(Math.max(0, e - 0.02)), a = Math.atan2(hy - py, hx - px);
    ctx.translate(hx, hy); ctx.rotate(a); ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-11, -7); ctx.lineTo(-7, 0); ctx.lineTo(-11, 7); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// Point on the same quadratic as flowArrow (to attach things to a moving packet).
function arrowPt(x1, y1, x2, y2, u, bend = 0) {
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
  return [(1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2];
}

// Spanish number format.
const fmt = n => Math.round(n).toLocaleString('es-ES').replace(/ /g, '.');
// Odometer: rolling digits.
function odometer(ctx, value, x, y, f, col, o = {}) {
  const s = o.text || fmt(value), sz = sizeOf(f), align = o.align || 'left';
  const total = mw(ctx, s, f, o.ls || 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 10, y - sz * 0.95, total + 40, sz * 1.25); ctx.clip();
  const frac = value - Math.floor(value);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], cw = mw(ctx, ch, f, o.ls || 0);
    if (i === s.length - 1 && /\d/.test(ch) && o.roll !== false) {
      const d = +ch, n = (d + 1) % 10, off = E.ioc(frac) * sz * 1.1;
      T(ctx, String(d), cx, y - off, f, col, { ls: o.ls, glow: o.glow }); T(ctx, String(n), cx, y - off + sz * 1.1, f, col, { ls: o.ls, glow: o.glow });
    } else T(ctx, ch, cx, y, f, col, { ls: o.ls, glow: o.glow });
    cx += cw;
  }
  ctx.restore();
  return total;
}

// Soft radial glow: desactivado por marca (sin halos ni degradados detrás del contenido). Se mantiene la firma.
function glow(ctx, x, y, r, col, a = 1) { return; }
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mixc = (a, b, k, al = 1) => { const A = hexRGB(a), B = hexRGB(b); return `rgba(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')},${al})`; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// ── The A2R logo as vector paths (assets/logos/svg/LogoMark_*.svg, viewBox 500.719 × 170.056).
// The symbol is the "R" body plus the circle; the wordmark is a · 2 · r.
const LOGO = {
  w: 500.719, h: 170.056, symW: 151.758,
  R: new Path2D('m120.605,60.86c3.095-9.347,3.123-19.438.079-28.802-3.044-9.364-9.001-17.509-17.001-23.249C95.683,3.069,86.004-.113,76.159.003H3.444v57.226h77.071l11.409,32.76c.033-.011.063-.025.096-.036l27.697,76.731h32.041v-82.669h-48.28c8.031-5.696,14.032-13.809,17.127-23.156Z'),
  circle: [45.733, 124.323, 45.733],
  a: new Path2D('m275.542,22.829c-7.21-3.6-15.51-5.4-24.91-5.4-7.37,0-14.41,1.33-21.15,3.99-6.74,2.51-12.690,6.03-17.86,10.58-4.91,4.3-11.58,14.46-12.55,22.77l23.792.005c1.463-6.079,3.366-8.879,7.648-12.605,4.495-3.91,12.36-6.18,19.88-6.18,8.46,0,15.28,2.27,20.45,6.82,5.32,4.38,7.99,10.18,7.99,17.39v6.03l-44.18,7.36c-9.4,1.57-17.16,4.23-23.27,7.99-5.95,3.76-10.41,8.38-13.39,13.87-2.82,5.32-4.23,11.35-4.23,18.090,0,7.05,1.8,13.24,5.4,18.56,3.61,5.33,8.54,9.56,14.81,12.7,6.42,2.97,13.71,4.46,21.85,4.46,7.21,0,13.87-1.1,19.98-3.29,4.178-1.497,8.319-3.377,11.987-5.898,2.019-1.387,3.909-2.962,5.634-4.7,1.832-1.845,3.344-3.926,4.749-6.202v16.646l20.85.014.02-85.63c0-8.46-2.12-15.91-6.35-22.33-4.070-6.42-9.79-11.43-17.15-15.040Zm3.29,69.56c0,7.36-1.73,14.02-5.17,19.98-3.45,5.95-8.23,10.73-14.34,14.33-6.11,3.45-13.31,5.17-21.62,5.17-6.58,0-12.06-1.8-16.45-5.41-4.23-3.76-6.34-8.3-6.34-13.62,0-5.64,1.88-10.42,5.64-14.34,3.92-3.92,10.1-6.66,18.56-8.22l39.72-6.66v8.77Z'),
  two: new Path2D('m369.43,105.169c7.845-6.643,15.243-13.798,22.142-21.418l.963-1.111c3.882-4.31,7.073-9.195,9.458-14.481l.35-.883c1.605-4.125,2.439-8.51,2.458-12.936.136-6.792-1.815-13.462-5.592-19.11l-.375-.548c-3.954-5.488-9.327-9.798-15.54-12.468l-.668-.297c-6.833-2.969-15.014-4.478-24.299-4.478-8.366-.178-16.664,1.538-24.274,5.018l-.749.368c-6.221,3.038-11.462,7.765-15.125,13.641l-.348.578c-3.1,5.417-4.868,11.495-5.157,17.73h23.795c.278-2.968,1.13-5.854,2.51-8.497,1.807-3.338,4.56-6.066,7.914-7.842l.571-.3c3.341-1.624,7.017-2.439,10.731-2.378,3.895-.062,7.75.801,11.246,2.518l.598.316c3.054,1.656,5.61,4.094,7.41,7.065l.338.574c1.766,3.266,2.652,6.936,2.572,10.649.025,3.681-.779,7.321-2.352,10.649l-.295.591c-1.648,3.127-3.712,6.016-6.137,8.588l-1.026,1.083c-2.415,2.512-5.275,5.263-8.504,8.187l-47.526,41.607v18.23h91.907v-19.167l-62.044.178,25.044-21.657Z'),
  r: new Path2D('m474.038,20.87c-13.999.016-27.419,5.584-37.318,15.482-9.898,9.898-15.466,23.319-15.482,37.318v72.145h20.869v-72.145c.01-8.466,3.377-16.582,9.363-22.568,5.986-5.986,14.103-9.353,22.568-9.363h26.68v-20.869h-26.68Z'),
};
// The symbol (R + circle), centred at cx, cy with height h. o.split 0..1 pulls the two pieces apart (the spinner's
// motion), o.rot turns them; o.stroke draws it as an outline (construction line) instead of a fill.
function logoSymbol(ctx, cx, cy, h, col = C.white, o = {}) {
  const k = h / LOGO.h, sp = o.split || 0;
  ctx.save(); ctx.translate(cx - LOGO.symW * k / 2, cy - h / 2); ctx.scale(k, k);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = (o.lw || 1.5) / k;
  ctx.save(); ctx.translate(76 + sp * 40, 85 - sp * 30); ctx.rotate((o.rot || 0) * sp); ctx.translate(-76, -85);
  o.stroke ? ctx.stroke(LOGO.R) : ctx.fill(LOGO.R); ctx.restore();
  const [ccx, ccy, r] = LOGO.circle;
  ctx.beginPath(); ctx.arc(ccx - sp * 46, ccy + sp * 22, r * (o.circleScale ?? 1), 0, TAU);
  o.stroke ? ctx.stroke() : ctx.fill();
  ctx.restore();
}
// The full logomark, left-aligned at x, vertically centred at cy, height h. o.p 0..1 reveals it: an outline is traced
// (construction lines), then the shapes fill in from the symbol to the "r" (after the brand's Logo Reveal film).
function logoMark(ctx, x, cy, h, col = C.white, o = {}) {
  const k = h / LOGO.h, p = o.p ?? 1;
  ctx.save(); ctx.translate(x, cy - h / 2); ctx.scale(k, k);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  const parts = [['R', LOGO.R], ['c', null], ['a', LOGO.a], ['2', LOGO.two], ['r', LOGO.r]];
  parts.forEach(([id, path], i) => {
    const pin = seg(p, 0.05 + i * 0.07, 0.5 + i * 0.07), pf = E.oc(seg(p, 0.45 + i * 0.09, 0.75 + i * 0.06));
    if (pin <= 0) return;
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 1.2 / k; ctx.globalAlpha *= (1 - pf) * 0.9;
    ctx.setLineDash([2000, 2000]); ctx.lineDashOffset = 2000 * (1 - E.ioc(pin));
    if (path) ctx.stroke(path); else { ctx.beginPath(); ctx.arc(LOGO.circle[0], LOGO.circle[1], LOGO.circle[2], -Math.PI / 2, -Math.PI / 2 + TAU * E.ioc(pin)); ctx.stroke(); }
    ctx.restore();
    if (pf > 0) {
      ctx.save(); ctx.globalAlpha *= pf; ctx.fillStyle = col;
      if (path) ctx.fill(path); else { ctx.beginPath(); ctx.arc(LOGO.circle[0], LOGO.circle[1], LOGO.circle[2] * E.ob(pf), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  });
  ctx.restore();
  return LOGO.w * k;
}

// Images registry (filled by main.js).
const IMG = {};
function loadImg(key, src, tries = 3) {
  return new Promise(res => { const i = new Image(); i.onload = () => { IMG[key] = i; res(i); }; i.onerror = () => (tries > 1 ? setTimeout(() => loadImg(key, src, tries - 1).then(res), 300) : res(null)); i.src = src; });
}
// Iconos: los 9 de marca (PNG blanco @4x: 'Arrow Right', 'Chart', 'Check', 'Download', 'Power', 'Search', 'Sparks',
// 'Text Align', 'Text Box') y cualquier icono Phosphor de icons.js por su nombre en PascalCase ('Rocket', 'UsersThree').
const ICONS = ['Arrow Right', 'Chart', 'Check', 'Download', 'Power', 'Search', 'Sparks', 'Text Align', 'Text Box'];
const _tint = new Map(), _ph = new Map();
function icon(ctx, name, cx, cy, size, col = C.white, a = 1) {
  if (typeof PH !== 'undefined' && PH[name]) {
    let p = _ph.get(name); if (!p) { p = new Path2D(PH[name]); _ph.set(name, p); }
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(size / 256, size / 256); ctx.fillStyle = col; ctx.fill(p); ctx.restore();
    return;
  }
  const img = IMG['icon:' + name]; if (!img) return;
  const key = name + col; let c = _tint.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); _tint.set(key, c); }
  ctx.save(); ctx.globalAlpha *= a; ctx.drawImage(c, cx - size / 2, cy - size / 2, size, size); ctx.restore();
}

// La presentación: deck.js (o los layouts de layouts.js) empujan aquí sus diapositivas, en orden.
const SLIDES = [];

// ── Recursos de marca para sustituir las partículas ──────────────────────────────────────────────────────────────
// Columna de Expanding Shapes (cartel «AI Solutions for Real Education»): elipses horizontales que se estrechan hacia
// el centro y vuelven a crecer. p 0..1 las hace aparecer de arriba abajo, cada una abriéndose desde su eje.
const ELLIPSE_HS = [150, 96, 64, 42, 24, 12, 10, 26, 50, 72, 100, 160];
function ellipseColumn(ctx, cx, top, w, totalH, p, col, lite, now = 0) {
  const gap = 11, raw = ELLIPSE_HS.reduce((a, b) => a + b, 0) + gap * (ELLIPSE_HS.length - 1), k = totalH / raw;
  let y = top;
  ctx.save();
  ELLIPSE_HS.forEach((h0, i) => {
    // una vez formadas, las elipses respiran despacio, en ola de arriba abajo (velocidad moderada, como pide el manual)
    const br = p >= 1 ? 1 + 0.16 * Math.sin(now * 0.9 - i * 0.55) : 1;
    const h = h0 * k * br, q = E.oc(seg(p, i * 0.045, i * 0.045 + 0.5));
    if (q > 0) {
      ctx.fillStyle = (i === 1 || i === 7 || i === 11) ? lite : col;
      ctx.beginPath(); ctx.ellipse(cx, y + h / 2, (w / 2) * (0.35 + 0.65 * q), (h / 2) * q, 0, 0, TAU); ctx.fill();
    }
    y += h0 * k + gap * k;
  });
  ctx.restore();
}
// Símbolo sólido revelado por Expanding Shapes: columnas de anchura creciente que se abren en espejo desde el centro.
function symbolReveal(ctx, cx, cy, h, p, col = C.white) {
  const k = h / LOGO.h, w = LOGO.symW * k, x0 = cx - w / 2, n = 6, r = 1.35;
  const base = w * (r - 1) / (Math.pow(r, n) - 1);
  ctx.save(); ctx.beginPath();
  let x = x0;
  for (let i = 0; i < n; i++) {
    const cw = base * Math.pow(r, i), q = E.ioe(seg(p, i * 0.08, i * 0.08 + 0.6)), hh = (h + 20) * q;
    ctx.rect(x - 0.5, cy - hh / 2, cw + 1, hh); x += cw;
  }
  ctx.clip();
  logoSymbol(ctx, cx, cy, h, col);
  ctx.restore();
}

// Construcción del símbolo, como en la película de marca: el Box Frame se cierra sobre él, se traza su contorno
// (líneas de construcción) y después se rellena. p 0..1.
function symbolBuild(ctx, cx, cy, h, p, col = C.white) {
  const k = h / LOGO.h, w = LOGO.symW * k, x0 = cx - w / 2, y0 = cy - h / 2;
  const fr = E.ioe(seg(p, 0, 0.45)), pad0 = 170, pad1 = 44, pad = lerp(pad0, pad1, fr);
  ctx.save(); ctx.globalAlpha *= clamp(p * 6) * (1 - seg(p, 0.86, 1));
  boxFrame(ctx, x0 - pad, y0 - pad, w + pad * 2, h + pad * 2, 1, { col, node: 12, lw: 1.2, lineAlpha: 0.7 });
  ctx.restore();
  const pin = seg(p, 0.12, 0.66), pf = E.oc(seg(p, 0.56, 0.92));
  ctx.save(); ctx.translate(x0, y0); ctx.scale(k, k);
  ctx.strokeStyle = col; ctx.lineWidth = 2 / k;
  if (pin > 0 && pf < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - pf;
    ctx.setLineDash([2000, 2000]); ctx.lineDashOffset = 2000 * (1 - E.ioc(pin)); ctx.stroke(LOGO.R);
    ctx.setLineDash([]);
    const [ccx, ccy, r] = LOGO.circle; ctx.beginPath(); ctx.arc(ccx, ccy, r, -Math.PI / 2, -Math.PI / 2 + TAU * E.ioc(pin)); ctx.stroke();
    ctx.restore();
  }
  if (pf > 0) {
    ctx.globalAlpha *= pf; ctx.fillStyle = col; ctx.fill(LOGO.R);
    const [ccx, ccy, r] = LOGO.circle; ctx.beginPath(); ctx.arc(ccx, ccy, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
