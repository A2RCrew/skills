#!/usr/bin/env node
// Revisión de una presentación montada: captura cada diapositiva en su último paso, ya construida, y lista el texto
// que se sale del escenario o tapa la paginación. Usa el Chrome del sistema con playwright-core.
//   node shot.mjs <index.html> [--out carpeta] [--only 3,5] [--steps]
// Capturas: NN-id.png (página NN, ya construida); con --steps, NN-id-K.png (paso K). Deja hoja.png con todas las páginas.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(HERE, 'package.json'));
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { console.error(`Falta playwright-core. Instálalo una vez con: npm install --prefix ${HERE}`); process.exit(1); }

const args = process.argv.slice(2);
const file = path.resolve(args.find(a => !a.startsWith('--')));
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const outDir = path.resolve(opt('--out') || path.join(path.dirname(file), 'shots'));
const only = opt('--only') ? opt('--only').split(',').map(n => +n - 1) : null;
fs.mkdirSync(outDir, { recursive: true });
// capturas de una pasada anterior: fuera, para no revisar una página que ya no es así
if (!only) for (const f of fs.readdirSync(outDir)) if (/^\d{2}-.+\.png$/.test(f) || f === 'hoja.png') fs.rmSync(path.join(outDir, f));

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && /^mark:/.test(m.text()))) errors.push(m.text()); });
await page.goto('file://' + file);
await page.waitForFunction(() => typeof STATE !== 'undefined' && STATE.ready, null, { timeout: 30000 });
const list = await page.evaluate(() => SLIDES.map(s => ({ id: s.id, title: s.title, steps: s.steps || 1, theme: s.theme })));
console.log(`${list.length} diapositivas · tipo ${await page.evaluate(() => DECK.type)}`);
for (let i = 0; i < list.length; i++) {
  if (only && !only.includes(i)) continue;
  const ks = args.includes('--steps') ? [...Array(list[i].steps).keys()] : [list[i].steps - 1];
  for (const k of ks) {
    await page.evaluate(([i, k]) => window.__at(i, k), [i, k]);
    await page.waitForTimeout(2600);   // el fondo cambia de color con suavidad: se espera a que asiente
    const name = `${String(i + 1).padStart(2, '0')}-${list[i].id}${ks.length > 1 ? '-' + (k + 1) : ''}.png`;
    await page.screenshot({ path: path.join(outDir, name) });
  }
}
const over = await page.evaluate(() => window.__checkOverflow());
await browser.close();
console.log(`Capturas en ${outDir}`);
console.log(over.length ? 'Texto fuera del escenario:\n  ' + over.join('\n  ') : 'Sin texto fuera del escenario.');
console.log(errors.length ? 'Errores de consola:\n  ' + [...new Set(errors)].join('\n  ') : 'Consola: 0 errores.');
if (errors.length) process.exitCode = 1;
// Hoja de contacto con la última captura de cada página (3 columnas), para revisarlas todas de un vistazo.
const finals = fs.readdirSync(outDir).filter(f => /^\d{2}-.+\.png$/.test(f)).sort()
  .filter((f, i, a) => { const n = f.slice(0, 2), next = a[i + 1]; return !next || next.slice(0, 2) !== n; });
if (finals.length) {
  const { spawnSync } = await import('child_process');
  const cols = Math.min(3, finals.length), rows = Math.ceil(finals.length / cols), sheet = path.join(outDir, 'hoja.png');
  const inputs = finals.flatMap(f => ['-i', path.join(outDir, f)]);
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex',
    finals.map((_, i) => `[${i}:v]scale=640:360[v${i}]`).join(';') + ';' + finals.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${finals.length}:layout=` +
    finals.map((_, i) => `${(i % cols) * 640}_${Math.floor(i / cols) * 360}`).join('|') + `:fill=black`, '-frames:v', '1', sheet], { stdio: 'inherit' });
  if (finals.length === 1) spawnSync('cp', [path.join(outDir, finals[0]), sheet]);
  console.log(r.error ? 'Sin ffmpeg: abre las capturas una a una.' : `Hoja de todas las páginas: ${sheet}`);
}
