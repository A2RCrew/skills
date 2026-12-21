// Tiempos del vídeo a partir de la duración de cada locución. Lo usan el motor y el estudio.

/** La escena sale en 0,4 s mientras entra la siguiente (Kit: transición entre escenas). */
export const SOLAPE = 0.4;

/** Segundo de la escena en que entra la voz. */
export const vozEn = (e) => (e.tipo === "intro" ? 1.4 : e.tipo === "cierre" ? 2.1 : e.tipo === "gancho" ? 0.3 : 0.5);

/** Si aún no hay audio, se estima por palabras (unas 2,7 por segundo; 2,3 en informativo). */
export const duracionVoz = (e, tipo) => {
  if (typeof e.duracionVoz === "number") return e.duracionVoz;
  const n = String(e.voz || "").split(/\s+/).filter(Boolean).length;
  return n / (tipo === "informativo" ? 2.3 : 2.7);
};

export const duracionEscena = (e, tipo) => {
  const dv = duracionVoz(e, tipo);
  const v = vozEn(e);
  // La escena sigue 0,8 s tras la última palabra.
  if (e.tipo === "intro") return Math.max(6.8, v + dv + 0.8);
  if (e.tipo === "cierre") return Math.max(v + 3.6 + 0.4, v + dv + 1.6);
  if (e.tipo === "gancho") return Math.max((e.cortes || []).length * 1.1, v + dv + 0.5);
  if (e.tipo === "producto") return Math.max(3.8, v + dv + 0.8);
  return Math.max(3.2, v + dv + 0.8);
};

/** Inicio y duración de cada escena, y duración total (segundos). */
export const linea = (video) => {
  let t = 0;
  const escenas = video.escenas.map((e, i) => {
    const dur = duracionEscena(e, video.tipo);
    const inicio = i === 0 ? 0 : t - SOLAPE;
    t = inicio + dur;
    return { id: e.id, inicio, dur, voz: inicio + vozEn(e) };
  });
  return { escenas, total: t };
};

/** Frases de subtítulo con tiempos absolutos (para la píldora y el .srt). */
export const subtitulos = (video) => {
  const { escenas } = linea(video);
  const MAX = 42;
  const out = [];
  video.escenas.forEach((e, i) => {
    const ws = e.palabras || [];
    // Primero, frases completas; luego, las largas se parten en trozos parecidos (mejor tras una coma).
    const frases = [];
    let actual = [];
    ws.forEach((w) => {
      actual.push(w);
      if (/[.!?…]$/.test(w.w)) frases.push(actual), (actual = []);
    });
    if (actual.length) frases.push(actual);
    const largo = (p) => p.map((x) => x.w).join(" ").length;
    const partir = (p) => {
      if (largo(p) <= MAX || p.length < 4) return [p];
      let mejor = 1,
        nota = Infinity;
      for (let k = 2; k <= p.length - 2; k++) {
        const dif = Math.abs(largo(p.slice(0, k)) - largo(p.slice(k)));
        const coma = /[,;:]$/.test(p[k - 1].w) ? -12 : 0;
        if (dif + coma < nota) (nota = dif + coma), (mejor = k);
      }
      return [...partir(p.slice(0, mejor)), ...partir(p.slice(mejor))];
    };
    for (const f of frases.flatMap(partir)) {
      out.push({ texto: f.map((x) => x.w).join(" "), s: escenas[i].voz + f[0].s, e: escenas[i].voz + f[f.length - 1].e });
    }
  });
  return out;
};
