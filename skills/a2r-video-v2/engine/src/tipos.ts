// Forma de video.json: el guion que escribe Claude y que pinta el motor.
import type { Formato } from "./brand";

export type Accion = { x: number; y: number; clic?: boolean; en?: number };

export type Toma = {
  imagen?: string; // ruta dentro del proyecto (capturas/…, fuentes/…)
  video?: string;
  ancho?: number; // tamaño real del archivo, lo rellena el estudio
  alto?: number;
  desde?: number; // segundo del vídeo en que empieza
  en?: number; // segundo de la escena en que aparece
  cursor?: Accion[];
  // Cámara: un foco fijo (x, y) o `sigue: true`, que va de un clic grabado al siguiente.
  camara?: { x?: number; y?: number; zoom?: number; en?: number; sigue?: boolean };
  primero?: string; // imagen que se ve antes de que arranque el vídeo (la pone preparar-video)
  tapar?: { x: number; y: number; w: number; h: number }[]; // zonas con datos sensibles (0–1 de la imagen)
  // Recorridos grabados con recorrido.mjs:
  hasta?: number; // segundo del vídeo en que termina el tramo
  duracionVideo?: number; // lo rellena el estudio
  ultimo?: string; // imagen del último fotograma (se queda si el tramo es más corto que la toma)
  eventos?: { t: number; x?: number; y?: number; w?: number; h?: number; clic?: boolean; accion?: string; nota?: string }[]; // clics grabados (segundos del vídeo)
};

export type Visual =
  | {
      tipo: "pantalla";
      tomas: Toma[];
      perspectiva?: boolean;
      chips?: string[];
      contador?: { etiqueta: string; hasta: number; desde?: number };
      teclas?: string[];
      pildora?: string;
    }
  | {
      tipo: "documento";
      etiqueta?: string;
      formatos?: string;
      resultados: { antetitulo?: string; titulo: string; etiquetas?: string[]; onda?: boolean }[];
    }
  | { tipo: "tarjetas"; items: { icono?: string; titulo: string; texto?: string }[] }
  | { tipo: "lista"; titulo?: string; items: string[] }
  | { tipo: "cifra"; valor: number; decimales?: number; prefijo?: string; sufijo?: string; etiqueta?: string; detalle?: string }
  | {
      tipo: "comparativa";
      etiqueta?: string;
      antes: { valor: number; texto: string };
      ahora: { valor: number; texto: string };
      conclusion?: string;
    }
  | { tipo: "iconos"; items: { icono: string; texto: string }[]; check?: boolean }
  | { tipo: "imagen"; src: string; ancho?: number; alto?: number }
  // Conversación animada: la pregunta entra, el asistente «escribe» y responde con su fuente.
  | { tipo: "chat"; titulo?: string; icono?: string; mensajes: { de: "usuario" | "bot"; texto: string; fuente?: string }[] }
  // Esquema: una pieza en el centro y las demás alrededor, unidas por líneas que se dibujan.
  | { tipo: "esquema"; centro: { icono?: string; titulo: string }; items: { icono?: string; titulo: string; texto?: string }[] }
  // Muchas preguntas (o mensajes) que se multiplican en perspectiva, con un contador.
  | { tipo: "burbujas"; items: string[]; total?: number; etiqueta?: string }
  | {
      tipo: "paginas";
      n?: number; // páginas en fila (por defecto 6)
      imagenes?: string[]; // páginas reales (si no, se dibujan)
      marcas?: number; // líneas marcadas que van apareciendo
      etiqueta?: string; // texto sobre una de las páginas («Opcional»)
      destacada?: { pagina: number; antes?: string; despues: string; nota?: string }; // ficha con una corrección
    };

/** Ajustes de animación que se pueden tocar escena a escena desde la vista previa. */
export type Anim = {
  texto?: "enfoque" | "sube" | "ninguna"; // cómo entra el título
  velocidad?: number; // 1 = ritmo del Kit; 0.8 más lento, 1.2 más rápido
  pantalla?: "crece" | "perspectiva" | "fundido"; // cómo entra la pantalla la primera vez
  camara?: boolean; // false = sin acercamientos
};

type Base = {
  id: string;
  voz: string; // locución de la escena (lo que se oye)
  anim?: Anim;
  // Lo rellena el estudio al grabar la voz:
  audio?: string;
  duracionVoz?: number;
  palabras?: { w: string; s: number; e: number }[];
  duracion?: number; // segundos totales de la escena
};

export type Escena =
  | (Base & { tipo: "intro"; antetitulo?: string; titulo: string; subtitulo?: string })
  | (Base & {
      tipo: "paso";
      antetitulo?: string;
      paso?: { n: number; etiqueta: string };
      titulo: string;
      texto?: string;
      visual: Visual;
    })
  | (Base & { tipo: "frase"; texto: string; fondo?: "claro" | "oscuro" | "azul"; detalle?: string })
  | (Base & { tipo: "gancho"; cortes: { texto: string; imagen?: string; ancho?: number; alto?: number }[] })
  | (Base & { tipo: "cierre"; antetitulo?: string; titulo: string; subtitulo?: string })
  // Modo recorrido y combinado (estilo del vídeo del Corrector):
  | (Base & { tipo: "interfaz"; etapa?: number; antetitulo?: string; titulo?: string; texto?: string; visual: Extract<Visual, { tipo: "pantalla" }> })
  | (Base & {
      tipo: "explicacion";
      etapa?: number;
      fondo?: "claro" | "oscuro";
      antetitulo?: string;
      titulo: string;
      texto?: string;
      cifra?: { valor: number; etiqueta?: string; detalle?: string; decimales?: number };
      fases?: { items: string[]; actual: number };
      visual: Visual;
    })
  | (Base & { tipo: "producto"; nombre: string; subtitulo?: string; chips?: string[]; icono?: string });

export type VideoJson = {
  version: 1;
  titulo: string;
  tipo: "comercial" | "informativo";
  formato: Formato;
  voz: "femenina" | "masculina";
  subtitulos?: boolean;
  musica?: boolean;
  etapa?: string;
  pasos?: string[]; // barra de pasos de abajo (modo recorrido y combinado)
  visual?: "graficos" | "recorrido" | "combinado";
  escenas: Escena[];
};
