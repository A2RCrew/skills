#!/usr/bin/env node
// Estudio de vídeo de A2R: encargo → guion → vídeo → exportación, en una sola página local.
//   node studio/server.mjs [--puerto 4747] [--no-abrir]
import { execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLICO = path.join(SKILL, "studio/public");
const BASE = path.join(os.homedir(), "Documents/videos-a2r");
const CONFIG = path.join(os.homedir(), ".config/a2r-video");
const args = process.argv.slice(2);
const PUERTO = Number(args[args.indexOf("--puerto") + 1]) || 4747;
fs.mkdirSync(BASE, { recursive: true });

const { linea } = await import(path.join(SKILL, "engine/src/timeline.js"));
const { prepararVideo } = await import(path.join(SKILL, "scripts/preparar-video.mjs"));

/* ───────────── Utilidades ───────────── */

const leer = (f, d = null) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return d;
  }
};
const escribir = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2));
const dir = (id) => {
  const d = path.join(BASE, path.basename(id));
  if (!fs.existsSync(path.join(d, "proyecto.json"))) throw Object.assign(new Error("No existe ese proyecto"), { code: 404 });
  return d;
};
const proyecto = (id) => leer(path.join(dir(id), "proyecto.json"));
const guardarProyecto = (id, cambios) => {
  const p = { ...proyecto(id), ...cambios, actualizado: new Date().toISOString() };
  escribir(path.join(dir(id), "proyecto.json"), p);
  return p;
};
const slug = (s) =>
  String(s || "video")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "video";

/** El CLI de Claude Code: el del PATH o el que instala la app de escritorio (la versión más reciente). */
const claudeBin = () => {
  try {
    return execFileSync("/bin/zsh", ["-lc", "command -v claude"]).toString().trim();
  } catch {}
  const raiz = path.join(os.homedir(), "Library/Application Support/Claude/claude-code");
  const versiones = fs.existsSync(raiz) ? fs.readdirSync(raiz).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).reverse() : [];
  for (const v of versiones) {
    const encontrado = buscar(path.join(raiz, v), 6);
    if (encontrado) return encontrado;
  }
  return null;
  function buscar(d, nivel) {
    if (nivel < 0) return null;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isFile() && e.name === "claude" && f.includes("MacOS")) return f;
      if (e.isDirectory()) {
        const r = buscar(f, nivel - 1);
        if (r) return r;
      }
    }
    return null;
  }
};

/* ───────────── Trabajos en segundo plano y avisos en vivo ───────────── */

const trabajos = new Map(); // id → { activo, pasos: [], clientes: Set, cancelar }

const trabajo = (id) => {
  if (!trabajos.has(id)) trabajos.set(id, { activo: false, pasos: [], clientes: new Set() });
  return trabajos.get(id);
};

const emitir = (id, evento) => {
  const t = trabajo(id);
  if (evento.tipo === "paso") t.pasos.push(evento);
  if (t.pasos.length > 200) t.pasos.shift();
  for (const res of t.clientes) res.write(`data: ${JSON.stringify(evento)}\n\n`);
};

/** Ejecuta una cadena de pasos; si uno falla, se para y lo cuenta. */
const lanzar = (id, nombre, pasos, alAcabar) => {
  const t = trabajo(id);
  if (t.activo) throw Object.assign(new Error("Ya hay un proceso en marcha en este vídeo"), { code: 409 });
  t.activo = nombre;
  t.pasos = [];
  emitir(id, { tipo: "inicio", nombre });
  (async () => {
    try {
      for (const p of pasos) await p();
      if (alAcabar) await alAcabar();
      t.activo = false;
      emitir(id, { tipo: "fin", nombre, proyecto: proyecto(id) });
    } catch (e) {
      t.activo = false;
      guardarProyecto(id, { error: String(e.message || e) });
      emitir(id, { tipo: "error", nombre, mensaje: String(e.message || e) });
    }
  })();
};

/** Proceso hijo que escribe una línea JSON por avance. */
const proceso = (id, cmd, argv, { cwd, env, alLinea } = {}) =>
  new Promise((ok, mal) => {
    const h = spawn(cmd, argv, { cwd, env: { ...process.env, ...env } });
    trabajo(id).cancelar = () => h.kill("SIGTERM");
    let resto = "";
    let errores = "";
    h.stdout.on("data", (d) => {
      resto += d;
      const lineas = resto.split("\n");
      resto = lineas.pop();
      for (const l of lineas) if (l.trim()) alLinea?.(l);
    });
    h.stderr.on("data", (d) => (errores = (errores + d).slice(-4000)));
    h.on("close", (code) => (code === 0 ? ok() : mal(new Error(limpiarError(errores) || `${path.basename(cmd)} terminó con código ${code}`))));
  });

const limpiarError = (s) =>
  s
    .split("\n")
    .filter((l) => l.trim() && !/^\s+at /.test(l))
    .slice(-6)
    .join("\n");

/* ───────────── Pasos de la cadena ───────────── */

/** Claude headless con el prompt de la skill, contando en vivo lo que hace. */
const pasoClaude = (id, instrucciones) => async () => {
  const bin = claudeBin();
  if (!bin) throw new Error("No encuentro Claude Code en este ordenador. Abre la app de Claude o instala el CLI.");
  const d = dir(id);
  copiaDeSeguridad(id);
  emitir(id, { tipo: "paso", texto: "Claude empieza a trabajar" });
  let final = "";
  await proceso(
    id,
    bin,
    [
      "-p",
      instrucciones,
      "--output-format",
      "stream-json",
      "--verbose",
      "--permission-mode",
      "acceptEdits",
      "--allowedTools",
      "Read,Write,Edit,Glob,Grep,WebFetch,WebSearch,Skill,Bash(node:*),Bash(ls:*)",
      // Solo lo que necesita para el guion: nada de publicar, enviar ni tocar otros servicios.
      "--disallowedTools",
      "Artifact,ArtifactData,ArtifactComments,Agent,Task,SendMessage,SendUserFile,mcp__*",
      "--add-dir",
      SKILL,
    ],
    {
      cwd: d,
      env: { A2R_VIDEO_SKILL: SKILL },
      alLinea: (l) => {
        let ev;
        try {
          ev = JSON.parse(l);
        } catch {
          return;
        }
        if (ev.type === "assistant") {
          for (const c of ev.message?.content || []) {
            if (c.type === "tool_use") emitir(id, { tipo: "paso", texto: describirHerramienta(c) });
          }
        }
        if (ev.type === "result") final = ev.result || "";
      },
    },
  );
  const video = leer(path.join(d, "video.json"));
  if (!video?.escenas?.length) throw new Error("Claude no dejó un video.json válido. " + (final || ""));
  normalizar(id);
  guardarProyecto(id, { resumen: final.slice(0, 600), error: null });
  emitir(id, { tipo: "paso", texto: final.split("\n")[0] || "Guion listo" });
};

const describirHerramienta = (c) => {
  const i = c.input || {};
  const base = (f) => path.basename(String(f || ""));
  switch (c.name) {
    case "Read":
      return `Leyendo ${base(i.file_path)}`;
    case "Write":
      return base(i.file_path) === "video.json" ? "Escribiendo el guion" : `Escribiendo ${base(i.file_path)}`;
    case "Edit":
      return base(i.file_path) === "video.json" ? "Ajustando el guion" : `Editando ${base(i.file_path)}`;
    case "WebFetch":
      return `Leyendo ${i.url}`;
    case "WebSearch":
      return `Buscando «${i.query}»`;
    case "Skill":
      return i.skill?.includes("brand-voice") ? "Aplicando la voz de marca" : `Usando ${i.skill}`;
    case "Bash":
      if (String(i.command).includes("captura.mjs")) {
        const u = String(i.command).match(/--url\s+"?([^"\s]+)/);
        return `Capturando ${u ? u[1] : "una pantalla"}`;
      }
      return "Comprobando archivos";
    case "Agent":
    case "Task":
      return "Investigando las fuentes";
    case "Glob":
    case "Grep":
    case "TodoWrite":
      return "Organizando el trabajo";
    default:
      return c.name;
  }
};

/** Graba solo las locuciones que han cambiado. */
const pasoVoz = (id) => async () => {
  emitir(id, { tipo: "paso", texto: "Grabando la voz" });
  await proceso(id, "node", [path.join(SKILL, "scripts/voz.mjs"), dir(id)], {
    alLinea: (l) => {
      try {
        const e = JSON.parse(l);
        if (e.escena) emitir(id, { tipo: "progreso", fase: "voz", progreso: e.progreso, texto: `Voz · escena ${e.escena}` });
        if (e.regrabadas !== undefined) emitir(id, { tipo: "paso", texto: e.regrabadas ? `Voz grabada (${e.regrabadas} escenas) con ${e.voz}` : "La voz ya estaba grabada" });
      } catch {}
    },
  });
};

/** Monta el vídeo con Remotion. */
const pasoRender = (id, { borrador = true, formato = "mp4" } = {}) => async () => {
  emitir(id, { tipo: "paso", texto: borrador ? "Montando la vista previa" : `Exportando ${formato.toUpperCase()}` });
  let salida = null;
  await proceso(id, "node", [path.join(SKILL, "engine/render.mjs"), dir(id), ...(borrador ? ["--borrador"] : []), "--formato", formato], {
    cwd: path.join(SKILL, "engine"),
    alLinea: (l) => {
      try {
        const e = JSON.parse(l);
        const texto = { preparando: "Preparando", renderizando: "Montando", sonido: "Igualando el sonido", listo: "Listo" }[e.fase];
        emitir(id, { tipo: "progreso", fase: e.fase, progreso: e.progreso, texto });
        if (e.fase === "listo") salida = e;
      } catch {}
    },
  });
  if (borrador) {
    const n = (proyecto(id).versionVideo || 0) + 1;
    guardarProyecto(id, { versionVideo: n, etapa: "video" });
  } else if (salida) {
    const p = proyecto(id);
    const exp = (p.exportaciones || []).filter((x) => x.salida !== salida.salida);
    exp.unshift({ formato, salida: path.relative(dir(id), salida.salida), srt: salida.srt ? path.relative(dir(id), salida.srt) : null, fecha: new Date().toISOString() });
    guardarProyecto(id, { exportaciones: exp, etapa: "exportar" });
  }
};

/** Completa lo que el motor necesita (scripts/preparar-video.mjs); lo elegido en el encargo manda. */
const normalizar = (id) => {
  const e = proyecto(id).encargo;
  return prepararVideo(dir(id), { tipo: e.tipo, formato: e.formato, voz: e.voz, visual: e.visual, subtitulos: e.subtitulos !== false }).video;
};

const copiaDeSeguridad = (id) => {
  const d = dir(id);
  const f = path.join(d, "video.json");
  if (!fs.existsSync(f)) return;
  fs.mkdirSync(path.join(d, "historial"), { recursive: true });
  fs.copyFileSync(f, path.join(d, "historial", `video-${Date.now()}.json`));
};

/* ───────────── Instrucciones para Claude ───────────── */

const instruccionesGuion = (id) => {
  const p = proyecto(id);
  const e = p.encargo;
  const fuentes = fs.existsSync(path.join(dir(id), "publico/fuentes")) ? fs.readdirSync(path.join(dir(id), "publico/fuentes")) : [];
  return `${fs.readFileSync(path.join(SKILL, "prompts/guion.md"), "utf8")}

---

# El encargo

- tipo: ${e.tipo} (${e.tipo === "comercial" ? "vender o anunciar: tono entusiasta" : "informar, explicar o enseñar: tono pausado"})
- formato: ${e.formato}
- voz: ${e.voz}
- contenido visual: ${{ graficos: "graficos (solo elementos gráficos explicativos, apartado «Modo gráficos»)", recorrido: "recorrido (la interfaz real navegada, apartado «Modo recorrido»)", combinado: "combinado (interfaz real + gráficos explicativos, como el vídeo del Corrector de estilo, apartado «Modo combinado»)" }[e.visual || "combinado"]}
- anonimizar: ${e.anonimizar === false ? "no (el usuario confirma que los datos se pueden mostrar tal cual)" : "SÍ (aplica el apartado «Datos sensibles» del esquema en todo: guion, capturas e imágenes)"}
- archivos en publico/fuentes/: ${fuentes.length ? fuentes.join(", ") : "ninguno"}
- URL: ${(e.urls || []).length ? e.urls.join(" · ") : "ninguna"}

Lo que pide el usuario, con sus palabras:

"""
${e.prompt}
"""`;
};

const instruccionesCambios = (id, cambios) => {
  const v = leer(path.join(dir(id), "video.json"));
  const tl = linea(v);
  const lineas = cambios.map((c) => {
    const e = v.escenas.find((x) => x.id === c.escena);
    const donde = c.t !== undefined ? `en el segundo ${Number(c.t).toFixed(1)}` : "";
    return `- [${c.categoria || "General"}] ${donde} · escena ${c.escena || "?"}${e ? ` (${e.tipo}: «${(e.titulo || e.texto || "").replace(/\*/g, "")}»)` : ""}: ${c.texto}`;
  });
  return `${fs.readFileSync(path.join(SKILL, "prompts/cambios.md"), "utf8")}

---

# Datos sensibles

${proyecto(id).encargo.anonimizar === false ? "El usuario eligió mostrar los datos tal cual." : "El usuario eligió ANONIMIZAR: cualquier captura nueva va con --anonimizar y cualquier texto nuevo usa datos de ejemplo (apartado «Datos sensibles» del esquema)."}

# Duración actual de cada escena (segundos)

${tl.escenas.map((x) => `- ${x.id}: de ${x.inicio.toFixed(1)} a ${(x.inicio + x.dur).toFixed(1)}`).join("\n")}

# Lo que pide el usuario

${lineas.join("\n")}`;
};

/* ───────────── API ───────────── */

const rutas = [];
const ruta = (metodo, patron, fn) => rutas.push({ metodo, patron: new RegExp(`^${patron}$`), fn });

ruta("GET", "/api/proyectos", () =>
  fs
    .readdirSync(BASE)
    .map((n) => leer(path.join(BASE, n, "proyecto.json")))
    .filter(Boolean)
    .sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado))),
);

ruta("POST", "/api/proyectos", async (req) => {
  const b = await cuerpoJson(req);
  if (!String(b.prompt || "").trim()) throw Object.assign(new Error("Escribe qué vídeo quieres"), { code: 400 });
  const fecha = new Date().toISOString().slice(0, 10);
  const id = `${fecha}-${slug(b.prompt.split(/\s+/).slice(0, 6).join(" "))}-${Math.random().toString(36).slice(2, 6)}`;
  const d = path.join(BASE, id);
  fs.mkdirSync(path.join(d, "publico/fuentes"), { recursive: true });
  const p = {
    id,
    titulo: b.prompt.trim().split("\n")[0].slice(0, 80),
    creado: new Date().toISOString(),
    actualizado: new Date().toISOString(),
    etapa: "encargo",
    encargo: {
      prompt: b.prompt.trim(),
      tipo: b.tipo === "informativo" ? "informativo" : "comercial",
      formato: ["16:9", "9:16", "1:1", "4:3"].includes(b.formato) ? b.formato : "16:9",
      voz: b.voz === "masculina" ? "masculina" : "femenina",
      subtitulos: b.subtitulos !== false,
      anonimizar: b.anonimizar !== false,
      visual: ["graficos", "recorrido", "combinado"].includes(b.visual) ? b.visual : "combinado",
      urls: (b.urls || []).map(String).filter((u) => /^https?:\/\//.test(u)),
    },
  };
  escribir(path.join(d, "proyecto.json"), p);
  return p;
});

ruta("GET", "/api/p/([^/]+)", (req, [id]) => ({ proyecto: proyecto(id), video: leer(path.join(dir(id), "video.json")), trabajo: { activo: trabajo(id).activo, pasos: trabajo(id).pasos } }));

ruta("POST", "/api/p/([^/]+)/fuentes", async (req, [id], url) => {
  const nombre = path.basename(url.searchParams.get("nombre") || "archivo").replace(/[^\w.\- áéíóúñÁÉÍÓÚÑ]/g, "_");
  const destino = path.join(dir(id), "publico/fuentes", nombre);
  await new Promise((ok, mal) => req.pipe(fs.createWriteStream(destino)).on("finish", ok).on("error", mal));
  // Texto plano al lado de Word y PDF, para que Claude lo lea entero.
  const ext = path.extname(nombre).toLowerCase();
  try {
    if ([".docx", ".doc", ".rtf", ".odt", ".pages"].includes(ext)) execFileSync("textutil", ["-convert", "txt", "-output", destino + ".txt", destino]);
    if (ext === ".pdf") execFileSync("pdftotext", ["-layout", destino, destino + ".txt"]);
  } catch {}
  return { nombre };
});

ruta("DELETE", "/api/p/([^/]+)/fuentes", (req, [id], url) => {
  const f = path.join(dir(id), "publico/fuentes", path.basename(url.searchParams.get("nombre") || ""));
  fs.rmSync(f, { force: true });
  fs.rmSync(f + ".txt", { force: true });
  return { ok: true };
});

/** Paso 4: Claude escribe el guion. */
ruta("POST", "/api/p/([^/]+)/guion", (req, [id]) => {
  // Del encargo se pasa directo al vídeo: los cambios se piden sobre la vista previa.
  guardarProyecto(id, { etapa: "generando", error: null });
  lanzar(id, "guion", [pasoClaude(id, instruccionesGuion(id)), pasoVoz(id), pasoRender(id)]);
  return { ok: true };
});

/** Edición directa desde la pantalla del guion. */
ruta("PUT", "/api/p/([^/]+)/video", async (req, [id]) => {
  const v = await cuerpoJson(req);
  copiaDeSeguridad(id);
  escribir(path.join(dir(id), "video.json"), v);
  return normalizar(id);
});

/** Paso 7: cambios al guion pedidos en texto. */
ruta("POST", "/api/p/([^/]+)/cambios-guion", async (req, [id]) => {
  const { notas } = await cuerpoJson(req);
  guardarProyecto(id, { etapa: "generando", error: null });
  lanzar(id, "cambios-guion", [pasoClaude(id, instruccionesCambios(id, [{ categoria: "Guion", texto: notas }]))], () => guardarProyecto(id, { etapa: "guion" }));
  return { ok: true };
});

/** Paso 5 → 6: aprobar el guion graba la voz y monta la vista previa. */
ruta("POST", "/api/p/([^/]+)/aprobar-guion", (req, [id]) => {
  guardarProyecto(id, { etapa: "montando", error: null });
  lanzar(id, "video", [pasoVoz(id), pasoRender(id)]);
  return { ok: true };
});

/** Paso 8: correcciones sobre la vista previa (animación, texto, imagen, voz). */
ruta("POST", "/api/p/([^/]+)/cambios-video", async (req, [id]) => {
  const { comentarios } = await cuerpoJson(req);
  if (!comentarios?.length) throw Object.assign(new Error("Añade al menos una corrección"), { code: 400 });
  guardarProyecto(id, { etapa: "montando", error: null, ultimosComentarios: comentarios });
  lanzar(id, "cambios-video", [pasoClaude(id, instruccionesCambios(id, comentarios)), pasoVoz(id), pasoRender(id)]);
  return { ok: true };
});

ruta("POST", "/api/p/([^/]+)/volver-guion", (req, [id]) => guardarProyecto(id, { etapa: "guion" }));

/** Deshace el último cambio de Claude o de la edición directa. */
ruta("POST", "/api/p/([^/]+)/deshacer", (req, [id]) => {
  const h = path.join(dir(id), "historial");
  const copias = fs.existsSync(h) ? fs.readdirSync(h).sort() : [];
  if (!copias.length) throw Object.assign(new Error("No hay nada que deshacer"), { code: 400 });
  const ultima = path.join(h, copias.at(-1));
  fs.copyFileSync(ultima, path.join(dir(id), "video.json"));
  fs.rmSync(ultima);
  return { video: leer(path.join(dir(id), "video.json")) };
});

ruta("POST", "/api/p/([^/]+)/aprobar-video", (req, [id]) => guardarProyecto(id, { etapa: "exportar" }));

/** Paso 9: exportación final. */
ruta("POST", "/api/p/([^/]+)/exportar", async (req, [id]) => {
  const { formato = "mp4", subtitulos = true } = await cuerpoJson(req);
  const p = proyecto(id);
  guardarProyecto(id, { encargo: { ...p.encargo, subtitulos: !!subtitulos } });
  const f = path.join(dir(id), "video.json");
  const v = leer(f);
  v.subtitulos = !!subtitulos;
  escribir(f, v);
  lanzar(id, "exportar", [pasoVoz(id), pasoRender(id, { borrador: false, formato })]);
  return { ok: true };
});

ruta("POST", "/api/p/([^/]+)/cancelar", (req, [id]) => {
  trabajo(id).cancelar?.();
  return { ok: true };
});

ruta("POST", "/api/p/([^/]+)/abrir", (req, [id]) => {
  execFile("open", [path.join(dir(id), "salidas")]);
  return { ok: true };
});

/** Ventana de Chrome para iniciar sesión una vez en el producto (la usa captura.mjs). */
ruta("POST", "/api/login", async (req) => {
  const { url } = await cuerpoJson(req);
  if (!/^https?:\/\//.test(url || "")) throw Object.assign(new Error("Escribe la web en la que quieres entrar"), { code: 400 });
  const h = spawn("node", [path.join(SKILL, "scripts/login.mjs"), url], { detached: true, stdio: ["ignore", "pipe", "ignore"] });
  // Espera la primera línea: dice si se abrió o si ya había una ventana abierta.
  const linea = await new Promise((ok) => {
    h.stdout.once("data", (d) => ok(String(d).trim()));
    setTimeout(() => ok(""), 4000);
  });
  h.stdout.destroy();
  h.unref();
  if (/Ya hay una ventana/.test(linea)) throw Object.assign(new Error(linea), { code: 409 });
  return { ok: true, mensaje: "Se ha abierto Chrome delante. Entra con tu cuenta y cierra la ventana al terminar." };
});

/** Muestra de la voz y el tono elegidos (se guarda para no gastar créditos dos veces). */
ruta("GET", "/api/muestra", async (req, _, url) => {
  const voz = url.searchParams.get("voz") === "masculina" ? "masculina" : "femenina";
  const tipo = url.searchParams.get("tipo") === "informativo" ? "informativo" : "comercial";
  const f = path.join(CONFIG, "muestras", `${voz}-${tipo}.mp3`);
  if (!fs.existsSync(f)) {
    const cfg = leer(path.join(SKILL, "config/voces.json"));
    const texto = tipo === "comercial" ? "En A2R, tus documentos ya se convierten en audio. Un clic, y listo para escuchar." : "Primero, sube tu documento. Después, revisa el guion y escucha cada voz.";
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${cfg[voz].id}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": claveElevenLabs(), "Content-Type": "application/json" },
      body: JSON.stringify({ text: texto, model_id: cfg.modelo, language_code: cfg.idioma, voice_settings: cfg.tonos[tipo], seed: cfg.semilla }),
    });
    if (!r.ok) throw new Error(`ElevenLabs: ${r.status}`);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return { archivo: `/muestras/${path.basename(f)}` };
});

ruta("GET", "/api/voces", () => {
  const c = leer(path.join(SKILL, "config/voces.json"));
  return { femenina: c.femenina.nombre, masculina: c.masculina.nombre };
});

const claveElevenLabs = () => {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY;
  const l = (fs.existsSync(path.join(CONFIG, ".env")) ? fs.readFileSync(path.join(CONFIG, ".env"), "utf8") : "").split("\n").find((x) => x.startsWith("ELEVENLABS_API_KEY="));
  if (!l) throw new Error("Falta la clave de ElevenLabs en ~/.config/a2r-video/.env");
  return l.split("=")[1].trim();
};

/* ───────────── Servidor ───────────── */

const cuerpoJson = (req) =>
  new Promise((ok, mal) => {
    let s = "";
    req.on("data", (d) => (s += d));
    req.on("end", () => {
      try {
        ok(s ? JSON.parse(s) : {});
      } catch (e) {
        mal(e);
      }
    });
  });

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".gif": "image/gif", ".mp3": "audio/mpeg", ".ttf": "font/ttf", ".srt": "text/plain; charset=utf-8", ".json": "application/json" };

/** Archivos con soporte de Range, para que el vídeo se pueda adelantar y atrasar. */
const servir = (req, res, f, descargar) => {
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
    res.writeHead(404).end("No encontrado");
    return;
  }
  const tam = fs.statSync(f).size;
  const tipo = TIPOS[path.extname(f).toLowerCase()] || "application/octet-stream";
  const cab = { "Content-Type": tipo, "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
  if (descargar) cab["Content-Disposition"] = `attachment; filename="${encodeURIComponent(path.basename(f))}"`;
  const r = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (r) {
    const ini = r[1] ? Number(r[1]) : 0;
    const fin = r[2] ? Number(r[2]) : tam - 1;
    res.writeHead(206, { ...cab, "Content-Range": `bytes ${ini}-${fin}/${tam}`, "Content-Length": fin - ini + 1 });
    fs.createReadStream(f, { start: ini, end: fin }).pipe(res);
  } else {
    res.writeHead(200, { ...cab, "Content-Length": tam });
    fs.createReadStream(f).pipe(res);
  }
};

const dentro = (base, rel) => {
  const f = path.resolve(base, rel);
  return f.startsWith(path.resolve(base) + path.sep) ? f : null;
};

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);
  try {
    // Avisos en vivo de un proyecto.
    const ev = url.pathname.match(/^\/api\/p\/([^/]+)\/eventos$/);
    if (ev) {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
      const t = trabajo(ev[1]);
      t.clientes.add(res);
      res.write(`data: ${JSON.stringify({ tipo: "estado", activo: t.activo, pasos: t.pasos })}\n\n`);
      req.on("close", () => t.clientes.delete(res));
      return;
    }
    for (const r of rutas) {
      const m = url.pathname.match(r.patron);
      if (m && req.method === r.metodo) {
        const out = await r.fn(req, m.slice(1), url);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(out));
        return;
      }
    }
    // Archivos del proyecto: /p/<id>/<ruta>
    const pf = url.pathname.match(/^\/p\/([^/]+)\/(.+)$/);
    if (pf) {
      const f = dentro(dir(pf[1]), decodeURIComponent(pf[2]));
      if (!f) throw Object.assign(new Error("Ruta no válida"), { code: 400 });
      return servir(req, res, f, url.searchParams.has("descargar"));
    }
    if (url.pathname === "/timeline.js") return servir(req, res, path.join(SKILL, "engine/src/timeline.js"));
    if (url.pathname.startsWith("/marca/")) return servir(req, res, dentro(path.join(SKILL, "assets"), url.pathname.slice(7)) || "");
    if (url.pathname.startsWith("/muestras/")) return servir(req, res, dentro(path.join(CONFIG, "muestras"), url.pathname.slice(10)) || "");
    const estatico = dentro(PUBLICO, url.pathname === "/" ? "index.html" : url.pathname.slice(1));
    return servir(req, res, estatico && fs.existsSync(estatico) ? estatico : path.join(PUBLICO, "index.html"));
  } catch (e) {
    res.writeHead(e.code && Number.isInteger(e.code) ? e.code : 500, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: String(e.message || e) }));
  }
});

servidor.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  // Ya hay un estudio abierto en este puerto: se abre ese.
  console.log(`El estudio ya estaba abierto en http://localhost:${PUERTO}`);
  if (!args.includes("--no-abrir")) execFile("open", [`http://localhost:${PUERTO}`]);
  process.exit(0);
});

servidor.listen(PUERTO, "127.0.0.1", () => {
  const u = `http://localhost:${PUERTO}`;
  console.log(`Estudio de vídeo de A2R en ${u}`);
  if (!args.includes("--no-abrir")) execFile("open", [u]);
});
