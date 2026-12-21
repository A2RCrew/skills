#!/usr/bin/env node
// Abre una ventana de Chrome con el perfil del estudio para que inicies sesión una vez:
//   node login.mjs https://a2r.a2r.studio
// Entra con tu cuenta y cierra la ventana. Las capturas y los recorridos usarán esa sesión.
// Claude nunca escribe contraseñas: esto lo haces tú.
//
// Se abre con `open` de macOS para que la ventana salga delante (con Playwright salía detrás de
// todo). Mientras está abierta, la sesión (cookies, también las de sesión, y el almacenamiento de
// la web) se copia cada 2 s a ~/.config/a2r-video/sesion.json, solo legible por ti: muchas webs
// usan cookies que Chrome borra al cerrarse. Al cerrar la ventana, se cierra ese Chrome.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(SKILL, "engine/package.json"))("playwright-core");
const CONFIG = path.join(os.homedir(), ".config/a2r-video");
const perfil = path.join(CONFIG, "browser-profile");
const SESION = path.join(CONFIG, "sesion.json");
const REGISTRO = path.join(CONFIG, "login.log");
const PUERTO = 9339;
fs.mkdirSync(perfil, { recursive: true });
const anota = (m) => fs.appendFileSync(REGISTRO, `${new Date().toISOString()} ${m}\n`);

const pidChrome = () => {
  try {
    return execFileSync("pgrep", ["-o", "-f", `MacOS/Google Chrome .*user-data-dir=${perfil}`]).toString().trim() || null;
  } catch {
    return null;
  }
};

if (pidChrome()) {
  console.log("Ya hay una ventana de inicio de sesión abierta (o una captura en marcha). Ciérrala y vuelve a intentarlo.");
  process.exit(4);
}

spawn("open", ["-n", "-a", "Google Chrome", "--args", `--user-data-dir=${perfil}`, `--remote-debugging-port=${PUERTO}`, "--no-first-run", "--no-default-browser-check", process.argv[2] || "about:blank"], { stdio: "ignore" });
console.log("Inicia sesión en la ventana de Chrome y ciérrala cuando termines.");
anota(`abierta ${process.argv[2] || ""}`);

let navegador = null;
for (let i = 0; i < 40 && !navegador; i++) {
  await new Promise((ok) => setTimeout(ok, 500));
  navegador = await chromium.connectOverCDP(`http://127.0.0.1:${PUERTO}`).catch(() => null);
}
if (!navegador) anota("no se pudo conectar con Chrome");

/** Copia cookies y almacenamiento de las pestañas abiertas a sesion.json (permisos 600). */
const guardar = async () => {
  const ctx = navegador?.contexts()[0];
  if (!ctx) return 0;
  const paginas = ctx.pages();
  const cookies = await ctx.cookies();
  const anterior = fs.existsSync(SESION) ? JSON.parse(fs.readFileSync(SESION, "utf8")) : { origins: [] };
  const origenes = new Map((anterior.origins || []).map((o) => [o.origin, o]));
  for (const p of paginas) {
    try {
      const o = await p.evaluate(() => ({ origin: location.origin, localStorage: Object.entries(localStorage).map(([name, value]) => ({ name, value })) }));
      if (/^https?:/.test(o.origin)) origenes.set(o.origin, o);
    } catch {}
  }
  if (cookies.length || origenes.size) {
    fs.writeFileSync(SESION, JSON.stringify({ cookies, origins: [...origenes.values()], guardada: new Date().toISOString() }), { mode: 0o600 });
    fs.chmodSync(SESION, 0o600);
  }
  return paginas.length;
};

const inicio = Date.now();
let sinPaginas = 0;
while (Date.now() - inicio < 20 * 60 * 1000) {
  await new Promise((ok) => setTimeout(ok, 2000));
  try {
    if (!navegador?.isConnected()) break;
    const abiertas = await guardar();
    // Cerrada la última pestaña (dos comprobaciones seguidas, por si está cambiando de página).
    sinPaginas = abiertas === 0 ? sinPaginas + 1 : 0;
    if (sinPaginas >= 2) break;
  } catch (e) {
    anota(`aviso: ${e.message}`);
  }
}
const pid = pidChrome();
if (pid) {
  try {
    process.kill(Number(pid), "SIGTERM");
  } catch {}
}
anota("cerrada; sesión guardada");
console.log("Sesión guardada.");
process.exit(0);
