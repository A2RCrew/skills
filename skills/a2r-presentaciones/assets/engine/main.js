// El motor de la presentación: diapositivas y pasos sobre un bucle de render que no se detiene.
// → / Space / PageDown / click: next   ← / PageUp: back   F: fullscreen   M: sound   P: presenter view
// Home / End: first / last slide   #12 in the URL opens slide 12, #id opens it by id.
//
// Una diapositiva: { id, title, chapter, steps, theme ('dark'|'blue'|'light', o uno por paso), mood (ánimo del fondo, o
//   uno por paso), trans ('frame'|'shapes'|'fade'), grid (0..1), chrome (true | 'counter' | false), cues [fn(now) por
//   paso], notes, draw(ctx, S, now) }. Las layouts de layouts.js construyen estos objetos a partir del contenido.

const cv = document.getElementById('fg');
const ctx = cv.getContext('2d');
let VS = 1;
const B = { x: 0, y: 0, w: W, h: H };   // la ventana completa, en coordenadas del escenario
// Construye una forma pensada para 0..W × 0..H estirada a toda la ventana (para recortes y bordes de transición).
function inB(ctx, fn) { const m = ctx.getTransform(); ctx.translate(B.x, B.y); ctx.scale(B.w / W, B.h / H); fn(); ctx.setTransform(m); }
let DPR_CAP = 3;   // nitidez: el lienzo usa la densidad real de la pantalla
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, DPR_CAP);
  VS = Math.min(innerWidth / W, innerHeight / H);
  // el lienzo ocupa toda la ventana: el escenario va centrado y los fondos y transiciones llegan de borde a borde
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  cv._k = VS * dpr;
  const ox = (innerWidth - W * VS) / 2, oy = (innerHeight - H * VS) / 2;
  cv._ox = ox * dpr; cv._oy = oy * dpr;
  B.x = -ox / VS; B.y = -oy / VS; B.w = innerWidth / VS; B.h = innerHeight / VS;
}
addEventListener('resize', resize); resize();

// SLIDES is declared in core.js; the slides/*.js files push into it.
const STATE = { i: 0, trans: null, ready: false, loadP: 0, t0: performance.now() / 1000 };
const SL = () => SLIDES[STATE.i];
const states = new Map();
function st(i) { if (!states.has(i)) states.set(i, { enter: [], leave: [], k: 0, t0: 0 }); return states.get(i); }
const byStep = (v, k, def) => (v == null ? def : typeof v === 'function' ? v(k) : Array.isArray(v) ? v[Math.min(k, v.length - 1)] : v);
const themeOf = i => THEMES[byStep(SLIDES[i] && SLIDES[i].theme, st(i).k, 'dark')] || THEMES.dark;

let dt = 1 / 60, lastNow = 0;
// The view a slide's draw receives.
function view(i, now) {
  const s = st(i);
  const tj = j => (s.enter[j] != null ? now - s.enter[j] : -1);
  const fadeOf = j => (s.enter[j] != null ? 1 : s.leave[j] != null ? 1 - E.ic(seg(now - s.leave[j], 0, 0.45)) : 0);
  return {
    now, k: s.k, t: now - s.t0, tj,
    // Draw fn while step j (and later) is active; fades out when stepping back. fn(t) gets time since j.
    L(j, fn) { const a = fadeOf(j); if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; fn(s.enter[j] != null ? tj(j) : 30); ctx.restore(); },
    // Draw fn for steps a..b; it fades out when step b+1 arrives. fn(t, out) with out 0..1.
    span(a, b, fn) {
      const ain = fadeOf(a); if (ain <= 0) return;
      const nxt = s.enter[b + 1] != null ? E.ic(seg(now - s.enter[b + 1], 0, 0.5)) : 0;
      if (nxt >= 1) return;
      ctx.save(); ctx.globalAlpha *= ain * (1 - nxt); fn(s.enter[a] != null ? tj(a) : 30, nxt); ctx.restore();
    },
    p(j, delay = 0, dur = 0.9, fn = E.oe) { const a = fadeOf(j); if (a <= 0) return 0; return fn(seg(s.enter[j] != null ? tj(j) : 30, delay, delay + dur)) * a; },
    // Smoothly tracked value that follows the step: v([a, b, c]) → eased toward index k.
    v(vals, rate = 3.2, key = 'v') { s._v = s._v || {}; const tgt = vals[Math.min(s.k, vals.length - 1)]; const o = s._v[key] ?? tgt; const nv = o + (tgt - o) * (1 - Math.exp(-dt * rate)); s._v[key] = nv; return nv; },
  };
}

function enterSlide(i, now, built = false) {
  const s = st(i), n = SLIDES[i].steps || 1;
  s.enter = []; s.leave = []; s._v = {}; s.t0 = now; s.k = built ? n - 1 : 0;
  if (built) for (let j = 0; j < n; j++) s.enter[j] = now - 40; else s.enter[0] = now + 0.12;
  if (SLIDES[i].enter) SLIDES[i].enter(s, now, built);
}
function syncPfx(now) { /* marca: sin sistema de partículas */ }

function go(dir) {
  if (!STATE.ready) return;
  const now = performance.now() / 1000;
  SFX.unlock();
  if (STATE.trans) { if (now - STATE.trans.t0 < 0.35) return; STATE.trans = null; }
  const sl = SL(), s = st(STATE.i), n = sl.steps || 1;
  if (dir > 0) {
    if (s.k < n - 1) { s.k++; s.enter[s.k] = now; s.leave[s.k] = null; cue(sl, s.k, now); syncPfx(now); }
    else if (STATE.i < SLIDES.length - 1) startTrans(STATE.i + 1, 1, now);
  } else {
    if (s.k > 0) { s.leave[s.k] = now; s.enter[s.k] = null; s.k--; SFX.play('swish', { gain: 0.25, rate: 0.8 }); syncPfx(now); }
    else if (STATE.i > 0) startTrans(STATE.i - 1, -1, now);
  }
  broadcast();
}
function goto(i, now = performance.now() / 1000) {
  i = clamp(i, 0, SLIDES.length - 1); STATE.trans = null; STATE.i = i; enterSlide(i, now); cue(SLIDES[i], 0, now); syncPfx(now); broadcast();
}
function startTrans(to, dir, now) {
  const from = STATE.i;
  enterSlide(to, now, dir < 0);
  // Transiciones de marca (ver TRANSITIONS). Al retroceder o con movimiento reducido, siempre fundido.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const style = reduce || dir < 0 ? 'fade' : (TRANSITIONS[SLIDES[to].trans] ? SLIDES[to].trans : 'frame');
  const dur = TRANSITIONS[style] || 1.2;
  STATE.trans = { from, to, t0: now, dir, style, dur, origin: SLIDES[to].origin || [W / 2, H / 2] };
  STATE.i = to;
  BG.sweep(now, dir, { dur: 1.3 });
  // one discreet puff per slide change, nothing else
  SFX.play(dir > 0 ? 'whoosh' : 'whoosh_back', { gain: 0.35 });
  if (dir > 0) cue(SLIDES[to], 0, now);
  syncPfx(now);
}
function cue(sl, k, now) {
  const c = sl.cues && sl.cues[k];
  if (typeof c === 'function') c(now); else if (k > 0) { SFX.play('swish', { gain: 0.28 }); SFX.datas(3, 0.05, 0.18); }
}

// ── Input
addEventListener('keydown', e => {
  const k = e.key;
  if (['ArrowRight', ' ', 'PageDown', 'Enter', 'ArrowDown'].includes(k)) { e.preventDefault(); go(1); }
  else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(k)) { e.preventDefault(); go(-1); }
  else if (k === 'f' || k === 'F') { SFX.unlock(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (k === 'm' || k === 'M') { if (SFX.off) return toast('Esta presentación va sin sonido'); SFX.unlock(); toast(SFX.toggle() ? 'Sonido desactivado' : 'Sonido activado'); syncSoundBtn(); }
  else if (k === 'p' || k === 'P') openPresenter();
  else if (k === 'Home') goto(0);
  else if (k === 'End') goto(SLIDES.length - 1);
});
addEventListener('click', e => { if (e.button === 0) go(1); });
setInterval(() => syncSoundBtn(), 500);
addEventListener('contextmenu', e => { e.preventDefault(); go(-1); });

// ── Presenter link
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('a2r-deck-' + (DECK.id || 'deck')) : null;
function broadcast() {
  const s = st(STATE.i), sl = SL();
  history.replaceState(null, '', location.search + '#' + (STATE.i + 1));
  bc && bc.postMessage({ type: 'state', i: STATE.i, k: s.k, n: SLIDES.length, steps: sl.steps || 1, title: sl.title, chapter: sl.chapter || '', notes: sl.notes || '', next: SLIDES[STATE.i + 1]?.title || '—' });
}
bc && (bc.onmessage = ev => { const m = ev.data; if (m.cmd === 'next') go(1); else if (m.cmd === 'prev') go(-1); else if (m.cmd === 'goto') goto(m.i); else if (m.cmd === 'hello') broadcast(); });
function openPresenter() {
  const w = 1100, h = 760, l = (screen.availLeft || 0) + 40, t = (screen.availTop || 0) + 40;
  const win = window.open('', 'a2r-presenter-' + (DECK.id || 'deck'), `popup,width=${w},height=${h},left=${l},top=${t}`);
  if (!win) { toast('Permite las ventanas emergentes para ver las notas'); return null; }
  presenterDoc(win);
  return win;
}
let toastMsg = null;
function toast(s) { toastMsg = { s, t0: performance.now() / 1000 }; }

// ── The room's light: 0 on dark or blue, 1 on light. Eases, so the grid and chrome follow the slide.
let LK = 0, BK = 0;          // LK: light room · BK: blue room
// ── Brand grid (brandbook p. 48): a notebook grid, Silver Gray 800 on black, 300 on light, white on blue. A few
// cells light up and fade, nodes blink at crossings: the room is alive even when nothing else moves.
const GRID = 60;
function layoutGrid(ctx, now, a) {
  a *= 1 - BK;                 // marca: la retícula no se combina con el flow header (pantallas azules)
  if (a <= 0.002) return;
  ctx.save();
  const lineCol = LK > 0.5 ? rgba(C.g300, lerp(0.0, 1, LK)) : BK > 0.5 ? `rgba(255,255,255,${0.1 * BK})` : rgba(C.g800, 0.55);
  ctx.globalAlpha = a;
  ctx.strokeStyle = lineCol; ctx.lineWidth = 1;
  ctx.beginPath();
  const gx0 = Math.floor(B.x / GRID) * GRID, gy0 = Math.floor(B.y / GRID) * GRID;
  for (let x = gx0; x <= B.x + B.w; x += GRID) { ctx.moveTo(x + 0.5, B.y); ctx.lineTo(x + 0.5, B.y + B.h); }
  for (let y = gy0; y <= B.y + B.h; y += GRID) { ctx.moveTo(B.x, y + 0.5); ctx.lineTo(B.x + B.w, y + 0.5); }
  ctx.stroke();
  // live cells
  const hiCol = LK > 0.5 ? C.blue : BK > 0.5 ? C.white : C.blue;
  for (let n = 0; n < 0; n++) {   // marca: retícula estática, sin celdas vivas
    const period = 5 + n * 0.7, ph = (now + n * 1.9) / period, cyc = Math.floor(ph), u = ph - cyc;
    const cx = Math.floor(hash(cyc * 31 + n * 7) * (W / GRID)) * GRID, cy = Math.floor(hash(cyc * 17 + n * 13) * (H / GRID)) * GRID;
    const al = Math.sin(u * Math.PI) ** 2;
    ctx.globalAlpha = a * al * (LK > 0.5 ? 0.06 : 0.09); ctx.fillStyle = hiCol; ctx.fillRect(cx + 1, cy + 1, GRID - 1, GRID - 1);
    ctx.globalAlpha = a * al * 0.7; const s = 5; ctx.fillRect(cx - s / 2 + 0.5, cy - s / 2 + 0.5, s, s);
  }
  ctx.restore();
}

// ── Transitions
// frame: the brand's box frame opens from the middle of the screen (or the slide's origin) to the edges, carrying the
// new slide inside it; its four nodes ride the corners. cols: the 8-column grid wipes, each column led by a node.
function frameRect(p, o) {
  const e = E.ioe(p), [ox, oy] = o, w0 = 56, h0 = 32;   // marca: el Box Frame nace como sus cuatro nodos y se abre
  const x0 = ox - w0 / 2, y0 = oy - h0 / 2;
  return [lerp(x0, B.x - 4, e), lerp(y0, B.y - 4, e), lerp(w0, B.w + 8, e), lerp(h0, B.h + 8, e)];
}
function clipCols(ctx, p, incoming, dir) {
  const N = 8, cw = W / N; ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const d = dir > 0 ? i : N - 1 - i, q = E.ioe(seg(p, d * 0.05, d * 0.05 + 0.62)), top = i % 2 === 0;
    if (incoming) top ? ctx.rect(i * cw - 1, 0, cw + 2, H * q) : ctx.rect(i * cw - 1, H * (1 - q), cw + 2, H * q);
    else top ? ctx.rect(i * cw - 1, H * q, cw + 2, H * (1 - q)) : ctx.rect(i * cw - 1, 0, cw + 2, H * (1 - q));
  }
  ctx.clip();
}
function colEdges(ctx, p, dir) {
  const N = 8, cw = W / N; ctx.save();
  for (let i = 0; i < N; i++) {
    const d = dir > 0 ? i : N - 1 - i, q = E.ioe(seg(p, d * 0.05, d * 0.05 + 0.62)); if (q <= 0 || q >= 1) continue;
    const y = i % 2 === 0 ? H * q : H * (1 - q), a = Math.sin(q * Math.PI);
    ctx.globalAlpha = a; ctx.fillStyle = C.blue; ctx.fillRect(i * cw, y - 1.5, cw, 3);
    ctx.fillStyle = C.white; ctx.fillRect(i * cw + cw / 2 - 5, y - 5, 10, 10);
    glow(ctx, i * cw + cw / 2, y, 60, 'rgba(39,100,244,0.8)', a);
  }
  ctx.restore();
}


// ── Expanding Shapes (brandbook): columnas de anchura creciente, de izquierda a derecha, que se abren en espejo desde
// el centro. Sin brillos: un filo Core Blue liso marca el avance.
const SHAPE_W = (() => { const n = 7, r = 1.32, base = W * (r - 1) / (Math.pow(r, n) - 1); const out = []; let x = 0; for (let i = 0; i < n; i++) { const w = base * Math.pow(r, i); out.push([x, w]); x += w; } return out; })();
function shapeQ(p, i) { return E.ioe(seg(p, i * 0.06, i * 0.06 + 0.58)); }
function clipShapes(ctx, p, incoming) {
  ctx.beginPath();
  SHAPE_W.forEach(([x, w], i) => {
    const q = shapeQ(p, i), h = H * q, y = H / 2 - h / 2;
    if (incoming) ctx.rect(x - 1, y, w + 2, h);
    else { ctx.rect(x - 1, -2, w + 2, y + 2); ctx.rect(x - 1, y + h, w + 2, H - y - h + 2); }
  });
  ctx.clip();
}
// ── Más transiciones de marca, todas hechas con las formas del brandbook (sin brillos ni desenfoques):
// rows      · Expanding Shapes en horizontal: franjas de alto creciente que se abren desde el centro hacia los lados
// ellipses  · la columna de elipses del cartel: se ensanchan desde el eje central hasta cubrir la pantalla
// grid      · la retícula de 8 × 5: cada celda crece desde su centro en diagonal, con los nodos del Box Frame
// cols      · 8 columnas alternas que barren arriba y abajo, cada una con su nodo
// push      · la nueva entra empujando a la anterior en horizontal
// zoom      · la anterior se aleja y la nueva se acerca desde el fondo
// page      · pasa la página desde la derecha
const TRANSITIONS = { frame: 1.25, shapes: 1.25, rows: 1.25, ellipses: 1.35, grid: 1.3, cols: 1.2, push: 1.0, zoom: 1.0, page: 1.2, fade: 0.7 };
const SHAPE_H = (() => { const n = 6, r = 1.36, half = H / 2, base = half * (r - 1) / (Math.pow(r, n) - 1); const out = []; let y = 0; for (let i = 0; i < n; i++) { const h = base * Math.pow(r, i); out.push([half - y - h, h, i], [half + y, h, i]); y += h; } return out; })();
function rowQ(p, i) { return E.ioe(seg(p, (5 - i) * 0.05, (5 - i) * 0.05 + 0.7)); }   // las franjas de fuera abren primero
function clipRows(ctx, p) { ctx.beginPath(); SHAPE_H.forEach(([y, h, i]) => { const w = W * rowQ(p, i); ctx.rect(W / 2 - w / 2, y - 1, w, h + 2); }); ctx.clip(); }
function rowEdges(ctx, p) {
  ctx.save(); ctx.fillStyle = C.blue;
  SHAPE_H.forEach(([y, h, i]) => { const q = rowQ(p, i); if (q <= 0 || q >= 1) return; const w = W * q; ctx.fillRect(W / 2 - w / 2 - 2, y, 4, h); ctx.fillRect(W / 2 + w / 2 - 2, y, 4, h); });
  ctx.restore();
}
function clipEllipses(ctx, p) {
  const n = ELLIPSE_HS.length, tot = ELLIPSE_HS.reduce((a, b) => a + b, 0), k = H / tot; let y = 0;
  ctx.beginPath();
  ELLIPSE_HS.forEach((h0, i) => {
    const h = h0 * k, d = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2), q = E.ioe(seg(p, (1 - d) * 0.25, (1 - d) * 0.25 + 0.6));
    const ry = (h / 2 + 6) * (0.35 + 0.65 * q) * (1 + 0.9 * seg(p, 0.6, 1)), rx = W * 0.8 * q;
    if (q > 0) { ctx.moveTo(W / 2 + rx, y + h / 2); ctx.ellipse(W / 2, y + h / 2, rx, ry, 0, 0, TAU); }
    y += h;
  });
  if (p > 0.9) ctx.rect(0, 0, W, H);
  ctx.clip();
}
const GC = 8, GR = 5, GW = W / GC, GH = H / GR;
function cellQ(p, c, r) { const d = (c + r) / (GC + GR - 2); return E.ioe(seg(p, d * 0.42, d * 0.42 + 0.5)); }
function clipGrid(ctx, p) {
  ctx.beginPath();
  for (let c = 0; c < GC; c++) for (let r = 0; r < GR; r++) { const q = cellQ(p, c, r), w = GW * q + 1, h = GH * q + 1; if (q > 0) ctx.rect(c * GW + GW / 2 - w / 2, r * GH + GH / 2 - h / 2, w, h); }
  ctx.clip();
}
function gridNodes(ctx, p, col) {
  for (let c = 0; c < GC; c++) for (let r = 0; r < GR; r++) {
    const q = cellQ(p, c, r); if (q <= 0 || q >= 1) continue;
    const w = GW * q, h = GH * q;
    boxFrame(ctx, c * GW + GW / 2 - w / 2, r * GH + GH / 2 - h / 2, w, h, 1, { col, node: 8, lw: 1, lineAlpha: 0.5 * Math.sin(q * Math.PI), alpha: Math.sin(q * Math.PI) });
  }
}
function shapeEdges(ctx, p) {
  ctx.save(); ctx.fillStyle = C.blue;
  SHAPE_W.forEach(([x, w], i) => {
    const q = shapeQ(p, i); if (q <= 0 || q >= 1) return;
    const h = H * q, y = H / 2 - h / 2;
    ctx.fillRect(x, y - 2, w, 4); ctx.fillRect(x, y + h - 2, w, 4);
  });
  ctx.restore();
}

function drawSlide(i, now) {
  const sl = SLIDES[i]; if (!sl) return;
  const prev = TH; TH = themeOf(i);
  ctx.save();
  try { sl.draw(ctx, view(i, now), now); } catch (e) { console.error(sl.id, e); }
  ctx.restore();
  TH = prev;
}
// A slide sits on its own background colour during a transition only when its theme differs from the room's.
function slideBack(i) { const t = themeOf(i); ctx.fillStyle = t.bg; ctx.fillRect(B.x - 10, B.y - 10, B.w + 20, B.h + 20); }

function frame(ms) {
  // the loop never dies: whatever a frame throws, the next one is already scheduled
  requestAnimationFrame(frame);
  try { frameBody(ms); } catch (e) { console.error(e); }
}
// Frame governor: if the machine can't hold ~45 fps for two seconds, step the cost down once per step and never back
// up (no oscillation): 1 · the background shader at 70 %, 2 · the particle layer capped lower, 3 · the stage at 1.5×.
const GOV = { ema: 1 / 60, slow: 0, level: 0 };
function govern(now, rawDt) {
  if (!STATE.ready || STATE.trans || rawDt > 0.25) return;   // transitions and tab switches don't count
  GOV.ema += (rawDt - GOV.ema) * 0.05;
  GOV.slow = GOV.ema > 1 / 45 ? GOV.slow + rawDt : 0;
  if (GOV.slow > 2 && GOV.level < 3) {
    GOV.level++; GOV.slow = 0; GOV.ema = 1 / 60;
    if (GOV.level === 1) BG.setScale(0.7);
    else if (GOV.level === 2) BG.setScale(0.5);
    else { DPR_CAP = 1.5; resize(); }
    console.info('deck: quality step', GOV.level);
  }
}
function frameBody(ms) {
  const now = ms / 1000, rawDt = now - (lastNow || now); dt = Math.min(0.1, rawDt); lastNow = now;
  govern(now, rawDt);
  const sl = SL(), s = st(STATE.i);
  const th = themeOf(STATE.i);
  // during a transition the room keeps the outgoing slide's light until the new one covers most of the screen,
  // then changes fast; otherwise it eases slowly between steps
  const trR = STATE.trans, trP = trR ? (now - trR.t0) / trR.dur : 1;
  const roomI = trR && trP < 0.42 ? trR.from : STATE.i, roomTh = themeOf(roomI), roomSl = SLIDES[roomI];
  const k = 1 - Math.exp(-dt * (trR ? 7 : 3));
  LK += ((roomTh.name === 'light' ? 1 : 0) - LK) * k; BK += ((roomTh.name === 'blue' ? 1 : 0) - BK) * k;
  const mood = byStep(roomSl.mood, st(roomI).k, roomTh.name === 'light' ? 'light' : roomTh.name === 'blue' ? 'blue' : 'night');
  BG.render(now, STATE.ready ? mood : 'ink', trR ? 6 : 2.2);

  ctx.setTransform(cv._k, 0, 0, cv._k, cv._ox, cv._oy);
  ctx.clearRect(B.x - 2, B.y - 2, B.w + 4, B.h + 4);
  if (!STATE.ready) { drawLoading(now); return; }
  TH = th;

  layoutGrid(ctx, now, byStep(sl.grid, s.k, 1) * 0.9);

  // camera drift: the frame keeps breathing between cues
  ctx.save();
  const dx = 0, dy = 0, sc = 1;   // marca: sin deriva de cámara, el texto queda quieto y nítido
  ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(sc, sc); ctx.translate(-W / 2, -H / 2);

  // particles, under the slide
  // the particle layer at 0.75 of the stage, capped (points scale with it, so the look is the same, only softer)

  const tr = STATE.trans;
  if (tr) {
    const p = clamp((now - tr.t0) / tr.dur);
    if (p >= 1) STATE.trans = null;
    const diff = themeOf(tr.from).name !== themeOf(tr.to).name;
    if (tr.style === 'frame') {
      const [x, y, w, h] = frameRect(p, tr.origin);
      if (diff && p > 0.38) { ctx.save(); ctx.globalAlpha = seg(p, 0.38, 0.46) * (1 - seg(p, 0.8, 1)); slideBack(tr.from); ctx.restore(); }
      ctx.save(); ctx.globalAlpha = 1 - E.ic(seg(p, 0.1, 0.85)); const kk = 1 - 0.06 * E.ioc(p); ctx.translate(W / 2, H / 2); ctx.scale(kk, kk); ctx.translate(-W / 2, -H / 2); drawSlide(tr.from, now); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      if (diff) { ctx.globalAlpha = 1 - E.ic(seg(p, 0.7, 1)); slideBack(tr.to); ctx.globalAlpha = 1; }
      const k2 = lerp(1.08, 1, E.oc(p)); ctx.translate(W / 2, H / 2); ctx.scale(k2, k2); ctx.translate(-W / 2, -H / 2);
      drawSlide(tr.to, now); ctx.restore();
      const prevTH = TH; TH = themeOf(tr.to);
      boxFrame(ctx, x, y, w, h, 1, { col: TH.name === 'light' ? C.blue : C.white, node: 12, lw: 1.6, lineAlpha: 1 - seg(p, 0.85, 1) });
      TH = prevTH;
    } else if (tr.style === 'shapes') {
      ctx.save(); inB(ctx, () => clipShapes(ctx, p, false)); if (diff && p > 0.38) { ctx.globalAlpha = seg(p, 0.38, 0.46); slideBack(tr.from); ctx.globalAlpha = 1; } drawSlide(tr.from, now); ctx.restore();
      ctx.save(); inB(ctx, () => clipShapes(ctx, p, true)); if (diff) slideBack(tr.to); drawSlide(tr.to, now); ctx.restore();
      inB(ctx, () => shapeEdges(ctx, p));
    } else if (tr.style === 'rows' || tr.style === 'ellipses' || tr.style === 'grid') {
      // la anterior se queda quieta debajo; la nueva aparece dentro de la forma
      ctx.save(); if (diff && p > 0.38) slideBack(tr.from); ctx.globalAlpha = 1 - 0.5 * seg(p, 0.3, 1); drawSlide(tr.from, now); ctx.restore();
      ctx.save();
      inB(ctx, () => { if (tr.style === 'rows') clipRows(ctx, p); else if (tr.style === 'ellipses') clipEllipses(ctx, p); else clipGrid(ctx, p); });
      slideBack(tr.to);
      drawSlide(tr.to, now); ctx.restore();
      if (tr.style === 'rows') inB(ctx, () => rowEdges(ctx, p));
      if (tr.style === 'grid') inB(ctx, () => gridNodes(ctx, p, themeOf(tr.to).name === 'light' ? C.blue : C.white));
    } else if (tr.style === 'cols') {
      ctx.save(); inB(ctx, () => clipCols(ctx, p, false, tr.dir)); if (diff && p > 0.38) { ctx.globalAlpha = seg(p, 0.38, 0.46); slideBack(tr.from); ctx.globalAlpha = 1; } ctx.translate(0, -24 * E.ic(p)); ctx.globalAlpha = 1 - 0.7 * p; drawSlide(tr.from, now); ctx.restore();
      ctx.save(); inB(ctx, () => clipCols(ctx, p, true, tr.dir)); if (diff) slideBack(tr.to); drawSlide(tr.to, now); ctx.restore();
      inB(ctx, () => colEdges(ctx, p, tr.dir));
    } else if (tr.style === 'page') {
      // a page turn: the new slide comes in from the right behind a curling edge; the old one darkens under it
      const e = E.ioc(p), edge = B.x + B.w * (1 - e), curl = 90 * Math.sin(Math.PI * p), R = B.x + B.w;
      ctx.save(); drawSlide(tr.from, now); ctx.fillStyle = `rgba(0,0,0,${0.35 * e})`; ctx.fillRect(B.x - 10, B.y - 10, B.w + 20, B.h + 20); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(edge, B.y - 10, R - edge + 10, B.h + 20); ctx.clip();
      if (diff) slideBack(tr.to);
      ctx.translate((1 - e) * 60, 0); drawSlide(tr.to, now); ctx.restore();
      if (p < 1 && curl > 1) {
        // the back of the page (a pale band) and its shadow on the old slide
        ctx.save();
        const g = ctx.createLinearGradient(edge - curl, 0, edge, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0.28)');
        ctx.fillStyle = g; ctx.fillRect(edge - curl, B.y - 10, curl, B.h + 20);
        const sh = ctx.createLinearGradient(edge - curl - 60, 0, edge - curl, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)');
        ctx.fillStyle = sh; ctx.fillRect(edge - curl - 60, B.y - 10, 60, B.h + 20);
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(edge - 1, B.y - 10, 2, B.h + 20);
        ctx.restore();
      }
    } else if (tr.style === 'push') {
      const e = E.ioe(p), off = W * 0.6 * tr.dir;
      // empuje: las dos páginas, opacas y con su fondo, se desplazan juntas
      ctx.save(); ctx.translate(-B.w * e, 0); if (diff) slideBack(tr.from); drawSlide(tr.from, now); ctx.restore();
      ctx.save(); ctx.translate(B.w * (1 - e), 0); if (diff) slideBack(tr.to); drawSlide(tr.to, now); ctx.restore();
      ctx.save(); ctx.fillStyle = C.blue; ctx.fillRect(B.x + B.w * (1 - e) - 2, B.y, 4, B.h); ctx.restore();
    } else if (tr.style === 'zoom') {
      // zoom: la anterior se acerca y se desvanece; la nueva llega desde el fondo, con su color a pantalla completa,
      // y el Box Frame la acompaña hasta los bordes
      const e = E.ioe(p), zo = 1 + 0.12 * e, zi = lerp(0.9, 1, E.oc(seg(p, 0.15, 1))), a = E.oc(seg(p, 0.15, 0.75));
      ctx.save(); ctx.globalAlpha = 1 - E.oc(seg(p, 0, 0.6)); ctx.translate(W / 2, H / 2); ctx.scale(zo, zo); ctx.translate(-W / 2, -H / 2); drawSlide(tr.from, now); ctx.restore();
      ctx.save(); ctx.globalAlpha = a; if (diff) slideBack(tr.to);
      ctx.translate(W / 2, H / 2); ctx.scale(zi, zi); ctx.translate(-W / 2, -H / 2); drawSlide(tr.to, now); ctx.restore();
      const fw = B.w * zi, fh = B.h * zi, prevTH = TH; TH = themeOf(tr.to);
      boxFrame(ctx, W / 2 - fw / 2, H / 2 - fh / 2, fw, fh, 1, { col: TH.name === 'light' ? C.blue : C.white, node: 12, lw: 1.4, lineAlpha: a * (1 - seg(p, 0.8, 1)), alpha: 1 - seg(p, 0.85, 1) });
      TH = prevTH;
    } else {
      ctx.save(); ctx.globalAlpha = 1 - E.oc(seg(p, 0, 0.6)); drawSlide(tr.from, now); ctx.restore();
      ctx.save(); ctx.globalAlpha = E.oc(seg(p, 0.25, 1)); drawSlide(tr.to, now); ctx.restore();
    }
  } else drawSlide(STATE.i, now);
  ctx.restore();

  chrome(now);
}

function chrome(now) {
  const sl = SL();
  ctx.save();
  const ink = LK > 0.5 ? C.black : C.white;
  const dim = LK > 0.5 ? C.g700 : BK > 0.5 ? C.white : C.g500;
  if (sl.chrome !== false) {
    // portada y cierre: solo la guía de posición (01 / 29), sin repetir logo ni producto
    const full = sl.chrome !== 'counter';
    ctx.globalAlpha = 0.9;
    if (full) logoMark(ctx, 64, 1040, 22, ink);
    ctx.globalAlpha = 0.9; if (full) T(ctx, '·', 146, 1046, F.s(16, 400), dim);
    const prod = (DECK.product || '').toUpperCase(), pw = prod ? mw(ctx, prod, F.s(15, 700), 2) : 0;
    if (full && prod) T(ctx, prod, 162, 1047, F.s(15, 700), ink, { ls: 2 });
    if (full && sl.chapter) { ctx.globalAlpha = 1; over(ctx, sl.chapter, prod ? 162 + pw + 36 : 162, 1046, dim, { size: 13, ls: 3.4 }); }
    ctx.globalAlpha = 1;
    T(ctx, `${String(STATE.i + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`, W - 64, 1046, F.m(14, 500), dim, { align: 'right' });
    const p = (STATE.i + (st(STATE.i).k + 1) / (sl.steps || 1)) / SLIDES.length;
    ctx.globalAlpha = 0.35; ctx.fillStyle = dim; ctx.fillRect(W - 300, 1062, 236, 1);
    ctx.globalAlpha = 1; ctx.fillStyle = BK > 0.5 ? C.white : C.blue; ctx.fillRect(W - 300, 1061, 236 * p, 3);
    ctx.fillRect(W - 300 + 236 * p - 3, 1059.5, 6, 6);
  }
  if (toastMsg) {
    const t = now - toastMsg.t0, a = clamp(t * 4) * (1 - seg(t, 1.4, 1.8));
    if (a > 0) { ctx.globalAlpha = a; const tw = mw(ctx, toastMsg.s, F.s(18, 600)) + 48; rrect(ctx, W / 2 - tw / 2, 40, tw, 46, 23); ctx.fillStyle = 'rgba(17,18,24,0.92)'; ctx.fill(); T(ctx, toastMsg.s, W / 2, 69, F.s(18, 600), C.silver, { align: 'center' }); }
    else if (t > 2) toastMsg = null;
  }
  ctx.restore();
}

function drawLoading(now) {
  const t = now - STATE.t0;
  boxFrame(ctx, W / 2 - 230, H / 2 - 110, 460, 200, ease(t, 0, 0.9), { col: C.silver, lineCol: 'rgba(255,255,255,0.25)', node: 9 });
  logoMark(ctx, W / 2 - 150, H / 2 - 12, 102, C.silver, { p: clamp(t / 2.2) });
  ctx.fillStyle = C.g800; ctx.fillRect(W / 2 - 160, H / 2 + 140, 320, 2);
  ctx.fillStyle = C.blue; ctx.fillRect(W / 2 - 160, H / 2 + 140, 320 * STATE.loadP, 2);
  over(ctx, 'Cargando', W / 2, H / 2 + 180, C.g600, { size: 14, ls: 6, align: 'center' });
}

const ASSETS = Object.assign({}, ...ICONS.map(n => ({ ['icon:' + n]: (window.ICON_SRC && window.ICON_SRC[n]) || `icons/${n.replace(/ /g, '-')}.png` })),
  ...Object.entries(DECK.images || {}).map(([k, v]) => ({ ['img:' + k]: v })));
async function boot() {
  requestAnimationFrame(frame);
  const faces = ['400 20px "Faculty Glyphic"', '200 20px "Plus Jakarta Sans"', '300 20px "Plus Jakarta Sans"', '400 20px "Plus Jakarta Sans"', '500 20px "Plus Jakarta Sans"', '600 20px "Plus Jakarta Sans"', '700 20px "Plus Jakarta Sans"', '800 20px "Plus Jakarta Sans"',
    'italic 400 20px "Plus Jakarta Sans"', 'italic 500 20px "Plus Jakarta Sans"', 'italic 700 20px "Plus Jakarta Sans"', '400 20px "JetBrains Mono"', '500 20px "JetBrains Mono"', '700 20px "JetBrains Mono"'];
  await Promise.all(faces.map(f => document.fonts.load(f).catch(() => null)));
  const jobs = Object.entries(ASSETS);
  let done = 0;
  const queue = jobs.slice(), worker = async () => { while (queue.length) { const [k, src] = queue.shift(); await loadImg(k, src); done++; STATE.loadP = done / jobs.length; } };
  await Promise.all(Array.from({ length: 8 }, worker));
  // let the logo finish drawing itself
  await new Promise(r => setTimeout(r, Math.max(0, 2400 - (performance.now() - STATE.t0 * 1000))));
  _mwc.clear();
  Object.keys(DECK.videos || {}).forEach(vidEl);   // empieza a cargar los clips
  STATE.ready = true;
  // #12 opens slide 12; #pagina-corregida opens a slide by its id (the script panel links slides this way)
  const tag = decodeURIComponent(location.hash.slice(1)), h = parseInt(tag, 10), byId = SLIDES.findIndex(s => s.id === tag);
  const now = performance.now() / 1000;
  STATE.i = byId >= 0 ? byId : h >= 1 && h <= SLIDES.length ? h - 1 : 0;
  enterSlide(STATE.i, now); syncPfx(now); cue(SL(), 0, now);
  broadcast();
  const q = new URLSearchParams(location.search);
  if (q.has('notas')) openPresenter();
  SFX.unlock();
}
boot();
// Rehearsal helper (console): __shot(slideIndex, steps) jumps to a slide and plays its steps.
window.__shot = async (i, steps = 0, gap = 1200, settle = 3200) => { goto(i); for (let k = 0; k < steps; k++) { await new Promise(r => setTimeout(r, gap)); go(1); } await new Promise(r => setTimeout(r, settle)); return SLIDES[i].id; };
// Instant: jump to slide i at step k, fully built (for screenshots).
window.__at = (i, k = 0) => { const now = performance.now() / 1000; STATE.trans = null; STATE.i = i; const s = st(i); s.k = k; s.enter = []; s.leave = []; s._v = {}; s.t0 = now - 30; for (let j = 0; j <= k; j++) s.enter[j] = now - 30 + j; syncPfx(now - 10); broadcast(); return SLIDES[i].id; };
// Layout check (console): __checkOverflow() draws every slide at every step and lists text crossing the stage edge.
window.__checkOverflow = () => {
  const P = CanvasRenderingContext2D.prototype, o = { ft: P.fillText }, out = [];
  const tf = (c, x, y) => { const m = c.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
  const w0 = cv.width, h0 = cv.height; cv.width = W; cv.height = H; let rec = [];
  P.fillText = function (s, x, y) { if (this.globalAlpha > 0.35 && String(s).trim()) { const m = this.measureText(s), al = this.textAlign, x0 = al === 'center' ? x - m.width / 2 : al === 'right' ? x - m.width : x, a = tf(this, x0, y), b = tf(this, x0 + m.width, y); rec.push([String(s), Math.min(a[0], b[0]), Math.max(a[0], b[0]), a[1]]); } return o.ft.apply(this, arguments); };
  const base = performance.now() / 1000;
  SLIDES.forEach((sl, i) => { for (let k = 0; k < (sl.steps || 1); k++) {
    const s = st(i); s.k = k; s.enter = []; s.leave = []; s._v = {}; for (let j = 0; j <= k; j++) s.enter[j] = base - 15 - (k - j);
    rec = []; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); TH = themeOf(i); sl.draw(ctx, view(i, base), base); ctx.restore();
    for (const [s0, x0, x1, y] of rec) if (x1 > W - 20 || x0 < 10 || y > H - 50 || y < 20) out.push(`${i + 1} ${sl.id}/${k}: «${s0}» off stage`);
  } });
  P.fillText = o.ft; cv.width = w0; cv.height = h0; resize(); goto(0);
  return [...new Set(out)];
};

// ── Botón de sonido (esquina superior derecha): activa o desactiva todos los efectos y la base ambiental.
const soundBtn = document.getElementById('sound');
function syncSoundBtn() {
  if (!soundBtn) return;
  const on = !SFX.muted && SFX.started;
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? 'Desactivar sonido' : 'Activar sonido');
  soundBtn.querySelector('.lbl').textContent = on ? 'Sonido' : SFX.muted ? 'Silencio' : 'Activar sonido';
  soundBtn.classList.toggle('off', !on);
}
if (soundBtn && SFX.off) soundBtn.remove();   // presentación sin sonido: sin botón
else if (soundBtn) {
  ['click', 'mousedown', 'pointerdown', 'contextmenu'].forEach(ev => soundBtn.addEventListener(ev, e => e.stopPropagation()));
  soundBtn.addEventListener('keydown', e => e.stopPropagation());
  soundBtn.addEventListener('click', async e => {
    e.preventDefault();
    // si el audio aún no había arrancado (el navegador espera un gesto), este clic lo enciende en vez de silenciarlo
    const wasRunning = SFX.started;
    await SFX.unlock();
    if (wasRunning || SFX.muted) SFX.toggle();
    syncSoundBtn();
    if (!SFX.muted) SFX.play('button', { gain: 0.4 });
    soundBtn.blur();
  });
  syncSoundBtn();
}


// ── Vista del presentador (P): notas, paso, siguiente diapositiva y cronómetro, en una ventana aparte del mismo origen.
function presenterDoc(win) {
  const d = win.document;
  d.open();
  d.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Notas · ${DECK.title || 'A2R'}</title><style>
body{margin:0;background:#111218;color:#FBFCFD;font:400 20px/1.5 'Plus Jakarta Sans',system-ui,sans-serif;display:grid;grid-template-rows:auto 1fr auto;height:100vh}
header,footer{display:flex;gap:24px;align-items:center;padding:18px 28px;border-bottom:1px solid #35363B}
footer{border-top:1px solid #35363B;border-bottom:0}
.k{font:600 13px/1 'Plus Jakarta Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#9F9FA4}
#n{font:500 22px 'JetBrains Mono',monospace}#clock{margin-left:auto;font:500 28px 'JetBrains Mono',monospace}
main{padding:28px;overflow:auto}#title{font:400 40px 'Faculty Glyphic',Georgia,serif;margin:0 0 6px}
#notes{white-space:pre-wrap;font-size:24px;max-width:70ch}
button{background:transparent;color:#FBFCFD;border:1px solid #6F6F75;border-radius:999px;padding:10px 22px;font:600 14px 'Plus Jakarta Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
button:hover{border-color:#FBFCFD}</style></head><body>
<header><span class="k">Diapositiva</span><span id="n"></span><span class="k" id="step"></span><span id="clock">00:00</span></header>
<main><div class="k" id="chapter"></div><h1 id="title"></h1><div id="notes"></div></main>
<footer><button id="prev">Anterior</button><button id="next">Siguiente</button><span class="k">Después:</span><span id="after"></span><button id="reset" style="margin-left:auto">Reiniciar tiempo</button></footer>
</body></html>`);
  d.close();
  const $ = id => d.getElementById(id), ch = new win.BroadcastChannel('a2r-deck-' + (DECK.id || 'deck'));
  let t0 = Date.now();
  ch.onmessage = ev => { const m = ev.data; if (m.type !== 'state') return;
    $('n').textContent = `${String(m.i + 1).padStart(2, '0')} / ${String(m.n).padStart(2, '0')}`;
    $('step').textContent = m.steps > 1 ? `Paso ${m.k + 1} de ${m.steps}` : '';
    $('chapter').textContent = m.chapter; $('title').textContent = m.title; $('notes').textContent = m.notes || 'Sin notas.'; $('after').textContent = m.next; };
  $('prev').onclick = () => ch.postMessage({ cmd: 'prev' }); $('next').onclick = () => ch.postMessage({ cmd: 'next' }); $('reset').onclick = () => { t0 = Date.now(); };
  win.addEventListener('keydown', e => { if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) ch.postMessage({ cmd: 'next' }); else if (['ArrowLeft', 'PageUp'].includes(e.key)) ch.postMessage({ cmd: 'prev' }); });
  win.setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 500);
  ch.postMessage({ cmd: 'hello' });
}
