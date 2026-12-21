// Copia fuentes, logos, Logo Reveal y música a la carpeta pública del proyecto.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * La música de fondo depende del tipo de vídeo y es la misma en todos los de ese tipo:
 * comercial.mp3 (Pulso positivo) e informativo.mp3 (Calma tecnológica).
 * A2R_MUSICA permite probar otra pista sin cambiarlas.
 */
export const musica = (tipo) => {
  if (process.env.A2R_MUSICA) return process.env.A2R_MUSICA;
  const nombre = `${tipo === "informativo" ? "informativo" : "comercial"}.mp3`;
  // Una pista propia en ~/.config/a2r-video/music manda; si no, la de la skill.
  const propia = path.join(os.homedir(), ".config/a2r-video/music", nombre);
  return fs.existsSync(propia) ? propia : path.join(SKILL, "assets/music", nombre);
};

export function prepararMarca(publico, tipo = "comercial") {
  const dest = path.join(publico, "_marca");
  for (const sub of ["fonts", "brand"]) {
    fs.mkdirSync(path.join(dest, sub), { recursive: true });
    for (const f of fs.readdirSync(path.join(SKILL, "assets", sub))) {
      const d = path.join(dest, sub, f);
      if (!fs.existsSync(d)) fs.copyFileSync(path.join(SKILL, "assets", sub, f), d);
    }
  }
  const origen = musica(tipo);
  if (!fs.existsSync(origen)) throw new Error(`Falta la música de fondo: ${origen}`);
  fs.mkdirSync(path.join(dest, "music"), { recursive: true });
  const d = path.join(dest, "music", "fondo.mp3");
  // Se copia siempre que cambie, para que el vídeo lleve la pista vigente de su tipo.
  if (!fs.existsSync(d) || fs.statSync(d).size !== fs.statSync(origen).size) fs.copyFileSync(origen, d);
  fs.rmSync(path.join(dest, "music", "bushido.mp3"), { force: true });
}
