// Plantilla · Tutorial explicativo (cómo se usa algo, paso a paso).
// Estructura fija: portada → lo que vas a aprender → el proceso de un vistazo → capítulo por fase → en cada fase, la
// pantalla con sus puntos (uno por clic) o el código → comprobación final → consejos → cierre con recursos.
// Ritmo del tipo: más pausado, fondo claro para leer las pantallas, un punto por clic y transición Expanding Shapes.
// LOS TEXTOS, CIFRAS Y CITAS SON DEL CORRECTOR, DE EJEMPLO: bórralos y escribe los tuyos. Lo que no tengas, fuera o
// entre [corchetes]; nunca inventes cifras, clientes ni citas.
const DECK = {
  id: 'tutorial-corrector',
  title: 'Cómo corregir un documento · Tutorial',
  type: 'tutorial',
  product: 'Tutorial',
  url: 'a2r.style-review.a2r.studio',
  lang: 'es',
  sound: 'soft',             // 'full' (con sonido) | 'soft' (discreto) | 'off' (sin sonido ni botón)
  images: { ajustes: 'img/ajustes.png', resultado: 'img/resultado.png' },
  videos: {},
};

function slides() {
  L.cover({
    kicker: 'Tutorial · Corrector de estilo',
    title: 'Corrige tu primer documento *en cinco minutos*',
    line: 'Del archivo al Word anotado, paso a paso.',
    tags: ['5 minutos', 'Nivel inicial'],
  });

  L.list({
    chapter: 'Introducción', kicker: 'Lo que vas a aprender', title: 'Al terminar *sabrás*',
    steps: false,
    items: ['Subir un documento en PDF o Word', 'Elegir idioma, modelo y avisos', 'Leer los hallazgos y su porqué', 'Descargar el Word corregido'],
  });

  L.steps({
    kicker: 'De un vistazo', title: 'Cuatro pasos, *de principio a fin*',
    items: [
      { icon: 'UploadSimple', t: 'Sube', d: 'PDF o Word.' },
      { icon: 'Sliders', t: 'Ajusta', d: 'Idioma, modelo y avisos.' },
      { icon: 'Lightning', t: 'Lanza', d: 'Los agentes trabajan.' },
      { icon: 'Download', t: 'Descarga', d: 'El Word anotado.' },
    ],
  });

  L.chapter({ n: '01', kicker: 'Paso 1 · Ajusta el análisis', chapter: 'Paso 1 · Ajustes', title: 'Elige *cómo se lee*', line: 'Tres decisiones antes de lanzar.' });

  L.screen({
    kicker: 'Paso 1', title: 'Configura el *análisis*',
    image: 'ajustes',
    items: [
      { t: 'Avisos', d: 'Decide si lo dudoso llega como aviso.' },
      { t: 'Idioma', d: 'El del texto, para aplicar su normativa.' },
      { t: 'Modelo', d: 'Haiku + Sonnet: rápido y de coste bajo.' },
    ],
  });

  L.chapter({ n: '02', kicker: 'Paso 2 · Revisa el resultado', chapter: 'Paso 2 · Resultado', title: 'Lee los *hallazgos*', line: 'Cada corrección llega con su norma.' });

  L.screen({
    kicker: 'Paso 2', title: 'El resultado, *en directo*',
    image: 'resultado', scroll: true,
    items: [
      { t: 'Agentes en vivo', d: 'Qué página mira cada uno.' },
      { t: 'Hallazgos', d: 'Original, corrección y regla.' },
      { t: 'Descargar DOCX', d: 'Arriba a la derecha.' },
    ],
  });

  L.code({
    kicker: 'Para desarrolladores', title: 'El *JSON* de las correcciones',
    file: 'correcciones.json',
    code: '{\n  "pagina": 1,\n  "regla": "acentuacion",\n  "original": "pagina",\n  "propuesta": "página",\n  "tipo": "error"\n}',
    items: [{ t: 'Una entrada por hallazgo', d: 'Con página, regla y tipo.' }, { t: 'Listo para integrar', d: 'En tu CMS o tu flujo editorial.' }],
  });

  L.list({
    chapter: 'Comprobación', kicker: 'Comprobación', title: '¿Lo tienes *todo*?',
    items: ['El documento está subido', 'El idioma es el del texto', 'Has revisado los avisos', 'Has descargado el Word'],
  });

  L.points({
    kicker: 'Consejos', title: 'Para sacarle *más partido*',
    items: [
      { icon: 'BookOpen', t: 'Carga tu guía', d: 'Tus normas pesan más que las generales.' },
      { icon: 'Target', t: 'Empieza corto', d: 'Un capítulo antes que el libro entero.' },
      { icon: 'Eye', t: 'Revisa los avisos', d: 'La última palabra es siempre tuya.' },
    ],
  });

  L.closing({
    kicker: 'Tutorial · Corrector de estilo',
    title: 'Ya lo *tienes*',
    line: 'Si te atascas, escríbenos y lo vemos juntos.',
    contact: 'soporte@a2r.com',
  });
}
