#!/usr/bin/env node
// Captura una pantalla del producto para el vídeo, con la sesión del navegador del generador.
//
//   node captura.mjs --url https://… --salida publico/capturas/paso1.png
//        [--ancho 1600] [--alto 1000] [--esperar 1500]
//        [--clic "Texto del botón"]…   (clics previos para llegar a la pantalla, en orden)
//        [--escribir "selector=>texto"]
//        [--anonimizar]                (cambia correos, teléfonos, DNI e IBAN por datos de ejemplo)
//        [--cambiar "Texto real=>Texto de ejemplo"]…   (nombres de personas, clientes, centros…)
//
// Imprime JSON: { archivo, ancho, alto, elementos: [{ texto, tipo, x, y, w, h }] } con las
// coordenadas relativas (0–1) de botones, enlaces y campos, para apuntar el cursor del vídeo.
// Sale con código 3 si la página pide iniciar sesión: hay que ejecutar login.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { cargarSesion } from "./navegador.mjs";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(SKILL, "engine/package.json"));
const { chromium } = require("playwright-core");

const args = process.argv.slice(2);
const uno = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const varios = (n) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1]] : []));

const url = uno("url");
const salida = path.resolve(uno("salida", "captura.png"));
const ancho = Number(uno("ancho", 1600));
const alto = Number(uno("alto", 1000));
const esperar = Number(uno("esperar", 1500));
if (!url) {
  console.error("Falta --url");
  process.exit(1);
}

const perfil = path.join(os.homedir(), ".config/a2r-video/browser-profile");
fs.mkdirSync(perfil, { recursive: true });
// El perfil solo admite un navegador a la vez: si otra captura lo está usando, se espera el turno.
let ctx;
for (let intento = 0; ; intento++) {
  try {
    ctx = await chromium.launchPersistentContext(perfil, { channel: "chrome", headless: true, viewport: { width: ancho, height: alto }, deviceScaleFactor: 2 });
    await cargarSesion(ctx);
    break;
  } catch (e) {
    if (!/ProcessSingleton|SingletonLock/.test(String(e)) || intento > 60) throw e;
    await new Promise((ok) => setTimeout(ok, 1500));
  }
}
try {
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(esperar);

  if (await pideLogin(page)) {
    console.log(JSON.stringify({ error: "LOGIN_REQUIRED", url: page.url() }));
    process.exitCode = 3;
  } else {
    await quitarCookies(page);
    for (const e of varios("escribir")) {
      const [sel, texto] = e.split("=>");
      await page.fill(sel, texto);
    }
    for (const c of varios("clic")) {
      const loc = page.getByText(c, { exact: false }).first();
      await (await loc.count() ? loc : page.locator(c).first()).click({ timeout: 8000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(900);
    }
    if (args.includes("--anonimizar") || varios("cambiar").length) await anonimizar(page, varios("cambiar"), args.includes("--anonimizar"));
    // Sin barras de desplazamiento ni cursor de texto parpadeando.
    await page.addStyleTag({ content: "*::-webkit-scrollbar{display:none!important} *{caret-color:transparent!important}" });
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    await page.screenshot({ path: salida });
    const elementos = await page.evaluate(
      ({ W, H }) =>
        [...document.querySelectorAll("button, a, input, select, textarea, [role=button], [role=tab], [role=menuitem], [role=option]")]
          .map((el) => {
            const r = el.getBoundingClientRect();
            const texto = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 60);
            return { texto, tipo: el.tagName.toLowerCase(), x: +((r.x + r.width / 2) / W).toFixed(4), y: +((r.y + r.height / 2) / H).toFixed(4), w: +(r.width / W).toFixed(4), h: +(r.height / H).toFixed(4), visible: r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < H };
          })
          .filter((e) => e.visible && e.texto)
          .map(({ visible, ...e }) => e)
          .slice(0, 150),
      { W: ancho, H: alto },
    );
    console.log(JSON.stringify({ archivo: salida, ancho: ancho * 2, alto: alto * 2, url: page.url(), elementos }));
  }
} finally {
  await ctx.close();
}

/**
 * Cambia en la página (texto y campos) los datos sensibles por otros de ejemplo antes de la foto.
 * Con `auto`, además de los cambios indicados, sustituye correos, teléfonos, DNI/NIE e IBAN.
 */
async function anonimizar(page, cambios, auto) {
  const pares = cambios.map((c) => c.split("=>")).filter((p) => p.length === 2 && p[0].trim());
  await page.evaluate(
    ({ pares, auto }) => {
      const patrones = auto
        ? [
            [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "nombre@ejemplo.com"],
            [/\b[A-Z]{2}\d{2}(?:\s?[\dA-Z]{4}){4,7}\b/g, "ES00 0000 0000 0000 0000 0000"],
            [/\b[XYZ]?\d{7,8}-?[A-Z]\b/g, "00000000X"],
            [/(\+\d{2,3}[\s-]?)?\b[6-9]\d{2}[\s.-]?\d{2,3}[\s.-]?\d{2,3}[\s.-]?\d{0,3}\b/g, "600 000 000"],
          ]
        : [];
      const cambiar = (t) => {
        let out = t;
        for (const [a, b] of pares) out = out.split(a.trim()).join(b.trim());
        for (const [re, b] of patrones) out = out.replace(re, b);
        return out;
      };
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const nuevo = cambiar(n.nodeValue);
        if (nuevo !== n.nodeValue) n.nodeValue = nuevo;
      }
      for (const el of document.querySelectorAll("input, textarea")) {
        if (el.value) el.value = cambiar(el.value);
        if (el.placeholder) el.placeholder = cambiar(el.placeholder);
      }
    },
    { pares, auto },
  );
}

/** Rechaza las cookies opcionales si hay botón y, si el aviso sigue, lo quita de la captura. */
async function quitarCookies(page) {
  const rechazar = page.getByRole("button", { name: /rechazar|solo (las )?(cookies )?necesarias|reject|decline|only necessary/i }).first();
  if (await rechazar.count().catch(() => 0)) {
    await rechazar.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      if ((s.position === "fixed" || s.position === "sticky") && /cookie|consent|privacidad|privacy/i.test(el.id + " " + el.className + " " + (el.innerText || "").slice(0, 400)) && el.getBoundingClientRect().height < window.innerHeight * 0.6) el.style.setProperty("visibility", "hidden", "important");
    }
  });
}

async function pideLogin(page) {
  const u = page.url().toLowerCase();
  if (/(login|signin|sign-in|auth|sso|accounts\.google)/.test(u)) return true;
  return (await page.locator("input[type=password]").count()) > 0;
}
