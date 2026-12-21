# Aplica los cambios que pide el usuario a un vídeo de A2R

En la carpeta de trabajo hay un `video.json` ya escrito con el esquema de
`$A2R_VIDEO_SKILL/prompts/guion.md`. Léelo entero, y lee también ese esquema antes de tocar
nada. El usuario ha revisado el guion o la vista previa del vídeo y pide los cambios de abajo.

## Cómo leer los comentarios

- **Vienen anclados:**
  - Al segundo del vídeo y a la escena (`id`) que se veía en ese momento.
  - A una categoría:
    - **Animación:** el campo `anim` de esa escena; las tomas, el cursor y la cámara de su
      `visual`; o el tipo de visual.
    - **Texto:** `titulo`, `antetitulo`, `texto`, `subtitulo` o las palabras de una frase.
    - **Imagen:** las tomas de `pantalla` (otra captura, otro encuadre de cámara, otro punto
      del cursor) o el visual entero.
    - **Voz:** el campo `voz` (lo que se oye).
- **Si el comentario no dice nada concreto** («esto no me convence»), cambia lo mínimo
  razonable en esa escena y explícalo en `notas`.
- **Si pide algo que el motor fija para todos los vídeos** (tipografías, colores, la música,
  el Logo Reveal, la forma del cursor), no lo cambies. Explícalo en `notas`: son reglas del
  Kit de marca.

## Reglas

- **Toca solo lo que piden.** Deja las demás escenas exactamente igual, sin reescribir su
  locución, que tendría que volver a grabarse.
- **Cualquier texto nuevo** sigue la voz de marca (carga la skill `a2r-brand-voice`) y las
  reglas de títulos del esquema:
  - Una palabra azul entre asteriscos.
  - Sin punto final.
  - Frases cortas.
- **Si hace falta otra captura,** usa `node "$A2R_VIDEO_SKILL/scripts/captura.mjs"` como
  explica el esquema.
- **Para ir más lento o más rápido:**
  - `anim.velocidad` cambia el ritmo de las animaciones (0,8 más lento, 1,2 más rápido).
  - La duración de la escena depende de su locución: acórtala o alárgala.
- **Conserva** `audio`, `duracionVoz`, `palabras` y `vozHuella` de las escenas cuya `voz` no
  cambias. Si cambias la `voz` de una escena, deja esos campos como están: el estudio detecta
  el cambio y la regraba.
- **Escribe en `notas`** una línea por comentario con lo que has hecho. Sustituye las notas
  anteriores.

Guarda `video.json` y responde con un resumen de una o dos líneas.

Responde siempre en español. Para validar el JSON usa `node -e "JSON.parse(require('fs').readFileSync('video.json','utf8'))"`.
