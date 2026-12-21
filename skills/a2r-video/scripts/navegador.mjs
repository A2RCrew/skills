// Lo que comparten captura.mjs y recorrido.mjs: el navegador con la sesión del estudio,
// el aviso de cookies y la anonimización de datos.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(SKILL, "engine/package.json"))("playwright-core");

export const PERFIL = path.join(os.homedir(), ".config/a2r-video/browser-profile");
const SESION = path.join(os.homedir(), ".config/a2r-video/sesion.json");

/** Carga la sesión que guardó login.mjs (cookies y almacenamiento de la web). */
export async function cargarSesion(ctx) {
  if (!fs.existsSync(SESION)) return;
  try {
    const s = JSON.parse(fs.readFileSync(SESION, "utf8"));
    if (s.cookies?.length) await ctx.addCookies(s.cookies.map(({ partitionKey, ...c }) => c)).catch(() => {});
    const porOrigen = Object.fromEntries((s.origins || []).map((o) => [o.origin, o.localStorage || []]));
    await ctx.addInitScript((datos) => {
      const items = datos[location.origin];
      if (!items) return;
      for (const { name, value } of items) if (localStorage.getItem(name) === null) localStorage.setItem(name, value);
    }, porOrigen);
  } catch {}
}

/** Chrome con el perfil del estudio. El perfil solo admite un navegador a la vez: si está ocupado, espera su turno. */
export async function abrirNavegador({ ancho, alto, escala = 2 }) {
  fs.mkdirSync(PERFIL, { recursive: true });
  for (let intento = 0; ; intento++) {
    try {
      const ctx = await chromium.launchPersistentContext(PERFIL, {
        channel: "chrome",
        headless: true,
        viewport: { width: ancho, height: alto },
        deviceScaleFactor: escala,
        // Ventana del mismo tamaño que la vista: si no, el screencast sale recortado por abajo.
        args: [`--window-size=${ancho},${alto + 120}`, `--force-device-scale-factor=${escala}`],
      });
      await cargarSesion(ctx);
      return ctx;
    } catch (e) {
      if (!/ProcessSingleton|SingletonLock/.test(String(e)) || intento > 60) throw e;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
  }
}

export async function pideLogin(page) {
  const u = page.url().toLowerCase();
  if (/(login|signin|sign-in|\/auth|sso|accounts\.google)/.test(u)) return true;
  return (await page.locator("input[type=password]").count()) > 0;
}

/** Rechaza las cookies opcionales si hay botón y, si el aviso sigue, lo oculta (sin borrarlo: React se rompe). */
export async function quitarCookies(page) {
  const rechazar = page.getByRole("button", { name: /rechazar|solo (las )?(cookies )?necesarias|reject|decline|only necessary/i }).first();
  if (await rechazar.count().catch(() => 0)) {
    await rechazar.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      if ((s.position === "fixed" || s.position === "sticky") && /cookie|consent|privacidad|privacy/i.test(el.id + " " + el.className + " " + (el.innerText || "").slice(0, 400)) && el.getBoundingClientRect().height < window.innerHeight * 0.6)
        el.style.setProperty("visibility", "hidden", "important");
    }
  });
}

/**
 * Script que se inyecta en cada página: sustituye los datos sensibles en el texto y en los
 * campos, y lo vuelve a hacer cada vez que la página cambia (React repone los valores).
 */
export function scriptAnonimizar(cambios, auto) {
  const pares = cambios.map((c) => c.split("=>")).filter((p) => p.length === 2 && p[0].trim());
  return `(() => {
    const pares = ${JSON.stringify(pares)};
    const patrones = ${auto ? "true" : "false"} ? [
      [/[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+/g, "nombre@ejemplo.com"],
      [/\\b[A-Z]{2}\\d{2}(?:\\s?[\\dA-Z]{4}){4,7}\\b/g, "ES00 0000 0000 0000 0000 0000"],
      [/\\b[XYZ]?\\d{7,8}-?[A-Z]\\b/g, "00000000X"],
      [/(\\+\\d{2,3}[\\s-]?)?\\b[6-9]\\d{2}[\\s.-]?\\d{2,3}[\\s.-]?\\d{2,3}[\\s.-]?\\d{0,3}\\b/g, "600 000 000"],
    ] : [];
    const cambiar = (t) => {
      let out = t;
      for (const [a, b] of pares) out = out.split(a.trim()).join(b.trim());
      for (const [re, b] of patrones) out = out.replace(re, b);
      return out;
    };
    const pasar = (raiz) => {
      if (!raiz) return;
      const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const nuevo = cambiar(n.nodeValue);
        if (nuevo !== n.nodeValue) n.nodeValue = nuevo;
      }
      for (const el of (raiz.querySelectorAll ? raiz.querySelectorAll("input, textarea") : [])) {
        if (el.value && cambiar(el.value) !== el.value) el.value = cambiar(el.value);
        if (el.placeholder) el.placeholder = cambiar(el.placeholder);
      }
    };
    const iniciar = () => {
      pasar(document.body);
      new MutationObserver((ms) => { for (const m of ms) pasar(m.target.nodeType === 3 ? m.target.parentNode : m.target); })
        .observe(document.body, { childList: true, subtree: true, characterData: true });
    };
    if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
  })();`;
}

/** Botones, enlaces y campos visibles con su centro relativo (0–1), para apuntar el cursor del vídeo. */
export async function elementos(page, ancho, alto) {
  return page.evaluate(
    ({ W, H }) =>
      [...document.querySelectorAll("button, a, input, select, textarea, [role=button], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox]")]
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
}

/** Localiza un elemento por su texto visible o, si no, por selector CSS. */
export async function localizar(page, objetivo) {
  const porTexto = page.getByText(objetivo, { exact: false }).locator("visible=true").first();
  if (await porTexto.count().catch(() => 0)) return porTexto;
  const porRol = page.getByRole("button", { name: objetivo }).or(page.getByRole("link", { name: objetivo })).first();
  if (await porRol.count().catch(() => 0)) return porRol;
  return page.locator(objetivo).first();
}
