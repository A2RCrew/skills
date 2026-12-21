#!/usr/bin/env node
// Crea la carpeta de un vídeo nuevo y copia las fuentes que se le pasen:
//   node nuevo-proyecto.mjs "Tutorial de traducciones" [archivo1 archivo2 …]
// Deja ~/Documents/videos-a2r/<fecha>-<nombre>/ con publico/fuentes/ (y un .txt al lado de
// cada Word o PDF, para poder leerlo entero) e imprime la ruta de la carpeta.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [titulo = "video", ...archivos] = process.argv.slice(2);
const slug =
  titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "video";
const base = path.join(os.homedir(), "Documents/videos-a2r");
let dir = path.join(base, `${new Date().toISOString().slice(0, 10)}-${slug}`);
for (let n = 2; fs.existsSync(dir); n++) dir = path.join(base, `${new Date().toISOString().slice(0, 10)}-${slug}-${n}`);
const fuentes = path.join(dir, "publico/fuentes");
fs.mkdirSync(fuentes, { recursive: true });

for (const a of archivos) {
  if (!fs.existsSync(a)) {
    console.error(`No encuentro ${a}`);
    continue;
  }
  const destino = path.join(fuentes, path.basename(a));
  fs.copyFileSync(a, destino);
  const ext = path.extname(a).toLowerCase();
  try {
    if ([".docx", ".doc", ".rtf", ".odt", ".pages"].includes(ext)) execFileSync("textutil", ["-convert", "txt", "-output", destino + ".txt", destino]);
    if (ext === ".pdf") execFileSync("pdftotext", ["-layout", destino, destino + ".txt"]);
  } catch {}
}
console.log(dir);
