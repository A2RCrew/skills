// Las escenas del vídeo: entrada, paso, frase, gancho y cierre.
import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile } from "remotion";
import { C, Medidas, bodyFont, titleFont } from "./brand";
import { Entra, TextoEnfoque, estiloAntetitulo, estiloCuerpo, estiloTitulo, prog, suave, useT } from "./anim";
import { Fondo, LogoEsquina, enCaja } from "./fondos";
import { Chips, Visual, src } from "./visuales";
import type { Escena } from "./tipos";

type P<T extends Escena["tipo"]> = { e: Extract<Escena, { tipo: T }>; m: Medidas; dur: number };

/* ───────────── Logo Reveal (archivo del Kit) ───────────── */

/** Imagotipo al final del tramo del Logo Reveal, en coordenadas de un fotograma de 1920 × 1080. */
const LOGO_REVEAL = { x: 398, y: 338, w: 1184 };

/**
 * Tramo del Logo Reveal del Kit, al doble de velocidad como en el vídeo de Pódcast y listening:
 * las piezas del símbolo encajan y el imagotipo se forma. El fondo blanco del archivo se
 * multiplica sobre el lienzo, así que solo se ven las formas.
 */
const Reveal: React.FC<{ m: Medidas; desde: number; hasta: number; fin: number }> = ({ m, desde, hasta, fin }) => {
  const t = useT();
  const escala = m.w / 1920;
  const alto = 1080 * escala;
  const top = (m.h - alto) / 2;
  const opacidad = 1 - prog(t, fin - 0.12, 0.12);
  if (opacidad <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, top, width: m.w, height: alto, mixBlendMode: "multiply", opacity: opacidad }}>
      <OffthreadVideo
        src={staticFile("_marca/brand/logo-reveal.mp4")}
        muted
        playbackRate={2}
        startFrom={Math.round(desde * 30)}
        endAt={Math.round(hasta * 30)}
        style={{ width: m.w, height: alto }}
      />
    </div>
  );
};

/** El imagotipo pasa del tamaño del Reveal a su sitio sobre el título, con el Box Frame que se cierra. */
const LogoQueSube: React.FC<{ m: Medidas; en: number; destino: { cx: number; y: number; w: number } }> = ({ m, en, destino }) => {
  const t = useT();
  const escala = m.w / 1920;
  const top0 = (m.h - 1080 * escala) / 2;
  const ini = { x: LOGO_REVEAL.x * escala, y: top0 + LOGO_REVEAL.y * escala, w: LOGO_REVEAL.w * escala };
  const p = prog(t, en, 0.9);
  const w = ini.w + (destino.w - ini.w) * p;
  const x = ini.x + (destino.cx - destino.w / 2 - ini.x) * p;
  const y = ini.y + (destino.y - ini.y) * p;
  const h = w * (170.056 / 500.719);
  const marco = interpolate(t, [en, en + 0.25, en + 0.9, en + 1.3], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pad = 28 * escala + 20 * (1 - p);
  const visible = t >= en - 0.12 ? 1 : 0;
  return (
    <>
      {marco > 0 && <BoxFrame x={x - pad} y={y - pad} w={w + pad * 2} h={h + pad * 2} opacidad={marco} />}
      <Img src={staticFile("_marca/brand/LogoMark_SolidBlack.svg")} style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: visible }} />
    </>
  );
};

/** Box Frame: rectángulo fino con un punto en cada esquina. */
const BoxFrame: React.FC<{ x: number; y: number; w: number; h: number; opacidad: number }> = ({ x, y, w, h, opacidad }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, border: `1px solid ${C.silver500}`, opacity: opacidad }}>
    {[
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ].map(([a, b], i) => (
      <div key={i} style={{ position: "absolute", left: `calc(${a * 100}% - 4px)`, top: `calc(${b * 100}% - 4px)`, width: 7, height: 7, background: C.black }} />
    ))}
  </div>
);

/** Bloque centrado de portada y cierre: imagotipo, antetítulo, título con su palabra en azul y subtítulo. */
const BloqueMarca: React.FC<{
  m: Medidas;
  en: number;
  antetitulo?: string;
  titulo: string;
  subtitulo?: string;
  antetituloAbajo?: boolean;
  vel: number;
  modo?: "enfoque" | "sube" | "ninguna";
}> = ({ m, en, antetitulo, titulo, subtitulo, antetituloAbajo, vel, modo }) => {
  const vertical = m.h > m.w;
  const tam = m.tituloGrande;
  // Como en Pódcast y listening: logo pequeño centrado sobre el título (340 px en 16:9).
  const logoW = m.modo === "lado" ? (340 * m.w) / 1920 : vertical ? m.w * 0.34 : m.w * 0.26;
  const cy = m.h / 2;
  const logoY = cy - (m.modo === "lado" ? (228 * m.h) / 1080 : vertical ? 300 : 210);
  const ante = antetitulo ? (
    <Entra en={antetituloAbajo ? en + 0.9 : en} dur={0.6} y={8} blur={8}>
      <div style={{ ...estiloAntetitulo(m.antetitulo), textAlign: "center" }}>{antetitulo}</div>
    </Entra>
  ) : null;
  return (
    <>
      <LogoQueSube m={m} en={en - 0.85} destino={{ cx: m.w / 2, y: logoY, w: logoW }} />
      <div style={{ position: "absolute", left: m.margen, width: m.w - m.margen * 2, top: cy - tam * 0.2, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
        {!antetituloAbajo && ante}
        <TextoEnfoque texto={titulo} en={en + 0.1} vel={vel} modo={modo} alinear="center" style={estiloTitulo(tam)} />
        {subtitulo && <TextoEnfoque texto={subtitulo} en={en + 0.7} vel={vel * 1.3} alinear="center" style={{ ...estiloCuerpo(m.cuerpo, C.silver800), marginTop: 6 }} />}
        {antetituloAbajo && <div style={{ marginTop: 10 }}>{ante}</div>}
      </div>
    </>
  );
};

export const Intro: React.FC<P<"intro">> = ({ e, m }) => {
  const vel = e.anim?.velocidad || 1;
  // Logo Reveal del Kit: de 3,9 s (el trazo y el círculo) a 10,2 s (imagotipo completo), al doble de velocidad.
  const FIN = (10.2 - 3.9) / 2;
  return (
    <AbsoluteFill>
      <Fondo rejilla={false} />
      <Reveal m={m} desde={3.9} hasta={10.2} fin={FIN} />
      <BloqueMarca m={m} en={FIN + 0.85} antetitulo={e.antetitulo} titulo={e.titulo} subtitulo={e.subtitulo} vel={vel} modo={e.anim?.texto} />
    </AbsoluteFill>
  );
};

export const Cierre: React.FC<P<"cierre">> = ({ e, m }) => {
  const vel = e.anim?.velocidad || 1;
  // Del «a2r» que se separa (7,6 s) al imagotipo (10,2 s).
  const FIN = (10.2 - 7.6) / 2;
  return (
    <AbsoluteFill>
      <Fondo rejilla={false} />
      <Reveal m={m} desde={7.6} hasta={10.2} fin={FIN} />
      <BloqueMarca m={m} en={FIN + 0.85} antetitulo={e.antetitulo} titulo={e.titulo} subtitulo={e.subtitulo} antetituloAbajo vel={vel} modo={e.anim?.texto} />
    </AbsoluteFill>
  );
};

/* ───────────── Paso: texto a la izquierda y pantalla en el panel ───────────── */

export const Paso: React.FC<P<"paso"> & { primero: boolean; total: number }> = ({ e, m, dur, primero, total }) => {
  const t = useT();
  const vel = e.anim?.velocidad || 1;
  const lado = m.modo === "lado";
  const en = primero ? 0.35 : 0.15;
  const s = m.tarjeta.w / 1060;
  const barra = prog(t, en + 0.6, 0.7);
  const contenido = primero ? prog(t, 1.2, 0.5) : prog(t, 0.05, 0.5);
  return (
    <AbsoluteFill>
      <LogoEsquina m={m} />
      <div
        style={{
          ...enCaja(m.texto),
          display: "flex",
          flexDirection: "column",
          justifyContent: lado ? "center" : "flex-start",
          gap: lado ? 22 : 16,
        }}
      >
        {e.paso ? (
          <Entra en={en} y={8} blur={8}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: m.antetitulo * 2.1, height: m.antetitulo * 2.1, borderRadius: 99, background: C.coreBlue, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: bodyFont, fontWeight: 600, fontSize: m.antetitulo * 1.15 }}>
                {e.paso.n}
              </div>
              <div style={{ ...estiloAntetitulo(m.antetitulo * 1.15), letterSpacing: "0.06em" }}>{e.paso.etiqueta}</div>
            </div>
          </Entra>
        ) : e.antetitulo ? (
          <Entra en={en} y={8} blur={8}>
            <div style={estiloAntetitulo(m.antetitulo)}>{e.antetitulo}</div>
          </Entra>
        ) : null}
        <TextoEnfoque texto={e.titulo} en={en + 0.1} vel={vel} modo={e.anim?.texto} style={estiloTitulo(m.titulo)} />
        <div style={{ width: 96 * barra, height: 6, borderRadius: 9, background: C.coreBlue, marginTop: lado ? 6 : 2 }} />
        {e.texto && <TextoEnfoque texto={e.texto} en={en + 0.9} vel={vel * 1.4} style={{ ...estiloCuerpo(m.cuerpo), maxWidth: m.texto.w }} />}
        {e.paso && total > 1 && <Pasos n={e.paso.n} total={total} en={en + 1} />}
      </div>
      <div style={{ ...enCaja(m.tarjeta), borderRadius: 22, overflow: "hidden", opacity: contenido }}>
        <Visual v={e.visual} w={m.tarjeta.w} h={m.tarjeta.h} dur={dur} anim={e.anim} />
      </div>
      {e.visual.tipo === "pantalla" && e.visual.chips && (
        <div style={{ position: "absolute", left: m.tarjeta.x + 26 * s, top: m.tarjeta.y - 22 * s }}>
          <Chips chips={e.visual.chips} s={s} />
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Barra de pasos: los hechos y el actual en Core Blue, el actual más largo. */
const Pasos: React.FC<{ n: number; total: number; en: number }> = ({ n, total, en }) => (
  <Entra en={en} y={6}>
    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} style={{ width: i + 1 === n ? 44 : 20, height: 7, borderRadius: 9, background: i + 1 <= n ? C.coreBlue : "#C9D7FB" }} />
      ))}
    </div>
  </Entra>
);

/** La pantalla blanca del panel. Entra la primera vez (crece del 88 al 100 % mientras se enfoca) y luego se queda. */
export const Tarjeta: React.FC<{ m: Medidas; entrada?: "crece" | "perspectiva" | "fundido" }> = ({ m, entrada = "crece" }) => {
  const t = useT();
  const p = prog(t, 0.55, entrada === "fundido" ? 0.5 : 1.1);
  const escala = entrada === "crece" ? 0.88 + 0.12 * p : 1;
  const giro = entrada === "perspectiva" ? `perspective(1800px) rotateY(${(1 - p) * -16}deg) rotateX(${(1 - p) * 9}deg) scale(${0.9 + 0.1 * p})` : `scale(${escala})`;
  return (
    <div
      style={{
        ...enCaja(m.tarjeta),
        borderRadius: 22,
        background: C.white,
        boxShadow: "0 30px 70px rgba(10,30,90,0.30)",
        opacity: p,
        transform: giro,
      }}
    />
  );
};

/* ───────────── Frase grande ───────────── */

export const Frase: React.FC<P<"frase">> = ({ e, m }) => {
  const fondo = e.fondo || "claro";
  const claro = fondo === "claro";
  const vel = e.anim?.velocidad || 1;
  const modo = e.anim?.texto || (claro ? "enfoque" : "sube");
  const tam = m.tituloGrande * (m.h > m.w ? 0.95 : 1.05);
  return (
    <AbsoluteFill>
      <Fondo tipo={fondo} />
      {claro && <LogoEsquina m={m} opacidad={0.9} />}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: m.margen }}>
        <TextoEnfoque
          texto={e.texto}
          en={0.3}
          vel={vel}
          modo={modo}
          alinear="center"
          azul={claro ? C.coreBlue : C.blueInk}
          style={{ ...estiloTitulo(tam, claro ? C.black : C.white), lineHeight: 1.1 }}
        />
        {e.detalle && (
          <Entra en={1.3} y={10} blur={8}>
            <div style={{ ...estiloCuerpo(m.cuerpo * 1.1, claro ? C.silver700 : "rgba(255,255,255,0.78)"), textAlign: "center", marginTop: 28 }}>{e.detalle}</div>
          </Entra>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ───────────── Gancho: cortes rápidos con una frase corta encima ───────────── */

export const Gancho: React.FC<P<"gancho">> = ({ e, m, dur }) => {
  const t = useT();
  const n = Math.max(1, e.cortes.length);
  const cada = dur / n;
  const k = Math.min(n - 1, Math.floor(t / cada));
  const c = e.cortes[k];
  const local = t - k * cada;
  const z = 1.04 + 0.06 * (local / cada);
  return (
    <AbsoluteFill>
      <Fondo tipo={c?.imagen ? "azul" : "claro"} />
      {c?.imagen && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <Img src={src(c.imagen)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top left", transform: `scale(${z})`, transformOrigin: "30% 20%" }} />
        </AbsoluteFill>
      )}
      {c && (
        <div
          key={k}
          style={{
            position: "absolute",
            left: c.imagen ? m.margen : 0,
            right: c.imagen ? undefined : 0,
            top: c.imagen ? undefined : 0,
            bottom: c.imagen ? m.h * 0.1 : 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              opacity: prog(local, 0, 0.18),
              transform: `scale(${0.94 + 0.06 * suave(Math.min(1, local / 0.25))})`,
              ...(c.imagen
                ? { background: C.black, color: C.white, borderRadius: 999, padding: `${m.subtitulos * 0.5}px ${m.subtitulos * 1.1}px`, fontFamily: bodyFont, fontWeight: 500, fontSize: m.subtitulos * 1.6 }
                : { ...estiloTitulo(m.tituloGrande * 1.1) }),
            }}
          >
            {c.texto.replace(/\*/g, "")}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const escalaTitulo = titleFont;
