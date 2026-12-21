// Movimientos de marca (Kit de marca · Especificaciones de animación).
import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, bodyFont, titleFont } from "./brand";
import { useRitmo } from "./ritmo";

/** Segundos desde el inicio de la secuencia actual. */
export const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f / fps;
};

/** Frenada suave al final, la curva de todos los movimientos de marca. */
export const suave = Easing.bezier(0.22, 1, 0.36, 1);

export const prog = (t: number, at: number, dur: number, easing = suave) =>
  interpolate(t, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

/** Muelle: llega pasándose un poco y vuelve (0 → ~1,08 → 1). Para el ritmo dinámico. */
export const muelle = (t: number, at: number, dur: number) => {
  const p = interpolate(t, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.exp(-6 * p) * Math.cos(9 * p);
};

/** Rebote pequeño (chips y teclas). */
export const rebote = (t: number, at: number, dur = 0.5) => {
  const p = interpolate(t, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return p === 0 ? 0 : 1 + Math.sin(p * Math.PI) * 0.12 * (1 - p) - (1 - suave(p)) * 0.6;
};

type Pieza = { texto: string; azul: boolean; salto: boolean };

/** «Dos botones *nuevos* en la barra» → palabras; las que van entre asteriscos, en Core Blue. «/» fuerza salto de línea. */
export const piezas = (texto: string): Pieza[] => {
  const out: Pieza[] = [];
  let azul = false;
  for (const raw of texto.split(/\s+/).filter(Boolean)) {
    if (raw === "/") {
      if (out.length) out[out.length - 1].salto = true;
      continue;
    }
    let w = raw;
    const abre = w.startsWith("*");
    if (abre) {
      azul = true;
      w = w.slice(1);
    }
    const cierra = w.includes("*");
    w = w.replace(/\*/g, "");
    out.push({ texto: w, azul, salto: false });
    if (cierra) azul = false;
  }
  return out;
};

export const sinMarcas = (texto: string) => texto.replace(/\*/g, "").replace(/\s\/\s/g, " ");

/**
 * Texto que aparece: cada palabra entra con un fundido y sube 14 px, 0,8 s por palabra,
 * una cada 0,1 s. Sin desenfoque: marea (decisión de diseño, diciembre de 2026).
 */
export const TextoEnfoque: React.FC<{
  texto: string;
  en: number;
  vel?: number;
  style?: React.CSSProperties;
  azul?: string;
  modo?: "enfoque" | "sube" | "ninguna";
  alinear?: "left" | "center";
}> = ({ texto, en, vel = 1, style, azul = C.coreBlue, modo = "enfoque", alinear = "left" }) => {
  const t = useT();
  const { dinamico } = useRitmo();
  const ps = piezas(texto);
  const lineas: Pieza[][] = [[]];
  ps.forEach((p) => {
    lineas[lineas.length - 1].push(p);
    if (p.salto) lineas.push([]);
  });
  let i = 0;
  return (
    <div style={{ textAlign: alinear, ...style }}>
      {lineas.map((linea, li) => (
        <div key={li}>
          {linea.map((p, k) => {
            // Dinámico (comercial): las palabras llegan antes, una cada 0,07 s, y con un pequeño rebote.
            const at = en + i++ * (dinamico ? 0.07 : 0.1) / vel;
            const pr = modo === "ninguna" ? 1 : dinamico ? muelle(t, at, 0.75 / vel) : prog(t, at, (modo === "sube" ? 0.75 : 0.8) / vel);
            const color = p.azul ? azul : undefined;
            if (modo === "sube") {
              return (
                <span key={k} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingBottom: "0.12em", marginBottom: "-0.12em" }}>
                  <span style={{ display: "inline-block", transform: `translateY(${(1 - pr) * 110}%)`, color }}>{p.texto}</span>
                  {k < linea.length - 1 ? " " : ""}
                </span>
              );
            }
            return (
              <span
                key={k}
                style={{
                  display: "inline-block",
                  opacity: Math.min(1, pr * 1.6),
                  transform: dinamico ? `translateY(${(1 - pr) * 34}px) scale(${0.9 + 0.1 * pr})` : `translateY(${(1 - pr) * 14}px)`,
                  transformOrigin: "50% 80%",
                  color,
                  whiteSpace: "pre",
                }}
              >
                {p.texto}
                {k < linea.length - 1 ? " " : ""}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const estiloTitulo = (size: number, color = C.black): React.CSSProperties => ({
  fontFamily: titleFont,
  fontWeight: 400,
  fontSize: size,
  lineHeight: 1.02,
  letterSpacing: "-0.01em",
  color,
});

export const estiloAntetitulo = (size: number, color = C.coreBlue): React.CSSProperties => ({
  fontFamily: bodyFont,
  fontWeight: 600,
  fontSize: size,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color,
});

export const estiloCuerpo = (size: number, color = C.silver800): React.CSSProperties => ({
  fontFamily: bodyFont,
  fontWeight: 400,
  fontSize: size,
  lineHeight: 1.38,
  color,
});

/** Aparece con un fundido (y un desliz opcional) a los `en` segundos. `blur` se ignora: nada entra desenfocado. */
export const Entra: React.FC<{ en: number; dur?: number; y?: number; x?: number; blur?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({
  en,
  dur = 0.6,
  y = 0,
  x = 0,
  blur = 0,
  style,
  children,
}) => {
  const t = useT();
  const { dinamico } = useRitmo();
  const p = dinamico ? muelle(t, en, dur * 1.2) : prog(t, en, dur);
  const yy = dinamico ? (y || 18) * 1.8 : y;
  return (
    <div
      style={{
        opacity: Math.min(1, p * 1.5),
        transform: `translate(${(1 - p) * x}px, ${(1 - p) * yy}px)${dinamico ? ` scale(${0.94 + 0.06 * p})` : ""}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
