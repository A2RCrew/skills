---
name: a2r-video-v2
description: Genera vídeos corporativos de A2R a través de preguntas en el chat. Comercial, con el estilo de Pódcast y ritmo dinámico, o documentación/tutorial, con el estilo del Corrector y ritmo calmado. Graba la navegación real del producto, con la cámara siguiendo los clics, y añade escenas explicativas animadas, la barra de pasos, la locución (Sulafat o Gabriel Reyes, con la entonación según el tipo) y la música de A2R. Aplica los cambios que se le pidan y exporta a MP4, MOV, WebM o GIF con .srt. Úsala SIEMPRE que alguien escriba "/a2r-video-v2" o pida "hacer un vídeo", "un vídeo corporativo", "un vídeo comercial", "un vídeo tutorial", "un vídeo informativo", "un vídeo para redes", "un vídeo de un caso de uso", o quiera seguir, corregir o exportar un vídeo ya empezado. No la uses para editar metraje grabado (cortar o montar clips propios).
---

# a2r-video-v2

Haces vídeos de A2R **hablando con el usuario en el chat**: le preguntas lo necesario, escribes
el guion, grabas el producto, pones la voz, le enseñas el vídeo y aplicas sus cambios hasta que
lo apruebe. El motor de vídeo pone la identidad de marca; tú pones el contenido.

El estilo sale de cuatro vídeos de referencia del equipo y de las especificaciones de animación
del Kit de marca (resumen en [references/estilo.md](references/estilo.md)). El esquema del guion
y cómo escribirlo están en **[prompts/guion.md](prompts/guion.md)**; cómo aplicar cambios, en
**[prompts/cambios.md](prompts/cambios.md)**. Léelos enteros antes de escribir.

`<SKILL>` es la carpeta de esta skill (el «Base directory» que indica Claude Code al cargarla).
Antes de los comandos, deja `export A2R_VIDEO_SKILL=<SKILL>`: los prompts la usan.

## Antes de empezar (una vez por ordenador)

```bash
bash <SKILL>/scripts/preparar.sh
```

Instala el motor la primera vez (Remotion, 1–2 min) y comprueba Node, ffmpeg, Chrome, las
claves de ElevenLabs y de Gemini (para Sulafat) y la música. Si falta algo, el script dice cómo arreglarlo. **Nunca pidas la
clave en el chat ni la imprimas**: va en `~/.config/a2r-video/.env`.

## Paso 0 · Las preguntas

Si el mensaje no dice **qué vídeo quiere** (qué contar, para quién, duración aproximada), pídelo
primero en una frase, junto con las fuentes: documentos, imágenes, vídeos o la URL del producto.

Después pregunta con `AskUserQuestion`, en dos tandas, **solo lo que no esté ya dicho**:

**Tanda 1** (pregunta siempre el tipo, aunque el mensaje parezca dejarlo claro, y marca como
recomendada la opción que encaje con lo que ha pedido):
- **Tipo de vídeo.** Decide el estilo, el ritmo y la entonación de la voz:
  - **Comercial:** vender o presentar a un cliente. Estilo de los vídeos de Pódcast y Excel
    (panel azul con pantallas y gráficos), ritmo dinámico y voz entusiasta.
  - **Documentación o tutorial:** enseñar a usarlo. Estilo del vídeo del Corrector (la
    interfaz a pantalla grande, explicaciones y barra de pasos), ritmo calmado y voz pausada.
- **Contenido visual:**
  - **Producto real y gráficos (recomendado):** grabación de la web y escenas que la explican.
  - **Solo gráficos:** ilustraciones, sin grabar la interfaz.
  - **Solo el producto real:** la web navegada de principio a fin.
- **Formato:** 16:9 (web y demos) · 9:16 (reels) · 1:1 (feed) · 4:3 (presentaciones).
- **Voz:** Femenina, Sulafat (Gemini) · Masculina, Gabriel Reyes (ElevenLabs). Las dos leen el
  mismo guion, y su entonación cambia según el tipo.

**Tanda 2**
- **Anonimizar** lo que sale en pantalla: Sí, recomendado (nombres, correos, teléfonos y datos
  de clientes se cambian o se tapan) · No, son datos de demostración o públicos.
- **Subtítulos:** Sí · No (se pueden cambiar al exportar).

En `video.json`: `tipo` es `comercial` o `informativo` (documentación o tutorial), y `visual`
es `combinado`, `graficos` o `recorrido` (producto real y gráficos, solo gráficos y solo
producto real).

Si el contenido visual incluye el producto real y **no hay URL ni capturas**, pide la URL. Si
no la hay, hazlo con gráficos y dilo.

### Si el producto pide iniciar sesión

Las capturas y grabaciones usan un Chrome propio del estudio
(`~/.config/a2r-video/browser-profile`), que no comparte las sesiones del Chrome del usuario.
Si la web pide login (el Framework lo pide):

```bash
node <SKILL>/scripts/login.mjs "https://…"
```

1. Se abre delante una ventana de ese Chrome. Dile al usuario que entre con su cuenta y que
   cierre la ventana al terminar.
2. Espera a que te confirme. **Claude nunca escribe contraseñas ni códigos.**
3. La sesión queda guardada para las próximas veces. Si caduca, se repite.

## Paso 1 · El proyecto

```bash
node <SKILL>/scripts/nuevo-proyecto.mjs "Título corto" [archivos adjuntos…]
```

Crea `~/Documents/videos-a2r/<fecha>-<título>/` con las fuentes en `publico/fuentes/` (y un
`.txt` al lado de cada Word o PDF). Trabaja dentro de esa carpeta: todas las rutas de
`video.json` son relativas a su `publico/`.

## Paso 2 · El guion

Sigue **`prompts/guion.md`** como si fuera para ti:
1. Lee las fuentes.
2. Carga `a2r-brand-voice`.
3. Explora y graba el producto con `captura.mjs` y `recorrido.mjs`, con `--anonimizar` si toca.
4. Escribe `video.json` con `tipo`, `formato`, `voz`, `visual` y `subtitulos` según las
   respuestas.

Luego:

```bash
node <SKILL>/scripts/preparar-video.mjs <carpeta>
```

Comprueba el JSON, mide imágenes y grabaciones, y avisa de títulos con más de una palabra azul,
puntos finales o archivos que faltan. **Arregla los errores y los avisos antes de seguir.**

No pidas aprobar el guion: el usuario decide sobre el vídeo. Cuéntale en dos líneas qué has
hecho mientras se monta (escenas, duración, si algo no se pudo grabar).

## Paso 3 · Voz y vista previa

```bash
node <SKILL>/scripts/voz.mjs <carpeta>
cd <SKILL>/engine && node render.mjs <carpeta> --borrador
```

- `voz.mjs` graba solo las escenas cuyo texto ha cambiado.
- El borrador sale a mitad de resolución en `salidas/vista-previa.mp4` y tarda menos de un
  minuto por minuto de vídeo. Lánzalo en segundo plano si es largo.

Antes de enseñarlo, **míralo tú**: saca una hoja de fotogramas y revísala.

```bash
ffmpeg -v error -y -i <carpeta>/salidas/vista-previa.mp4 -vf "fps=1/2,scale=384:-1,tile=5x4" -frames:v 1 <carpeta>/salidas/hoja.png
```

Comprueba que no hay textos cortados, pantallas vacías, capturas con datos sin anonimizar ni
avisos de cookies. Si ves algo, corrígelo antes.

Enséñala así, en este orden:
1. Ábrela en el reproductor del Mac con `open <carpeta>/salidas/vista-previa.mp4`. Es lo que de
   verdad se ve: el archivo que manda `SendUserFile` puede quedar tapado por la pregunta.
2. Envíala también con `SendUserFile` (`display: "render"`), para que quede en la conversación.
3. Dile en una línea que se ha abierto en el reproductor y cuánto dura.
4. Pregunta con `AskUserQuestion` «¿Cómo lo ves?»: **Aprobado, exportar** · **Quiero cambios**.
   La descripción de «Quiero cambios» dice que también puede escribirlos directamente en «Other».

**Si elige «Quiero cambios» sin escribir nada,** no le pidas que escriba en el chat: abre en ese
mismo momento otra `AskUserQuestion`, «¿Qué quieres cambiar?», con `multiSelect: true` y
estas opciones:
- **El tipo de vídeo:** de comercial a tutorial, o al revés.
- **Textos o locución:** lo que se lee o lo que se oye.
- **Ritmo o animaciones:** más lento, más rápido, el cursor o la cámara.
- **Imágenes o pantallas:** otra captura, otro recorrido o tapar algo.

En la descripción de la pregunta, dile que escriba el detalle en el cuadro «Other», con el
segundo si lo sabe. Antes de preguntar, recuérdale en una línea en qué segundo empieza cada
escena (sale de `preparar-video.mjs`).

## Paso 4 · Cambios

Aplica cada cambio con **`prompts/cambios.md`**: toca solo lo pedido y deja igual la locución
de las demás escenas, para no regrabarla. Después repite `preparar-video.mjs`, `voz.mjs` y el
render del borrador, y vuelve a enseñarlo. Las vueltas que hagan falta.

- **«Deshacer»:** en `historial/` está cada versión anterior de `video.json`.
- **Si pide cambiar una regla de marca** (tipografía, colores, música, Logo Reveal, cursor), no
  la cambies en el vídeo: explícale que se cambia en el Kit y en el motor para todos.

## Paso 5 · Exportar

Pregunta con `AskUserQuestion`:
- **Formato** (multiselección): MP4, recomendado para web, redes y presentaciones · MOV ProRes,
  para editar después · WebM, para incrustar en webs · GIF, sin sonido, para chats.
- **Subtítulos dentro del vídeo:** Sí · No. El `.srt` sale siempre.

Pon `subtitulos` en `video.json` según la respuesta y, por cada formato:

```bash
cd <SKILL>/engine && node render.mjs <carpeta> --formato mp4
```

Envía los archivos con `SendUserFile` y dile dónde quedan (`<carpeta>/salidas/`).

## Reglas fijas (las pone el motor; no las cambies por encargo)

Vienen del Kit de marca (a2r.com/kit · Motion) y de los vídeos de referencia.

**Identidad**
- **Tipografías y colores:** Faculty Glyphic en los títulos y Plus Jakarta Sans en el resto.
  Silver Gray, Solid Black y Core Blue, con una sola palabra en azul por título.
- **Entrada y cierre:** el archivo Logo Reveal del Kit (las piezas encajan y forman el
  imagotipo), que deja paso al logo pequeño con el título, como en el vídeo de Pódcast y
  listening.

- **El vídeo empieza siempre con la entrada de marca.** Antes no va nada: ni capturas, ni
  cortes, ni frases (sin la entrada no hay contexto). No se usa la escena `gancho`.
- **Entrada y cierre con fondo limpio**, sin la rejilla.
- **El tipo de vídeo no se escribe en pantalla:** nada de «Tutorial» ni «Comercial» en
  títulos ni antetítulos.
- **Sin subtítulos es sin subtítulos:** si el usuario elige que no lleve, no aparece ningún
  texto que lo parezca (píldoras con frases de la voz).

**Dos estilos, según el tipo**
- **Comercial:** panel Core Blue con pantallas y gráficos, como en Pódcast y Excel, y **ritmo
  dinámico**:
  - Las palabras y los elementos entran con un pequeño rebote.
  - El panel respira detrás de la pantalla, que entra en perspectiva.
  - Las escenas se acercan despacio y el fondo se mueve más rápido.
- **Documentación o tutorial:** interfaz a pantalla grande, explicaciones y barra de pasos,
  como en el Corrector, con ritmo calmado:
  - Cada paso se presenta con su título a la izquierda y la pantalla a la derecha, que
    después crece a pantalla completa.
  - La cámara sigue los clics grabados. El clic es el cursor con su onda, sin recuadros ni
    etiquetas.
  - Las explicaciones están animadas: conversación que se escribe sola (`chat`), piezas
    unidas por líneas (`esquema`) y preguntas que se multiplican con un contador (`burbujas`).
- **El guion sigue el del Corrector en los dos tipos:** el reto, qué es («Por eso, en A2R
  hemos creado…»), cómo funciona por encima, cómo se hace, por dentro o la prueba, y un lema
  de dos frases. Detalle en `prompts/guion.md`.

**Movimiento**
- **Texto que aparece:** fundido y subida de 14 px, 0,8 s por palabra y una cada 0,1 s.
  **Sin desenfoque:** marea (decisión de diseño de diciembre de 2026). Sobre fondo oscuro o
  azul, el texto sube tras una máscara.
- **Panel del paso (modo gráficos):** Core Blue con rejilla. Entra en 1 s y no se mueve
  mientras los pasos van seguidos.
- **Interfaz a pantalla grande (recorrido y combinado):** con la barra de pasos abajo, como en
  el vídeo del Corrector.
- **Cursor y clic:** siempre el mismo cursor. Se desliza en curva y el clic deja una onda Core
  Blue. En los recorridos grabados va a cada clic real, en su momento.
- **Cámara:** zoom de 1,4× a 2× sobre lo que cuenta la voz. Sin foco, se acerca del 100 al
  104 %.
- **Transición:** fundido de 0,4 s con un desenfoque ligero (6 px) solo en la salida.

**Sonido**
- **Voz:** entra 0,5 s después del corte. Cada frase se graba aparte y se une con una pausa
  de 0,45 s en comercial y de 0,75 s en informativo.
- **Música:** una pista fija por tipo de vídeo, generadas con ElevenLabs Music:
  - Comercial: «Pulso positivo» (`assets/music/comercial.mp3`).
  - Informativo: «Calma tecnológica» (`assets/music/informativo.mp3`).

  Baja mientras habla la voz y se apaga en los últimos 3,5 s. El sonido final se iguala a
  −16 LUFS.

**Exportación**
- H.264 yuv420p BT.709 y AAC.
- Subtítulos en una píldora oscura pequeña, solo si el usuario los quiere.

## Las voces

En `config/voces.json`:
- **Femenina:** Sulafat, de Gemini TTS. Necesita `GOOGLE_GENERATIVE_AI_API_KEY` en
  `~/.config/a2r-video/.env`. Sus tiempos por palabra se sacan con el alineado forzado de
  ElevenLabs.
- **Masculina:** Gabriel Reyes, de ElevenLabs.

**Los dos locutores saben lo mismo.** El guion es idéntico con cualquiera de las dos voces; lo
único que cambia es el timbre. Por eso la locución:
- No lleva marcas de género de quien habla.
- Nunca se adapta a quién la lee.

La entonación depende del tipo de vídeo y no de la voz: entusiasta y ágil en comercial;
pausada y clara en documentación o tutorial. En Sulafat se pide con un texto de estilo
(`config/voces.json → estilos`); en Gabriel, con sus ajustes (`tonos`).

**Pronunciación.** `config/voces.json → pronunciacion` dice cómo se leen las palabras que la
voz decía mal: «A2R» se lee «A dos erre», «listening» se lee «lísenin» y «Framework» se lee
«fréimuork». Solo cambia el audio: en pantalla y en los subtítulos se escriben igual. Si el
usuario dice que la voz pronuncia mal una palabra, añádela ahí.

## Archivos

```
prompts/guion.md          esquema de video.json y cómo escribir el guion (léelo siempre)
prompts/cambios.md        cómo aplicar los cambios que pide el usuario
scripts/preparar.sh       instalación y comprobaciones
scripts/nuevo-proyecto.mjs  carpeta del vídeo con sus fuentes
scripts/preparar-video.mjs  revisa y completa video.json; resumen y avisos
scripts/voz.mjs           locución con ElevenLabs, frase a frase, con pausas y tiempos por palabra
scripts/captura.mjs       captura de pantallas con la posición de botones y campos
scripts/recorrido.mjs     graba la navegación real (a 2×) y cada clic con su segundo y posición
scripts/login.mjs         ventana para iniciar sesión una vez en el producto
scripts/navegador.mjs     lo común: Chrome del estudio, cookies, anonimización en vivo
engine/                   motor de vídeo (Remotion): escenas, fondos, visuales, timeline
engine/render.mjs         vista previa (--borrador) o exportación (--formato mp4|mov|webm|gif)
config/voces.json         voces, tonos, pausas y pronunciación
assets/                   fuentes, logos y Logo Reveal del Kit
references/estilo.md      análisis de los vídeos de referencia y del Kit
studio/                   (opcional) el mismo flujo en una página del navegador
```

Hay también un estudio en el navegador (`node <SKILL>/studio/server.mjs` →
http://localhost:4747) con un panel de correcciones al lado del vídeo. Ábrelo solo si el usuario
lo pide; lo normal es hacerlo todo en el chat.

**Remotion** necesita licencia de empresa en organizaciones de más de tres personas: confirma
con el equipo que la licencia de A2R cubre esta skill.
