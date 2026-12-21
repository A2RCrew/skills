#!/usr/bin/env node
// Graba un recorrido real por la interfaz, como lo haría una persona, con la sesión del estudio.
//
//   node recorrido.mjs --url https://… --salida publico/recorridos/traducir \
//        --pasos '[{"clic":"Nueva traducción"},{"escribir":"input[name=titulo]","texto":"Unidad 3"},{"clic":"Siguiente"},{"scroll":500}]' \
//        [--anonimizar] [--cambiar "Real=>Ejemplo"]… [--ancho 1600 --alto 1000]
//
// Pasos posibles (en orden):
//   {"clic": "texto visible o selector"}        mueve el cursor, hace clic y espera a que cambie la pantalla
//   {"pasar": "texto o selector"}               solo señala (hover), sin clic
//   {"escribir": "selector", "texto": "…"}      clic en el campo y escribe letra a letra
//   {"scroll": 500}                             desplaza la página (px; negativo, hacia arriba)
//   {"ir": "https://…"}                         navega a otra URL
//   {"esperar": 1500}                           pausa en ms (para que se vea un resultado)
//
// Crea <salida>.mp4 (30 fps), <salida>-inicio.png, <salida>-fin.png y <salida>.json, y escribe un JSON con
// { video, ancho, alto, duracion, eventos: [{ t, x, y, clic, accion, texto }], elementos }.
// Los tiempos `t` están en segundos del vídeo y las posiciones son relativas (0–1).
// Sale con código 3 si la página pide iniciar sesión.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { abrirNavegador, elementos, localizar, pideLogin, quitarCookies, scriptAnonimizar } from "./navegador.mjs";

const args = process.argv.slice(2);
const uno = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const varios = (n) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1]] : []));
const url = uno("url");
const base = path.resolve(uno("salida", "recorrido")).replace(/\.mp4$/, "");
const ancho = Number(uno("ancho", 1600));
const alto = Number(uno("alto", 1000));
const pasos = JSON.parse(uno("pasos", "[]"));
if (!url) {
  console.error("Falta --url");
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "a2r-recorrido-"));
const fotogramas = [];
const eventos = [];
const ctx = await abrirNavegador({ ancho, alto, escala: 2 });
const anonimizar = args.includes("--anonimizar") || varios("cambiar").length;
if (anonimizar) await ctx.addInitScript(scriptAnonimizar(varios("cambiar"), args.includes("--anonimizar")));

try {
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (await pideLogin(page)) {
    console.log(JSON.stringify({ error: "LOGIN_REQUIRED", url: page.url() }));
    process.exitCode = 3;
  } else {
    await quitarCookies(page);
    await page.addStyleTag({ content: "*::-webkit-scrollbar{display:none!important} *{caret-color:transparent!important}" });
    await page.screenshot({ path: `${base}-inicio.png` });

    // Grabación con el screencast de Chrome: fotogramas nítidos con su hora exacta.
    const cdp = await ctx.newCDPSession(page);
    cdp.on("Page.screencastFrame", async (f) => {
      const archivo = path.join(tmp, `f${String(fotogramas.length).padStart(5, "0")}.jpg`);
      fs.writeFileSync(archivo, Buffer.from(f.data, "base64"));
      fotogramas.push({ archivo, t: f.metadata.timestamp, w: f.metadata.deviceWidth, h: f.metadata.deviceHeight });
      await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: ancho * 2, maxHeight: alto * 2, everyNthFrame: 1 });
    await page.waitForTimeout(900);

    const ahora = () => Date.now() / 1000;
    const centro = async (loc) => {
      await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
      const b = await loc.boundingBox();
      if (!b) throw new Error("No encuentro el elemento en pantalla");
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
    };
    for (const p of pasos) {
      // Hueco antes de cada acción: el cursor del vídeo tarda 0,9 s en llegar.
      await page.waitForTimeout(700);
      if (p.clic || p.pasar || p.escribir) {
        const objetivo = p.clic || p.pasar || p.escribir;
        const loc = await localizar(page, objetivo);
        const c = await centro(loc);
        await page.mouse.move(c.x, c.y, { steps: 8 });
        eventos.push({ t: ahora(), x: c.x / ancho, y: c.y / alto, w: c.w / ancho, h: c.h / alto, clic: !p.pasar, accion: p.clic ? "clic" : p.pasar ? "pasar" : "escribir", texto: objetivo });
        if (p.pasar) await loc.hover().catch(() => {});
        else await page.mouse.click(c.x, c.y);
        if (p.escribir) {
          await page.waitForTimeout(300);
          await page.keyboard.type(String(p.texto || ""), { delay: 55 });
        }
        await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(p.clic ? 1300 : 900);
      } else if (p.scroll) {
        eventos.push({ t: ahora(), accion: "scroll", texto: String(p.scroll) });
        const pasosScroll = 18;
        for (let i = 0; i < pasosScroll; i++) {
          await page.mouse.wheel(0, p.scroll / pasosScroll);
          await page.waitForTimeout(40);
        }
        await page.waitForTimeout(900);
      } else if (p.ir) {
        eventos.push({ t: ahora(), accion: "ir", texto: p.ir });
        await page.goto(p.ir, { waitUntil: "domcontentloaded" });
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await quitarCookies(page);
        await page.waitForTimeout(1000);
      } else if (p.esperar) {
        await page.waitForTimeout(Number(p.esperar));
      }
    }
    await page.waitForTimeout(1200);
    await cdp.send("Page.stopScreencast").catch(() => {});
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${base}-fin.png` });
    const finales = await elementos(page, ancho, alto);

    if (fotogramas.length < 2) throw new Error("No se grabaron fotogramas");
    // El screencast solo manda fotograma cuando la pantalla cambia: cada uno dura hasta el siguiente.
    const t0 = fotogramas[0].t;
    const vistaW = fotogramas[0].w || ancho;
    const vistaH = fotogramas[0].h || alto;
    const fin = Math.max(fotogramas.at(-1).t + 0.5, ahora());
    const lista = fotogramas.map((f, i) => `file '${f.archivo}'\nduration ${((fotogramas[i + 1]?.t ?? fin) - f.t).toFixed(3)}`).join("\n") + `\nfile '${fotogramas.at(-1).archivo}'\n`;
    fs.writeFileSync(path.join(tmp, "lista.txt"), lista);
    fs.mkdirSync(path.dirname(base), { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "lista.txt"), "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p", "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-movflags", "+faststart", `${base}.mp4`]);
    const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", `${base}.mp4`]).toString().trim().split(",").map(Number);
    const resultado = {
        video: `${base}.mp4`,
        inicio: `${base}-inicio.png`,
        fin: `${base}-fin.png`,
        ancho: w,
        alto: h,
        duracion: +(fin - t0).toFixed(2),
        // Posiciones relativas al fotograma grabado (puede ser algo más bajo que la vista).
        eventos: eventos.map((e) => ({
          ...e,
          t: +(e.t - t0).toFixed(2),
          x: e.x !== undefined ? +((e.x * ancho) / vistaW).toFixed(4) : undefined,
          y: e.y !== undefined ? +((e.y * alto) / vistaH).toFixed(4) : undefined,
          w: e.w !== undefined ? +((e.w * ancho) / vistaW).toFixed(4) : undefined,
          h: e.h !== undefined ? +((e.h * alto) / vistaH).toFixed(4) : undefined,
        })),
        elementos: finales,
      };
    // También junto al vídeo, para poder rehacer el guion sin volver a grabar.
    fs.writeFileSync(`${base}.json`, JSON.stringify(resultado, null, 2));
    console.log(JSON.stringify(resultado));
  }
} finally {
  await ctx.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
