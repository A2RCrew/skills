// Plantilla · Presentación interna de organización (equipo, dirección, seguimiento).
// Estructura fija: portada → índice → contexto → estado en cifras → evolución → lo que hemos hecho → decisiones que
// necesitamos → hoja de ruta → próximos pasos con responsable → cierre.
// Ritmo del tipo: más fondo claro, transiciones suaves, sonido discreto y los elementos aparecen en cascada (menos clics).
// LOS DATOS SON DE EJEMPLO: sustitúyelos todos por los reales antes de presentar.
const DECK = {
  id: 'diseno-q4',
  title: 'Diseño · Cierre de Q4',
  type: 'interna',
  product: 'Diseño',
  url: '',
  lang: 'es',
  sound: 'soft',             // 'full' (con sonido) | 'soft' (discreto) | 'off' (sin sonido ni botón)
  images: {},
  videos: {},
};

function slides() {
  L.cover({
    kicker: 'Equipo de Diseño · Diciembre 2026',
    title: 'Cierre de *Q4*',
    line: 'Qué hemos entregado, dónde estamos y qué necesitamos para el primer trimestre.',
    tags: ['Design System', 'Workspaces', 'Marca'],
  });

  L.agenda({ items: ['Contexto', 'Estado del trimestre', 'Decisiones que necesitamos', 'Hoja de ruta de Q1', 'Próximos pasos'] });

  L.statement({
    chapter: 'Contexto', kicker: 'Contexto',
    title: 'Cuatro plataformas, *una sola identidad*',
    line: 'El Design System es la pieza que une a2r.com, Voice, Docs Viewer y Nimrod Docs.',
  });

  L.metrics({
    chapter: 'Estado del trimestre', kicker: 'Estado del trimestre', title: 'Q4 en *cifras*',
    items: [
      { value: 54, label: 'Reglas del DS', d: 'Documentadas en la skill.' },
      { value: 38, label: 'Componentes', d: 'Aprobados en Storybook.' },
      { value: 92, suffix: ' %', label: 'Contraste AAA', d: 'De las pantallas revisadas.' },
    ],
  });

  L.chart({
    kicker: 'Evolución', title: 'Componentes aprobados, *mes a mes*',
    items: [{ label: 'Jul', value: 8 }, { label: 'Ago', value: 14 }, { label: 'Sep', value: 21 }, { label: 'Oct', value: 27 }, { label: 'Nov', value: 33 }, { label: 'Dic', value: 38, hi: true }],
  });

  L.points({
    kicker: 'Lo que hemos hecho', title: 'Entregado este *trimestre*',
    items: [
      { icon: 'Stack', t: 'Design System', d: 'Tokens, componentes y gobernanza por badges.' },
      { icon: 'Users', t: 'Gestión de usuarios', d: 'Roles, permisos e invitaciones en Workspaces.' },
      { icon: 'FolderOpen', t: 'Archivos', d: 'Etiquetas, búsqueda y permisos por archivo.' },
      { icon: 'Sparkle', t: 'Kit de marca', d: 'Una página única para todo el equipo de desarrollo.' },
    ],
  });

  L.list({
    chapter: 'Decisiones', kicker: 'Decisiones que necesitamos', title: 'Tres decisiones *para seguir*',
    items: [
      { t: 'Prioridad de Notificaciones frente a Papelera', d: 'Las dos compiten por el mismo sprint.', done: false },
      { t: 'Quién mantiene la skill del Design System', d: 'Propuesta: diseño escribe, desarrollo revisa.', done: false },
      { t: 'Fecha de congelación de tokens para Q1', d: 'Propuesta: 15 de enero.', done: false },
    ],
  });

  L.timeline({
    chapter: 'Hoja de ruta', kicker: 'Hoja de ruta', title: 'Primer trimestre de *2027*',
    now: 0,
    items: [
      { when: 'Enero', t: 'Notificaciones', d: 'Zona de avisos en el menú de usuario.', icon: 'Megaphone' },
      { when: 'Febrero', t: 'Papelera', d: 'Recuperar y vaciar, con permisos.', icon: 'Files' },
      { when: 'Marzo', t: 'Integraciones', d: 'Conexiones con Drive y Notion.', icon: 'Plug' },
    ],
  });

  L.list({
    chapter: 'Próximos pasos', kicker: 'Próximos pasos', title: 'Quién hace *qué*',
    items: [
      { t: 'Cerrar las specs de Notificaciones', d: 'Diseño · 20 de diciembre' },
      { t: 'Revisar la skill del DS', d: 'Desarrollo · 10 de enero' },
      { t: 'Congelar tokens de Q1', d: 'Diseño y desarrollo · 15 de enero' },
    ],
  });

  L.closing({
    kicker: 'Equipo de Diseño · A2R',
    title: 'Gracias. *¿Preguntas?*',
    line: 'Las decisiones que tomemos hoy marcan el arranque de Q1.',
  });
}
