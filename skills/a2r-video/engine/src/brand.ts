// Identidad de A2R para el vídeo: colores, tipografías y medidas por formato.
import { continueRender, delayRender, staticFile } from "remotion";

export const titleFont = "A2R Faculty Glyphic";
export const bodyFont = "A2R Plus Jakarta Sans";

const FACES: [string, string, string][] = [
  [titleFont, "FacultyGlyphic-Regular.ttf", "400"],
  [bodyFont, "PlusJakartaSans-Regular.ttf", "400"],
  [bodyFont, "PlusJakartaSans-Medium.ttf", "500"],
  [bodyFont, "PlusJakartaSans-SemiBold.ttf", "600"],
  [bodyFont, "PlusJakartaSans-Bold.ttf", "700"],
];

if (typeof window !== "undefined" && typeof FontFace !== "undefined") {
  const handle = delayRender("Fuentes de A2R");
  Promise.all(
    FACES.map(([family, file, weight]) =>
      new FontFace(family, `url(${staticFile(`_marca/fonts/${file}`)}) format("truetype")`, { weight, style: "normal" })
        .load()
        .then((f) => {
          document.fonts.add(f);
        }),
    ),
  )
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error(err);
      continueRender(handle);
    });
}

/** Paleta corporativa (brandbook): 60 Silver Gray · 30 Solid Black · 10 Core Blue. */
export const C = {
  coreBlue: "#2764F4",
  blueDeep: "#1747C9",
  blueInk: "#93B1F9", // Core Blue legible sobre oscuro
  blueTint: "#E9EFFE",
  silver: "#FBFCFD",
  silver200: "#F1F1F1",
  silver300: "#E6E6E9",
  silver500: "#C6C6CA",
  silver600: "#9F9FA4",
  silver700: "#6F6F75",
  silver800: "#35363B",
  black: "#111218",
  dark: "#0A0F1F",
  white: "#FFFFFF",
  green: "#1E8E5A",
  red: "#D7264B",
};

export const FPS = 30;

export type Formato = "16:9" | "9:16" | "1:1" | "4:3";

/** Medidas de cada formato. `lado` = texto a la izquierda y panel a la derecha; `arriba` = texto encima del panel. */
export const FORMATOS: Record<Formato, { w: number; h: number; modo: "lado" | "arriba" }> = {
  "16:9": { w: 1920, h: 1080, modo: "lado" },
  "4:3": { w: 1440, h: 1080, modo: "lado" },
  "1:1": { w: 1080, h: 1080, modo: "arriba" },
  "9:16": { w: 1080, h: 1920, modo: "arriba" },
};

export type Caja = { x: number; y: number; w: number; h: number };

export type Medidas = {
  w: number;
  h: number;
  modo: "lado" | "arriba";
  margen: number;
  logo: { x: number; y: number; h: number };
  texto: Caja; // columna del texto del paso
  panel: Caja; // panel Core Blue (sangra por la derecha y, en vertical, por abajo)
  tarjeta: Caja; // pantalla blanca dentro del panel
  titulo: number; // cuerpo del título del paso
  tituloGrande: number; // portada y cierre
  cuerpo: number;
  antetitulo: number;
  subtitulos: number;
};

export const medidas = (f: Formato): Medidas => {
  const { w, h, modo } = FORMATOS[f];
  if (f === "16:9") {
    const panel = { x: 730, y: 64, w: w - 730 + 60, h: 952 };
    return {
      w, h, modo, margen: 96,
      logo: { x: 96, y: 78, h: 52 },
      texto: { x: 96, y: 160, w: 600, h: 760 },
      panel,
      tarjeta: { x: 796, y: 142, w: 1060, h: 794 },
      titulo: 92, tituloGrande: 116, cuerpo: 30, antetitulo: 22, subtitulos: 30,
    };
  }
  if (f === "4:3") {
    const panel = { x: 560, y: 64, w: w - 560 + 60, h: 952 };
    return {
      w, h, modo, margen: 72,
      logo: { x: 72, y: 70, h: 46 },
      texto: { x: 72, y: 150, w: 450, h: 780 },
      panel,
      tarjeta: { x: 612, y: 150, w: 776, h: 778 },
      titulo: 72, tituloGrande: 96, cuerpo: 26, antetitulo: 19, subtitulos: 28,
    };
  }
  if (f === "1:1") {
    const panel = { x: 64, y: 500, w: w - 64 + 60, h: h - 500 + 60 };
    return {
      w, h, modo, margen: 64,
      logo: { x: 64, y: 56, h: 40 },
      texto: { x: 64, y: 140, w: 952, h: 330 },
      panel,
      tarjeta: { x: 112, y: 548, w: 904, h: 532 },
      titulo: 64, tituloGrande: 88, cuerpo: 25, antetitulo: 18, subtitulos: 26,
    };
  }
  // 9:16
  const panel = { x: 64, y: 880, w: w - 64 + 60, h: h - 880 + 60 };
  return {
    w, h, modo, margen: 72,
    logo: { x: 72, y: 110, h: 48 },
    texto: { x: 72, y: 250, w: 936, h: 580 },
    panel,
    tarjeta: { x: 116, y: 940, w: 900, h: 820 },
    titulo: 96, tituloGrande: 112, cuerpo: 34, antetitulo: 24, subtitulos: 34,
  };
};
