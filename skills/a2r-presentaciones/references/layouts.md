# Catálogo de layouts

Todos aceptan además estos campos:

- `id`: para el enlace `#id`.
- `chapter`: cambia el capítulo de la paginación desde esa página en adelante (hasta el siguiente `chapter`).
- `theme`: `'blue' | 'dark' | 'light'`.
- `trans`: `'frame' | 'shapes' | 'rows' | 'ellipses' | 'grid' | 'cols' | 'push' | 'zoom' | 'page' | 'fade'` (si no se indica, se turnan solas).
- `notes`: notas del presentador.
- `steps`: `'auto'` por defecto; `true` muestra un elemento por clic y `false` los muestra todos en cascada.

Lo que no indiques lo pone el perfil del tipo (ver adaptacion.md).

**Iconos** (Phosphor, peso regular, por su nombre exacto): `ArrowRight`, `ArrowUpRight`, `Check`, `X`, `Warning`, `Info`, `Lightbulb`, `Target`, `Rocket`, `ChartBar`, `ChartLine`, `ChartPie`, `TrendUp`, `Users`, `User`, `UsersThree`, `Buildings`, `Handshake`, `Briefcase`, `CurrencyEur`, `Coins`, `Clock`, `CalendarBlank`, `Flag`, `FlagCheckered`, `MapTrifold`, `Path`, `GitBranch`, `Gear`, `Sliders`, `Lock`, `ShieldCheck`, `Database`, `Cloud`, `Code`, `Terminal`, `FileText`, `Files`, `FolderOpen`, `Download`, `UploadSimple`, `MagnifyingGlass`, `Sparkle`, `Lightning`, `Brain`, `Robot`, `GraduationCap`, `BookOpen`, `Student`, `ChatCircle`, `Megaphone`, `Envelope`, `Globe`, `Translate`, `Microphone`, `SpeakerHigh`, `PlayCircle`, `Video`, `Image`, `Cursor`, `CursorClick`, `Hand`, `ListChecks`, `ListNumbers`, `Kanban`, `Stack`, `PuzzlePiece`, `Plug`, `Link`, `Question`, `SealCheck`, `Star`, `Heart`, `Trophy`, `Medal`, `Eye`, `Funnel`, `Calculator`, `Package`, `Truck`, `Storefront`, `ShoppingCart`, `Scales`, `Leaf`, `Atom`, `Cube`, `Graph`, `TreeStructure`, `ArrowsClockwise`, `Repeat`, `UserPlus`, `PaperPlaneTilt`, `ToggleRight`, `UserSwitch`, `UserGear`, `At`, `PencilSimple`, `Trash`, `Bell`, `House`, `List`, `GearSix`, `ChatText`, `Checks`, `ClipboardText`, `Copy`, `ShareNetwork`, `LockKey`, `Key`, `WarningCircle`.
Si falta uno, cópialo de `@phosphor-icons/core` (`assets/regular/<nombre>.svg`, el atributo `d`) a `assets/engine/icons.js`.

**Marca a mano** (`mark`, en `chapter` y `statement`): `mark: ['texto del título', 'circle' | 'wave' | 'under', 'nota al
margen']`. El texto se escribe tal cual aparece en el título (sin `*`; da igual la puntuación y las mayúsculas). No marques
las mismas palabras que llevan el `*énfasis*`: quedarían señaladas dos veces. Si el texto no está en el título, `shot.mjs`
lo avisa.

| Layout | Para qué | Campos | Cuántos elementos | Animación |
|---|---|---|---|---|
| `L.cover` | Portada | `kicker`, `title`, `line`, `tags[]` | — | El símbolo se construye (Box Frame, trazo y relleno), el logo se revela, el título entra con máscara y las etiquetas aparecen una a una |
| `L.agenda` | Índice | `items[]`, `current` (nº que se resalta), `kicker` ('Índice'), `title` ('Lo que vamos a *ver*') | 3–7 | Filas en cascada con su regla; la actual, con Box Frame |
| `L.chapter` | Separador de capítulo | `n` ('I', '01'), `kicker`, `title`, `line`, `mark` (ver arriba), `chapter` | — | El numeral sube enmascarado, la columna de Expanding Shapes respira y la marca a mano se dibuja sobre el texto indicado |
| `L.statement` | Una idea grande | `kicker`, `title`, `line`, `mark` | — | Título palabra a palabra, énfasis con Box Frame y marca a mano opcional |
| `L.points` | Ideas con icono | `title`, `line`, `items: [{ icon, t, d }]` | 2–6 (rejilla de 2 o 3 columnas; la última fila incompleta se centra) | Tarjetas con Box Frame; la del paso actual se tiñe de azul |
| `L.steps` | Proceso numerado | `title`, `items: [{ icon, t, d }]`, `label` ('Paso') | 2–6 | Nodos unidos por flechas con pulsos que fluyen |
| `L.metrics` | Cifras | `items: [{ value, decimals, prefix, suffix, label, d }]` | 1–4 | Los números cuentan desde 0 |
| `L.chart` | Barras | `items: [{ label, value, hi }]`, `unit`, `prefix`, `max` | 3–12 | Barras que crecen en cascada; la `hi` en Core Blue, con Box Frame |
| `L.compare` | Antes y después | `left: { label, items[] }`, `right: { label, items[] }` | 2–5 por lado | Izquierda con cruces; en el segundo clic, la derecha con checks y Box Frame |
| `L.timeline` | Hoja de ruta | `items: [{ when, t, d, icon }]`, `now` (índice del hito actual) | 2–5 | La regla se ilumina hasta cada hito; el actual late |
| `L.list` | Checklist, decisiones o próximos pasos | `items: [s \| { t, d, done }]` | 2–10 (a dos columnas si son más de 5; con 4 o menos, filas grandes) | Casilla con Box Frame y check que se dibuja; `done: false` deja una casilla abierta (decisiones, pendientes) |
| `L.quote` | Testimonio | `quote` (admite `*énfasis*`), `author`, `role` | — | Comillas y frase con máscara |
| `L.screen` | Pantalla del producto | `image` o `video` (clave de DECK), `url`, `items: [s \| { t, d }]`, `side`, `scroll` | 0–4 puntos | Ventana que se abre; los puntos se iluminan uno por clic; `scroll` recorre una captura alta |
| `L.code` | Código | `code`, `file`, `items: [{ t, d }]`, `cps` | 0–3 notas | El código se escribe solo con resaltado; cada nota, un clic |
| `L.closing` | Cierre | `kicker`, `title`, `line`, `cta`, `contact` | — | El símbolo se construye, el botón de CTA y el logo entran al final |
| `L.custom` | Lo que no cubre ninguno | `kind`, `steps`, `cues`, `draw(ctx, S, now)` | — | A mano, con las primitivas del motor (motor.md) |

## Límites que hay que respetar

- Títulos: dos líneas como máximo; el motor reduce el cuerpo si hace falta. Si aun así no cabe, acorta el texto.
- `d` en tarjetas y pasos: una o dos frases (unos 110 caracteres). En `list`: dos líneas como máximo con 4 elementos o
  menos (unos 120 caracteres) y una sola línea si son más (unos 60).
- `*Énfasis*`: una o dos palabras, la idea clave. El motor no lo parte entre líneas si cabe en una.
- Con 2 o 3 ideas sueltas, mejor `points` (tarjetas grandes) que `list`.
- Si hay más elementos de los que admite el layout, parte la página en dos con el mismo kicker.
- Las capturas para `screen` deben ser de 1920 px de ancho o más. Las altas, con `scroll: true`. En el escenario la
  ventana mide unos 1100 px: si lo importante es un modal o un detalle, recorta la captura a esa zona antes (con un
  margen) para que se lea desde el fondo de la sala.
