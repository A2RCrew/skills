// Layouts de contenido. Cada layout recibe contenido (textos, datos, imágenes) y construye una diapositiva del motor:
// decide la composición según cuántos elementos hay y su longitud, y la coreografía según el tipo de presentación
// (DECK.type: 'comercial' | 'interna' | 'tutorial'). deck.js solo llama a estas funciones, en orden:
//
//   cover · agenda · chapter · statement · points · steps · metrics · chart · compare · timeline · list · quote ·
//   screen · code · closing
//
// Campos comunes de cualquier layout: id, title (para notas y presentador), chapter, theme, trans, notes, steps
// ('auto' | true | false: un elemento por clic o todos en cascada), mood. Lo que no se indique lo pone el perfil del tipo.

// ── Perfiles por tipo de presentación ────────────────────────────────────────────────────────────────────────────────
// tempo: multiplica los retardos (más alto = más pausado). stepItems: hasta cuántos elementos se revelan uno por clic.
// themes: fondos posibles de cada layout, por preferencia. Se elige el primero que no repite el fondo de la página
//   anterior, así los fondos se combinan solos (azul con fluido, oscuro y claro con retícula), como en el deck de referencia.
// trans: transiciones de las páginas de contenido y de capítulo. Se van turnando sin repetir la de la página anterior.
const PROFILES = {
  comercial: {
    label: 'Presentación comercial', tempo: 1, stepItems: 4, sound: 'full',
    themes: { cover: ['blue'], agenda: ['light', 'dark'], chapter: ['blue', 'dark'], statement: ['dark', 'light', 'blue'], points: ['dark', 'light'], steps: ['dark', 'light'], metrics: ['blue', 'dark', 'light'], chart: ['dark', 'light'], compare: ['light', 'dark'], timeline: ['dark', 'light'], list: ['light', 'dark'], quote: ['light', 'dark', 'blue'], screen: ['light'], code: ['dark'], closing: ['blue'] },
    trans: { content: ['frame', 'cols', 'rows', 'push', 'grid', 'zoom', 'shapes'], chapter: ['shapes', 'ellipses', 'page'] },
  },
  interna: {
    label: 'Presentación interna', tempo: 0.85, stepItems: 0, sound: 'soft',
    themes: { cover: ['blue'], agenda: ['light', 'dark'], chapter: ['dark', 'light'], statement: ['dark', 'light'], points: ['dark', 'light'], steps: ['light', 'dark'], metrics: ['light', 'dark'], chart: ['light', 'dark'], compare: ['light', 'dark'], timeline: ['dark', 'light'], list: ['light', 'dark'], quote: ['light', 'dark'], screen: ['light'], code: ['dark'], closing: ['blue'] },
    trans: { content: ['fade', 'push', 'rows', 'frame', 'grid'], chapter: ['frame', 'ellipses'] },
  },
  tutorial: {
    label: 'Tutorial', tempo: 1.2, stepItems: 6, sound: 'soft',
    themes: { cover: ['blue'], agenda: ['light', 'dark'], chapter: ['blue', 'dark'], statement: ['light', 'dark'], points: ['light', 'dark'], steps: ['dark', 'light'], metrics: ['blue', 'light'], chart: ['light', 'dark'], compare: ['light', 'dark'], timeline: ['dark', 'light'], list: ['light', 'dark'], quote: ['light', 'dark'], screen: ['light'], code: ['dark'], closing: ['blue'] },
    trans: { content: ['shapes', 'push', 'grid', 'rows', 'page', 'frame'], chapter: ['frame', 'ellipses'] },
  },
};
const PRO = PROFILES[DECK.type] || PROFILES.comercial;
const TEMPO = PRO.tempo;
const X0 = 120, XR = W - 120, CW = XR - X0;   // márgenes del escenario
const tt = t => t / TEMPO;                     // tiempo de la coreografía, escalado por el tipo

// ¿Un elemento por clic? 'auto' → sí si caben en el perfil (interna: nunca, salvo que se pida).
function stepped(spec, n) {
  if (spec.steps === true) return true;
  if (spec.steps === false) return false;
  return n > 1 && n <= PRO.stepItems;
}
// Progreso de aparición del elemento i: por clic (paso i) o en cascada dentro del paso 0.
function itemP(S, spec, i, n, base = 0.5, dur = 0.8) {
  return stepped(spec, n) ? S.p(i, 0.15 * TEMPO, dur * TEMPO, E.oe) : S.p(0, (base + i * 0.16) * TEMPO, dur * TEMPO, E.oe);
}
const isCur = (S, spec, i, n) => stepped(spec, n) && S.k === i;

// Título que se parte solo en líneas (respeta '|' como salto manual y los '*' de énfasis entre líneas).
function autoTitle(ctx, s, size, maxW) {
  const lines = [], NB = ' ';
  // el énfasis no se parte entre líneas si cabe en una: sus espacios se vuelven duros mientras se reparte
  s = s.replace(/\*([^*|]+)\*/g, (m, x) => mw(ctx, x, F.d(size)) < maxW * 0.9 ? '*' + x.replace(/ /g, NB) + '*' : m);
  for (const part of s.split('|')) {
    const words = part.split(' '); let line = '', open = false, lineOpen = false;
    const plain = x => x.replace(/\*/g, '');
    for (const w of words) {
      const tryL = line ? line + ' ' + w : w;
      if (line && mw(ctx, plain(tryL), F.d(size)) > maxW) {
        lines.push((lineOpen ? '*' : '') + line + (open ? '*' : '')); lineOpen = open; line = w;
      } else line = tryL;
      open = ((w.match(/\*/g) || []).length % 2 === 1) ? !open : open;
    }
    lines.push((lineOpen ? '*' : '') + line);
  }
  return lines.map(l => emph(l.replace(/\*\*/g, '').replace(new RegExp(NB, 'g'), ' '), size));
}
// Marca a mano sobre palabras del título. mark: ['texto a marcar', 'circle'|'wave'|'under', 'nota al margen'].
// También admite la forma antigua [desde, hasta, tipo, nota], con índices de palabra sobre todo el título.
function titleMark(ctx, Lh, mark, size, p, pn, o = {}) {
  if (!Lh || !mark) return;
  const rows = Lh.rows || [{ words: Lh.words, y: o.y }], norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  let row, w0, w1, kind, note;
  if (typeof mark[0] === 'string') {
    [, kind, note] = mark;
    const want = mark[0].split(/\s+/).map(norm).filter(Boolean);
    for (const r of rows) {
      const ws = r.words.filter(w => norm(w.s));
      for (let i = 0; i + want.length <= ws.length && !row; i++) if (want.every((x, k) => norm(ws[i + k].s) === x)) { row = r; w0 = ws[i]; w1 = ws[i + want.length - 1]; }
      if (row) break;
    }
    if (!row) { console.warn('mark: no encuentro «' + mark[0] + '» en el título'); return; }
  } else {
    [, , kind, note] = mark;
    const all = rows.flatMap(r => r.words.filter(w => norm(w.s)).map(w => ({ w, r })));
    const a = all[Math.min(mark[0], all.length - 1)], b = all[Math.min(mark[1], all.length - 1)];
    row = a.r; w0 = a.w; w1 = b.r === a.r ? b.w : a.r.words[a.r.words.length - 1];
  }
  proofMark(ctx, kind || o.kind || 'under', w0.x - 4, row.y - size * 0.82, w1.x + w1.w - w0.x + 8, size, p, { lw: 3.4, seed: o.seed });
  if (note) marginNote(ctx, note, w1.x + w1.w + 40, row.y - size * 0.9, pn, { size: o.noteSize || 24 });
}
// Cuerpo de título que cabe en maxLines líneas de maxW (baja de 4 en 4 hasta min).
function fitTitle(ctx, s, size, maxW, maxLines = 2, min = 64) {
  let lines = autoTitle(ctx, s, size, maxW);
  while (lines.length > maxLines && size > min) { size -= 4; lines = autoTitle(ctx, s, size, maxW); }
  return { size, lines, h: size + 10 + (lines.length - 1) * size * 1.18 };
}
// Cabecera estándar: kicker (overline con nodo) + título con énfasis. Devuelve la y donde empieza el contenido.
function header(ctx, S, spec, now, o = {}) {
  const size = o.size || spec.size || 64, y = o.y || 150, maxW = o.maxW || CW;
  const lines = autoTitle(ctx, spec.title || '', size, maxW);
  S.L(0, t => head(ctx, tt(t), spec.kicker, lines, { size, y, now, maxW, x: o.x, align: o.align }));
  return y + size + 10 + (lines.length - 1) * size * 1.18 + (o.gap ?? 70);
}
// Texto de apoyo bajo el título.
function lede(ctx, S, s, y, o = {}) {
  if (!s) return 0;
  let h = 0; S.L(0, t => { h = body(ctx, s, o.x ?? X0, y, o.w || 1100, tt(t), { delay: 0.5, size: o.size || 26, col: o.col }); });
  return h || wrap(ctx, s, F.s(o.size || 26), o.w || 1100).length * (o.size || 26) * 1.5;
}
// Cue de sonido por defecto de un paso que revela un elemento.
const revealCue = () => SFX.play('reveal', { gain: 0.26, delay: 0.15 });

// Fondo y transición automáticos: alternan sin repetir los de la página anterior (salvo que la página los fije).
const RHYTHM = { theme: null, trans: { content: -1, chapter: -1 }, last: null, dark: 0 };
function pickTheme(kind, spec) {
  if (spec.theme) return spec.theme;
  const opts = [].concat(PRO.themes[kind] || ['dark']);
  return opts.find(t => t !== RHYTHM.theme) || opts[0];
}
function pickTrans(kind, spec) {
  if (spec.trans) return spec.trans;
  const group = kind === 'chapter' ? 'chapter' : 'content', list = PRO.trans[group];
  let i = (RHYTHM.trans[group] + 1) % list.length;
  if (list[i] === RHYTHM.last && list.length > 1) i = (i + 1) % list.length;
  RHYTHM.trans[group] = i;
  return list[i];
}
// Empuja la diapositiva con los valores del perfil.
function push(kind, spec, sl) {
  if (spec.chapter !== undefined && kind !== 'chapter') CUR_CHAPTER = spec.chapter;   // vale desde esta página en adelante
  const theme = pickTheme(kind, spec), trans = sl.trans || pickTrans(kind, spec);
  RHYTHM.theme = theme; RHYTHM.last = trans;
  const grid = spec.grid ?? (theme === 'blue' ? 0 : theme === 'light' ? 0.85 : [0.5, 0.35, 0.6][RHYTHM.dark++ % 3]);
  SLIDES.push(Object.assign({
    id: spec.id || kind + '-' + SLIDES.length, title: spec.name || (spec.title || kind).replace(/[*|]/g, ' ').replace(/\s+/g, ' ').trim(),
    chapter: CUR_CHAPTER, theme, mood: spec.mood, grid,
    notes: spec.notes || '',
  }, sl, { trans }));
}
let CUR_CHAPTER = '';

// ═════════════════════════════════════════════ LAYOUTS ═════════════════════════════════════════════════════════════

const L = {};

// Portada. { kicker, title, line, tags[] }
L.cover = spec => push('cover', spec, {
  steps: 1, grid: 0, chrome: 'counter', trans: spec.trans || 'fade',
  cues: [now => { SFX.play('soft_boom', { gain: 0.5, delay: 0.2 }); SFX.play('shimmer', { gain: 0.35, delay: 0.9 }); }],
  draw(ctx, S, now) {
    S.L(0, t0 => {
      const t = tt(t0), ink = TH.name === 'light' ? C.black : C.white;
      symbolBuild(ctx, 1440, 540, 520, ease(t, 0.2, 3.2, E.lin), TH.name === 'light' ? C.blue : C.white);
      ctx.save(); ctx.globalAlpha *= ease(t, 0.1, 0.9); logoMark(ctx, X0, 196, 58, ink, { p: clamp(t / 1.8) }); ctx.restore();
      const ft = fitTitle(ctx, spec.title, spec.size || 100, 980, 2), y = 380;
      head(ctx, t - 0.5, spec.kicker, ft.lines, { y, size: ft.size, now, maxW: 1000 });
      const by = y + ft.h + 110, bh = spec.line ? body(ctx, spec.line, X0, by, 780, t, { delay: 1.4, size: 27, col: ink }) : 0;
      let tx = X0; (spec.tags || []).forEach((s, i) => { tx += tag(ctx, tx, Math.max(by + (bh || 80) + 60, 860), s, ease(t, 1.8 + i * 0.12, 2.5 + i * 0.12, E.lin), { col: ink }) + 14; });
    });
  },
});

// Índice. { kicker, title, items: ['Capítulo', …] } — se ilumina el capítulo actual si se pasa { current: n }.
L.agenda = spec => {
  const items = spec.items || [];
  push('agenda', spec, {
    steps: 1,
    cues: [now => { SFX.nodes(items.length, 0.1, 0.2); }],
    draw(ctx, S, now) {
      const y0 = header(ctx, S, { kicker: 'Índice', title: 'Lo que vamos a *ver*', ...spec }, now, { size: 64 });
      const n = items.length, rowH = Math.min(110, (930 - y0) / n);
      items.forEach((s, i) => {
        const p = S.p(0, (0.5 + i * 0.12) * TEMPO, 0.8 * TEMPO), y = y0 + i * rowH; if (p <= 0) return;
        const hi = spec.current === i + 1;
        ctx.save(); ctx.globalAlpha *= p;
        ctx.fillStyle = TH.line; ctx.fillRect(X0, y + rowH - 1, CW * E.ioc(p), 1);
        T(ctx, String(i + 1).padStart(2, '0'), X0, y + rowH * 0.62, F.m(Math.min(26, rowH * 0.3), 500), hi ? TH.hiText : TH.dim);
        T(ctx, s, X0 + 90 + (1 - p) * 30, y + rowH * 0.64, F.d(Math.min(44, rowH * 0.46)), hi ? TH.hiText : TH.ink, { fit: CW - 120 });
        ctx.restore();
        if (hi) boxFrame(ctx, X0 - 18, y + 6, CW + 36, rowH - 12, S.p(0, 1.2 * TEMPO, 0.8), { col: TH.node, node: 8 });
      });
    },
  });
};

// Separador de capítulo: numeral grande, columna de Expanding Shapes y título con una marca a mano.
// { n: 'I' | '01', kicker, title, line, mark: [palabraDesde, palabraHasta, 'circle'|'wave'|'under', 'nota al margen'] }
L.chapter = spec => {
  CUR_CHAPTER = spec.chapter || spec.kicker || CUR_CHAPTER;
  push('chapter', spec, {
    chapter: CUR_CHAPTER, steps: 1, 
    cues: [now => { SFX.play('soft_boom', { gain: 0.35 }); SFX.play('chime', { gain: 0.22, delay: 1.0 }); }],
    draw(ctx, S, now) {
      S.L(0, t0 => {
        const t = tt(t0), x = X0, blueRoom = TH.name === 'blue';
        ellipseColumn(ctx, 1440, 70, 420, 940, ease(t, 0.2, 2.0, E.lin), blueRoom ? C.blueDeep : C.blue, blueRoom ? '#5B87F7' : C.blueLite, now);
        const pn = ease(t, 0.1, 1.2), fN = F.d(spec.n.length > 2 ? 300 : 380);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 20, 180, 900, 470); ctx.clip();
        T(ctx, spec.n, x - 8, 620 + (1 - pn) * 420, fN, blueRoom ? C.white : TH.hi);
        ctx.restore();
        ctx.save(); ctx.globalAlpha *= ease(t, 0.5, 1.1);
        ctx.fillStyle = TH.line; ctx.fillRect(x, 690, 760 * ease(t, 0.5, 1.4, E.ioc), 2);
        over(ctx, spec.kicker || '', x, 740, TH.dim, { size: 16, ls: 4 });
        ctx.restore();
        const size = spec.title.replace(/[*|]/g, '').length > 30 ? 62 : 76;
        const Lh = head(ctx, t - 0.7, null, [emph(spec.title.replace(/\|/g, ' '), size)], { x, y: 740, size, now, maxW: 1000 });
        if (spec.line) body(ctx, spec.line, x, 920, 760, t - 0.6, { size: 24, delay: 0.9 });
        titleMark(ctx, Lh, spec.mark, size, ease(t, 1.8, 2.7, E.lin), ease(t, 2.6, 3.4, E.lin), { kind: 'circle', seed: spec.n.length + 3 });
      });
    },
  });
};

// Una idea, grande. { kicker, title, line, mark: como en chapter }
L.statement = spec => push('statement', spec, {
  steps: 1,
  cues: [now => { SFX.play('reveal', { gain: 0.3, delay: 0.3 }); }],
  draw(ctx, S, now) {
    const size = spec.size || (spec.title.replace(/[*|]/g, '').length > 60 ? 76 : 96);
    S.L(0, t0 => {
      const t = tt(t0), lines = autoTitle(ctx, spec.title, size, 1500), y = 540 - (lines.length * size * 1.18) / 2 - 40;
      const Lh = head(ctx, t, spec.kicker, lines, { y, size, now, maxW: 1600 });
      if (spec.line) body(ctx, spec.line, X0, y + size + 10 + lines.length * size * 1.18 + 30, 1100, t, { size: 28, delay: 1.1 });
      titleMark(ctx, Lh, spec.mark, size, ease(t, 1.6, 2.5, E.lin), ease(t, 2.4, 3.2, E.lin), { kind: 'under', noteSize: 26 });
    });
  },
});

// Tarjetas con icono: 2–6 ideas. { kicker, title, line, items: [{ t, d, icon }] }
L.points = spec => {
  const items = spec.items || [], n = items.length, st = stepped(spec, n);
  push('points', spec, {
    steps: st ? n : 1,
    cues: st ? items.map((_, i) => i ? revealCue : now => SFX.nodes(1)) : [now => SFX.nodes(n, 0.1, 0.22)],
    draw(ctx, S, now) {
      let y = header(ctx, S, spec, now);
      if (spec.line) y += lede(ctx, S, spec.line, y - 20) + 30;
      const cols = n <= 3 ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols), gap = 32;
      const cw = (CW - gap * (cols - 1)) / cols, room = (960 - y - gap * (rows - 1)) / rows, big = n <= 3 && room > 340;
      const pad0 = big ? 44 : 32, need = Math.max(...items.map(it => pad0 + (it.icon ? (big ? 52 : 40) + (big ? 58 : 46) : 40) + (it.d ? (big ? 52 : 44) + wrap(ctx, it.d, F.s(big ? 24 : 22, 400), cw - pad0 * 2).length * (big ? 35 : 32) : 0) + pad0 - 10));
      const chH = Math.min(room, Math.max(need, big ? 300 : 200));
      y += Math.max(0, (960 - y - (chH * rows + gap * (rows - 1))) * 0.35);
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n); if (q <= 0) return;
        const c = i % cols, r = Math.floor(i / cols), short = r === rows - 1 ? cols - (n - r * cols) : 0;   // última fila incompleta: centrada
        const x = X0 + c * (cw + gap) + short * (cw + gap) / 2, yy = y + r * (chH + gap), cur = isCur(S, spec, i, n);
        card(ctx, x, yy, cw, chH, q, { fill: cur ? (TH.name === 'light' ? 'rgba(39,100,244,0.07)' : 'rgba(39,100,244,0.22)') : undefined, lineCol: cur ? (TH.name === 'light' ? C.blue : 'rgba(115,154,248,0.7)') : undefined });
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.6 - 0.4);
        const pad = big ? 44 : 32, isz = big ? 52 : 40;
        if (it.icon) icon(ctx, it.icon, x + pad + isz / 2, yy + pad + isz / 2, isz, cur || TH.name === 'blue' ? TH.hi : TH.hiText);
        const ty = yy + pad + (it.icon ? isz + (big ? 58 : 46) : 40);
        T(ctx, it.t, x + pad, ty, F.d(big ? 40 : 32), TH.ink, { fit: cw - pad * 2 });
        if (it.d) para(ctx, it.d, x + pad, ty + (big ? 52 : 44), cw - pad * 2, F.s(big ? 24 : 22, 400), TH.ink2, 30, { lh: big ? 35 : 32 });
        ctx.restore();
      });
    },
  });
};

// Proceso numerado: 2–6 pasos en horizontal, unidos por flechas con pulsos. { kicker, title, line, items: [{ t, d, icon }] }
L.steps = spec => {
  const items = spec.items || [], n = items.length, st = stepped(spec, n);
  push('steps', spec, {
    steps: st ? n : 1,
    cues: st ? items.map((_, i) => i ? now => { SFX.play('node', { gain: 0.25 }); SFX.datas(); } : now => SFX.nodes(1)) : [now => SFX.nodes(n, 0.12, 0.22)],
    draw(ctx, S, now) {
      let y = header(ctx, S, spec, now);
      if (spec.line) y += lede(ctx, S, spec.line, y - 20) + 20;
      const gap = n > 4 ? 56 : 90, w = (CW - gap * (n - 1)) / n, nodeS = n > 4 ? 92 : 104, ds = n > 4 ? 21 : 24, dlh = ds + 10;
      const dl = Math.max(0, ...items.map(it => it.d ? wrap(ctx, it.d, F.s(ds, 400), w).length : 0));
      const blockH = nodeS / 2 + 160 + dl * dlh, cy = y + nodeS / 2 + Math.max(0, (960 - y - nodeS / 2 - blockH) * 0.45);
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n, 0.5, 0.8); if (q <= 0) return;
        const x = X0 + i * (w + gap), cur = isCur(S, spec, i, n);
        if (i > 0) flowArrow(ctx, x - gap + 8, cy, x - 14, cy, ease(q, 0, 0.6), now, TH.name === 'blue' ? C.white : C.blue, { alpha: 0.5, n: 2 });
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.6);
        boxFrame(ctx, x, cy - nodeS / 2, nodeS, nodeS, q, { col: TH.node, lineCol: cur ? TH.hi : TH.panelLine, node: 8, fill: cur ? rgba(C.blue, TH.name === 'light' ? 0.08 : 0.25) : undefined });
        if (it.icon) icon(ctx, it.icon, x + nodeS / 2, cy, nodeS * 0.46, cur ? TH.hiText : TH.ink);
        else T(ctx, String(i + 1), x + nodeS / 2, cy + 16, F.d(46), cur ? TH.hiText : TH.ink, { align: 'center' });
        over(ctx, (spec.label || 'Paso') + ' ' + (i + 1), x, cy + nodeS / 2 + 56, cur ? TH.hiText : TH.dim, { size: 16 });
        T(ctx, it.t, x, cy + nodeS / 2 + 106, F.d(n > 4 ? 32 : 38), TH.ink, { fit: w });
        if (it.d) para(ctx, it.d, x, cy + nodeS / 2 + 156, w, F.s(ds, 400), TH.ink2, 30, { lh: dlh });
        ctx.restore();
      });
    },
  });
};

// Cifras que cuentan solas: 1–4 métricas. { kicker, title, items: [{ value: 1200, prefix, suffix: ' %', label, d }] }
L.metrics = spec => {
  const items = spec.items || [], n = items.length, st = stepped(spec, n);
  push('metrics', spec, {
    steps: st ? n : 1,
    cues: st ? items.map(() => now => { SFX.play('data', { gain: 0.2 }); SFX.play('ping', { gain: 0.2, delay: 1.0 }); }) : [now => { SFX.datas(); SFX.play('ping', { gain: 0.2, delay: 1.4 }); }],
    draw(ctx, S, now) {
      const y0 = header(ctx, S, spec, now), colW = CW / n, size = n <= 2 ? 180 : n === 3 ? 150 : 120;
      const blockH = size * 0.5 + 118 + (items.some(it => it.d) ? 70 : 0) + size * 0.9, y = y0 + size * 0.9 + Math.max(0, (960 - y0 - blockH) * 0.45);
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n, 0.5, 1.6); if (q <= 0) return;
        const x = X0 + i * colW, v = (it.value || 0) * E.oe(clamp(q * 1.15)), dec = it.decimals || 0;
        const txt = (it.prefix || '') + (dec ? v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : fmt(v)) + (it.suffix || '');
        ctx.save(); ctx.globalAlpha *= clamp(q * 2);
        if (i > 0) { ctx.fillStyle = TH.line; ctx.fillRect(x - 1, y - size * 0.9, 1, size * 2.1); }
        T(ctx, txt, x + (i ? 40 : 0), y + size * 0.5, F.d(size), TH.name === 'blue' ? C.white : TH.hiText, { fit: colW - 60 });
        T(ctx, it.label || '', x + (i ? 40 : 0), y + size * 0.5 + 70, F.s(28, 600), TH.ink, { fit: colW - 60 });
        if (it.d) para(ctx, it.d, x + (i ? 40 : 0), y + size * 0.5 + 118, colW - 80, F.s(21, 400), TH.ink2, 30, { lh: 31 });
        ctx.restore();
      });
    },
  });
};

// Gráfico de barras animado. { kicker, title, unit, items: [{ label, value, hi }] } — hi marca la barra protagonista.
L.chart = spec => {
  const items = spec.items || [], n = items.length, max = spec.max || Math.max(...items.map(b => b.value)) * 1.1;
  push('chart', spec, {
    steps: 1, cues: [now => SFX.datas()],
    draw(ctx, S, now) {
      const y0 = header(ctx, S, spec, now), base = 900, top = Math.max(y0 + 40, 360), hgt = base - top, gap = n > 8 ? 18 : 34;
      const bw = Math.min(180, (CW - gap * (n - 1)) / n), tot = n * bw + (n - 1) * gap, x0 = X0 + (CW - tot) / 2;
      S.L(0, t => { ctx.save(); ctx.globalAlpha *= ease(tt(t), 0.3, 1); ctx.fillStyle = TH.line; ctx.fillRect(X0, base, CW * ease(tt(t), 0.3, 1.2, E.ioc), 2); ctx.restore(); });
      items.forEach((b, i) => {
        const q = S.p(0, (0.6 + i * 0.08) * TEMPO, 1.1 * TEMPO); if (q <= 0) return;
        const x = x0 + i * (bw + gap), h = hgt * b.value / max * q, hi = b.hi;
        ctx.save();
        ctx.fillStyle = hi ? (TH.name === 'blue' ? C.white : C.blue) : TH.name === 'light' ? C.g300 : TH.name === 'blue' ? 'rgba(255,255,255,0.35)' : C.g800;
        ctx.fillRect(x, base - h, bw, h);
        ctx.globalAlpha *= clamp(q * 2 - 0.6);
        T(ctx, (spec.prefix || '') + fmt(b.value * clamp(q * 1.1)) + (spec.unit || ''), x + bw / 2, base - h - 18, F.m(bw > 100 ? 22 : 17, 500), hi ? TH.hiText : TH.ink2, { align: 'center' });
        T(ctx, b.label, x + bw / 2, base + 40, F.s(bw > 100 ? 20 : 16, hi ? 700 : 500), hi ? TH.ink : TH.dim, { align: 'center', fit: bw + gap - 6 });
        ctx.restore();
        if (hi && q >= 1) boxFrame(ctx, x - 10, base - h - 50, bw + 20, h + 50, S.p(0, (1.6 + i * 0.08) * TEMPO, 0.7), { col: TH.node, node: 7, lineAlpha: 0.6 });
      });
    },
  });
};

// Antes / después (o nosotros / lo habitual). { kicker, title, left: { label, items[] }, right: { label, items[] } }
// La columna derecha es la buena: lleva check y el Box Frame.
L.compare = spec => {
  const Lc = spec.left || { items: [] }, Rc = spec.right || { items: [] }, st = spec.steps !== false;
  push('compare', spec, {
    steps: st ? 2 : 1,
    cues: [now => SFX.play('swish', { gain: 0.24 }), now => { SFX.play('reveal', { gain: 0.3 }); SFX.play('chime', { gain: 0.2, delay: 0.7 }); }],
    draw(ctx, S, now) {
      let y = header(ctx, S, spec, now); const gap = 60, cw = (CW - gap) / 2, nmax = Math.max((Lc.items || []).length, (Rc.items || []).length, 1);
      const ch0 = Math.min(960 - y, 150 + nmax * Math.min(96, (960 - y - 120) / nmax)), ch = ch0;
      y += Math.max(0, (960 - y - ch0) * 0.3);
      [[Lc, 0, false], [Rc, st ? 1 : 0, true]].forEach(([col, step, good], ci) => {
        const q = S.p(step, (good && !st ? 0.9 : 0.4) * TEMPO, 0.9 * TEMPO); if (q <= 0) return;
        const x = X0 + ci * (cw + gap);
        if (good) card(ctx, x, y, cw, ch, q, { fill: TH.name === 'light' ? 'rgba(39,100,244,0.06)' : 'rgba(39,100,244,0.18)', lineCol: TH.name === 'light' ? C.blue : 'rgba(115,154,248,0.7)' });
        else { ctx.save(); ctx.globalAlpha *= q; ctx.strokeStyle = TH.line; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, cw, ch); ctx.restore(); }
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.5 - 0.3);
        over(ctx, col.label || '', x + 40, y + 58, good ? TH.hiText : TH.dim, { size: 16 });
        const its = col.items || [], lh = Math.min(96, (ch - 120) / Math.max(1, its.length));
        its.forEach((s, i) => {
          const qi = S.p(step, (0.7 + i * 0.14) * TEMPO, 0.7 * TEMPO), yy = y + 120 + i * lh;
          if (qi <= 0) return;
          good ? checkMark(ctx, x + 56, yy + 6, 30, qi, TH.name === 'light' ? C.blue : C.green) : crossMark(ctx, x + 56, yy + 6, 30, qi, TH.name === 'light' ? C.g600 : C.orange);
          ctx.save(); ctx.globalAlpha *= qi;
          para(ctx, s, x + 96, yy + 14, cw - 140, F.s(lh > 80 ? 25 : 21, good ? 500 : 400), good ? TH.ink : TH.ink2, 30, { lh: lh > 80 ? 34 : 29 });
          ctx.restore();
        });
        ctx.restore();
      });
    },
  });
};

// Línea de tiempo / hoja de ruta: 2–5 hitos sobre una regla que se ilumina. { kicker, title, items: [{ when, t, d, icon }], now: índice del hito actual }
L.timeline = spec => {
  const items = spec.items || [], n = items.length, st = stepped(spec, n);
  push('timeline', spec, {
    steps: st ? n : 1,
    cues: st ? items.map((_, i) => i ? revealCue : now => SFX.play('soft_boom', { gain: 0.3 })) : [now => { SFX.play('soft_boom', { gain: 0.3 }); SFX.nodes(n); }],
    draw(ctx, S, now) {
      const y0 = header(ctx, S, spec, now), y = Math.max(y0 + 20, 400), x0 = X0 + 20, x1 = XR - 20;
      const reach = st ? S.v(items.map((_, i) => (i + 1) / n), 2.4, 'reach') : S.p(0, 0.5 * TEMPO, 1.8 * TEMPO, E.ioc);
      S.L(0, t => {
        const rp = ease(tt(t), 0.3, 1.4, E.ioc), lineHi = TH.name === 'blue' ? C.white : TH.name === 'light' ? C.blue : C.blueLite;
        ctx.save(); ctx.globalAlpha *= rp;
        ctx.fillStyle = TH.name === 'light' ? C.g300 : 'rgba(255,255,255,0.18)'; ctx.fillRect(x0, y - 1, (x1 - x0) * rp, 2);
        ctx.fillStyle = lineHi; ctx.fillRect(x0, y - 1.5, (x1 - x0) * reach * rp, 3);
        ctx.fillStyle = TH.node; ctx.fillRect(x0 - 7, y - 7, 14, 14);
        ctx.restore();
      });
      const cw = Math.min(480, (x1 - x0) / n - 30), dl = Math.max(0, ...items.map(it => it.d ? wrap(ctx, it.d, F.s(n > 4 ? 18 : 21, 400), cw - 64).length : 0));
      const ch = Math.min(960 - y - 70, 150 + dl * (n > 4 ? 27 : 31));
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n, 0.6, 0.8); if (q <= 0) return;
        const cx = x0 + (x1 - x0) * (i + 0.5) / n, x = cx - cw / 2, yy = y + 70, cur = isCur(S, spec, i, n) || spec.now === i;
        ctx.save(); ctx.globalAlpha *= clamp(q * 2);
        ctx.strokeStyle = TH.name === 'light' ? C.g400 : 'rgba(255,255,255,0.4)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, yy); ctx.stroke(); ctx.setLineDash([]);
        const pulse = cur ? 1 + 0.25 * Math.sin(now * 3 + i) : 1; ctx.fillStyle = cur ? TH.hi : TH.dim; ctx.fillRect(cx - 6 * pulse, y - 6 * pulse, 12 * pulse, 12 * pulse);
        if (it.when) over(ctx, it.when, cx, y - 26, cur ? TH.hiText : TH.dim, { size: 14, align: 'center' });
        ctx.restore();
        card(ctx, x, yy, cw, ch, q, { fill: cur ? (TH.name === 'light' ? 'rgba(39,100,244,0.07)' : 'rgba(39,100,244,0.22)') : undefined, lineCol: cur ? (TH.name === 'light' ? C.blue : 'rgba(115,154,248,0.7)') : undefined });
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.6 - 0.4);
        let ty = yy + 70;
        if (it.icon) { icon(ctx, it.icon, x + 50, yy + 56, 36, cur ? TH.hiText : TH.dim); T(ctx, it.t, x + 88, yy + 68, F.d(n > 4 ? 28 : 36), TH.ink, { fit: cw - 112 }); }
        else T(ctx, it.t, x + 32, ty, F.d(n > 4 ? 28 : 36), TH.ink, { fit: cw - 64 });
        if (it.d) para(ctx, it.d, x + 32, yy + 130, cw - 64, F.s(n > 4 ? 18 : 21, 400), TH.ink2, 30, { lh: n > 4 ? 27 : 31 });
        ctx.restore();
      });
    },
  });
};

// Lista de comprobación (decisiones, próximos pasos, requisitos). { kicker, title, items: [s | { t, d, done }] }
L.list = spec => {
  const items = (spec.items || []).map(s => (typeof s === 'string' ? { t: s } : s)), n = items.length, st = stepped(spec, n);
  push('list', spec, {
    steps: st ? n : 1,
    cues: st ? items.map(() => now => SFX.play('tick', { gain: 0.25 })) : [now => SFX.ticks()],
    draw(ctx, S, now) {
      let y = header(ctx, S, spec, now); const two = n > 5, per = two ? Math.ceil(n / 2) : n, colW = two ? (CW - 60) / 2 : CW;
      // pocos elementos (≤ 4): filas grandes, cuerpo legible desde el fondo de la sala y la descripción en dos líneas
      const big = !two && n <= 4, ts = big ? 36 : 28, ds = big ? 25 : 21, bs = big ? 40 : 32, tx = big ? 76 : 60;
      const dLines = it => it.d ? Math.min(big ? 2 : 1, wrap(ctx, it.d, F.s(ds, 400), colW - tx - 20).length) : 0;
      const need = Math.max(...items.map(it => 64 + dLines(it) * (ds + 12) + 34)), rowH = Math.min(big ? need : 120, (960 - y) / per);
      y += Math.max(0, (960 - y - rowH * per) * 0.4);
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n, 0.5, 0.7); if (q <= 0) return;
        const c = two ? Math.floor(i / per) : 0, r = two ? i % per : i, x = X0 + c * (colW + 60), yy = y + r * rowH, fs = rowH > 90 ? ts : 24;
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.8);
        if (r < per - 1) { ctx.fillStyle = TH.line; ctx.fillRect(x, yy + rowH - 16, colW * E.ioc(q), 1); }
        const by = yy + fs * 1.05 - bs * 0.78;
        if (it.done === false) {   // casilla abierta (decisión o tarea pendiente): cuadrado de trazo continuo
          ctx.strokeStyle = TH.name === 'blue' ? C.white : TH.hiText; ctx.lineWidth = 2.2; ctx.globalAlpha *= clamp(q * 2);
          ctx.strokeRect(x + 1, by + 1, bs - 2, bs - 2);
        } else {
          boxFrame(ctx, x, by, bs, bs, q, { col: TH.node, lineCol: TH.panelLine, node: 6 });
          checkMark(ctx, x + bs / 2, by + bs * 0.56, bs * 0.8, seg(q, 0.4, 1), TH.name === 'blue' ? C.white : C.blue);
        }
        ctx.restore(); ctx.save(); ctx.globalAlpha *= clamp(q * 1.8);
        T(ctx, it.t, x + tx + (1 - q) * 20, yy + fs * 1.05, F.s(fs, 600), TH.ink, { fit: colW - tx - 10 });
        if (it.d && rowH > 80) {
          if (big) wrap(ctx, it.d, F.s(ds, 400), colW - tx - 20).slice(0, 2).forEach((ln, j) => T(ctx, ln, x + tx, yy + fs * 1.05 + ds + 22 + j * (ds + 12), F.s(ds, 400), TH.ink2));
          else T(ctx, it.d, x + tx, yy + 68, F.s(ds, 400), TH.ink2, { fit: colW - tx - 10 });
        }
        ctx.restore();
      });
    },
  });
};

// Cita o testimonio. { quote, author, role }
L.quote = spec => push('quote', spec, {
  steps: 1, cues: [now => SFX.play('reveal', { gain: 0.3, delay: 0.4 })],
  draw(ctx, S, now) {
    S.L(0, t0 => {
      const t = tt(t0), size = spec.quote.length > 140 ? 46 : spec.quote.length > 80 ? 56 : 68, w = 1440;
      ctx.save(); ctx.globalAlpha *= ease(t, 0, 0.8);
      T(ctx, '«', X0 - 10, 330, F.d(220), TH.hiText);
      ctx.restore();
      const lines = wrap(ctx, spec.quote, F.d(size), w);
      lines.forEach((ln, i) => rich(ctx, emph(ln, size), X0 + 120, 330 + i * size * 1.3, t, { delay: 0.3 + i * 0.18, maxW: w, now }));
      const ay = 330 + lines.length * size * 1.3 + 70;
      ctx.save(); ctx.globalAlpha *= ease(t, 1.2, 2);
      ctx.fillStyle = TH.hi; ctx.fillRect(X0 + 120, ay - 10, 10, 10);
      T(ctx, spec.author || '', X0 + 150, ay, F.s(26, 700), TH.ink);
      if (spec.role) T(ctx, spec.role, X0 + 150, ay + 38, F.s(22, 400), TH.dim);
      ctx.restore();
    });
  },
});

// Pantalla del producto: captura (image) o clip (video) en una ventana, con puntos al lado que se revelan por clic.
// { kicker, title, image | video, url, side: 'right'|'left', items: [s | { t, d }], scroll: true (recorre una captura alta) }
L.screen = spec => {
  const items = (spec.items || []).map(s => (typeof s === 'string' ? { t: s } : s)), n = items.length, st = n ? stepped(spec, n) : false;
  push('screen', spec, {
    steps: st ? n : 1,
    cues: st ? items.map((_, i) => i ? revealCue : now => SFX.play('frame', { gain: 0.25 })) : [now => SFX.play('frame', { gain: 0.25 })],
    draw(ctx, S, now) {
      const y = header(ctx, S, spec, now, { size: 54, gap: 50 }), side = spec.side || 'right';
      const ww = n ? 1120 : CW, wx = n && side === 'left' ? XR - ww : X0, maxH = 960 - y;
      const ww2 = Math.min(ww, (maxH - 50) * 16 / 9);
      const p = S.p(0, 0.3 * TEMPO, 1 * TEMPO), sy = spec.scroll ? (Math.sin(now * 0.12) + 1) / 2 : 0;
      if (spec.video) vid(ctx, spec.video, wx, y, ww2, p, { title: spec.url ?? DECK.url });
      else if (spec.image) appShot(ctx, spec.image, wx, y, ww2, p, { title: spec.url ?? DECK.url, h: Math.min(maxH, ww2 * 9 / 16 + 50), sy });
      const tx = side === 'left' ? X0 : wx + ww2 + 60, tw = side === 'left' ? XR - ww2 - X0 - 60 - (ww - ww2) : XR - tx;
      items.forEach((it, i) => {
        const q = itemP(S, spec, i, n, 0.9, 0.7); if (q <= 0) return;
        const yy = y + 20 + i * Math.min(170, maxH / n), cur = isCur(S, spec, i, n);
        ctx.save(); ctx.globalAlpha *= clamp(q * 1.6) * (st && !cur ? 0.55 : 1);
        ctx.fillStyle = cur ? TH.hi : TH.dim; ctx.fillRect(tx, yy - 8, 10, 10);
        over(ctx, String(i + 1).padStart(2, '0'), tx + 24, yy + 1, cur ? TH.hiText : TH.dim, { size: 14 });
        T(ctx, it.t, tx, yy + 48, F.d(32), TH.ink, { fit: tw });
        if (it.d) para(ctx, it.d, tx, yy + 88, tw, F.s(20, 400), TH.ink2, 30, { lh: 29 });
        ctx.restore();
      });
    },
  });
};

// Código que se escribe solo. { kicker, title, code, file, caption, items: [{ t, d }] (explicación a la derecha) }
L.code = spec => {
  const items = spec.items || [];
  push('code', spec, {
    steps: 1 + (items.length && spec.steps !== false ? items.length : 0),
    cues: [now => SFX.play('key', { gain: 0.25 }), ...items.map(() => revealCue)],
    draw(ctx, S, now) {
      const y = header(ctx, S, spec, now, { size: 54, gap: 50 }), lines = hlLines(spec.code), pw = items.length ? 1060 : CW;
      const size = Math.min(26, (900 - y) / (lines.length * 1.62) - 1), ph = Math.min(960 - y, lines.length * size * 1.62 + 110);
      S.L(0, t => {
        const q = ease(tt(t), 0.2, 0.9);
        ctx.save(); ctx.globalAlpha *= q; panel(ctx, X0, y, pw, ph, spec.file || ''); ctx.restore();
        if (q > 0.5) code(ctx, lines, X0 + 30, y + 100, tt(t) - 0.6, { size, cps: (spec.cps || 90) / TEMPO, maxW: pw - 60, now });
      });
      items.forEach((it, i) => {
        const q = S.p(i + 1, 0.2, 0.7); if (q <= 0) return;
        const tx = X0 + pw + 60, tw = XR - tx, yy = y + 30 + i * 170;
        ctx.save(); ctx.globalAlpha *= q;
        ctx.fillStyle = TH.hi; ctx.fillRect(tx, yy - 8, 10, 10);
        T(ctx, it.t, tx, yy + 40, F.d(30), TH.ink, { fit: tw });
        if (it.d) para(ctx, it.d, tx, yy + 80, tw, F.s(20, 400), TH.ink2, 30, { lh: 29 });
        ctx.restore();
      });
    },
  });
};

// Cierre. { kicker, title, line, cta: 'Texto del botón', contact: 'hola@a2r.com · a2r.com' }
L.closing = spec => push('closing', spec, {
  steps: 1, chrome: 'counter', trans: spec.trans || 'zoom',
  cues: [now => { SFX.play('soft_boom', { gain: 0.5 }); SFX.play('chime', { gain: 0.3, delay: 1.2 }); }],
  draw(ctx, S, now) {
    S.L(0, t0 => {
      const t = tt(t0), ink = TH.name === 'light' ? C.black : C.white;
      symbolBuild(ctx, 1460, 530, 480, ease(t, 0.2, 3.2, E.lin), TH.name === 'light' ? C.blue : C.white);
      const ft = fitTitle(ctx, spec.title, spec.size || 120, 1000, 2, 80), y = 280;
      head(ctx, t, spec.kicker, ft.lines, { y, size: ft.size, now, maxW: 1100 });
      if (spec.line) body(ctx, spec.line, X0, Math.min(y + ft.h + 120, 760), 760, t, { delay: 1.0, size: 27, col: ink });
      if (spec.cta) {
        const q = ease(t, 1.4, 2.1), f = F.s(20, 700), tw = mw(ctx, spec.cta.toUpperCase(), f, 2.4) + 72;
        ctx.save(); ctx.globalAlpha *= q;
        rrect(ctx, X0, 812, tw, 64, 32); ctx.fillStyle = TH.name === 'blue' ? C.white : C.blue; ctx.fill();
        T(ctx, spec.cta.toUpperCase(), X0 + tw / 2, 851, f, TH.name === 'blue' ? C.blue : C.white, { ls: 2.4, align: 'center' });
        ctx.restore();
        if (spec.contact) T(ctx, spec.contact, X0 + tw + 36, 852, F.s(22, 500), ink, { alpha: q });
      } else if (spec.contact) T(ctx, spec.contact, X0, 852, F.s(24, 500), ink, { alpha: ease(t, 1.4, 2.1) });
      ctx.save(); ctx.globalAlpha *= ease(t, 1.6, 2.4); logoMark(ctx, X0, 960, 40, ink, { p: clamp((t - 1.6) / 1.8) }); ctx.restore();
    });
  },
});

// Capa de escape: una diapositiva a medida, con el motor completo (ver references/motor.md).
L.custom = spec => push(spec.kind || 'statement', spec, { steps: spec.steps || 1, cues: spec.cues, draw: spec.draw });
