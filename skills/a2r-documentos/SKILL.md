---
name: a2r-documentos
description: Genera documentos de A2R (informes, propuestas, memorias, actas, documentación para clientes) con la plantilla corporativa de Google Docs — con portada (portada azul, índice, páginas con Box Frame y contraportada) o sin portada — y el texto redactado con la voz de marca de A2R. Entrega Word (.docx), PDF y, si se pide, Google Docs. Trabaja en local con LibreOffice, sin servidores. Úsala SIEMPRE que alguien escriba "/a2r-documentos" o pida "un documento de A2R", "un informe con la plantilla", "un documento con portada", "un documento sin portada", "pásalo a la plantilla de A2R", "hazme un PDF/Word corporativo", "un documento para el cliente", "maqueta este texto con la marca", o quiera convertir unas notas, un Markdown o un borrador en un documento con la identidad de A2R. No la uses para presentaciones (a2r-presentaciones) ni para hojas de cálculo.
---

# a2r-documentos

Hace documentos con la **identidad corporativa de A2R** a partir de dos plantillas de Google
Docs, y escribe —o corrige— el texto con la **voz de marca** (`a2r-brand-voice`). El resultado sale en
Word, en PDF o en Google Docs.

No maquetes a mano. Tu trabajo es redactar el contenido en Markdown y pasarlo por
`scripts/build.py`, que rellena la plantilla real: portada, índice, cabeceras con fecha y
cliente, Box Frame, estilos de títulos y tablas, y contraportada.

## Las dos plantillas

| Plantilla | Cuándo | Qué lleva |
|---|---|---|
| `portada` | Documentos que se entregan o se leen con calma: propuestas, informes, memorias, documentación de cliente. | Portada azul (logo, título en Faculty Glyphic, subtítulo, resumen, autor y fecha) · índice · contenido · contraportada azul con www.a2r.com |
| `sin-portada` | Documentos cortos o de trabajo: actas, notas, resúmenes, documentos de una o dos páginas. | Página con logo, «Fecha \| Date» y «Cliente», título y subtítulo, y el contenido |

En las dos, las páginas de contenido llevan el logo y la fecha y el cliente arriba a la derecha.
Los apartados van numerados «01», «02» (el número en gris, en Faculty Glyphic) y las tablas
tienen la cabecera gris.

Los originales están en Drive. Si el equipo los cambia, vuelve a descargarlos (ver
«Actualizar las plantillas»).
- Con portada: `1O6IgfJ6IMPQw2DOdLGgWOdDhtvnrqCX3WcFFtC17ZMA` («A2R_Plantilla documento»)
- Sin portada: `1KWjZI3dXANmxWXcaeM1e96Kv7tz7K22en-tHBr6vAl4` («A2R_plantilla documento-sin portada»)

## Flujo de trabajo

### Paso 0 · Entrevista corta

Pregunta con `AskUserQuestion`, en una sola tanda, solo lo que no esté ya en el encargo:

- **Plantilla:** con portada / sin portada. Recomienda una según la tabla de arriba.
- **Formato de salida** (multiselección): Word (.docx) / PDF / Google Docs.
- **Cliente:** para quién es. Si es interno, no lleva cliente y la cabecera lo omite.
- **Autor:** quién firma. Por defecto, «Equipo A2R».
- **Contenido:**
  - ¿Lo redactas tú a partir de un tema o unas notas?
  - ¿O aplicas la plantilla a un texto que ya tiene, respetando sus palabras?

La fecha es la de hoy salvo que digan otra.

### Paso 1 · Redactar el contenido

Escribe el documento en Markdown en una carpeta de trabajo (la que diga el usuario; si no
dice ninguna, el scratchpad).

- **Si redactas tú:**
  - Carga `a2r-brand-voice` y aplica sus reglas: tuteo y «nosotros», frases cortas, titulares
    sin punto final, mayúsculas solo donde toca, sin muletillas.
  - Escribe primero lo que el lector necesita saber.
- **Si el texto es suyo:** carga igualmente `a2r-brand-voice` y corrígelo con sus reglas.
  Corriges la voz, no el contenido: tuteo y «nosotros», frases cortas, titulares sin punto
  final, mayúsculas solo donde toca, sin muletillas, sin palabras prohibidas y sin emojis.
  Lo que dice el texto —su orden, sus argumentos, sus cifras— es suyo y no se toca: si crees
  que algo de fondo debería cambiar, dilo en vez de hacerlo. Puedes ordenarlo en apartados si
  hace falta. Al terminar, resume en dos líneas qué has corregido, para que pueda revisarlo.

Estructura que entiende el script:

```markdown
---
plantilla: portada            # o sin-portada
titulo: Informe del piloto    # si falta, se usa el primer «# Título»
subtitulo: Resultados con tres editoriales
resumen: Dos o tres frases para la portada.   # solo plantilla con portada; opcional
autor: Equipo de producto A2R
fecha: 16 de diciembre de 2026                 # opcional, por defecto hoy
cliente: Editorial DEMO                        # vacío o «none» si es interno
---
# Informe del piloto

## Contexto                  → apartado numerado «01 Contexto» (entra en el índice)
### Qué medimos              → título de sección en gris (entra en el índice, sangrado)
#### Detalle                 → título de sección, fuera del índice

Párrafos con **negrita**, *cursiva*, `código` y [enlaces](https://a2r.com).

- Listas con viñeta azul
1. Listas numeradas

| Columna | Columna |          → tabla de la plantilla (cabecera gris, primera columna en seminegrita)
| --- | --- |
| dato | dato |

> Cita o idea destacada       → párrafo con filete azul a la izquierda

---                           → salto de página
```

- **Apartados:** no escribas tú los números. El script numera los `##` como «01», «02»…
  Si un título ya empieza por número («3. Costes»), respeta ese número.
- **Resumen de portada:** dos o tres frases, como mucho unas 45 palabras.
- **Título:** para la portada funciona mejor uno corto. Hasta unas 6 palabras se ve como
  en la plantilla. Si es más largo, el script baja el cuerpo para que la portada quepa en
  una página.
- **Imágenes:** todavía no se insertan. Si el documento las necesita, avisa al usuario de
  que tendrá que añadirlas en Word o en Google Docs.

### Paso 2 · Generar

`<SKILL>` es la carpeta de esta skill: el `Base directory` que Claude Code indica al invocarla.
Cambia según cómo se instale (plugin del marketplace o copia en `~/.claude/skills`).

```bash
python3 <SKILL>/scripts/build.py documento.md --out salida/documento.docx --pdf
```

- `--pdf` saca también `salida/documento.pdf`, convertido desde el mismo Word para que los
  dos se vean iguales.
- Los metadatos también se pasan por línea de comandos y mandan sobre la cabecera del
  Markdown: `--plantilla`, `--titulo`, `--subtitulo`, `--resumen`, `--autor`, `--fecha`,
  `--cliente`.
- Con portada, el script convierte una vez a PDF para saber en qué página cae cada apartado,
  escribe esas páginas en el índice y vuelve a generar. Tarda unos 10 segundos.

Requisitos (el script avisa si falta alguno):
- Python 3, solo con la biblioteca estándar.
- LibreOffice (`soffice`).
- `pdftotext` (poppler).
- Las fuentes Faculty Glyphic y Plus Jakarta Sans instaladas, para que el PDF las use. El
  Word ya las lleva incrustadas.

### Paso 3 · Revisar antes de entregar

Renderiza el PDF a imágenes y míralas, sobre todo la portada y la primera página de
contenido:

```bash
pdftoppm -r 50 -png salida/documento.pdf salida/revision
```

Comprueba:
- **Portada:** el título cabe y el fondo azul llega a los bordes.
- **Índice:** los números de página coinciden con el contenido.
- **Cabecera:** la fecha y el cliente son los correctos.
- **Tablas:** no se salen del marco.
- **Página final:** no queda una página casi vacía antes de la contraportada.

Si ves una página con solo un par de líneas, acorta el texto o quita un salto de página.

### Paso 4 · Entregar

- **Word y PDF:** envíalos con `SendUserFile`; el PDF con `display: "render"`. Diles dónde
  quedan guardados.
- **Google Docs:** sube el `.docx` con la herramienta `create_file` del conector de Google
  Drive:
  - `base64Content` con el fichero en base64.
  - `contentMimeType`: `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
  - Sin `disableConversionToGoogleType`, para que Drive lo convierta en documento de Google.
  - Pregunta en qué carpeta lo quieren (`parentId`); si no lo dicen, va a la raíz de su unidad.
  - Antes de subir, confirma el nombre y la carpeta: crea un archivo en su Drive.
  - Al convertirlo, Google Docs puede mover un poco el fondo de la portada. Avisa de que
    conviene revisarla.
- **Al abrir el Word:** si Word pregunta por actualizar los campos, se puede aceptar. Rehace
  el índice con los mismos números.

## Actualizar las plantillas

Si el equipo cambia los Google Docs, descarga cada uno como Word con `download_file_content`:
- El id de Drive de cada plantilla.
- `exportMimeType`: `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.

Guárdalos en `assets/plantilla-con-portada.docx` y `assets/plantilla-sin-portada.docx`, y
genera un documento de prueba con cada una.

El script cuenta con este orden de los Google Docs:
- **Con portada:** portada (16 párrafos, el último con el autor y la fecha), «Índice», el
  título y el subtítulo de la página de contenido, y la contraportada al final.
- **Sin portada:** el título y el subtítulo primero.

Si la plantilla nueva cambia ese orden, ajusta `build_docx` en `scripts/build.py`.

## Qué hace el script con la plantilla

- Sustituye el texto de ejemplo de la portada, el título y el subtítulo, y quita el contenido
  de ejemplo («01 Encabezado», el lorem ipsum y la tabla de muestra).
- Pone la fecha y el cliente en las cabeceras. Si no hay cliente, borra «Cliente XXXXXX».
- Corrige dos detalles de la plantilla exportada:
  - El fondo azul de la portada no llegaba al borde derecho.
  - Dos marcos colocados fuera de la página dejaban una franja blanca abajo.
- Genera el índice con el formato de la plantilla (apartados en negrita, secciones sangradas)
  dentro de un campo de índice de Word, con enlaces a cada apartado.
