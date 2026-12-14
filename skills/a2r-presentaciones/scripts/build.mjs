#!/usr/bin/env node
// Monta una presentación A2R en un solo index.html: motor fijo + deck.js + fuentes, sonidos e iconos embebidos.
//   node build.mjs <carpeta-del-deck> [--out index.html] [--no-sound] [--link-media]
// Sin sonido: DECK.sound = 'off' en deck.js (o --no-sound). No se embeben los mp3 y el botón de sonido no aparece.
// La carpeta tiene deck.js y, si hacen falta, img/ y video/ (rutas que deck.js declara en DECK.images y DECK.videos).
// Las imágenes se embeben; los vídeos se quedan como ficheros al lado (en el artifact se publican con `files`),
// salvo que pesen poco (< 4 MB en total), que también se embeben. --link-media deja todo como ficheros.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(HERE, '..', 'assets');
const args = process.argv.slice(2);
const dir = path.resolve(args.find(a => !a.startsWith('--')) || '.');
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const out = path.resolve(dir, opt('--out') || 'index.html');
const linkMedia = args.includes('--link-media');

const deckSrc = fs.readFileSync(path.join(dir, 'deck.js'), 'utf8');
const mime = f => ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' })[path.extname(f).toLowerCase()];
const data = f => `data:${mime(f)};base64,${fs.readFileSync(f).toString('base64')}`;

// Fuentes
const FONTS = [['Faculty Glyphic', 'FacultyGlyphic-400', 400], ...[200, 300, 400, 500, 600, 700, 800].map(w => ['Plus Jakarta Sans', `PlusJakartaSans-${w}`, w]),
  ...[400, 500, 700].map(w => ['Plus Jakarta Sans', `PlusJakartaSans-${w}i`, w, 'italic']), ...[400, 500, 700].map(w => ['JetBrains Mono', `JetBrainsMono-${w}`, w])];
const fontCss = FONTS.map(([fam, file, w, it]) => `@font-face{font-family:'${fam}';src:url(${data(path.join(ASSETS, 'fonts', file + '.woff2'))}) format('woff2');font-weight:${w}${it ? ';font-style:italic' : ''}}`).join('\n');

// Iconos de marca (los sonidos se embeben más abajo, salvo que el deck vaya sin sonido)
const icons = Object.fromEntries(['Arrow Right', 'Chart', 'Check', 'Download', 'Power', 'Search', 'Sparks', 'Text Align', 'Text Box'].map(n => [n, data(path.join(ASSETS, 'icons', n.replace(/ /g, '-') + '.png'))]));

// Medios del deck: se leen las rutas de DECK.images / DECK.videos evaluando solo el objeto DECK.
const deckObj = (() => { const m = /const DECK\s*=\s*(\{[\s\S]*?\n\});/.exec(deckSrc); if (!m) throw new Error('deck.js debe empezar por const DECK = { … };'); return Function(`return (${m[1]})`)(); })();
const audio = args.includes('--no-sound') || deckObj.sound === 'off' ? {} : Object.fromEntries(fs.readdirSync(path.join(ASSETS, 'audio')).filter(f => f.endsWith('.mp3')).map(f => [f.replace('.mp3', ''), data(path.join(ASSETS, 'audio', f))]));
const media = {};
let inlineBytes = 0;
for (const [kind, list] of [['images', deckObj.images || {}], ['videos', deckObj.videos || {}]]) {
  media[kind] = {};
  for (const [k, rel] of Object.entries(list)) {
    const f = path.join(dir, rel);
    if (!fs.existsSync(f)) { console.warn(`Falta ${rel} (${kind}.${k})`); continue; }
    const size = fs.statSync(f).size;
    const inline = !linkMedia && (kind === 'images' || inlineBytes + size < 4e6);
    if (inline) inlineBytes += size;
    media[kind][k] = inline ? data(f) : rel;
  }
}

const engine = ['core.js', 'icons.js', 'bg.js', 'sfx.js', 'pieces.js', 'layouts.js'].map(f => `<script>\n${fs.readFileSync(path.join(ASSETS, 'engine', f), 'utf8')}\n</script>`).join('\n');
const main = fs.readFileSync(path.join(ASSETS, 'engine', 'main.js'), 'utf8');
const favicon = data(path.join(ASSETS, 'icons', 'favicon.svg'));
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const html = `<!doctype html>
<html lang="${deckObj.lang || 'es'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deckObj.title || 'Presentación A2R')}</title>
<link rel="icon" href="${favicon}" type="image/svg+xml">
<style>
${fontCss}
html,body{margin:0;height:100%;background:#111218;overflow:hidden;cursor:none}
body:hover{cursor:default}
#bg{position:fixed;inset:0;width:100vw;height:100vh;display:block;opacity:0}
#fg{position:fixed;inset:0;display:block}
#sound{position:fixed;top:calc(18px + env(safe-area-inset-top,0px));right:18px;z-index:20;display:flex;align-items:center;gap:8px;height:40px;padding:0 16px 0 12px;border-radius:999px;border:1px solid rgba(251,252,253,.55);background:rgba(17,18,24,.72);color:#FBFCFD;font:500 13px/1 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;opacity:.85;transition:opacity .2s,background .2s}
#sound:hover,#sound:focus-visible{opacity:1;background:rgba(17,18,24,.92)}
#sound:focus-visible{outline:2px solid #FBFCFD;outline-offset:3px}
#sound svg{width:20px;height:20px}
#sound .w{transition:opacity .2s}#sound .x{opacity:0;transition:opacity .2s}
#sound.off .w{opacity:0}#sound.off .x{opacity:1}
</style>
</head>
<body>
<button id="sound" type="button" aria-pressed="true" aria-label="Desactivar sonido">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none"/><path class="w" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>
<span class="lbl">Sonido</span></button>
<canvas id="bg"></canvas>
<canvas id="fg"></canvas>
<script>
window.AUDIO_SRC=${JSON.stringify(audio)};
window.ICON_SRC=${JSON.stringify(icons)};
</script>
<script>
${deckSrc}
DECK.images = ${JSON.stringify(media.images)};
DECK.videos = ${JSON.stringify(media.videos)};
</script>
${engine}
<script>
slides();
</script>
<script>
${main}
</script>
</body>
</html>
`;
fs.writeFileSync(out, html);
const linked = Object.values(media.videos || {}).filter(v => !v.startsWith('data:'));
console.log(`OK ${path.relative(process.cwd(), out)} · ${(html.length / 1e6).toFixed(2)} MB${linked.length ? ` · vídeos como ficheros: ${linked.join(', ')}` : ''}`);
