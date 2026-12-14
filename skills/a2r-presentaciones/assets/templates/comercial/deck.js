// Plantilla · Presentación comercial (para clientes y socios).
// Estructura fija: portada → el problema → capítulo I (la solución) → qué hace → el producto → impacto en cifras →
// antes y después → la voz del cliente → capítulo II (cómo empezamos) → proceso → plan → cierre con llamada a la acción.
// Cambia los textos y los datos; mantén el orden y los layouts. Lo que va entre [corchetes] hay que sustituirlo.
// LOS TEXTOS, CIFRAS Y CITAS SON DEL CORRECTOR, DE EJEMPLO: bórralos y escribe los tuyos. Lo que no tengas, fuera o
// entre [corchetes]; nunca inventes cifras, clientes ni citas.
const DECK = {
  id: 'corrector-comercial',
  title: 'Corrector de estilo · A2R',
  type: 'comercial',           // comercial | interna | tutorial
  product: 'Corrector',        // aparece en la paginación, junto al logo
  url: 'a2r.style-review.a2r.studio',
  lang: 'es',
  sound: 'full',             // 'full' (con sonido) | 'soft' (discreto) | 'off' (sin sonido ni botón)
  images: { resultado: 'img/resultado.png', ajustes: 'img/ajustes.png' },
  videos: {},
};

function slides() {
  L.cover({
    kicker: 'Corrector de estilo · Diciembre 2026',
    title: 'Tu guía de estilo,|*aplicada a todo el libro*',
    line: 'Subes el documento y un equipo de agentes lo revisa regla a regla. Te lo devuelve anotado, con el porqué de cada cambio.',
    tags: ['Agentes de IA', 'PDF y Word', 'Tu guía de estilo'],
    notes: 'Bienvenida. Os enseñamos el Corrector de estilo de A2R.',
  });

  L.statement({
    chapter: 'El reto', kicker: 'El reto',
    title: 'Revisar un libro a mano lleva *semanas*. Y siempre se escapa algo.',
    line: 'Cada editorial tiene sus normas. Aplicarlas página a página, en cada título, no escala.',
    mark: ['se escapa algo', 'circle'],   // texto exacto del título que se marca a mano
    notes: 'Empezamos por el problema del cliente, en su idioma.',
  });

  L.chapter({
    n: 'I', kicker: 'Capítulo I · La solución', chapter: 'I · La solución',
    title: 'Un equipo que *lee de varias formas*',
    line: 'Frase a frase con especialistas, el documento entero de una vez y un juez que decide.',
    mark: ['equipo', 'wave'],
  });

  L.points({
    kicker: 'Qué hace', title: 'Tres lecturas, *un solo documento anotado*',
    items: [
      { icon: 'MagnifyingGlass', t: 'Lee frase a frase', d: 'Especialistas en acentos, concordancia, puntuación y léxico, cada uno en lo suyo.' },
      { icon: 'BookOpen', t: 'Lee el documento entero', d: 'Una lectura completa para lo que solo se ve con contexto.' },
      { icon: 'Scales', t: 'Decide y justifica', d: 'Un juez revisa cada propuesta: error, aviso o descarte, con la norma que lo explica.' },
    ],
  });

  L.screen({
    kicker: 'El producto', title: 'Así se ve *en directo*',
    image: 'resultado', scroll: true,
    items: [
      { t: 'Agentes en vivo', d: 'Ves qué página mira cada agente mientras trabaja.' },
      { t: 'Hallazgos filtrados', d: 'Duplicados y ruido fuera, antes de que lleguen a ti.' },
      { t: 'Coste a la vista', d: 'Créditos y tiempo de cada fase, sin sorpresas.' },
    ],
  });

  L.metrics({
    kicker: 'Impacto', title: 'Un capítulo, *en menos de un minuto*',
    items: [
      { value: 17, label: 'Correcciones', d: 'En un capítulo de Geografía de 1.º de ESO.' },
      { value: 48.7, decimals: 1, suffix: ' s', label: 'De principio a fin', d: 'Desde que subes el documento.' },
      { value: 27, label: 'Reglas aplicadas', d: 'Las de tu guía de estilo, una a una.' },
    ],
  });

  L.compare({
    kicker: 'Antes y después', title: 'Lo que *cambia* en tu equipo',
    left: { label: 'Hoy', items: ['Semanas de revisión por título', 'Criterios distintos según quién corrige', 'Errores que llegan a imprenta'] },
    right: { label: 'Con el Corrector', items: ['Un capítulo revisado en un minuto', 'Tu guía aplicada siempre igual', 'Cada cambio, justificado en el margen'] },
  });

  L.quote({
    quote: 'Ahora el corrector humano empieza donde *la máquina ya ha terminado*.',
    author: '[Nombre del cliente]', role: '[Cargo · Editorial]',
  });

  L.chapter({
    n: 'II', kicker: 'Capítulo II · Cómo empezamos', chapter: 'II · Cómo empezamos',
    title: 'Del primer libro *a toda la colección*',
    line: 'Empezamos con un título real y tu guía de estilo. En dos semanas lo tienes en producción.',
  });

  L.steps({
    kicker: 'Cómo empezamos', title: 'Cuatro pasos, *sin fricción*',
    items: [
      { icon: 'UploadSimple', t: 'Nos das tu guía', d: 'La cargamos y la convertimos en reglas.' },
      { icon: 'FileText', t: 'Un título piloto', d: 'Lo corregimos juntos y medimos.' },
      { icon: 'Sliders', t: 'Ajustamos', d: 'Afinamos reglas, idioma y modelo.' },
      { icon: 'Rocket', t: 'A producción', d: 'Tu equipo lo usa en cada libro.' },
    ],
  });

  L.timeline({
    kicker: 'Plan', title: 'Las próximas *seis semanas*',
    items: [
      { when: 'Semana 1', t: 'Guía de estilo', d: 'Carga de normas y primeras pruebas.', icon: 'BookOpen' },
      { when: 'Semanas 2-3', t: 'Piloto', d: 'Un título completo, revisado con tu equipo.', icon: 'Target' },
      { when: 'Semanas 4-6', t: 'Despliegue', d: 'Toda la colección y formación al equipo.', icon: 'Rocket' },
    ],
  });

  L.closing({
    kicker: 'Corrector de estilo · A2R',
    title: 'Empecemos por *tu libro*',
    line: 'Tráenos un capítulo y tu guía de estilo. Te lo devolvemos anotado.',
    cta: 'Agenda una demo', contact: 'hola@a2r.com · a2r.com',
  });
}
