// Lo que va dentro de la pantalla blanca del panel: capturas con cursor y cámara, o ilustraciones.
import React from "react";
import * as Iconos from "@phosphor-icons/react";
import { Img, OffthreadVideo, Sequence, staticFile, useVideoConfig, interpolate } from "remotion";
import { C, bodyFont, titleFont } from "./brand";
import { Entra, TextoEnfoque, estiloAntetitulo, prog, rebote, suave, useT } from "./anim";
import type { Accion, Anim, Toma, Visual as VisualT } from "./tipos";

type Props = { v: VisualT; w: number; h: number; dur: number; anim?: Anim };

/** Ruta de un archivo del proyecto (las rutas de video.json son relativas a la carpeta del proyecto). */
export const src = (ruta: string) => (/^https?:/.test(ruta) ? ruta : staticFile(ruta));

const Icono: React.FC<{ nombre?: string; size: number; color: string }> = ({ nombre, size, color }) => {
  const I = ((nombre && (Iconos as any)[nombre]) || (Iconos as any).Sparkle) as React.FC<any>;
  return <I size={size} color={color} weight="regular" />;
};

export const Visual: React.FC<Props> = (p) => {
  switch (p.v.tipo) {
    case "pantalla":
      return <Pantalla {...p} v={p.v} />;
    case "documento":
      return <Documento {...p} v={p.v} />;
    case "tarjetas":
      return <Tarjetas {...p} v={p.v} />;
    case "lista":
      return <Lista {...p} v={p.v} />;
    case "cifra":
      return <Cifra {...p} v={p.v} />;
    case "comparativa":
      return <Comparativa {...p} v={p.v} />;
    case "iconos":
      return <IconosV {...p} v={p.v} />;
    case "imagen":
      return <ImagenV {...p} v={p.v} />;
    case "paginas":
      return <Paginas {...p} v={p.v} />;
    case "chat":
      return <Chat {...p} v={p.v} />;
    case "esquema":
      return <Esquema {...p} v={p.v} />;
    case "burbujas":
      return <Burbujas {...p} v={p.v} />;
    default:
      return null;
  }
};

/* ───────────── Pantalla del producto: tomas, cursor, clic y cámara ───────────── */

/** Momento en que empieza cada toma: el indicado o repartidas a lo largo de la escena. */
const inicios = (tomas: Toma[], dur: number) =>
  tomas.map((tm, i) => (tm.en !== undefined ? tm.en : i === 0 ? 0 : 0.4 + (i * (dur - 0.8)) / tomas.length));

/** Momentos de cada acción del cursor dentro de su toma. */
const tiemposCursor = (acciones: Accion[], ini: number, fin: number) => {
  const hueco = Math.max(1.2, Math.min(2.2, (fin - ini - 0.6) / Math.max(1, acciones.length)));
  return acciones.map((a, i) => (a.en !== undefined ? a.en : ini + 0.5 + i * hueco));
};

/**
 * Tramo de un recorrido grabado dentro de su toma. Si el tramo es más largo que la toma, se
 * acelera (hasta 2,5×); si es más corto, se queda en su último fotograma.
 */
export const tramoVideo = (tm: Toma, ini: number, fin: number) => {
  const desde = tm.desde || 0;
  const hasta = Math.min(tm.hasta ?? tm.duracionVideo ?? desde + (fin - ini), tm.duracionVideo ?? Infinity);
  const largo = Math.max(0.1, hasta - desde);
  const hueco = Math.max(0.1, fin - ini);
  const vel = Math.min(2.5, Math.max(1, largo / hueco));
  return { desde, hasta, vel, suena: Math.min(hueco, largo / vel) };
};

/** Segundo de la escena en que ocurre el segundo `tv` del vídeo grabado. */
const enEscena = (tm: Toma, ini: number, fin: number, tv: number) => {
  const r = tramoVideo(tm, ini, fin);
  return ini + (tv - r.desde) / r.vel;
};

const Pantalla: React.FC<Props & { v: Extract<VisualT, { tipo: "pantalla" }> }> = ({ v, w, h, dur, anim }) => {
  const { fps } = useVideoConfig();
  const t = useT();
  const starts = inicios(v.tomas, dur);
  let k = 0;
  for (let i = 0; i < starts.length; i++) if (t >= starts[i]) k = i;
  const s = w / 1060;

  // Recorrido del cursor por todas las tomas (posiciones en coordenadas de la tarjeta).
  const pasos: { t: number; x: number; y: number; clic: boolean }[] = [];
  v.tomas.forEach((tm, i) => {
    const fin = i + 1 < starts.length ? starts[i + 1] : dur;
    const ts = tiemposCursor(tm.cursor || [], starts[i], fin);
    (tm.cursor || []).forEach((a, j) => {
      const cam = camaraEn(tm, w, h, ts[j], starts[i], fin, anim);
      pasos.push({ t: ts[j], x: cam.tx + a.x * cam.cw * cam.z, y: cam.ty + a.y * cam.ch * cam.z, clic: a.clic !== false });
    });
    // En un recorrido grabado, el cursor va a donde se hizo cada clic, en el mismo momento.
    if (tm.video && tm.eventos && !tm.cursor?.length) {
      const r = tramoVideo(tm, starts[i], fin);
      for (const e of tm.eventos) {
        if (e.x === undefined || e.y === undefined || e.t < r.desde || e.t > r.desde + r.suena * r.vel) continue;
        const te = enEscena(tm, starts[i], fin, e.t);
        const cam = camaraEn(tm, w, h, te, starts[i], fin, anim);
        pasos.push({ t: te, x: cam.tx + e.x * cam.cw * cam.z, y: cam.ty + e.y * cam.ch * cam.z, clic: e.clic !== false });
      }
    }
  });

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {v.tomas.map((tm, i) => {
        if (i < k - 1 || i > k) return null;
        const fin = i + 1 < starts.length ? starts[i + 1] : dur;
        const aparece = i === 0 ? 1 : prog(t, starts[i], 0.5);
        if (aparece <= 0) return null;
        const cam = camaraEn(tm, w, h, t, starts[i], fin, anim);
        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity: aparece, overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: cam.cw,
                height: cam.ch,
                transformOrigin: "0 0",
                transform: `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.z})`,
              }}
            >
              {tm.video ? (
                <TomaVideo tm={tm} ini={starts[i]} fin={fin} w={cam.cw} h={cam.ch} fps={fps} t={t} />
              ) : tm.imagen ? (
                <Img src={src(tm.imagen)} style={{ width: cam.cw, height: cam.ch, display: "block" }} />
              ) : null}
              {(tm.tapar || []).map((z, j) => (
                // Zona anonimizada: velo Silver Gray opaco sobre el dato, con el borde suave.
                <div
                  key={j}
                  style={{
                    position: "absolute",
                    left: z.x * cam.cw,
                    top: z.y * cam.ch,
                    width: z.w * cam.cw,
                    height: z.h * cam.ch,
                    borderRadius: 6,
                    background: "rgba(230,230,233,0.96)",
                    backdropFilter: "blur(14px)",
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
      {v.contador && <Contador c={v.contador} s={s} dur={dur} />}
      {v.teclas && <Teclas teclas={v.teclas} s={s} w={w} h={h} />}
      {v.pildora && <Pildora texto={v.pildora} s={s} w={w} h={h} />}
      {pasos.length > 0 && <Cursor pasos={pasos} w={w} h={h} s={s} />}
    </div>
  );
};

/** El vídeo grabado, a la velocidad que encaja en su toma, y su último fotograma después. */
const TomaVideo: React.FC<{ tm: Toma; ini: number; fin: number; w: number; h: number; fps: number; t: number }> = ({ tm, ini, fin, w, h, fps, t }) => {
  const r = tramoVideo(tm, ini, fin);
  const termina = ini + r.suena;
  return (
    <>
      {t < ini + 0.05 && tm.primero && <Img src={src(tm.primero)} style={{ position: "absolute", inset: 0, width: w, height: h }} />}
      {(t >= termina - 0.05 || !tm.video) && tm.ultimo && <Img src={src(tm.ultimo)} style={{ position: "absolute", inset: 0, width: w, height: h }} />}
      <Sequence from={Math.round(ini * fps)} durationInFrames={Math.max(1, Math.round(r.suena * fps))} layout="none">
        <OffthreadVideo src={src(tm.video!)} muted playbackRate={r.vel} startFrom={Math.round(r.desde * fps)} style={{ position: "absolute", inset: 0, width: w, height: h }} />
      </Sequence>
    </>
  );
};

/** Clics grabados de una toma con su segundo dentro de la escena (solo los del tramo que se ve). */
const clicsEnEscena = (tm: Toma, ini: number, fin: number) => {
  if (!tm.video || !tm.eventos) return [];
  const r = tramoVideo(tm, ini, fin);
  return tm.eventos
    .filter((e) => e.x !== undefined && e.y !== undefined && e.t >= r.desde && e.t <= r.desde + r.suena * r.vel)
    .map((e) => ({ ...e, x: e.x!, y: e.y!, te: enEscena(tm, ini, fin, e.t) }));
};

/**
 * Foco y zoom de la cámara que sigue los clics (`camara.sigue`), como en el vídeo del Corrector:
 * enseña la pantalla entera, se acerca antes del primer clic, va de un clic al siguiente (si el
 * salto es largo, se aleja un poco por el camino) y, si al final queda tiempo, vuelve a abrirse.
 */
const focoQueSigue = (tm: Toma, t: number, ini: number, fin: number) => {
  const clics = clicsEnEscena(tm, ini, fin);
  if (!clics.length) return null;
  const Z = Math.max(1.15, Math.min(2.2, tm.camara?.zoom ?? 1.55));
  const MOV = 0.95;
  let x = clics[0].x,
    y = clics[0].y,
    hueco = 0;
  for (let j = 1; j < clics.length; j++) {
    const a = clics[j - 1],
      b = clics[j];
    const p = prog(t, b.te - MOV - 0.15, MOV);
    if (p <= 0) break;
    x = a.x + (b.x - a.x) * p;
    y = a.y + (b.y - a.y) * p;
    const lejos = Math.hypot(b.x - a.x, b.y - a.y);
    if (lejos > 0.35 && p < 1) hueco = Math.max(hueco, Math.sin(Math.PI * p) * Math.min(0.3, lejos * 0.4));
  }
  const ultimo = clics[clics.length - 1].te;
  const entra = prog(t, Math.max(ini + 0.3, clics[0].te - 1.4), 1.1);
  const sale = fin - ultimo > 3 ? prog(t, ultimo + 1.6, 1.1) : 0;
  const z = 1 + (Z - 1) * entra * (1 - sale) * (1 - hueco);
  return { x, y, z };
};

/** Encuadre de una toma en el instante `t`: la imagen ocupa el ancho de la tarjeta y la cámara se acerca a su foco. */
const camaraEn = (tm: Toma, w: number, h: number, t: number, ini: number, fin: number, anim?: Anim) => {
  const ancho = tm.ancho || 1600;
  const alto = tm.alto || 1000;
  const cw = w;
  const ch = (alto / ancho) * w;
  const baseTy = ch < h ? (h - ch) / 2 : 0;
  const encuadre = (fx0: number, fy0: number, z: number) => {
    let tx = w / 2 - fx0 * cw * z;
    let ty = h / 2 - fy0 * ch * z;
    tx = Math.min(0, Math.max(w - cw * z, tx));
    ty = ch * z > h ? Math.min(0, Math.max(h - ch * z, ty)) : (h - ch * z) / 2;
    return { z, tx, ty, cw, ch };
  };
  if (tm.camara?.sigue && anim?.camara !== false) {
    const f = focoQueSigue(tm, t, ini, fin);
    if (f) return encuadre(f.x, f.y, f.z);
  }
  if (tm.camara && tm.camara.x !== undefined && tm.camara.y !== undefined && anim?.camara !== false) {
    const zoom = Math.max(1, Math.min(2.2, tm.camara.zoom ?? 1.6));
    const p = prog(t, ini + (tm.camara.en ?? 0.6), 1.3);
    // Además del acercamiento, un desplazamiento lento mientras dura la toma.
    const deriva = interpolate(t, [ini, fin], [0, 0.03], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const fin_ = encuadre(tm.camara.x, tm.camara.y, zoom * (1 + deriva));
    return { z: 1 + (fin_.z - 1) * p, tx: fin_.tx * p, ty: baseTy + (fin_.ty - baseTy) * p, cw, ch };
  }
  // Sin foco: acercamiento casi imperceptible (100 → 104 %) durante toda la toma.
  const d = interpolate(t, [ini, fin], [1, 1.04], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { z: d, tx: (w - cw * d) / 2, ty: ch * d > h ? 0 : (h - ch * d) / 2, cw, ch };
};

/**
 * Cursor de A2R: flecha negra con borde blanco que se desliza en curva y, al hacer clic,
 * deja una onda Core Blue. Siempre el mismo en todos los vídeos.
 */
const Cursor: React.FC<{ pasos: { t: number; x: number; y: number; clic: boolean }[]; w: number; h: number; s: number }> = ({ pasos, w, h, s }) => {
  const t = useT();
  const MOV = 0.9;
  let x = w * 0.86,
    y = h * 0.92;
  let px = x,
    py = y;
  let visible = prog(t, Math.max(0, pasos[0].t - MOV - 0.4), 0.3);
  let presion = 0;
  let onda: { x: number; y: number; p: number } | null = null;
  for (let i = 0; i < pasos.length; i++) {
    const a = pasos[i];
    const llegada = a.t;
    const salida = llegada - MOV;
    if (t >= salida) {
      const p = suave(Math.min(1, Math.max(0, (t - salida) / MOV)));
      // Curva: el punto de control se separa de la recta para que el trazo no sea rígido.
      const cx = (px + a.x) / 2 + (a.y - py) * 0.18;
      const cy = (py + a.y) / 2 - (a.x - px) * 0.18;
      x = (1 - p) * (1 - p) * px + 2 * (1 - p) * p * cx + p * p * a.x;
      y = (1 - p) * (1 - p) * py + 2 * (1 - p) * p * cy + p * p * a.y;
      if (a.clic && t >= llegada) {
        const q = (t - llegada) / 0.6;
        if (q < 1) onda = { x: a.x, y: a.y, p: q };
        presion = t - llegada < 0.18 ? 1 : 0;
      }
    }
    if (t >= llegada) {
      px = a.x;
      py = a.y;
    }
  }
  const size = 34 * Math.max(0.8, s);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: visible }}>
      {onda && (
        <div
          style={{
            position: "absolute",
            left: onda.x,
            top: onda.y,
            width: 90 * s,
            height: 90 * s,
            marginLeft: -45 * s,
            marginTop: -45 * s,
            borderRadius: 999,
            border: `${3 * s}px solid ${C.coreBlue}`,
            background: "rgba(39,100,244,0.12)",
            transform: `scale(${0.2 + suave(onda.p) * 0.8})`,
            opacity: 1 - onda.p,
          }}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        style={{ position: "absolute", left: x - size * 0.18, top: y - size * 0.1, transform: `scale(${presion ? 0.86 : 1})`, filter: "drop-shadow(0 4px 8px rgba(17,18,24,0.25))" }}
      >
        <path d="M4.5 2.5 L4.5 19 L9 14.8 L12.2 21.5 L15.1 20.2 L11.9 13.6 L18 13.4 Z" fill={C.black} stroke={C.white} strokeWidth={1.5} strokeLinejoin="round" />
      </svg>
    </div>
  );
};

/** Chips con ✓ encima de la pantalla: entran con un pequeño rebote, uno detrás de otro. */
export const Chips: React.FC<{ chips: string[]; s: number; en?: number }> = ({ chips, s, en = 0.9 }) => {
  const t = useT();
  return (
    <div style={{ display: "flex", gap: 10 * s }}>
      {chips.map((c, i) => {
        const r = rebote(t, en + i * 0.35);
        return (
          <div
            key={i}
            style={{
              transform: `scale(${Math.max(0, r)})`,
              opacity: Math.min(1, Math.max(0, r)),
              background: C.coreBlue,
              color: C.white,
              border: `${2 * s}px solid rgba(255,255,255,0.85)`,
              borderRadius: 999,
              padding: `${7 * s}px ${16 * s}px`,
              fontFamily: bodyFont,
              fontWeight: 600,
              fontSize: 17 * s,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              boxShadow: "0 8px 18px rgba(17,18,24,0.18)",
            }}
          >
            {c} ✓
          </div>
        );
      })}
    </div>
  );
};

/** Contador que avanza a ritmo constante mientras dura la escena («Generando audios · 3 de 24»). */
const Contador: React.FC<{ c: { etiqueta: string; hasta: number; desde?: number }; s: number; dur: number }> = ({ c, s, dur }) => {
  const t = useT();
  const p = interpolate(t, [0.8, Math.max(1.5, dur - 0.8)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const n = Math.round((c.desde || 0) + p * (c.hasta - (c.desde || 0)));
  return (
    <Entra en={0.5} y={10} style={{ position: "absolute", left: 28 * s, top: 28 * s }}>
      <div style={{ background: C.white, border: `${2 * s}px solid ${C.coreBlue}`, borderRadius: 14 * s, padding: `${14 * s}px ${22 * s}px`, minWidth: 260 * s, boxShadow: "0 18px 40px rgba(17,18,24,0.16)" }}>
        <div style={{ ...estiloAntetitulo(12 * s), letterSpacing: "0.1em" }}>{c.etiqueta}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 * s, marginTop: 4 * s }}>
          <span style={{ fontFamily: titleFont, fontSize: 56 * s, color: C.black, lineHeight: 1 }}>{n}</span>
          <span style={{ fontFamily: bodyFont, fontSize: 18 * s, color: C.silver700 }}>de {c.hasta}</span>
        </div>
        <div style={{ height: 5 * s, background: C.silver300, borderRadius: 9, marginTop: 10 * s }}>
          <div style={{ height: "100%", width: `${p * 100}%`, background: C.coreBlue, borderRadius: 9 }} />
        </div>
      </div>
    </Entra>
  );
};

const Teclas: React.FC<{ teclas: string[]; s: number; w: number; h: number }> = ({ teclas, s, w, h }) => {
  const t = useT();
  return (
    <div style={{ position: "absolute", left: 0, width: w, top: h - 130 * s, display: "flex", justifyContent: "center", gap: 14 * s }}>
      {teclas.map((k, i) => {
        const r = rebote(t, 0.8 + i * 0.25);
        return (
          <div
            key={i}
            style={{
              transform: `scale(${Math.max(0, r)})`,
              opacity: Math.min(1, Math.max(0, r)),
              minWidth: 74 * s,
              padding: `${14 * s}px ${20 * s}px`,
              background: C.white,
              borderRadius: 14 * s,
              border: `${2 * s}px solid ${C.silver300}`,
              borderBottomWidth: 6 * s,
              fontFamily: bodyFont,
              fontWeight: 600,
              fontSize: 30 * s,
              color: C.black,
              textAlign: "center",
              boxShadow: "0 12px 28px rgba(17,18,24,0.16)",
            }}
          >
            {k}
          </div>
        );
      })}
    </div>
  );
};

/** Píldora negra con un dato («24 filas → 24 páginas»). */
const Pildora: React.FC<{ texto: string; s: number; w: number; h: number }> = ({ texto, s, w, h }) => {
  const r = rebote(useT(), 1.2);
  return (
    <div style={{ position: "absolute", left: 0, width: w, top: h - 76 * s, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          transform: `scale(${Math.max(0, r)})`,
          opacity: Math.min(1, Math.max(0, r)),
          background: C.black,
          color: C.white,
          borderRadius: 999,
          padding: `${10 * s}px ${24 * s}px`,
          fontFamily: bodyFont,
          fontWeight: 600,
          fontSize: 18 * s,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        }}
      >
        {texto}
      </div>
    </div>
  );
};

/* ───────────── Ilustraciones (cuando no hay capturas) ───────────── */

/** Documento → resultados, como en «Dos botones nuevos en la barra». */
const Documento: React.FC<Props & { v: Extract<VisualT, { tipo: "documento" }> }> = ({ v, w, h }) => {
  const t = useT();
  // El documento y sus resultados han de caber también en alto (escenas explicativas a lienzo completo).
  const s = Math.min(w / 1060, h / 794);
  const vertical = h > w * 0.95;
  const doc = { x: vertical ? w * 0.08 : w * 0.04, y: vertical ? h * 0.06 : h * 0.26, w: vertical ? w * 0.4 : 300 * s, h: vertical ? h * 0.38 : 380 * s };
  const resX = vertical ? w * 0.08 : w * 0.5;
  const resY0 = vertical ? h * 0.52 : h * 0.15;
  const n = v.resultados.length;
  const resW = vertical ? w * 0.84 : w * 0.46;
  const resH = vertical ? (h * 0.44) / n - 16 * s : Math.min(260 * s, (h * 0.72) / n - 20 * s);
  const trazo = prog(t, 1.1, 0.9);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Entra en={0.4} y={16} blur={10} style={{ position: "absolute", left: doc.x, top: doc.y - 42 * s }}>
        <div style={{ ...estiloAntetitulo(17 * s) }}>{v.etiqueta || "Tu documento"}</div>
      </Entra>
      <Entra en={0.5} y={20} blur={12} style={{ position: "absolute", left: doc.x, top: doc.y, width: doc.w, height: doc.h }}>
        <div style={{ width: "100%", height: "100%", background: C.white, border: `1.5px solid ${C.silver300}`, borderRadius: 14 * s, boxShadow: "0 18px 40px rgba(17,18,24,0.08)", padding: 30 * s, boxSizing: "border-box", position: "relative" }}>
          <div style={{ width: "50%", height: 9 * s, background: C.coreBlue, borderRadius: 9, marginBottom: 18 * s }} />
          {[0.92, 0.75, 0.92, 0.6, 0.92, 0.8, 0.88, 0.5].map((l, i) => (
            <div key={i} style={{ width: `${l * 100}%`, height: 8 * s, background: C.silver300, borderRadius: 9, marginBottom: 14 * s }} />
          ))}
          {v.formatos && <div style={{ position: "absolute", left: 30 * s, bottom: 24 * s, fontFamily: bodyFont, fontSize: 15 * s, letterSpacing: "0.08em", color: C.silver700 }}>{v.formatos}</div>}
        </div>
      </Entra>
      {!vertical && (
        <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
          {v.resultados.map((_, i) => {
            const y2 = resY0 + i * (resH + 24 * s) + resH / 2;
            const x1 = doc.x + doc.w + 16 * s;
            const y1 = doc.y + doc.h / 2;
            const d = `M ${x1} ${y1} C ${x1 + 90 * s} ${y1}, ${resX - 110 * s} ${y2}, ${resX - 14 * s} ${y2}`;
            return <path key={i} d={d} fill="none" stroke={C.coreBlue} strokeWidth={3.5 * s} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - trazo} />;
          })}
        </svg>
      )}
      {v.resultados.map((r, i) => (
        <Entra key={i} en={1.5 + i * 0.45} y={18} blur={12} style={{ position: "absolute", left: resX, top: resY0 + i * (resH + 24 * s), width: resW, height: resH }}>
          <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: C.white, border: `1.5px solid ${C.silver300}`, borderRadius: 14 * s, boxShadow: "0 18px 40px rgba(17,18,24,0.10)", padding: `${22 * s}px ${28 * s}px`, overflow: "hidden" }}>
            {r.antetitulo && <div style={{ ...estiloAntetitulo(15 * s) }}>{r.antetitulo}</div>}
            <div style={{ fontFamily: bodyFont, fontWeight: 500, fontSize: 34 * s, lineHeight: 1.15, color: C.black, marginTop: 6 * s }}>{r.titulo}</div>
            {(r.etiquetas || []).map((e, j) => (
              <div key={j} style={{ display: "flex", alignItems: "center", gap: 12 * s, marginTop: 12 * s }}>
                <span style={{ background: j % 2 ? C.red : C.green, color: C.white, borderRadius: 6 * s, padding: `${4 * s}px ${12 * s}px`, fontFamily: bodyFont, fontWeight: 600, fontSize: 15 * s, textTransform: "uppercase", minWidth: 70 * s, textAlign: "center" }}>
                  {e}
                </span>
                {r.onda !== false && <Onda color={j % 2 ? C.red : C.green} s={s} desde={1.8 + i * 0.45 + j * 0.2} />}
              </div>
            ))}
          </div>
        </Entra>
      ))}
    </div>
  );
};

const Onda: React.FC<{ color: string; s: number; desde: number }> = ({ color, s, desde }) => {
  const t = useT();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3 * s, height: 30 * s }}>
      {Array.from({ length: 34 }, (_, i) => {
        const base = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        const vivo = 0.65 + 0.35 * Math.sin(t * 6 + i);
        const p = prog(t, desde + i * 0.015, 0.3);
        return <div key={i} style={{ width: 3.5 * s, height: Math.max(3, base * vivo * 28 * s * p), background: color, borderRadius: 4 }} />;
      })}
    </div>
  );
};

const Tarjetas: React.FC<Props & { v: Extract<VisualT, { tipo: "tarjetas" }> }> = ({ v, w, h }) => {
  const s = w / 1060;
  const n = v.items.length;
  const cols = n <= 2 ? n : n === 3 ? (w > h ? 3 : 1) : 2;
  const rows = Math.ceil(n / cols);
  const gap = 24 * s;
  const pad = 44 * s;
  const cw = (w - pad * 2 - gap * (cols - 1)) / cols;
  const ch = Math.min((h - pad * 2 - gap * (rows - 1)) / rows, 320 * s);
  const top = (h - (ch * rows + gap * (rows - 1))) / 2;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {v.items.map((it, i) => (
        <Entra
          key={i}
          en={0.5 + i * 0.3}
          y={20}
          blur={12}
          style={{ position: "absolute", left: pad + (i % cols) * (cw + gap), top: top + Math.floor(i / cols) * (ch + gap), width: cw, height: ch }}
        >
          <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: C.white, border: `1.5px solid ${C.silver300}`, borderRadius: 16 * s, padding: 28 * s, boxShadow: "0 18px 40px rgba(17,18,24,0.08)" }}>
            <div style={{ width: 64 * s, height: 64 * s, borderRadius: 14 * s, background: C.blueTint, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icono nombre={it.icono} size={36 * s} color={C.coreBlue} />
            </div>
            <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 30 * s, color: C.black, marginTop: 18 * s, lineHeight: 1.15 }}>{it.titulo}</div>
            {it.texto && <div style={{ fontFamily: bodyFont, fontSize: 21 * s, color: C.silver700, marginTop: 8 * s, lineHeight: 1.35 }}>{it.texto}</div>}
          </div>
        </Entra>
      ))}
    </div>
  );
};

const Lista: React.FC<Props & { v: Extract<VisualT, { tipo: "lista" }> }> = ({ v, w, h }) => {
  const t = useT();
  const s = w / 1060;
  const fila = Math.min(96 * s, (h - 160 * s) / Math.max(1, v.items.length));
  return (
    <div style={{ position: "absolute", inset: 0, padding: `${56 * s}px ${64 * s}px`, boxSizing: "border-box" }}>
      {v.titulo && (
        <Entra en={0.3} y={10}>
          <div style={{ ...estiloAntetitulo(18 * s), marginBottom: 26 * s }}>{v.titulo}</div>
        </Entra>
      )}
      {v.items.map((it, i) => {
        const at = 0.6 + i * 0.45;
        const r = rebote(t, at + 0.2);
        return (
          <Entra key={i} en={at} y={14} blur={10}>
            <div style={{ display: "flex", alignItems: "center", gap: 20 * s, height: fila, borderBottom: `1.5px solid ${C.silver300}` }}>
              <div style={{ width: 40 * s, height: 40 * s, borderRadius: 99, background: C.coreBlue, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${Math.max(0, r)})` }}>
                <Icono nombre="Check" size={24 * s} color={C.white} />
              </div>
              <div style={{ fontFamily: bodyFont, fontWeight: 500, fontSize: 30 * s, color: C.black }}>{it}</div>
            </div>
          </Entra>
        );
      })}
    </div>
  );
};

const Cifra: React.FC<Props & { v: Extract<VisualT, { tipo: "cifra" }> }> = ({ v, w, h, dur }) => {
  const t = useT();
  const s = w / 1060;
  const p = prog(t, 0.6, Math.min(2.2, Math.max(1, dur - 1.5)));
  const n = (v.valor * p).toLocaleString("es-ES", { minimumFractionDigits: v.decimales || 0, maximumFractionDigits: v.decimales || 0 });
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      {v.etiqueta && (
        <Entra en={0.3} y={10}>
          <div style={{ ...estiloAntetitulo(20 * s) }}>{v.etiqueta}</div>
        </Entra>
      )}
      <Entra en={0.4} y={16} blur={14}>
        <div style={{ fontFamily: titleFont, fontSize: 230 * s, lineHeight: 1, color: C.black, marginTop: 10 * s }}>
          {v.prefijo}
          <span style={{ color: C.coreBlue }}>{n}</span>
          {v.sufijo}
        </div>
      </Entra>
      {v.detalle && (
        <Entra en={1.2} y={10} blur={10}>
          <div style={{ fontFamily: bodyFont, fontSize: 30 * s, color: C.silver700, marginTop: 18 * s }}>{v.detalle}</div>
        </Entra>
      )}
    </div>
  );
};

const Comparativa: React.FC<Props & { v: Extract<VisualT, { tipo: "comparativa" }> }> = ({ v, w }) => {
  const t = useT();
  const s = w / 1060;
  const max = Math.max(v.antes.valor, v.ahora.valor) || 1;
  const fila = (nombre: string, d: { valor: number; texto: string }, at: number, color: string) => {
    const p = prog(t, at, 1.1);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 24 * s, marginTop: 26 * s }}>
        <div style={{ width: 110 * s, fontFamily: bodyFont, fontSize: 24 * s, color: C.silver700 }}>{nombre}</div>
        <div style={{ flex: 1, height: 12 * s, background: C.silver200, borderRadius: 99, position: "relative" }}>
          <div style={{ height: "100%", width: `${(d.valor / max) * 100 * p}%`, background: color, borderRadius: 99 }} />
        </div>
        <div style={{ width: 150 * s, textAlign: "right", fontFamily: bodyFont, fontWeight: 600, fontSize: 28 * s, color: C.black, opacity: p }}>{d.texto}</div>
      </div>
    );
  };
  return (
    <div style={{ position: "absolute", inset: 0, padding: `${80 * s}px ${72 * s}px`, display: "flex", flexDirection: "column", justifyContent: "center" }}>
      {v.etiqueta && (
        <Entra en={0.3} y={10}>
          <div style={{ ...estiloAntetitulo(18 * s) }}>{v.etiqueta}</div>
        </Entra>
      )}
      {fila("Antes", v.antes, 0.6, C.silver500)}
      {fila("Ahora", v.ahora, 1.0, C.coreBlue)}
      {v.conclusion && <TextoEnfoque texto={v.conclusion} en={1.8} style={{ fontFamily: titleFont, fontSize: 64 * s, color: C.black, marginTop: 56 * s, lineHeight: 1.05 }} />}
    </div>
  );
};

const IconosV: React.FC<Props & { v: Extract<VisualT, { tipo: "iconos" }> }> = ({ v, w, h }) => {
  const t = useT();
  const s = w / 1060;
  const n = v.items.length;
  const cols = Math.min(n, w > h ? 5 : 3);
  const tile = Math.min(150 * s, (w - 120 * s) / cols - 30 * s);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", gap: `${40 * s}px ${30 * s}px`, padding: 50 * s }}>
      {v.items.map((it, i) => {
        const at = 0.5 + i * 0.25;
        const r = rebote(t, at);
        const ck = rebote(t, at + 1.2);
        return (
          <div key={i} style={{ width: tile + 30 * s, textAlign: "center", transform: `scale(${Math.max(0, r)})`, opacity: Math.min(1, Math.max(0, r)) }}>
            <div style={{ width: tile, height: tile, margin: "0 auto", borderRadius: 30 * s, background: C.blueTint, border: `1.5px solid #D4E0FD`, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <Icono nombre={it.icono} size={tile * 0.46} color={C.coreBlue} />
              {v.check && (
                <div style={{ position: "absolute", right: -10 * s, top: -10 * s, width: 40 * s, height: 40 * s, borderRadius: 99, background: C.white, border: `2px solid ${C.coreBlue}`, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${Math.max(0, ck)})` }}>
                  <Icono nombre="Check" size={22 * s} color={C.coreBlue} />
                </div>
              )}
            </div>
            <div style={{ fontFamily: bodyFont, fontSize: 21 * s, color: C.silver800, marginTop: 14 * s }}>{it.texto}</div>
          </div>
        );
      })}
    </div>
  );
};

const ImagenV: React.FC<Props & { v: Extract<VisualT, { tipo: "imagen" }> }> = ({ v }) => (
  <Entra en={0.2} dur={0.5} style={{ position: "absolute", inset: 0 }}>
    <Img src={src(v.src)} style={{ width: "100%", height: "100%", objectFit: "contain", background: C.white }} />
  </Entra>
);

/**
 * Páginas de un documento en fila, como en el vídeo del Corrector: entran una tras otra, se
 * van marcando líneas y, si hay `destacada`, sale la ficha de una corrección.
 */
const Paginas: React.FC<Props & { v: Extract<VisualT, { tipo: "paginas" }> }> = ({ v, w, h, dur }) => {
  const t = useT();
  const n = v.imagenes?.length || v.n || 6;
  const gap = Math.max(10, w * 0.012);
  const pw = Math.min((w - gap * (n + 1)) / n, (h * 0.62) / 1.32);
  const ph = pw * 1.32;
  const x0 = (w - (pw * n + gap * (n - 1))) / 2;
  const y0 = v.destacada ? h * 0.12 : (h - ph) / 2;
  const s = pw / 150;
  const marcas = v.marcas || 0;
  const pMarcas = interpolate(t, [1.2, Math.max(2, dur - 1)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lineas = 11;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: n }, (_, i) => {
        const p = prog(t, 0.2 + i * 0.12, 0.6);
        const img = v.imagenes?.[i];
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x0 + i * (pw + gap),
              top: y0,
              width: pw,
              height: ph,
              background: C.white,
              borderRadius: 4 * s,
              boxShadow: "0 10px 26px rgba(17,18,24,0.14)",
              border: v.etiqueta && i === n - 1 ? `2px dashed ${C.coreBlue}` : `1px solid ${C.silver300}`,
              opacity: p,
              transform: `translateY(${(1 - p) * 16}px)`,
              overflow: "hidden",
              padding: 12 * s,
              boxSizing: "border-box",
            }}
          >
            {img ? (
              <Img src={src(img)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
            ) : (
              <>
                <div style={{ width: "55%", height: 5 * s, background: C.coreBlue, opacity: 0.8, borderRadius: 3, marginBottom: 8 * s }} />
                {i % 3 === 0 && <div style={{ height: 30 * s, marginBottom: 8 * s, display: "flex", alignItems: "flex-end", gap: 4 * s }}>{[0.5, 0.8, 0.4, 1, 0.65].map((b, j) => <div key={j} style={{ flex: 1, height: `${b * 100}%`, background: j % 2 ? "#3FA58C" : "#9AD0BF" }} />)}</div>}
                {Array.from({ length: lineas - (i % 3 === 0 ? 4 : 0) }, (_, j) => {
                  const idx = i * lineas + j;
                  const marcada = marcas > 0 && (idx * 7) % 13 < (marcas / (n * lineas)) * 13 * 3 && (idx * 7) % 13 < 13 * pMarcas;
                  const color = (idx * 5) % 3 === 0 ? "rgba(245,197,66,0.75)" : "rgba(229,72,77,0.55)";
                  return <div key={j} style={{ width: `${70 + ((idx * 17) % 30)}%`, height: 4 * s, borderRadius: 2, marginBottom: 5 * s, background: marcada ? color : C.silver300 }} />;
                })}
              </>
            )}
          </div>
        );
      })}
      {v.etiqueta && (
        <Entra en={0.9} y={6} style={{ position: "absolute", left: x0 + (n - 1) * (pw + gap) + pw / 2, top: y0 - 14 * s, transform: "translateX(-50%)" }}>
          <div style={{ background: C.coreBlue, color: C.white, borderRadius: 99, padding: `${3 * s}px ${10 * s}px`, fontFamily: bodyFont, fontWeight: 600, fontSize: 11 * s, letterSpacing: "0.1em", textTransform: "uppercase", transform: "translateX(-50%)" }}>
            {v.etiqueta}
          </div>
        </Entra>
      )}
      {v.destacada && (() => {
        const i = Math.min(n - 1, Math.max(0, v.destacada.pagina - 1));
        const cx = x0 + i * (pw + gap) + pw / 2;
        const fy = y0 + ph + 0.12 * h;
        const p = prog(t, 1.6, 0.6);
        return (
          <>
            <div style={{ position: "absolute", left: cx, top: y0 + ph * 0.55, width: 2, height: (fy - (y0 + ph * 0.55)) * p, background: C.red }} />
            <div style={{ position: "absolute", left: cx - 1.6 * pw, top: fy, width: 3.2 * pw, opacity: p, transform: `translateY(${(1 - p) * 10}px)`, background: C.white, border: `1.5px solid ${C.red}`, borderRadius: 10 * s, padding: `${10 * s}px ${14 * s}px`, boxShadow: "0 14px 30px rgba(17,18,24,0.14)", boxSizing: "border-box" }}>
              <div style={{ fontFamily: titleFont, fontSize: 17 * s, color: C.black }}>
                {v.destacada.antes && <span style={{ color: C.silver600, textDecoration: "line-through", marginRight: 10 * s }}>{v.destacada.antes}</span>}
                {v.destacada.antes && <span style={{ color: C.silver600, marginRight: 10 * s }}>→</span>}
                {v.destacada.despues}
              </div>
              {v.destacada.nota && <div style={{ fontFamily: bodyFont, fontSize: 11 * s, color: C.silver700, marginTop: 4 * s }}>{v.destacada.nota}</div>}
            </div>
          </>
        );
      })()}
    </div>
  );
};

/* ───────────── Conversación ───────────── */

/**
 * Ventana de chat: cada pregunta entra desde la derecha; el asistente enseña los tres puntos
 * de «escribiendo», responde palabra a palabra y debajo sale la fuente de la respuesta.
 */
const Chat: React.FC<Props & { v: Extract<VisualT, { tipo: "chat" }> }> = ({ v, w, h, dur }) => {
  const t = useT();
  const cw = Math.min(w * 0.9, h * 1.45, 900);
  const s = cw / 760;
  const n = v.mensajes.length;
  const hueco = Math.max(1.3, Math.min(2.8, (dur - 1.6) / Math.max(1, n)));
  const momentos = v.mensajes.map((_, i) => 0.7 + i * hueco);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Entra en={0.15} y={18} style={{ width: cw, height: h * 0.96 }}>
        <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: C.white, borderRadius: 22 * s, border: `1.5px solid ${C.silver300}`, boxShadow: "0 26px 60px rgba(17,18,24,0.12)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 * s, padding: `${16 * s}px ${24 * s}px`, borderBottom: `1.5px solid ${C.silver300}` }}>
            <div style={{ width: 42 * s, height: 42 * s, borderRadius: 99, background: C.coreBlue, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icono nombre={v.icono || "ChatCircleDots"} size={24 * s} color={C.white} />
            </div>
            <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 21 * s, color: C.black }}>{v.titulo || "Asistente"}</div>
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 * s, fontFamily: bodyFont, fontSize: 15 * s, color: C.green }}>
              <span style={{ width: 9 * s, height: 9 * s, borderRadius: 99, background: C.green }} />
              En línea
            </div>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 14 * s, padding: `${18 * s}px ${24 * s}px`, overflow: "hidden" }}>
            {v.mensajes.map((msg, i) => {
              const at = momentos[i];
              if (t < at) return null;
              const bot = msg.de === "bot";
              const escribe = bot ? 0.75 : 0;
              const crece = prog(t, at, 0.45);
              const palabras = msg.texto.split(" ");
              const visibles = bot ? Math.floor(palabras.length * prog(t, at + escribe, Math.min(1.3, hueco * 0.55), (x) => x)) : palabras.length;
              const fuente = msg.fuente ? rebote(t, at + escribe + Math.min(1.3, hueco * 0.55) + 0.15, 0.5) : 0;
              return (
                <div key={i} style={{ maxHeight: crece * 420 * s, opacity: crece, display: "flex", flexDirection: "column", alignItems: bot ? "flex-start" : "flex-end", transform: `translateX(${(1 - crece) * (bot ? -24 : 24) * s}px)` }}>
                  <div
                    style={{
                      maxWidth: "78%",
                      background: bot ? C.silver200 : C.coreBlue,
                      color: bot ? C.black : C.white,
                      borderRadius: 18 * s,
                      borderBottomLeftRadius: bot ? 4 * s : 18 * s,
                      borderBottomRightRadius: bot ? 18 * s : 4 * s,
                      padding: `${12 * s}px ${18 * s}px`,
                      fontFamily: bodyFont,
                      fontSize: 21 * s,
                      lineHeight: 1.4,
                    }}
                  >
                    {bot && t < at + escribe ? (
                      <div style={{ display: "flex", gap: 6 * s, padding: `${6 * s}px 0` }}>
                        {[0, 1, 2].map((d) => (
                          <span key={d} style={{ width: 9 * s, height: 9 * s, borderRadius: 99, background: C.silver600, opacity: 0.4 + 0.6 * Math.abs(Math.sin((t - at) * 6 - d * 0.7)) }} />
                        ))}
                      </div>
                    ) : (
                      <>
                        {palabras.slice(0, Math.max(1, visibles)).join(" ")}
                        <span style={{ opacity: 0 }}>{" " + palabras.slice(Math.max(1, visibles)).join(" ")}</span>
                      </>
                    )}
                  </div>
                  {msg.fuente && fuente > 0 && (
                    <div style={{ marginTop: 8 * s, display: "flex", alignItems: "center", gap: 8 * s, background: C.blueTint, border: `1.5px solid #C9D7FB`, color: C.coreBlue, borderRadius: 99, padding: `${5 * s}px ${14 * s}px`, fontFamily: bodyFont, fontWeight: 600, fontSize: 15 * s, transform: `scale(${Math.max(0, fuente)})`, transformOrigin: "left center" }}>
                      <Icono nombre="FileText" size={18 * s} color={C.coreBlue} />
                      {msg.fuente}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ margin: `0 ${24 * s}px ${20 * s}px`, borderRadius: 99, border: `1.5px solid ${C.silver300}`, padding: `${12 * s}px ${20 * s}px`, fontFamily: bodyFont, fontSize: 17 * s, color: C.silver600, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            Escribe tu pregunta…
            <Icono nombre="PaperPlaneRight" size={22 * s} color={C.coreBlue} />
          </div>
        </div>
      </Entra>
    </div>
  );
};

/* ───────────── Esquema ───────────── */

/** Una pieza en el centro y las demás alrededor: cada línea se dibuja, la pieza entra con un rebote y un punto viaja por la línea. */
const Esquema: React.FC<Props & { v: Extract<VisualT, { tipo: "esquema" }> }> = ({ v, w, h, dur }) => {
  const t = useT();
  const s = Math.min(w / 1300, h / 640);
  const cx = w / 2,
    cy = h / 2;
  const n = v.items.length;
  const rx = Math.min(w * 0.36, 520 * s * 1.25),
    ry = h * 0.34;
  const hueco = Math.max(0.5, Math.min(1.1, (dur - 2) / Math.max(1, n)));
  const angulo = (i: number) => (Math.PI / 180) * (180 + (i * 360) / n + (n % 2 ? 0 : 360 / n / 2));
  const centro = rebote(t, 0.3, 0.6);
  const cardW = 300 * s;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
        {v.items.map((_, i) => {
          const a = angulo(i);
          const x = cx + rx * Math.cos(a),
            y = cy + ry * Math.sin(a);
          const at = 0.9 + i * hueco;
          const p = prog(t, at, 0.6);
          const largo = Math.hypot(x - cx, y - cy);
          const q = ((t - at - 0.6) * 0.45) % 1;
          return (
            <g key={i}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke={C.coreBlue} strokeWidth={2.5 * s} strokeDasharray={largo} strokeDashoffset={largo * (1 - p)} opacity={0.55} />
              {p >= 1 && <circle cx={cx + (x - cx) * q} cy={cy + (y - cy) * q} r={5 * s} fill={C.coreBlue} opacity={0.9 * Math.sin(Math.PI * q)} />}
            </g>
          );
        })}
      </svg>
      {v.items.map((it, i) => {
        const a = angulo(i);
        const x = cx + rx * Math.cos(a),
          y = cy + ry * Math.sin(a);
        const r = rebote(t, 0.9 + i * hueco + 0.35, 0.55);
        return (
          <div key={i} style={{ position: "absolute", left: x - cardW / 2, top: y, width: cardW, transform: `translateY(-50%) scale(${Math.max(0, r)})`, opacity: Math.min(1, Math.max(0, r)) }}>
            <div style={{ background: C.white, border: `1.5px solid ${C.silver300}`, borderRadius: 16 * s, padding: `${18 * s}px ${20 * s}px`, boxShadow: "0 16px 36px rgba(17,18,24,0.10)", display: "flex", gap: 14 * s, alignItems: "flex-start" }}>
              <div style={{ flex: "none", width: 52 * s, height: 52 * s, borderRadius: 12 * s, background: C.blueTint, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icono nombre={it.icono} size={30 * s} color={C.coreBlue} />
              </div>
              <div>
                <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 24 * s, color: C.black, lineHeight: 1.15 }}>{it.titulo}</div>
                {it.texto && <div style={{ fontFamily: bodyFont, fontSize: 17 * s, color: C.silver700, marginTop: 5 * s, lineHeight: 1.35 }}>{it.texto}</div>}
              </div>
            </div>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: cx, top: cy, transform: `translate(-50%, -50%) scale(${Math.max(0, centro)})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 * s }}>
        <div style={{ position: "relative", width: 128 * s, height: 128 * s }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 99, border: `2px solid ${C.coreBlue}`, opacity: 0.5 * (1 - ((t * 0.6) % 1)), transform: `scale(${1 + ((t * 0.6) % 1) * 0.5})` }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: 99, background: C.coreBlue, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 18px 40px rgba(39,100,244,0.35)" }}>
            <Icono nombre={v.centro.icono || "ChatCircleDots"} size={64 * s} color={C.white} />
          </div>
        </div>
        <div style={{ fontFamily: bodyFont, fontWeight: 600, fontSize: 24 * s, color: C.black, background: "rgba(251,252,253,0.9)", borderRadius: 8, padding: `0 ${8 * s}px`, whiteSpace: "nowrap" }}>{v.centro.titulo}</div>
      </div>
    </div>
  );
};

/* ───────────── Preguntas que se multiplican ───────────── */

/** Mensajes que se multiplican sobre un plano inclinado, con un contador arriba (como las páginas del Corrector). */
const Burbujas: React.FC<Props & { v: Extract<VisualT, { tipo: "burbujas" }> }> = ({ v, w, h, dur }) => {
  const t = useT();
  // Menos columnas cuando el hueco es estrecho (la tarjeta del panel), para que el texto se lea.
  const cols = w > 1300 ? 4 : w > 900 ? 3 : 2,
    filas = cols === 2 ? 7 : 6;
  const gx = w * 0.022;
  const bw = (w * (cols === 2 ? 0.9 : 0.8) - gx * (cols - 1)) / cols;
  const bh = bw * 0.2;
  const gy = bh * 0.32;
  const s = bw / 330;
  const total = cols * filas;
  const fin = Math.max(1.6, Math.min(3.2, dur - 1.2));
  const giro = interpolate(t, [0, dur], [0, 4], { extrapolateRight: "clamp" });
  const cuenta = Math.round((v.total || total) * prog(t, 0.5, fin, (x) => 1 - Math.pow(1 - x, 2)));
  const gridW = cols * bw + (cols - 1) * gx,
    gridH = filas * bh + (filas - 1) * gy;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: w * 0.46, top: h * 0.58, width: gridW, height: gridH, transform: `translate(-50%, -50%) perspective(${w * 1.4}px) rotateX(${34 - giro}deg) rotateZ(${-9 + giro}deg)` }}>
        {Array.from({ length: total }, (_, i) => {
          const orden = (i * 7) % total;
          const p = prog(t, 0.35 + (orden / total) * fin, 0.45);
          const c = i % cols,
            f = Math.floor(i / cols);
          return (
            <div key={i} style={{ position: "absolute", left: c * (bw + gx), top: f * (bh + gy), width: bw, height: bh, opacity: p, transform: `translateY(${(1 - p) * -30 * s}px)` }}>
              <div style={{ width: "100%", height: "100%", boxSizing: "border-box", background: C.white, border: `1.5px solid ${C.silver300}`, borderRadius: 16 * s, borderBottomRightRadius: 4 * s, padding: `${10 * s}px ${18 * s}px`, display: "flex", alignItems: "center", gap: 12 * s, boxShadow: "0 10px 22px rgba(17,18,24,0.08)" }}>
                <div style={{ flex: "none", width: 30 * s, height: 30 * s, borderRadius: 99, background: (i * 3) % 5 === 0 ? C.coreBlue : C.blueTint }} />
                <div style={{ fontFamily: bodyFont, fontSize: 21 * s, color: C.silver800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v.items[i % v.items.length]}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Entra en={0.4} y={8} style={{ position: "absolute", right: 0, top: h * 0.04, textAlign: "right" }}>
        <div style={{ fontFamily: titleFont, fontSize: Math.min(120, h * 0.17), lineHeight: 1, color: C.black }}>{cuenta.toLocaleString("es-ES")}</div>
        {v.etiqueta && <div style={{ fontFamily: bodyFont, fontSize: Math.min(28, h * 0.04), color: C.silver700, marginTop: 6 }}>{v.etiqueta}</div>}
      </Entra>
    </div>
  );
};

export { Icono };
export const useFps = () => useVideoConfig().fps;
