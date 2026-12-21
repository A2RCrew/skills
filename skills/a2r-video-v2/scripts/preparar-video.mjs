#!/usr/bin/env node
// Revisa y completa el video.json de un proyecto antes de grabar la voz y montar:
//   node preparar-video.mjs <carpeta-del-proyecto>
// - Comprueba que el JSON es válido y que cada imagen o vídeo existe.
// - Rellena el tamaño de las imágenes y la duración de las grabaciones.
// - Corrige ids repetidos y coordenadas fuera de rango.
// - Guarda la versión anterior en historial/ (para deshacer).
// Imprime un resumen (escenas, duración estimada) y los avisos que conviene arreglar.
// Sale con código 1 si hay errores que impiden montar.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Ancho y alto de un PNG, JPEG o WebP leyendo la cabecera. */
export const medidaImagen = (f) => {
  try {
    const b = fs.readFileSync(f);
    if (b.readUInt32BE(0) === 0x89504e47) return { ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) };
    if (b.toString("ascii", 8, 12) === "WEBP") {
      if (b.toString("ascii", 12, 16) === "VP8X") return { ancho: 1 + b.readUIntLE(24, 3), alto: 1 + b.readUIntLE(27, 3) };
      if (b.toString("ascii", 12, 16) === "VP8 ") return { ancho: b.readUInt16LE(26) & 0x3fff, alto: b.readUInt16LE(28) & 0x3fff };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { alto: b.readUInt16BE(i + 5), ancho: b.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch {}
  return null;
};

export const medidaVideo = (f) => {
  try {
    const o = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", f]).toString());
    return { ancho: o.streams[0].width, alto: o.streams[0].height, duracionVideo: +Number(o.format.duration).toFixed(2) };
  } catch {
    return null;
  }
};

/**
 * Completa lo que el motor necesita y corrige lo que se haya podido dejar a medias.
 * `fijos` (tipo, formato, voz, visual, subtitulos) manda sobre lo que diga el JSON.
 */
export function prepararVideo(dir, fijos = {}) {
  const f = path.join(dir, "video.json");
  const v = JSON.parse(fs.readFileSync(f, "utf8"));
  const avisos = [];
  const errores = [];
  v.version = 1;
  Object.assign(v, Object.fromEntries(Object.entries(fijos).filter(([, x]) => x !== undefined)));
  if (!["16:9", "9:16", "1:1", "4:3"].includes(v.formato)) v.formato = "16:9";
  if (!["comercial", "informativo"].includes(v.tipo)) v.tipo = "comercial";
  if (!["femenina", "masculina"].includes(v.voz)) v.voz = "femenina";
  if (v.subtitulos === undefined) v.subtitulos = true;
  const ids = new Set();
  v.escenas = (v.escenas || []).filter((e) => e && e.tipo);
  if (!v.escenas.length) errores.push("No hay escenas.");
  v.escenas.forEach((e, i) => {
    if (!e.id || ids.has(e.id)) e.id = `e${String(i + 1).padStart(2, "0")}`;
    ids.add(e.id);
    e.voz = String(e.voz || "");
    const medir = (o, campo = "imagen") => {
      const ruta = o?.[campo];
      if (!ruta || /^https?:/.test(ruta)) return;
      const abs = path.join(dir, "publico", ruta);
      if (!fs.existsSync(abs)) {
        errores.push(`${e.id}: no existe publico/${ruta}`);
        return;
      }
      const m = campo === "video" ? medidaVideo(abs) : medidaImagen(abs);
      if (m) Object.assign(o, m);
    };
    if (["paso", "interfaz", "explicacion"].includes(e.tipo) && e.visual) {
      if (e.visual.tipo === "pantalla") {
        e.visual.tomas = (e.visual.tomas || []).filter((t) => t.imagen || t.video);
        e.visual.tomas.forEach((t) => {
          medir(t, t.video ? "video" : "imagen");
          if (t.ultimo) medir(t, "ultimo");
          // Imagen que se ve antes de que arranque el vídeo (la deja recorrido.mjs al lado).
          if (t.video && !t.primero) {
            const ini = t.video.replace(/\.[a-z0-9]+$/i, "-inicio.png");
            if (fs.existsSync(path.join(dir, "publico", ini))) t.primero = ini;
          }
          (t.cursor || []).forEach((c) => {
            c.x = Math.min(1, Math.max(0, +c.x || 0.5));
            c.y = Math.min(1, Math.max(0, +c.y || 0.5));
          });
        });
        if (!e.visual.tomas.length) {
          avisos.push(`${e.id}: la pantalla no tiene tomas; se cambia por una tarjeta «Falta la captura».`);
          if (e.tipo === "interfaz") e.tipo = "paso";
          e.visual = { tipo: "tarjetas", items: [{ icono: "Image", titulo: "Falta la captura", texto: "Añade una imagen o una URL" }] };
        }
      }
      if (e.visual.tipo === "imagen") medir(e.visual, "src");
    }
    if (e.tipo === "gancho") (e.cortes || []).forEach((c) => medir(c));
    // Reglas de texto del Kit: una sola palabra azul y sin punto final en los títulos.
    for (const campo of ["titulo", "texto", "nombre"]) {
      const t = e[campo];
      if (typeof t !== "string" || (campo === "texto" && e.tipo !== "frase")) continue;
      if ((t.match(/\*/g) || []).length > 2) avisos.push(`${e.id}: «${t}» tiene más de una palabra en azul.`);
      if (/[^.]\.\s*$/.test(t.replace(/\*/g, "")) && !/[.!?…].+[.!?…]\s*$/.test(t)) avisos.push(`${e.id}: «${t}» termina en punto.`);
    }
  });
  // El vídeo empieza siempre con la entrada de marca: nada de capturas ni frases antes.
  // El tipo de vídeo no se escribe en pantalla.
  v.escenas.forEach((e) => {
    for (const campo of ["antetitulo", "titulo", "subtitulo", "texto", "nombre"]) {
      if (/\b(tutorial|comercial|documentaci[oó]n)\b/i.test(String(e[campo] || ""))) avisos.push(`${e.id}: «${e[campo]}» nombra el tipo de vídeo; quítalo de la pantalla.`);
    }
  });
  if (v.escenas[0] && v.escenas[0].tipo !== "intro") errores.push("La primera escena tiene que ser la entrada (intro): nada va antes.");
  if (v.escenas.some((e) => e.tipo === "gancho")) errores.push("No se usa la escena «gancho»: sus frases parecen subtítulos y abren el vídeo sin contexto.");
  if (v.escenas.length && v.escenas.at(-1).tipo !== "cierre") avisos.push("La última escena no es el cierre.");

  // Copia de la versión anterior, para deshacer.
  fs.mkdirSync(path.join(dir, "historial"), { recursive: true });
  fs.copyFileSync(f, path.join(dir, "historial", `video-${Date.now()}.json`));
  fs.writeFileSync(f, JSON.stringify(v, null, 2));
  return { video: v, avisos, errores };
}

// Uso desde la línea de órdenes.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] || ".");
  let r;
  try {
    r = prepararVideo(dir);
  } catch (e) {
    console.error(`video.json no es válido: ${e.message}`);
    process.exit(1);
  }
  const { linea } = await import(path.join(SKILL, "engine/src/timeline.js"));
  const { escenas, total } = linea(r.video);
  console.log(`${r.video.escenas.length} escenas · ${Math.round(total)} s · ${r.video.tipo} · ${r.video.formato} · voz ${r.video.voz} · ${r.video.visual || "gráficos"}`);
  r.video.escenas.forEach((e, i) => console.log(`  ${e.id}  ${String(Math.round(escenas[i].inicio)).padStart(3)} s  ${e.tipo.padEnd(11)} ${(e.titulo || e.nombre || e.texto || "").replace(/\*/g, "")}`));
  for (const a of r.avisos) console.log(`AVISO  ${a}`);
  for (const a of r.errores) console.log(`ERROR  ${a}`);
  process.exit(r.errores.length ? 1 : 0);
}
