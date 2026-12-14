// Piezas de movimiento reutilizables: burbujas de chat, nodos, medidores, marcas, haz de lectura, sparkline,
// interruptor, capturas y clips en ventana, y las marcas a mano (círculo, tachado, subrayado, flecha).
// A chat bubble. side 'user' (right, Core Blue) or 'bot' (left, panel). p: reveal 0..1. Returns its height.
function bubble(ctx, x, y, w, text, side, p, o = {}) {
  if (p <= 0) return 0;
  const f = o.f || F.s(o.size || 20, 400), lh = o.lh || sizeOf(f) * 1.45, pad = o.pad || 20;
  const lines = wrap(ctx, text, f, w - pad * 2), h = lines.length * lh + pad * 1.6;
  const bw = Math.min(w, Math.max(...lines.map(l => mw(ctx, l, f))) + pad * 2);
  const bx = side === 'user' ? x + w - bw : x;
  ctx.save(); ctx.globalAlpha *= clamp(p * 2);
  const e = E.ob(clamp(p)); ctx.translate(bx + (side === 'user' ? bw : 0), y + h); ctx.scale(lerp(0.85, 1, e), lerp(0.85, 1, e)); ctx.translate(-(bx + (side === 'user' ? bw : 0)), -(y + h));
  const light = TH.name === 'light';
  rrect(ctx, bx, y, bw, h, [18, 18, side === 'user' ? 4 : 18, side === 'user' ? 18 : 4]);
  ctx.fillStyle = side === 'user' ? C.blue : light ? C.g200 : o.botFill || 'rgba(255,255,255,0.07)'; ctx.fill();
  if (side !== 'user' && !light) { ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1; ctx.stroke(); }
  const col = side === 'user' ? C.white : light ? C.black : C.silver;
  const chars = o.typed != null ? Math.floor(o.typed) : 1e9; let used = 0;
  lines.forEach((ln, i) => { if (used >= chars) return; const s = ln.slice(0, Math.max(0, chars - used)); used += ln.length + 1; T(ctx, s, bx + pad, y + pad * 0.8 + lh * (i + 0.78), f, col); });
  ctx.restore();
  return h;
}
// Typing dots.
function typingDots(ctx, x, y, now, col = C.g500) {
  for (let i = 0; i < 3; i++) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(now * 6 - i * 0.7)); ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + i * 14, y - Math.max(0, Math.sin(now * 6 - i * 0.7)) * 4, 4, 0, TAU); ctx.fill(); ctx.restore(); }
}

// A numbered citation chip [1] (the chatbot always cites its sources).
function cite(ctx, x, y, n, p, col = C.blue) {
  if (p <= 0) return 0;
  ctx.save(); ctx.globalAlpha *= clamp(p * 2); const s = E.ob(clamp(p));
  ctx.translate(x + 13, y - 7); ctx.scale(s, s);
  rrect(ctx, -13, -13, 26, 26, 6); ctx.fillStyle = col; ctx.fill();
  T(ctx, String(n), 0, 6, F.s(15, 700), C.white, { align: 'center' });
  ctx.restore();
  return 30;
}

// A node of a diagram: a box-frame card with an icon/label. Returns its rect.
function nodeBox(ctx, cx, cy, w, h, label, p, o = {}) {
  if (p <= 0) return;
  const x = cx - w / 2, y = cy - h / 2;
  card(ctx, x, y, w, h, p, { fill: o.fill, node: o.nodeSize || 7, lineCol: o.lineCol });
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.6 - 0.3);
  if (o.icon) icon(ctx, o.icon, cx, cy - (o.sub ? 26 : 16), o.iconSize || 40, o.iconCol || TH.ink);
  const ly = o.icon ? cy + (o.sub ? 26 : 30) : o.sub ? cy - 4 : cy + 8;
  T(ctx, label, cx, ly, o.f || F.s(o.size || 21, 600), o.col || TH.ink, { align: 'center', fit: w - 24 });
  if (o.sub) T(ctx, o.sub, cx, ly + 28, F.s(o.subSize || 16, 400), TH.dim, { align: 'center', fit: w - 24 });
  ctx.restore();
  return [x, y, w, h];
}

// A meter bar with label and value.
function meter(ctx, x, y, w, v, label, p, o = {}) {
  ctx.save(); ctx.globalAlpha *= clamp(p * 2);
  if (label) T(ctx, label, x, y - 12, F.s(o.size || 17, 500), o.labelCol || TH.ink2);
  ctx.fillStyle = TH.name === 'light' ? C.g300 : 'rgba(255,255,255,0.08)'; ctx.fillRect(x, y, w, o.h || 8);
  ctx.fillStyle = o.col || C.blue; ctx.fillRect(x, y, w * v * E.oe(clamp(p)), o.h || 8);
  if (o.value) T(ctx, o.value, x + w, y - 12, F.m(o.size || 17, 500), o.valueCol || TH.ink, { align: 'right' });
  ctx.restore();
}

// Check / cross marks.
function checkMark(ctx, x, y, s, p, col = C.green) {
  if (p <= 0) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const e = E.oc(clamp(p)); ctx.beginPath(); const pts = [[-0.35, 0], [-0.1, 0.27], [0.4, -0.3]];
  const L1 = 0.37, L2 = 0.79, tot = L1 + L2, d = e * tot;
  ctx.moveTo(x + pts[0][0] * s, y + pts[0][1] * s);
  if (d <= L1) ctx.lineTo(x + lerp(pts[0][0], pts[1][0], d / L1) * s, y + lerp(pts[0][1], pts[1][1], d / L1) * s);
  else { ctx.lineTo(x + pts[1][0] * s, y + pts[1][1] * s); const u = (d - L1) / L2; ctx.lineTo(x + lerp(pts[1][0], pts[2][0], u) * s, y + lerp(pts[1][1], pts[2][1], u) * s); }
  ctx.stroke(); ctx.restore();
}
function crossMark(ctx, x, y, s, p, col = C.orange) {
  if (p <= 0) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = s * 0.15; ctx.lineCap = 'round'; const e = E.oc(clamp(p)), h = s * 0.3;
  ctx.beginPath(); ctx.moveTo(x - h, y - h); ctx.lineTo(x - h + 2 * h * Math.min(1, e * 2), y - h + 2 * h * Math.min(1, e * 2));
  if (e > 0.5) { const u = (e - 0.5) * 2; ctx.moveTo(x + h, y - h); ctx.lineTo(x + h - 2 * h * u, y - h + 2 * h * u); }
  ctx.stroke(); ctx.restore();
}

// Scan beam sweeping a rect (reading a document, checking a message).
function scanBeam(ctx, x, y, w, h, u, col = C.blue, o = {}) {
  const by = y + u * h;
  const g = ctx.createLinearGradient(0, by - 40, 0, by + 6);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, o.a ?? 0.35));
  ctx.save(); ctx.fillStyle = g; ctx.fillRect(x, by - 40, w, 46);
  ctx.fillStyle = o.line || C.white; ctx.globalAlpha *= 0.9; ctx.fillRect(x, by, w, 2); ctx.restore();
}

// Sparkline / line chart in a rect from values 0..1.
function sparkline(ctx, vals, x, y, w, h, p, col = C.blue, o = {}) {
  const n = vals.length, upto = (n - 1) * clamp(p);
  ctx.save(); ctx.beginPath();
  for (let i = 0; i <= Math.floor(upto); i++) { const px = x + i / (n - 1) * w, py = y + h - vals[i] * h; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  const fi = Math.floor(upto), fr = upto - fi; if (fi < n - 1) { const px = x + (fi + fr) / (n - 1) * w, py = y + h - lerp(vals[fi], vals[fi + 1], fr) * h; ctx.lineTo(px, py); }
  ctx.strokeStyle = col; ctx.lineWidth = o.lw || 2.5; ctx.lineJoin = 'round'; ctx.stroke();
  if (o.fill) { ctx.lineTo(x + upto / (n - 1) * w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, rgba(o.fill, 0.35)); g.addColorStop(1, rgba(o.fill, 0)); ctx.fillStyle = g; ctx.fill(); }
  ctx.restore();
}

// A small toggle switch (feature flags).
function toggle(ctx, x, y, on, p = 1) {
  ctx.save(); ctx.globalAlpha *= p;
  rrect(ctx, x, y - 13, 48, 26, 13); ctx.fillStyle = on > 0.5 ? C.blue : TH.name === 'light' ? C.g400 : C.g800; ctx.fill();
  ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(x + 13 + on * 22, y, 9.5, 0, TAU); ctx.fill();
  ctx.restore();
}
// Una captura real (img/<key>.jpg|png, registrada en DECK.images) dentro de una ventana. sy 0..1 desplaza un recorte alto.
function appShot(ctx, key, x, y, w, p, o = {}) {
  if (p <= 0) return;
  const img = IMG['img:' + key]; const ar = img ? img.height / img.width : 0.5625, h = o.h || w * ar + 50;
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.6);
  const e = E.oc(clamp(p)); ctx.translate(x + w / 2, y + h / 2); ctx.scale(lerp(0.95, 1, e), lerp(0.95, 1, e)); ctx.translate(-(x + w / 2), -(y + h / 2));
  panel(ctx, x, y, w, h, o.title ?? (DECK.url || ''), { bg: '#FBFCFD' });
  if (img) {
    ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 51, w - 2, h - 52); ctx.clip();
    const dh = (w - 2) * ar, off = (o.sy || 0) * Math.max(0, dh - (h - 52));
    ctx.drawImage(img, x + 1, y + 51 - off, w - 2, dh);
    ctx.restore();
  }
  ctx.restore();
  return [x, y, w, h];
}

// ── Clips de producto (video/<key>.mp4, registrados en DECK.videos): <video> mudos dibujados en el lienzo.
// A clip plays while a slide draws it and pauses when it stops being drawn; it starts over each time it comes back.
const VIDS = {};
function vidEl(key) {
  let v = VIDS[key];
  if (!v) { v = document.createElement('video'); v.src = (DECK.videos && DECK.videos[key]) || `video/${key}.mp4`; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v._seen = 0; VIDS[key] = v; }
  return v;
}
setInterval(() => { const n = performance.now(); for (const v of Object.values(VIDS)) if (!v.paused && n - v._seen > 250) v.pause(); }, 120);
// Draws a clip in a window panel. Returns the rect. o.title: the window title; o.label: a caption chip above it.
function vid(ctx, key, x, y, w, p, o = {}) {
  if (p <= 0) return;
  const v = vidEl(key), n = performance.now(), h = w * 9 / 16 + 50;
  if (n - v._seen > 400) { try { v.currentTime = 0; } catch (e) { /* not loaded yet */ } }
  v._seen = n;
  if (v.paused) v.play().catch(() => { /* autoplay blocked until the first gesture */ });
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.6);
  const e = E.oc(clamp(p)); ctx.translate(x + w / 2, y + h / 2); ctx.scale(lerp(0.95, 1, e), lerp(0.95, 1, e)); ctx.translate(-(x + w / 2), -(y + h / 2));
  panel(ctx, x, y, w, h, o.title ?? (DECK.url || ''), { bg: '#FBFCFD' });
  if (v.readyState >= 2) ctx.drawImage(v, x + 1, y + 51, w - 2, h - 52);
  // progress of the clip along the bottom edge
  if (v.duration) { ctx.fillStyle = C.blue; ctx.fillRect(x + 1, y + h - 4, (w - 2) * (v.currentTime / v.duration), 3); }
  ctx.restore();
  if (o.label) tag(ctx, x + 20, y - 26, o.label, p, { size: 13, h: 30, col: o.labelCol || TH.ink });
  return [x, y, w, h];
}

// ── Proofreader's marks ──────────────────────────────────────────────────────────────────────────────────────────────
// Drawn like a pen: a slightly wobbly stroke that grows with p (0..1). kinds:
//   circle  · an ellipse around the rect, with the overshoot of a quick hand
//   strike  · a line through the rect ending in the «dele» pigtail
//   wave    · a wavy underline (query, «check this»)
//   under   · a plain underline
//   caret   · ‸ under the rect's left edge (insert here)
//   arrow   · a curved arrow from (x, y) to (x + w, y + h)
function proofPts(kind, x, y, w, h, seed) {
  const r = rng(seed * 977 + 13), J = (a = 1) => (r() - 0.5) * a, pts = [];
  if (kind === 'circle') {
    const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + Math.min(14, 6 + h * 0.12), ry = h / 2 + Math.min(10, h * 0.3), a0 = -2.2 + J(0.4), turns = 1.12;
    for (let i = 0; i <= 64; i++) { const a = a0 + (i / 64) * TAU * turns, k = 1 + 0.035 * Math.sin(i * 0.4 + seed) + (i / 64) * 0.05; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k + J(1.2)]); }
  } else if (kind === 'strike') {
    const yy = y + h * 0.55;
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([x - 6 + (w + 12) * u, yy + (u - 0.5) * -h * 0.25 + J(1.2)]); }
    const ex = x + w + 6, ey = yy - h * 0.12;                                        // the dele pigtail
    for (let i = 1; i <= 26; i++) { const a = -Math.PI / 2 + (i / 26) * TAU * 1.05, rr = h * 0.32; pts.push([ex + 10 + Math.cos(a) * rr, ey - rr + Math.sin(a) * rr * 0.9 + rr]); }
  } else if (kind === 'wave') {
    const yy = y + h + 8, n = Math.max(6, Math.round(w / 14));
    for (let i = 0; i <= n * 6; i++) { const u = i / (n * 6); pts.push([x - 2 + (w + 4) * u, yy + Math.sin(u * n * TAU) * 4 + J(0.6)]); }
  } else if (kind === 'under') {
    const yy = y + h + 7;
    for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push([x - 4 + (w + 8) * u, yy + Math.sin(u * 3) * 1.5 + J(0.8)]); }
  } else if (kind === 'caret') {
    const s = Math.max(14, h * 0.6), bx = x, by = y + h + 6;
    pts.push([bx - s * 0.6, by + s], [bx, by], [bx + s * 0.6, by + s]);
  } else if (kind === 'arrow') {
    const x2 = x + w, y2 = y + h, mx = (x + x2) / 2 - h * 0.25, my = (y + y2) / 2 + w * 0.25;
    for (let i = 0; i <= 30; i++) { const u = i / 30; pts.push([(1 - u) ** 2 * x + 2 * (1 - u) * u * mx + u * u * x2 + J(0.8), (1 - u) ** 2 * y + 2 * (1 - u) * u * my + u * u * y2 + J(0.8)]); }
  }
  return pts;
}
function proofMark(ctx, kind, x, y, w, h, p, o = {}) {
  if (p <= 0) return;
  const pts = proofPts(kind, x, y, w, h, o.seed || 1), col = o.col || (TH.name === 'light' ? C.blue : TH.name === 'blue' ? C.white : C.blueLite);
  const segs = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); tot += d; }
  let left = tot * E.ioc(clamp(p));
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = o.lw || 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = segs[i - 1];
    if (left >= d) ctx.lineTo(...pts[i]); else { const u = left / d; ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)); }
    left -= d;
  }
  ctx.stroke();
  // arrowhead once the stroke is complete
  if (kind === 'arrow' && p >= 0.98) {
    const a = pts[pts.length - 1], b = pts[pts.length - 3], ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
    ctx.beginPath(); ctx.moveTo(a[0] - Math.cos(ang - 0.5) * 14, a[1] - Math.sin(ang - 0.5) * 14); ctx.lineTo(a[0], a[1]); ctx.lineTo(a[0] - Math.cos(ang + 0.5) * 14, a[1] - Math.sin(ang + 0.5) * 14); ctx.stroke();
  }
  ctx.restore();
}
// A margin note in the proofreader's hand: a short italic line next to a mark.
function marginNote(ctx, s, x, y, p, o = {}) {
  if (p <= 0) return;
  const col = o.col || (TH.name === 'light' ? C.blue : TH.name === 'blue' ? C.white : C.blueLite);
  ctx.save(); ctx.globalAlpha *= clamp(p * 1.5);
  ctx.translate(x, y); ctx.rotate(o.rot ?? -0.03);
  const f = F.s(o.size || 22, 600, true), n = Math.ceil(s.length * E.oc(clamp(p)));
  T(ctx, s.slice(0, n), 0, 0, f, col, { align: o.align });
  ctx.restore();
}

