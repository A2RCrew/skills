#!/usr/bin/env node
// Renderiza un proyecto: node render.mjs <carpeta-del-proyecto> [--borrador] [--formato mp4|webm|mov|gif] [--salida ruta]
// Escribe en la salida estándar una línea JSON por avance: {"fase":"…","progreso":0.42}
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { subtitulos } from "./src/timeline.js";
import { prepararMarca } from "./marca.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(AQUI, "..");
const args = process.argv.slice(2);
const proyecto = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const borrador = args.includes("--borrador");
const formato = opt("formato", "mp4");
const avisa = (fase, progreso = 0, extra = {}) => process.stdout.write(JSON.stringify({ fase, progreso, ...extra }) + "\n");

const video = JSON.parse(fs.readFileSync(path.join(proyecto, "video.json"), "utf8"));
const publico = path.join(proyecto, "publico");
prepararMarca(publico, video.tipo);

const nombre = (video.titulo || "video").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "video";
const ext = { mp4: "mp4", webm: "webm", mov: "mov", gif: "gif" }[formato] || "mp4";
const salida = path.resolve(opt("salida", path.join(proyecto, "salidas", borrador ? "vista-previa.mp4" : `${nombre}-${video.formato.replace(":", "x")}.${ext}`)));
fs.mkdirSync(path.dirname(salida), { recursive: true });

avisa("preparando", 0);
const serveUrl = await bundle({
  entryPoint: path.join(AQUI, "src/index.ts"),
  publicDir: publico,
  onProgress: (p) => avisa("preparando", p / 100),
});
const inputProps = { video };
const composition = await selectComposition({ serveUrl, id: "Video", inputProps });

const codec = { mp4: "h264", webm: "vp8", mov: "prores", gif: "gif" }[formato] || "h264";
const temporal = path.join(os.tmpdir(), `a2r-video-${process.pid}.${ext}`);
await renderMedia({
  serveUrl,
  composition,
  inputProps,
  codec,
  outputLocation: temporal,
  scale: borrador ? 0.5 : formato === "gif" ? 0.5 : 1,
  everyNthFrame: formato === "gif" ? 2 : 1,
  crf: codec === "h264" ? (borrador ? 26 : 18) : undefined,
  pixelFormat: codec === "prores" ? "yuv422p10le" : codec === "gif" ? undefined : "yuv420p",
  proresProfile: codec === "prores" ? "hq" : undefined,
  colorSpace: codec === "h264" ? "bt709" : undefined,
  jpegQuality: borrador ? 75 : 92,
  audioBitrate: "192k",
  concurrency: Math.max(2, Math.floor(os.cpus().length * 0.75)),
  onProgress: ({ progress }) => avisa("renderizando", progress),
});

// Sonido normalizado a −16 LUFS (Kit: Exportación). El GIF no lleva audio.
if (codec === "gif") {
  fs.renameSync(temporal, salida);
} else {
  avisa("sonido", 0.98);
  const audio = { h264: ["-c:a", "aac", "-b:a", "192k"], vp8: ["-c:a", "libopus", "-b:a", "160k"], prores: ["-c:a", "pcm_s16le"] }[codec];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", temporal, "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", ...audio, ...(codec === "h264" ? ["-movflags", "+faststart"] : []), salida]);
  fs.rmSync(temporal, { force: true });
}

// Subtítulos .srt junto al vídeo final.
let srt = null;
if (!borrador && codec !== "gif") {
  const subs = subtitulos(video);
  if (subs.length) {
    srt = salida.replace(/\.[^.]+$/, ".srt");
    fs.writeFileSync(srt, subs.map((s, i) => `${i + 1}\n${tc(s.s)} --> ${tc(Math.min(s.e + 0.2, subs[i + 1]?.s ?? Infinity))}\n${s.texto}\n`).join("\n"));
  }
}
avisa("listo", 1, { salida, srt });

function tc(s) {
  const ms = Math.round(s * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
}
