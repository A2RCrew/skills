// Fondos de vídeo: Silver Gray con rejilla y manchas de luz, oscuro y Core Blue.
import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { C, Caja, Medidas } from "./brand";
import { muelle, prog, useT } from "./anim";
import { useRitmo } from "./ritmo";

const rejilla = (color: string, paso: number): React.CSSProperties => ({
  backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
  backgroundSize: `${paso}px ${paso}px`,
});

/** Lienzo claro de los vídeos: Silver Gray, rejilla Silver Gray 300 muy tenue y luces azul y verde que se mueven despacio. */
export const FondoClaro: React.FC<{ puntos?: boolean; rejilla?: boolean }> = ({ puntos = true, rejilla: conRejilla = true }) => {
  const f = useCurrentFrame();
  // En el ritmo dinámico las luces se mueven al doble de velocidad.
  const { dinamico } = useRitmo();
  const d = Math.sin(f / (dinamico ? 60 : 140)) * (dinamico ? 60 : 40);
  return (
    <AbsoluteFill style={{ backgroundColor: C.silver, overflow: "hidden" }}>
      {conRejilla && <AbsoluteFill style={{ ...rejilla("rgba(230,230,233,0.55)", 72) }} />}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 38% 42% at ${12 + d / 30}% ${18 + d / 40}%, rgba(39,100,244,0.13), rgba(39,100,244,0) 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 34% 30% at ${78 - d / 35}% ${8 + d / 50}%, rgba(110,200,150,0.11), rgba(110,200,150,0) 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 40% 40% at ${88 + d / 40}% ${82 - d / 30}%, rgba(39,100,244,0.12), rgba(39,100,244,0) 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 26% 26% at 18% 88%, rgba(39,100,244,0.06), rgba(39,100,244,0) 70%)` }} />
      {puntos && <Puntos />}
    </AbsoluteFill>
  );
};

const PUNTOS = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 37.7) % 100,
  y: (i * 61.3 + 11) % 100,
  r: 2 + (i % 3),
  v: 0.25 + ((i * 7) % 5) / 10,
}));

const Puntos: React.FC = () => {
  const f = useCurrentFrame() * (useRitmo().dinamico ? 2.2 : 1);
  return (
    <AbsoluteFill>
      {PUNTOS.map((p, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${(p.y - (f * p.v) / 40 + 200) % 100}%`,
            width: p.r * 2,
            height: p.r * 2,
            borderRadius: 99,
            background: "rgba(120,140,190,0.35)",
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

/** Fondo oscuro con resplandor Core Blue (frases sobre oscuro, cifras). */
export const FondoOscuro: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.dark }}>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 60% at 50% 0%, rgba(39,100,244,0.35), rgba(39,100,244,0) 70%)" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 60% 50% at 50% 110%, rgba(39,100,244,0.25), rgba(39,100,244,0) 70%)" }} />
    <AbsoluteFill style={{ ...rejilla("rgba(255,255,255,0.035)", 72) }} />
  </AbsoluteFill>
);

/** Fondo Core Blue (frases y cierre sobre azul). */
export const FondoAzul: React.FC = () => (
  <AbsoluteFill style={{ background: `linear-gradient(160deg, #3A74FF 0%, ${C.coreBlue} 45%, ${C.blueDeep} 100%)` }}>
    <AbsoluteFill style={{ ...rejilla("rgba(255,255,255,0.07)", 72) }} />
  </AbsoluteFill>
);

/** `rejilla={false}` en la entrada y el cierre: ahí el fondo es siempre limpio. */
export const Fondo: React.FC<{ tipo?: "claro" | "oscuro" | "azul"; rejilla?: boolean }> = ({ tipo = "claro", rejilla = true }) =>
  tipo === "oscuro" ? <FondoOscuro /> : tipo === "azul" ? <FondoAzul /> : <FondoClaro rejilla={rejilla} />;

/** Imagotipo arriba a la izquierda en las escenas de paso. */
export const LogoEsquina: React.FC<{ m: Medidas; blanco?: boolean; opacidad?: number }> = ({ m, blanco, opacidad = 1 }) => (
  <Img
    src={staticFile(`_marca/brand/${blanco ? "LogoMark_PureWhite" : "LogoMark_SolidBlack"}.svg`)}
    style={{ position: "absolute", left: m.logo.x, top: m.logo.y, height: m.logo.h, opacity: opacidad }}
  />
);

/**
 * Panel del paso: Core Blue con rejilla, a la derecha (o abajo en vertical).
 * Entra en 1 s la primera vez y después se queda quieto.
 */
export const Panel: React.FC<{ m: Medidas; entra: boolean; sale?: number }> = ({ m, entra, sale }) => {
  const t = useT();
  const { dinamico } = useRitmo();
  const p = entra ? (dinamico ? muelle(t, 0, 1.1) : prog(t, 0, 1)) : 1;
  // Dinámico: el panel respira detrás de la pantalla (se desliza y crece muy poco), que da profundidad.
  const flota = dinamico ? { x: Math.sin(t * 0.9) * 10, y: Math.cos(t * 0.7) * 8, s: 1 + Math.sin(t * 0.5) * 0.012 } : { x: 0, y: 0, s: 1 };
  const out = sale !== undefined ? prog(t, sale, 0.5) : 0;
  const lado = m.modo === "lado";
  const dx = lado ? (1 - p) * (m.panel.w * 0.55) + out * m.panel.w : 0;
  const dy = lado ? 0 : (1 - p) * (m.panel.h * 0.5) + out * m.panel.h;
  return (
    <div
      style={{
        position: "absolute",
        left: m.panel.x,
        top: m.panel.y,
        width: m.panel.w,
        height: m.panel.h,
        borderRadius: 44,
        overflow: "hidden",
        opacity: Math.min(1, p * 1.4) * (1 - out * 0.3),
        transform: `translate(${dx + flota.x}px, ${dy + flota.y}px) scale(${flota.s})`,
        background: `linear-gradient(135deg, #3B78FF 0%, ${C.coreBlue} 38%, #2152D6 72%, #1B44B4 100%)`,
        boxShadow: "0 40px 80px rgba(23,71,201,0.22)",
      }}
    >
      <div style={{ position: "absolute", inset: 0, ...rejilla("rgba(255,255,255,0.08)", 56) }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 50% 40% at 95% 12%, rgba(140,190,255,0.35), rgba(140,190,255,0) 70%)" }} />
    </div>
  );
};

/** Posiciona una caja (en coordenadas del vídeo) de forma absoluta. */
export const enCaja = (c: Caja): React.CSSProperties => ({ position: "absolute", left: c.x, top: c.y, width: c.w, height: c.h });
