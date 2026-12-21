// node stills.mjs <proyecto> t1 t2 … → PNG de esos segundos en <proyecto>/salidas/stills
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { prepararMarca } from "./marca.mjs";
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const [proy, ...ts] = process.argv.slice(2);
const video = JSON.parse(fs.readFileSync(path.join(proy, "video.json"), "utf8"));
prepararMarca(path.join(proy, "publico"), video.tipo);
const serveUrl = await bundle({ entryPoint: path.join(AQUI, "src/index.ts"), publicDir: path.join(proy, "publico") });
const inputProps = { video };
const composition = await selectComposition({ serveUrl, id: "Video", inputProps });
const out = path.join(proy, "salidas/stills"); fs.mkdirSync(out, { recursive: true });
for (const t of ts) {
  const f = Math.min(composition.durationInFrames - 1, Math.round(Number(t) * 30));
  await renderStill({ serveUrl, composition, inputProps, frame: f, output: path.join(out, `t${t}.png`), scale: 0.5 });
  console.log(path.join(out, `t${t}.png`));
}
console.log("total", composition.durationInFrames / 30);
