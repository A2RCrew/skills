---
name: a2r-presentaciones
description: Crea presentaciones de A2R con el modelo de marca fijo (el del deck del Corrector de estilo) — lienzo animado 1920×1080, temas azul / oscuro / claro, fondo de fluido en las pantallas azules, transiciones Box Frame y Expanding Shapes, pasos por clic, paginación «01 / 12» con barra de progreso, sonido y vista de presentador — y adapta el contenido y las animaciones al tipo de presentación que se elige al empezar - comercial, interna de organización o tutorial explicativo. Entrega un único index.html (y un Artifact para compartir). Úsala SIEMPRE que alguien pida "una presentación", "un deck", "unas diapositivas", "slides", "una presentación comercial / para un cliente", "una presentación interna / para el equipo / para dirección", "un tutorial en diapositivas", "/a2r-presentaciones", o quiera pasar un documento, unas notas o un guion a presentación con la marca A2R. No la uses para .pptx o Google Slides salvo que lo pidan expresamente (para eso, la skill pptx).
---

# A2R · Presentaciones

Todas las presentaciones de A2R usan **el mismo modelo**: el mismo motor, la misma estructura de páginas, la misma
paginación y las mismas transiciones. Lo que cambia es el **contenido** y cómo se **adaptan las animaciones** a él y al
tipo de presentación. El motor no se toca por presentación: solo se escribe `deck.js`.

Referencia visual: el deck del Corrector de estilo (artifact `https://claude.ai/artifact/Dnv3ki69hm7JsnWJYzhn3g`), del
que sale el motor.

## Paso 0 · Entrevista (obligatoria, con AskUserQuestion)

Antes de escribir nada, asegúrate de saber lo siguiente. Pregunta **solo lo que el encargo no diga ya** (si lo dice todo,
resume lo que has entendido y sigue):

1. **Tipo de presentación** (decide estructura, ritmo y coreografía):
   - `Comercial`: clientes y socios. Vende una idea.
   - `Interna de organización`: equipo, dirección o seguimiento. Informa y pide decisiones.
   - `Tutorial explicativo`: enseña a usar algo, paso a paso.
2. **Tema y objetivo**: qué tiene que pensar o hacer el público al terminar.
3. **Público** y **duración** aproximada. La duración marca el número de diapositivas: unos 1,5 min por diapositiva de
   contenido.
4. **Material de partida**: documento, notas, URL del producto, capturas, vídeos o datos. Pide rutas o enlaces.
5. **Cierre**: la llamada a la acción y el contacto (comercial), o el contacto de soporte (tutorial). Si no lo dan, va
   entre [corchetes].
6. **Sonido**: con sonido (por defecto en comercial), discreto (por defecto en interna y tutorial) o sin sonido. Va en
   `DECK.sound`: `'full'`, `'soft'` u `'off'`. Con `'off'` no suena nada, no se embeben los sonidos y no sale el botón.

Si el usuario trae un documento, léelo entero antes de proponer. **No inventes cifras, clientes ni citas.** Lo que
falte va entre [corchetes] y se avisa en la entrega.

## Paso 1 · Guion de páginas (confírmalo antes de montar)

Parte de la estructura del tipo (tabla de abajo) y adáptala al contenido: quita las páginas que no tengan material y
repite las de contenido que hagan falta. Las páginas *en cursiva* solo van si hay material real: **nunca rellenes una
cifra, un gráfico, una fecha, un responsable o una cita para completar la estructura.** Enseña al usuario una lista con número, layout, título y qué contiene cada
página. Ajusta hasta que diga que sí.

| Tipo | Estructura fija (en este orden) |
|---|---|
| Comercial | `cover` → `statement` (el reto del cliente) → `chapter` I (la solución) → `points` (qué hace) → *`screen` (el producto)* → *`metrics` (impacto)* → `compare` (antes y después) → *`quote` (cliente)* → `chapter` II (cómo empezamos) → `steps` (proceso) → `timeline` (plan) → `closing` con CTA |
| Interna | `cover` → `agenda` → *`statement` (contexto)* → *`metrics` (estado)* → *`chart` (evolución)* → `points` (lo hecho) → `list` (decisiones, `done: false`) → *`timeline` (hoja de ruta)* → *`list` (próximos pasos con responsable y fecha)* → `closing` |
| Tutorial | `cover` → `list` (lo que vas a aprender) → `steps` (de un vistazo) → por cada fase: `chapter` 01, 02… + `screen` (y `code` si aplica) → `list` (comprobación) → `points` (consejos) → `closing` con recursos o contacto |

**Comercial sin material todavía** (cliente nuevo, sin capturas, cifras ni casos): `steps` «así funciona» en lugar de
`screen`, `points` «para quién» o «qué cambia» en lugar de `metrics`, y sin `quote`. En `compare`, la columna de hoy es
una hipótesis: dilo en las notas.

Plantillas completas y comentadas: `assets/templates/<comercial|interna|tutorial>/deck.js`. Copia la del tipo y
**borra su contenido**: los textos, cifras y citas son de ejemplo (del Corrector) y no se adaptan, se sustituyen.

## Paso 2 · Escribir deck.js

```
<proyecto>/
├── deck.js        ← lo único que se escribe
├── img/           ← capturas (png/jpg), si hay
└── video/         ← clips mp4 cortos, si hay
```

`deck.js` empieza por `const DECK = { … };` (id, title, type, product, url, lang, sound, images, videos) y define
`function slides() { … }`, que llama a los layouts en orden: `L.cover({...})`, `L.points({...})`. El catálogo, con
los campos y el comportamiento de cada layout, está en **[references/layouts.md](references/layouts.md)**.

Reglas de contenido (voz A2R; en una **comercial**, aplica además la skill `a2r-brand-voice` entera. En interna y
tutorial bastan estas):
- Tú y nosotros. Frases cortas. **Sin punto final en títulos**, salvo que tengan dos frases. Sin emojis. Mayúsculas
  solo en overlines y botones (el motor ya las pone).
- `*palabras*` en el título = énfasis en Core Blue con Box Frame. **Uno por título**, de una o dos palabras: la idea clave.
- `|` en un título fuerza un salto de línea. Si no lo pones, el título se parte solo.
- Comercial: el reto del cliente primero, en su idioma; evidencia real (cifra, caso, lógica); CTA directa al final.
  Interna: datos y decisiones, sin adornos. Tutorial: un verbo por paso, en imperativo.
- Cada página lleva `notes` (lo que se dice). Salen en la vista de presentador (tecla P).

## Paso 3 · Montar y revisar

`<SKILL>` es la carpeta de esta skill: el `Base directory` que Claude Code indica al invocarla. Cambia según cómo se
haya instalado (plugin del marketplace o `~/.claude/skills`), así que no uses una ruta fija.

```bash
node <SKILL>/scripts/build.mjs <proyecto>
node <SKILL>/scripts/shot.mjs <proyecto>/index.html
```

`build.mjs` genera `index.html` en un solo fichero: motor, fuentes, sonidos, iconos e imágenes embebidos. Los vídeos se
quedan como ficheros al lado si pasan de 4 MB en total.

`shot.mjs` vacía `shots/` y captura cada página ya construida (`NN-id.png`; con `--steps`, una por paso: `NN-id-K.png`).
Después lista el texto que se sale del escenario y los errores de consola, y deja `shots/hoja.png` con todas las páginas.
Necesita Google Chrome y, la primera vez, `npm install --prefix <SKILL>/scripts` (el script
lo dice si falta). La hoja necesita ffmpeg; sin él, mira las capturas una a una.

**Mira la hoja y, ante cualquier duda, la captura de la página.**

Corrige en `deck.js`, nunca en el motor: textos que no caben, títulos de más de dos líneas, tarjetas desiguales,
demasiados elementos en una página o una marca a mano en el sitio equivocado. Si una página pide algo que ningún layout resuelve, usa `L.custom` (ver
[references/motor.md](references/motor.md)) y díselo al usuario.

## Paso 4 · Entregar

1. Si el usuario va a compartirla o presentarla desde el navegador, publica `index.html` como **Artifact**, con los vídeos
   enlazados en `files` si los hay (si ya tiene un artifact de esa presentación, actualízalo por su URL). Si no, dale la
   ruta de `index.html`: se abre con doble clic en cualquier navegador y funciona sin conexión.
2. Di cómo se presenta:
   - → o clic: avanzar; ←: retroceder.
   - F: pantalla completa; M: sonido; P: notas del presentador.
   - `#5` en la URL abre la página 5.
3. Lista lo que queda entre [corchetes] y los datos que hay que confirmar.

## Lo que no se cambia nunca (el modelo)

- Escenario 1920×1080 escalado a la pantalla. Márgenes de 120 px. Cabecera con kicker (overline con nodo) y título en
  Faculty Glyphic. Texto en Plus Jakarta Sans y datos en JetBrains Mono.
- Paginación abajo:
  - logo, `· PRODUCTO` y capítulo a la izquierda;
  - `01 / 12` y la barra de progreso (avanza también por pasos) a la derecha;
  - en portada y cierre, solo el contador.
- Transiciones de marca que se turnan solas para no repetirse: Box Frame, Expanding Shapes en columnas o en franjas,
  columna de elipses, retícula, columnas alternas, empuje, zoom y paso de página. Al retroceder, siempre fundido.
- Fondos que se alternan solos: azul con el fluido de a2r.com, oscuro y claro con retícula. Nunca dos texturas a la vez,
  y sin halos ni degradados detrás del texto.
- Texto que entra con máscara horizontal. Énfasis que se selecciona con el Box Frame. Marcas a mano (círculo, onda,
  subrayado) solo en capítulos y frases clave.

Cómo se adapta cada cosa al tipo y al contenido: **[references/adaptacion.md](references/adaptacion.md)**.
