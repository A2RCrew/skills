// Escenas de los modos «recorrido» y «combinado», con el estilo del vídeo del Corrector de estilo:
// la interfaz real a pantalla grande, escenas explicativas a lienzo completo, la tarjeta del
// producto y la barra de pasos de abajo.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile } from "remotion";
import { C, Caja, Medidas, bodyFont, titleFont } from "./brand";
import { Entra, TextoEnfoque, estiloAntetitulo, estiloCuerpo, estiloTitulo, prog, rebote, useT } from "./anim";
import { Fondo, LogoEsquina, enCaja } from "./fondos";
import { Icono, Visual } from "./visuales";
import type { Escena } from "./tipos";

type P<T extends Escena["tipo"]> = { e: Extract<Escena, { tipo: T }>; m: Medidas; dur: number };

/** Espacio reservado abajo para la barra de pasos y los subtítulos. */
export const RESERVA_ABAJO = (m: Medidas) => (m.h > m.w ? 230 : 150);

/** Proporción de la pantalla de una escena de interfaz (la de su primera toma). */
export const aspectoInterfaz = (e: Escena) => {
  if (e.tipo !== "interfaz") return 1.6;
  const tm = e.visual.tomas[0];
  return tm?.ancho && tm?.alto ? tm.ancho / tm.alto : 1.6;
};

/** Dónde va la pantalla grande. En vertical y cuadrado deja sitio arriba para el título. */
export const marcoInterfaz = (m: Medidas, aspecto: number, conTitulo: boolean): Caja => {
  const lado = m.modo === "lado";
  const margen = lado ? (m.w > 1600 ? 96 : 64) : 48;
  const arriba = lado ? 48 : conTitulo ? (m.h > m.w ? 640 : 300) : m.h > m.w ? 420 : 140;
  const disponibleH = m.h - arriba - RESERVA_ABAJO(m);
  let w = Math.min(m.w - margen * 2, disponibleH * aspecto);
  let h = w / aspecto;
  const y = lado ? arriba + (disponibleH - h) / 2 : arriba;
  return { x: (m.w - w) / 2, y, w, h };
};

/** Segundos que el título del paso se queda al lado de la pantalla antes de que esta crezca. */
export const PRESENTA = 2.6;

/** En horizontal, una escena de interfaz con título se presenta como en el Corrector: título a la izquierda y la pantalla a la derecha. */
export const presenta = (e: Escena, m: Medidas) => e.tipo === "interfaz" && !!e.titulo && m.modo === "lado";

/** La pantalla mientras se presenta el paso: a la derecha y más pequeña. */
export const cajaPequena = (m: Medidas, aspecto: number): Caja => {
  const margen = m.w > 1600 ? 96 : 64;
  let w = m.w * 0.55;
  let h = w / aspecto;
  const maxH = m.h - 140 - RESERVA_ABAJO(m);
  if (h > maxH) {
    h = maxH;
    w = h * aspecto;
  }
  return { x: m.w - margen - w, y: (m.h - RESERVA_ABAJO(m)) / 2 - h / 2 + 20, w, h };
};

const mezcla = (a: Caja, b: Caja, p: number): Caja => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p });

/** Cuánto está la pantalla «pequeña» en el segundo `t` de una escena que se presenta (1 pequeña, 0 grande). */
export const enPresentacion = (t: number, dur: number, primero: boolean) => {
  const fin = Math.min(PRESENTA, dur * 0.45);
  const entra = primero ? 1 : prog(t, 0, 0.6);
  return entra * (1 - prog(t, fin, 0.8));
};

export const cajaEnEscena = (grande: Caja, pequena: Caja, t: number, dur: number, primero: boolean, conPresentacion: boolean) =>
  conPresentacion ? mezcla(grande, pequena, enPresentacion(t, dur, primero)) : grande;

/** La pantalla blanca de la interfaz: entra una vez (crece del 94 al 100 %) y se queda mientras las escenas de interfaz van seguidas. */
export const MarcoInterfaz: React.FC<{ caja: Caja }> = ({ caja }) => {
  const p = prog(useT(), 0.1, 0.7);
  return (
    <div
      style={{
        ...enCaja(caja),
        borderRadius: 18,
        background: C.white,
        border: `1px solid ${C.silver300}`,
        boxShadow: "0 30px 80px rgba(17,18,24,0.14)",
        opacity: p,
        transform: `scale(${0.94 + 0.06 * p})`,
      }}
    />
  );
};

export const Interfaz: React.FC<P<"interfaz"> & { cajaEn: (t: number) => Caja; primero: boolean }> = ({ e, m, dur, cajaEn, primero }) => {
  const t = useT();
  const caja = cajaEn(t);
  const contenido = primero ? prog(t, 0.45, 0.5) : prog(t, 0.05, 0.4);
  const conTitulo = m.modo === "arriba" && !!e.titulo;
  const alLado = presenta(e, m);
  const pequena = alLado ? enPresentacion(t, dur, primero) : 0;
  // Mientras se presenta el paso, el vídeo espera en su primer fotograma y arranca cuando la pantalla crece.
  const visual = alLado
    ? { ...e.visual, tomas: e.visual.tomas.map((tm, i) => (i === 0 ? { ...tm, en: Math.max(tm.en ?? 0, Math.min(PRESENTA, dur * 0.45) + 0.5) } : tm)) }
    : e.visual;
  const margen = m.w > 1600 ? 96 : 64;
  return (
    <AbsoluteFill>
      {conTitulo && (
        <div style={{ position: "absolute", left: m.margen, right: m.margen, top: m.h > m.w ? 230 : 80, display: "flex", flexDirection: "column", gap: 14 }}>
          {e.antetitulo && (
            <Entra en={0.2} y={8}>
              <div style={estiloAntetitulo(m.antetitulo)}>{e.antetitulo}</div>
            </Entra>
          )}
          <TextoEnfoque texto={e.titulo!} en={0.3} vel={e.anim?.velocidad || 1} modo={e.anim?.texto} style={estiloTitulo(m.titulo * 0.9)} />
        </div>
      )}
      {alLado && pequena > 0.01 && (
        <div style={{ position: "absolute", left: margen, width: m.w - cajaPequena(m, caja.w / caja.h).w - margen * 2.6, top: 0, bottom: RESERVA_ABAJO(m), display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, opacity: Math.min(1, pequena * 1.4), transform: `translateX(${(1 - pequena) * -40}px)` }}>
          {e.antetitulo && (
            <Entra en={primero ? 0.3 : 0.4} y={8}>
              <div style={estiloAntetitulo(m.antetitulo)}>{e.antetitulo}</div>
            </Entra>
          )}
          <TextoEnfoque texto={e.titulo!} en={primero ? 0.45 : 0.55} vel={e.anim?.velocidad || 1} modo={e.anim?.texto} style={estiloTitulo(m.titulo * 0.82)} />
          {e.texto && (
            <Entra en={1.1} y={8}>
              <div style={estiloCuerpo(m.cuerpo * 0.85, C.silver700)}>{e.texto}</div>
            </Entra>
          )}
        </div>
      )}
      <div style={{ ...enCaja(caja), borderRadius: 18, overflow: "hidden", opacity: contenido }}>
        <Visual v={visual} w={caja.w} h={caja.h} dur={dur} anim={e.anim} />
      </div>
    </AbsoluteFill>
  );
};

/* ───────────── Escena explicativa a lienzo completo ───────────── */

const NECESITA_TARJETA = new Set(["lista", "cifra", "comparativa", "imagen"]);

export const Explicacion: React.FC<P<"explicacion">> = ({ e, m, dur }) => {
  const oscuro = e.fondo === "oscuro";
  const lado = m.modo === "lado";
  const tinta = oscuro ? C.white : C.black;
  const vel = e.anim?.velocidad || 1;
  const izq = lado ? (m.w > 1600 ? 96 : 64) : 48;
  const abajo = RESERVA_ABAJO(m);
  const textoAlto = lado ? 230 : m.h > m.w ? 420 : 250;
  const arriba = e.fases ? (lado ? 130 : 150) : lado ? 70 : m.h > m.w ? 200 : 60;
  const caja: Caja = { x: izq, y: arriba, w: m.w - izq * 2, h: m.h - arriba - abajo - textoAlto - 20 };
  const tarjeta = oscuro && NECESITA_TARJETA.has(e.visual.tipo);
  const tamTitulo = lado ? m.titulo * 0.72 : m.titulo * 0.8;
  return (
    <AbsoluteFill>
      <Fondo tipo={oscuro ? "oscuro" : "claro"} />
      {!oscuro && <LogoEsquina m={m} opacidad={0.9} />}
      {e.fases && <Fases f={e.fases} m={m} izq={izq} oscuro={oscuro} dur={dur} />}
      <div style={{ ...enCaja(caja), ...(tarjeta ? { background: C.white, borderRadius: 18, overflow: "hidden" } : {}) }}>
        <Visual v={e.visual} w={caja.w} h={caja.h} dur={dur} anim={e.anim} />
      </div>
      <div style={{ position: "absolute", left: izq, right: e.cifra && lado ? izq + 360 : izq, top: m.h - abajo - textoAlto, height: textoAlto, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 8 }}>
        {e.antetitulo && (
          <Entra en={0.3} y={8}>
            <div style={estiloAntetitulo(m.antetitulo * 0.85, oscuro ? C.blueInk : C.coreBlue)}>{e.antetitulo}</div>
          </Entra>
        )}
        <TextoEnfoque texto={e.titulo} en={0.4} vel={vel} modo={e.anim?.texto} azul={oscuro ? C.blueInk : C.coreBlue} style={estiloTitulo(tamTitulo, tinta)} />
        {e.texto && (
          <Entra en={1} y={8}>
            <div style={estiloCuerpo(m.cuerpo * 0.85, oscuro ? "rgba(255,255,255,0.72)" : C.silver700)}>{e.texto}</div>
          </Entra>
        )}
      </div>
      {e.cifra && <CifraGrande c={e.cifra} m={m} izq={izq} oscuro={oscuro} dur={dur} lado={lado} abajo={abajo} />}
    </AbsoluteFill>
  );
};

/** Cifra que cuenta hacia arriba, abajo a la derecha («47 correcciones»). */
const CifraGrande: React.FC<{ c: NonNullable<Extract<Escena, { tipo: "explicacion" }>["cifra"]>; m: Medidas; izq: number; oscuro: boolean; dur: number; lado: boolean; abajo: number }> = ({ c, m, izq, oscuro, dur, lado, abajo }) => {
  const t = useT();
  const p = prog(t, 0.6, Math.min(2.2, Math.max(1, dur - 1.6)));
  const n = (c.valor * p).toLocaleString("es-ES", { minimumFractionDigits: c.decimales || 0, maximumFractionDigits: c.decimales || 0 });
  const tam = lado ? 132 : 120;
  return (
    <Entra en={0.5} y={10} style={{ position: "absolute", right: izq, bottom: abajo + (lado ? 0 : 250), textAlign: "right" }}>
      <div style={{ fontFamily: titleFont, fontSize: tam, lineHeight: 1, color: oscuro ? C.white : C.black }}>{n}</div>
      {c.etiqueta && <div style={{ ...estiloCuerpo(m.cuerpo * 0.8, oscuro ? "rgba(255,255,255,0.8)" : C.silver800), marginTop: 6 }}>{c.etiqueta}</div>}
      {c.detalle && <div style={{ fontFamily: bodyFont, fontSize: m.cuerpo * 0.6, color: oscuro ? "rgba(255,255,255,0.5)" : C.silver600, marginTop: 4 }}>{c.detalle}</div>}
    </Entra>
  );
};

/** Fases de un proceso arriba (Preparación · Detección · …): la actual avanza y las anteriores quedan hechas. */
const Fases: React.FC<{ f: { items: string[]; actual: number }; m: Medidas; izq: number; oscuro: boolean; dur: number }> = ({ f, m, izq, oscuro, dur }) => {
  const t = useT();
  const avance = interpolate(t, [0.4, Math.max(1, dur - 0.6)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vertical = m.h > m.w;
  return (
    <Entra en={0.1} y={-6} style={{ position: "absolute", left: izq, right: izq, top: vertical ? 120 : 56, display: "flex", gap: 18, flexWrap: vertical ? "wrap" : "nowrap" }}>
      {f.items.map((nombre, i) => {
        const n = i + 1;
        const estado = n < f.actual ? "hecha" : n === f.actual ? "actual" : "luego";
        const colorTexto = estado === "luego" ? (oscuro ? "rgba(255,255,255,0.35)" : C.silver500) : oscuro ? C.white : C.black;
        const lleno = estado === "hecha" ? 1 : estado === "actual" ? avance : 0;
        return (
          <div key={i} style={{ flex: 1, minWidth: vertical ? "40%" : 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: bodyFont, fontWeight: estado === "actual" ? 600 : 500, fontSize: m.cuerpo * 0.62, color: colorTexto }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: estado === "luego" ? "transparent" : C.coreBlue, border: `2px solid ${estado === "luego" ? colorTexto : C.coreBlue}`, boxShadow: estado === "actual" ? `0 0 12px ${C.coreBlue}` : undefined }} />
              {nombre}
            </div>
            <div style={{ height: 3, marginTop: 10, borderRadius: 9, background: oscuro ? "rgba(255,255,255,0.12)" : C.silver300 }}>
              <div style={{ height: "100%", width: `${lleno * 100}%`, borderRadius: 9, background: C.coreBlue }} />
            </div>
          </div>
        );
      })}
    </Entra>
  );
};

/* ───────────── Tarjeta del producto ───────────── */

/** Icono del producto, nombre subrayado, subtítulo, chips y el logo de A2R abajo. */
export const Producto: React.FC<P<"producto">> = ({ e, m }) => {
  const t = useT();
  const vertical = m.modo === "arriba";
  const tamNombre = vertical ? m.tituloGrande * 0.78 : m.tituloGrande * 0.86;
  const lado = tamNombre * 1.15;
  const icono = rebote(t, 0.2, 0.6);
  const raya = prog(t, 0.8, 0.8);
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 26, paddingBottom: 80 }}>
        <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: "center", gap: tamNombre * 0.32 }}>
          <div style={{ width: lado, height: lado, borderRadius: lado * 0.24, background: C.coreBlue, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${Math.max(0, icono)})`, boxShadow: "0 18px 40px rgba(39,100,244,0.35)" }}>
            {e.icono ? <Icono nombre={e.icono} size={lado * 0.55} color={C.white} /> : <Img src={staticFile("_marca/brand/BrandSymbol_White.svg")} style={{ height: lado * 0.52 }} />}
          </div>
          <div style={{ position: "relative", paddingBottom: 12 }}>
            <TextoEnfoque texto={e.nombre} en={0.45} modo={e.anim?.texto} alinear={vertical ? "center" : "left"} style={{ fontFamily: bodyFont, fontWeight: 500, fontSize: tamNombre, lineHeight: 1.05, letterSpacing: "-0.01em", color: C.black }} />
            <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: `${raya * 100}%`, background: C.coreBlue, borderRadius: 9 }} />
          </div>
        </div>
        {e.subtitulo && (
          <Entra en={1.2} y={8}>
            <div style={{ ...estiloCuerpo(m.cuerpo * 1.05, C.silver800), textAlign: "center", maxWidth: m.w - m.margen * 2 }}>{e.subtitulo}</div>
          </Entra>
        )}
        {e.chips && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            {e.chips.map((c, i) => {
              const r = rebote(t, 1.5 + i * 0.2);
              return (
                <div key={i} style={{ transform: `scale(${Math.max(0, r)})`, opacity: Math.min(1, Math.max(0, r)), background: C.blueTint, color: C.coreBlue, border: `1.5px solid #C9D7FB`, borderRadius: 99, padding: "6px 18px", fontFamily: bodyFont, fontWeight: 600, fontSize: m.cuerpo * 0.7 }}>
                  {c}
                </div>
              );
            })}
          </div>
        )}
      </AbsoluteFill>
      <Entra en={1.6} style={{ position: "absolute", left: 0, right: 0, bottom: RESERVA_ABAJO(m) - 20, display: "flex", justifyContent: "center" }}>
        <Img src={staticFile("_marca/brand/LogoMark_SolidBlack.svg")} style={{ height: m.logo.h * 0.75 }} />
      </Entra>
    </AbsoluteFill>
  );
};

/* ───────────── Barra de pasos ───────────── */

/** «✓ Sube el libro · ✓ Convenciones · ③ Lanza · 4 Revisa el PDF»: la hecha con ✓, la actual en azul y subrayada. */
export const BarraPasos: React.FC<{ pasos: string[]; actual: number; m: Medidas; opacidad: number; oscuro?: boolean }> = ({ pasos, actual, m, opacidad, oscuro }) => {
  const tinta = oscuro ? C.white : C.black;
  const apagado = oscuro ? "rgba(255,255,255,0.45)" : C.silver600;
  const vertical = m.h > m.w;
  const tam = vertical ? 22 : m.w < 1500 ? 16 : 17;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: vertical ? 70 : 30, display: "flex", justifyContent: "center", opacity: opacidad, pointerEvents: "none" }}>
      <div style={{ display: "flex", gap: tam * 1.8, alignItems: "center", flexWrap: "wrap", justifyContent: "center", maxWidth: m.w - 80 }}>
        {pasos.map((nombre, i) => {
          const n = i + 1;
          const hecho = n < actual;
          const es = n === actual;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: tam * 0.55, fontFamily: bodyFont, fontSize: tam, fontWeight: es ? 600 : 500, color: es || hecho ? tinta : apagado }}>
              <span style={{ width: tam * 1.35, height: tam * 1.35, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: tam * 0.75, fontWeight: 600, background: hecho || es ? C.coreBlue : "transparent", color: hecho || es ? C.white : apagado, border: `1.5px solid ${hecho || es ? C.coreBlue : apagado}` }}>
                {hecho ? "✓" : n}
              </span>
              <span style={{ borderBottom: es ? `2px solid ${C.coreBlue}` : "2px solid transparent", paddingBottom: 2 }}>{nombre}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
