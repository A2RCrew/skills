#!/usr/bin/env node
// Graba la locución: node voz.mjs <carpeta-del-proyecto>
// - Voz femenina: Sulafat, de Gemini TTS. Voz masculina: Gabriel Reyes, de ElevenLabs.
//   Cada voz tiene su proveedor en config/voces.json.
// - La entonación depende del tipo de vídeo (comercial: entusiasta y ágil; informativo:
//   pausada y clara), no de la voz.
// - Cada frase se graba aparte y se une con un silencio (config/voces.json → pausas).
// - Solo regraba las escenas cuyo texto, voz o tipo han cambiado.
// Guarda el audio en publico/audio/ y escribe en video.json la duración y el tiempo de cada
// palabra, para sincronizar animaciones y subtítulos. Gemini no da esos tiempos: se sacan con el
// alineado forzado de ElevenLabs sobre el audio grabado.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const proyecto = path.resolve(process.argv[2] || ".");
const archivo = path.join(proyecto, "video.json");
const video = JSON.parse(fs.readFileSync(archivo, "utf8"));
const cfg = JSON.parse(fs.readFileSync(path.join(SKILL, "config/voces.json"), "utf8"));
const voz = cfg[video.voz] || cfg.femenina;
const tipo = video.tipo === "comercial" ? "comercial" : "informativo";
const pausa = cfg.pausas?.[tipo] ?? 0.5;
const avisa = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "a2r-voz-"));

const claveEleven = leerClave("ELEVENLABS_API_KEY", true);
const claveGemini = voz.proveedor === "gemini" ? leerClave("GOOGLE_GENERATIVE_AI_API_KEY", true) : null;

fs.mkdirSync(path.join(proyecto, "publico/audio"), { recursive: true });
const escenas = video.escenas;
let hechas = 0;
try {
  for (let i = 0; i < escenas.length; i++) {
    const e = escenas[i];
    const texto = limpiar(e.voz);
    if (!texto) {
      delete e.audio;
      delete e.palabras;
      delete e.vozHuella;
      e.duracionVoz = 0;
      continue;
    }
    const huella = crypto
      .createHash("sha1")
      .update([texto, JSON.stringify(voz), tipo, pausa, JSON.stringify(cfg.tonos?.[tipo]), JSON.stringify(cfg.estilos?.[tipo]), JSON.stringify(cfg.pronunciacion || {})].join("|"))
      .digest("hex")
      .slice(0, 12);
    const ruta = `audio/${e.id}-${huella}.mp3`;
    if (e.vozHuella === huella && fs.existsSync(path.join(proyecto, "publico", ruta))) continue;

    avisa({ fase: "voz", escena: e.id, progreso: i / escenas.length });
    const frases = partir(texto);
    const piezas = [];
    const palabrasEscena = [];
    let t = 0;
    for (let k = 0; k < frases.length; k++) {
      const antes = [limpiar(escenas[i - 1]?.voz), ...frases.slice(0, k)].filter(Boolean).join(" ");
      const despues = [...frases.slice(k + 1), limpiar(escenas[i + 1]?.voz)].filter(Boolean).join(" ");
      // La voz lee la versión «pronunciable»; los subtítulos conservan las palabras originales.
      const dicho = pronunciar(frases[k]);
      const crudo = path.join(tmp, `${e.id}-${k}-crudo.wav`);
      const dichas = voz.proveedor === "gemini" ? await grabarGemini(dicho, crudo) : await grabarEleven(dicho, pronunciar(antes), pronunciar(despues), crudo);
      // Se recorta el silencio del principio y del final para que la pausa sea exactamente la marcada.
      const ws = aOriginal(frases[k], dichas);
      const corte = Math.max(0, (ws[0]?.s ?? 0) - 0.04);
      const wav = path.join(tmp, `${e.id}-${k}.wav`);
      execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(corte), "-i", crudo, "-af", "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12,areverse", "-ar", "44100", "-ac", "1", wav]);
      const dur = duracion(wav);
      for (const w of ws) palabrasEscena.push({ w: w.w, s: +(t + Math.max(0, w.s - corte)).toFixed(3), e: +(t + Math.min(dur, w.e - corte)).toFixed(3) });
      piezas.push(wav);
      t += dur;
      if (k < frases.length - 1) {
        const sil = path.join(tmp, `${e.id}-${k}-pausa.wav`);
        execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", String(pausa), sil]);
        piezas.push(sil);
        t += pausa;
      }
    }
    const lista = path.join(tmp, `${e.id}.txt`);
    fs.writeFileSync(lista, piezas.map((p) => `file '${p}'`).join("\n"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-c:a", "libmp3lame", "-b:a", "160k", path.join(proyecto, "publico", ruta)]);

    if (e.audio && e.audio !== ruta) fs.rmSync(path.join(proyecto, "publico", e.audio), { force: true });
    e.audio = ruta;
    e.palabras = palabrasEscena;
    e.duracionVoz = +t.toFixed(3);
    e.vozHuella = huella;
    hechas++;
    // Se guarda escena a escena: si algo falla a mitad, lo grabado no se pierde.
    fs.writeFileSync(archivo, JSON.stringify(video, null, 2));
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.writeFileSync(archivo, JSON.stringify(video, null, 2));
avisa({ fase: "voz", progreso: 1, regrabadas: hechas, voz: voz.nombre });

/* ───────────── ElevenLabs ───────────── */

async function grabarEleven(texto, antes, despues, salida) {
  const d = await pedir(() =>
    fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz.id}/with-timestamps?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": claveEleven, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: texto,
        model_id: voz.modelo || cfg.modelo,
        language_code: cfg.idioma,
        voice_settings: cfg.tonos[tipo],
        seed: cfg.semilla,
        // El texto de alrededor mantiene la entonación continua entre frases y escenas.
        previous_text: antes || undefined,
        next_text: despues || undefined,
      }),
    }),
    "ElevenLabs",
  );
  fs.writeFileSync(salida + ".mp3", Buffer.from(d.audio_base64, "base64"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", salida + ".mp3", salida]);
  return palabrasDeCaracteres(d.normalized_alignment || d.alignment);
}

/* ───────────── Gemini TTS (Sulafat) ───────────── */

async function grabarGemini(texto, salida) {
  // La entonación se pide en la propia frase («Dilo con…: texto»); Gemini no la lee en voz alta.
  const peticion = `${cfg.estilos[tipo]} Dilo así: ${texto}`;
  const d = await pedir(
    () =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${voz.modelo}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": claveGemini, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: peticion }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz.voz } } } },
        }),
      }),
    "Gemini",
  );
  const audio = d.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!audio?.data) {
    console.error("Gemini no ha devuelto audio.");
    process.exit(2);
  }
  // Según el modelo llega WAV o PCM de 16 bits (normalmente a 24 kHz, mono).
  const tipoAudio = audio.mimeType || "";
  if (/wav/i.test(tipoAudio)) {
    fs.writeFileSync(salida + ".in.wav", Buffer.from(audio.data, "base64"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", salida + ".in.wav", salida]);
  } else {
    const hz = tipoAudio.match(/rate=(\d+)/)?.[1] || "24000";
    fs.writeFileSync(salida + ".pcm", Buffer.from(audio.data, "base64"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", hz, "-ac", "1", "-i", salida + ".pcm", salida]);
  }
  return alinear(salida, texto);
}

/** Tiempo de cada palabra en un audio ya grabado (alineado forzado de ElevenLabs). */
async function alinear(audio, texto) {
  const d = await pedir(() => {
    const f = new FormData();
    f.append("file", new Blob([fs.readFileSync(audio)], { type: "audio/wav" }), "frase.wav");
    f.append("text", texto);
    return fetch("https://api.elevenlabs.io/v1/forced-alignment", { method: "POST", headers: { "xi-api-key": claveEleven }, body: f });
  }, "La alineación de ElevenLabs");
  return (d.words || []).filter((w) => w.text.trim()).map((w) => ({ w: w.text.trim(), s: w.start, e: w.end }));
}

/* ───────────── Utilidades ───────────── */

/** Llama a un servicio y reintenta si falla la red o está saturado. */
async function pedir(llamada, nombre) {
  for (let intento = 0; intento < 4; intento++) {
    const r = await llamada().catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) {
      await new Promise((ok) => setTimeout(ok, 2000 * (intento + 1)));
      continue;
    }
    if (!r.ok) {
      console.error(`${nombre} respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
      process.exit(2);
    }
    return r.json();
  }
  console.error(`${nombre} está saturado: inténtalo en un minuto.`);
  process.exit(2);
}

/** Cambia las palabras del diccionario de pronunciación (config/voces.json) por cómo se dicen. */
function pronunciar(texto) {
  return String(texto || "")
    .split(/\s+/)
    .filter(Boolean)
    .map(pronunciarPalabra)
    .join(" ");
}
function pronunciarPalabra(w) {
  const m = w.match(/^([¿¡«"'(]*)(.*?)([.,;:!?…»"')]*)$/);
  const dic = cfg.pronunciacion || {};
  const clave = Object.keys(dic).find((k) => !k.startsWith("_") && k.toLowerCase() === m[2].toLowerCase());
  return clave ? m[1] + dic[clave] + m[3] : w;
}

/** Devuelve los tiempos con las palabras originales: «A2R» dura lo que duran «A dos erre». */
function aOriginal(frase, dichas) {
  const out = [];
  let j = 0;
  for (const w of frase.split(/\s+/).filter(Boolean)) {
    const n = pronunciarPalabra(w).split(/\s+/).length;
    const tramo = dichas.slice(j, j + n);
    j += n;
    if (tramo.length) out.push({ w, s: tramo[0].s, e: tramo[tramo.length - 1].e });
  }
  return out;
}

/** Frases: se corta tras . ! ? … (sin partir abreviaturas ni números como 2.000). */
function partir(texto) {
  return texto
    .split(/(?<=[.!?…])\s+(?=[¿¡"«A-ZÁÉÍÓÚÑ0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function limpiar(t) {
  return String(t || "").replace(/\*/g, "").replace(/\s\/\s/g, " ").replace(/\s+/g, " ").trim();
}

function duracion(f) {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
}

/** Agrupa la alineación por caracteres de ElevenLabs en palabras con su inicio y su fin. */
function palabrasDeCaracteres(al) {
  const out = [];
  let w = "",
    s = 0,
    e = 0;
  al.characters.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (w) out.push({ w, s, e });
      w = "";
      return;
    }
    if (!w) s = al.character_start_times_seconds[i];
    w += c;
    e = al.character_end_times_seconds[i];
  });
  if (w) out.push({ w, s, e });
  return out;
}

/** Lee una clave del entorno o de ~/.config/a2r-video/.env. Nunca la imprime. */
function leerClave(nombre, obligatoria) {
  if (process.env[nombre]) return process.env[nombre];
  const env = path.join(os.homedir(), ".config/a2r-video/.env");
  const linea = fs.existsSync(env) && fs.readFileSync(env, "utf8").split("\n").find((l) => l.startsWith(`${nombre}=`));
  // Tolera el nombre pegado dos veces («NOMBRE=NOMBRE=clave») y las comillas.
  let valor = linea ? linea.slice(nombre.length + 1).trim() : "";
  while (valor.startsWith(`${nombre}=`)) valor = valor.slice(nombre.length + 1);
  valor = valor.replace(/^["']|["']$/g, "");
  if (!valor && obligatoria) {
    console.error(`Falta ${nombre} en ${env}. Añádela en una línea «${nombre}=…» y vuelve a intentarlo.`);
    process.exit(2);
  }
  return valor;
}
