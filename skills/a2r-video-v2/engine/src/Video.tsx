// El vídeo completo: escenas encadenadas, panel azul, voz, música y subtítulos.
import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FORMATOS, bodyFont, medidas } from "./brand";
import { FondoClaro, Panel } from "./fondos";
import { Cierre, Frase, Gancho, Intro, Paso, Tarjeta } from "./escenas";
import { BarraPasos, Explicacion, Interfaz, MarcoInterfaz, Producto, aspectoInterfaz, cajaEnEscena, cajaPequena, marcoInterfaz, presenta } from "./escenas-recorrido";
import { SOLAPE, linea, subtitulos } from "./timeline.js";
import { RitmoProvider, useRitmo } from "./ritmo";
import type { Escena, VideoJson } from "./tipos";

/**
 * La escena sale en 0,4 s con un fundido y un desenfoque ligero (6 px).
 * Dinámico (comercial): además se acerca despacio mientras dura (`empuja`) y sale creciendo un poco.
 */
const Salida: React.FC<{ dur: number; empuja?: boolean; children: React.ReactNode }> = ({ dur, empuja, children }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { dinamico } = useRitmo();
  const t = f / fps;
  const p = interpolate(t, [dur - SOLAPE, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const escala = dinamico ? (empuja ? 1 + 0.045 * (t / dur) : 1) + 0.05 * p : 1;
  return (
    <AbsoluteFill style={{ opacity: 1 - p, filter: p > 0 ? `blur(${p * 6}px)` : undefined, transform: escala !== 1 ? `scale(${escala})` : undefined }}>
      {children}
    </AbsoluteFill>
  );
};

/** Escenas seguidas de un mismo tipo: el panel azul (pasos) o la pantalla grande (interfaz) entran con la primera y no se mueven hasta la última. */
const tramos = (escenas: Escena[], tipo: Escena["tipo"]) => {
  const out: { desde: number; hasta: number }[] = [];
  escenas.forEach((e, i) => {
    if (e.tipo !== tipo) return;
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo.hasta === i - 1) ultimo.hasta = i;
    else out.push({ desde: i, hasta: i });
  });
  return out;
};

export const Video: React.FC<{ video: VideoJson }> = ({ video }) => {
  const { fps } = useVideoConfig();
  const m = medidas(video.formato);
  const { escenas: tl, total } = linea(video);
  const fr = (s: number) => Math.round(s * fps);
  const totalPasos = Math.max(0, ...video.escenas.map((e) => (e.tipo === "paso" && e.paso ? e.paso.n : 0)));
  const subs = video.subtitulos === false ? [] : subtitulos(video);
  // Todas las escenas de interfaz de un tramo comparten la pantalla de la primera.
  const cajaInterfaz = (i: number) => {
    let k = i;
    while (k > 0 && video.escenas[k - 1].tipo === "interfaz") k--;
    const e = video.escenas[k];
    return marcoInterfaz(m, aspectoInterfaz(e), m.modo === "arriba" && video.escenas.slice(k).some((x, j) => x.tipo === "interfaz" && !!(x as any).titulo && j <= i - k));
  };

  // Pantalla de una escena de interfaz en su segundo `t`: si se presenta el paso, empieza a la derecha y crece.
  const cajaEn = (i: number) => {
    let k = i;
    while (k > 0 && video.escenas[k - 1].tipo === "interfaz") k--;
    const grande = cajaInterfaz(i);
    const pequena = cajaPequena(m, aspectoInterfaz(video.escenas[k]));
    const primero = video.escenas[i - 1]?.tipo !== "interfaz";
    return (t: number) => cajaEnEscena(grande, pequena, t, tl[i].dur, primero, presenta(video.escenas[i], m));
  };

  return (
    <RitmoProvider dinamico={video.tipo === "comercial"}>
    <AbsoluteFill style={{ backgroundColor: C.silver }}>
      <FondoClaro />

      {tramos(video.escenas, "paso").map((tr, k) => {
        const ini = tl[tr.desde].inicio;
        const fin = tl[tr.hasta].inicio + tl[tr.hasta].dur;
        const primera = video.escenas[tr.desde];
        return (
          <Sequence key={`panel${k}`} from={fr(ini)} durationInFrames={fr(fin - ini)} name={`Panel ${k + 1}`}>
            <Salida dur={fin - ini}>
              <Panel m={m} entra />
              <Tarjeta m={m} entrada={primera.anim?.pantalla || (video.tipo === "comercial" ? "perspectiva" : "crece")} />
            </Salida>
          </Sequence>
        );
      })}

      {tramos(video.escenas, "interfaz").map((tr, k) => {
        const ini = tl[tr.desde].inicio;
        const fin = tl[tr.hasta].inicio + tl[tr.hasta].dur;
        return (
          <Sequence key={`marco${k}`} from={fr(ini)} durationInFrames={fr(fin - ini)} name={`Pantalla ${k + 1}`}>
            <Salida dur={fin - ini}>
              <MarcoTramo desde={tr.desde} hasta={tr.hasta} inicios={tl.map((x) => x.inicio)} cajaEn={cajaEn} />
            </Salida>
          </Sequence>
        );
      })}

      {video.escenas.map((e, i) => {
        const { inicio, dur } = tl[i];
        const previa = video.escenas[i - 1];
        return (
          <Sequence key={e.id} from={fr(inicio)} durationInFrames={fr(dur)} name={`${e.id} · ${e.tipo}`}>
            <Salida dur={dur} empuja={!["paso", "interfaz"].includes(e.tipo)}>
              {e.tipo === "intro" && <Intro e={e} m={m} dur={dur} />}
              {e.tipo === "paso" && <Paso e={e} m={m} dur={dur} primero={previa?.tipo !== "paso"} total={totalPasos} />}
              {e.tipo === "frase" && <Frase e={e} m={m} dur={dur} />}
              {e.tipo === "gancho" && <Gancho e={e} m={m} dur={dur} />}
              {e.tipo === "cierre" && <Cierre e={e} m={m} dur={dur} />}
              {e.tipo === "interfaz" && <Interfaz e={e} m={m} dur={dur} cajaEn={cajaEn(i)} primero={previa?.tipo !== "interfaz"} />}
              {e.tipo === "explicacion" && <Explicacion e={e} m={m} dur={dur} />}
              {e.tipo === "producto" && <Producto e={e} m={m} dur={dur} />}
            </Salida>
          </Sequence>
        );
      })}

      {video.escenas.map((e, i) =>
        e.audio ? (
          <Sequence key={`voz${e.id}`} from={fr(tl[i].voz)} name={`Voz ${e.id}`}>
            <Audio src={staticFile(e.audio)} />
          </Sequence>
        ) : null,
      )}

      {video.musica !== false && <Musica video={video} total={total} />}

      {(video.pasos?.length || 0) > 0 && <Etapas video={video} />}

      {subs.length > 0 && <Subtitulos subs={subs} tam={m.subtitulos} video={video} />}
    </AbsoluteFill>
    </RitmoProvider>
  );
};

/** La pantalla blanca de un tramo de interfaz sigue el tamaño de la escena que se ve en cada momento. */
const MarcoTramo: React.FC<{ desde: number; hasta: number; inicios: number[]; cajaEn: (i: number) => (t: number) => any }> = ({ desde, hasta, inicios, cajaEn }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tg = inicios[desde] + f / fps;
  let i = desde;
  for (let j = desde; j <= hasta; j++) if (tg >= inicios[j]) i = j;
  return <MarcoInterfaz caja={cajaEn(i)(tg - inicios[i])} />;
};

/** La misma pista para todos los vídeos; baja mientras habla la voz y se apaga en los últimos 3,5 s. */
const Musica: React.FC<{ video: VideoJson; total: number }> = ({ video, total }) => {
  const { fps } = useVideoConfig();
  const { escenas: tl } = linea(video);
  const tramosVoz = video.escenas
    .map((e, i) => (typeof e.duracionVoz === "number" ? [tl[i].voz, tl[i].voz + e.duracionVoz] : null))
    .filter(Boolean) as number[][];
  return (
    <Audio
      src={staticFile("_marca/music/fondo.mp3")}
      volume={(f) => {
        const t = f / fps;
        const entra = interpolate(t, [0, 1], [0, 1], { extrapolateRight: "clamp" });
        const sale = interpolate(t, [total - 3.5, total], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        let hablando = 0;
        for (const [a, b] of tramosVoz) {
          hablando = Math.max(hablando, interpolate(t, [a - 0.35, a, b, b + 0.5], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
        }
        return 0.3 * entra * sale * (1 - 0.62 * hablando);
      }}
    />
  );
};

/** Etapa visible en el segundo `t` y cuánto se ve la barra (entra y sale con un fundido de 0,4 s). */
const etapaEn = (video: VideoJson, t: number) => {
  const { escenas: tl } = linea(video);
  let i = 0;
  tl.forEach((x, k) => t >= x.inicio && (i = k));
  const e = video.escenas[i] as any;
  if (!e?.etapa) {
    // Saliendo de una escena con etapa: la barra se apaga mientras se funden.
    const prev = video.escenas[i - 1] as any;
    if (prev?.etapa && t < tl[i].inicio + SOLAPE) return { n: prev.etapa, opacidad: 1 - (t - tl[i].inicio) / SOLAPE, oscuro: prev.fondo === "oscuro" };
    return { n: 0, opacidad: 0, oscuro: false };
  }
  const prev = video.escenas[i - 1] as any;
  const entra = prev?.etapa ? 1 : Math.min(1, (t - tl[i].inicio) / SOLAPE);
  const sig = video.escenas[i + 1] as any;
  const sale = sig && !sig.etapa ? Math.min(1, Math.max(0, (tl[i].inicio + tl[i].dur - t) / SOLAPE)) : 1;
  return { n: e.etapa, opacidad: Math.min(entra, sale), oscuro: e.fondo === "oscuro" };
};

const Etapas: React.FC<{ video: VideoJson }> = ({ video }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { n, opacidad, oscuro } = etapaEn(video, f / fps);
  if (!n || opacidad <= 0) return null;
  return <BarraPasos pasos={video.pasos!} actual={n} m={medidas(video.formato)} opacidad={opacidad} oscuro={oscuro} />;
};

/** Subtítulos en una píldora oscura pequeña, abajo y centrados (encima de la barra de pasos si la hay). */
const Subtitulos: React.FC<{ subs: { texto: string; s: number; e: number }[]; tam: number; video: VideoJson }> = ({ subs, tam, video }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = f / fps;
  const conBarra = (video.pasos?.length || 0) > 0 ? etapaEn(video, t).opacidad : 0;
  const k = subs.findIndex((s, i) => t >= s.s - 0.05 && t < Math.min(s.e + 0.35, subs[i + 1]?.s ?? Infinity));
  if (k < 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, width, top: height - tam * 3.1 - conBarra * (height > width ? 70 : 52), display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: width * 0.8,
          background: "rgba(17,18,24,0.86)",
          color: C.white,
          borderRadius: 999,
          padding: `${tam * 0.3}px ${tam * 0.75}px`,
          fontFamily: bodyFont,
          fontWeight: 500,
          fontSize: tam,
          lineHeight: 1.3,
          textAlign: "center",
        }}
      >
        {subs[k].texto}
      </div>
    </div>
  );
};

export const dimensiones = (video: VideoJson) => FORMATOS[video.formato] || FORMATOS["16:9"];
