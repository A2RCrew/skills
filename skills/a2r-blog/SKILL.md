---
name: a2r-blog
description: Escribe un artículo para el blog de a2r.com con la voz de marca y la línea editorial de A2R, lo revisa contigo y lo deja en el panel de administración como borrador. Conoce el formato exacto que el artículo sabe dibujar, así que el markdown llega bien en vez de perderse al convertir. Úsala SIEMPRE que alguien escriba "/a2r-blog" o pida "un artículo para el blog", "escribe un post sobre X", "un artículo sobre esta actualización del framework", "una noticia del sector para el blog", "mándalo al blog", "pásalo al panel del blog", o quiera convertir unas notas, un vídeo explicativo o un cambio de producto en un artículo publicable. No la uses para notas de producto sin criterio detrás (eso va al changelog) ni para documentos Word o PDF (a2r-documentos).
---

# a2r-blog

Escribe artículos para el blog de **a2r.com** y los deja en el panel como borrador.

Tu trabajo es el artículo, no la maquetación. El cuerpo viaja en Markdown y el gestor lo
convierte, pero **el editor del panel tiene habilitadas muy pocas cosas**: lo que no
entiende no da error, se pierde o se queda a la vista como texto. Por eso el formato no es
un detalle de estilo aquí, es parte del encargo.

Lee **[references/formato.md](references/formato.md)** antes de escribir una sola línea.

## Antes de nada

Carga también la skill **`a2r-brand-voice`** y aplícala entera. Un artículo del blog es
contenido de cara al cliente: tuteo y «nosotros», frases cortas, sin muletillas
corporativas, sin urgencia por miedo, sin competidores nombrados, sin emojis.

La línea editorial —los cinco pilares, qué se publica y qué no, la anatomía de un artículo
y el checklist de revisión— está en
**[references/linea-editorial.md](references/linea-editorial.md)**.

## Paso 1 · Encuadra

Antes de escribir, resuelve tres cosas con quien te lo pide:

1. **De qué va** y en qué **pilar** entra, de los cinco. Si no encaja claramente en
   ninguno, dilo: probablemente no sea un artículo del blog.
2. **Qué dato propio lo sostiene.** Una cifra de producción, un aprendizaje real, un
   número que nadie más puede publicar. Es el filtro de la casa: sin dato propio, el
   artículo se cae. Dilo antes de escribir, no después.
3. **A quién le habla**: al usuario que busca alivio, al comprador que busca garantías, o
   a los dos.

Si te traen una actualización del framework, no la cuentes como una lista de cambios.
Cuéntala como lo que resuelve: qué problema había, qué se decidió y qué cifra lo sostiene.
Una lista de cambios es un changelog, no un artículo.

## Paso 2 · Escribe

Redacta el cuerpo en Markdown, en un fichero de la carpeta de trabajo (la que diga quien
te lo pide; si no dice ninguna, el scratchpad).

- Sigue la anatomía: gancho, argumento en capas, al menos dos tipos de evidencia, cierre
  que mira adelante y no vende.
- Respeta el formato de `references/formato.md`. En particular: **cada apartado en `##`**,
  nada de tablas, nada de HTML y las imágenes solo con su marcador. Un gráfico o un
  diagrama va como **figura** (un bloque ```` ```figura ````): sin palabras dentro del
  dibujo y con los colores por clase, como explica el formato.
- El **título** y la **entradilla** no van en el cuerpo: son campos aparte. La entradilla
  es una frase, la que se lee en la tarjeta del listado.

## Paso 3 · Las fotos

**Un artículo sin foto destacada no se puede publicar**: el campo es obligatorio en el
gestor. Si lo mandas sin ella, el artículo se queda atascado en el panel hasta que alguien
vaya a buscarle una. Propónla tú.

```bash
node <SKILL>/scripts/foto.mjs --proponer \
  --titulo "…" --entradilla "…" --salida portada.webp
```

La guarda en disco. **Enséñasela a quien te lo pidió antes de subirla**: una portada la
elige una persona, y una foto que nadie ha visto no es una propuesta. Si no convence,
vuelve a pedirla; cuesta céntimos. Cuando valga:

```bash
node <SKILL>/scripts/foto.mjs --subir portada.webp --alt "lo que se ve en la foto"
```

Devuelve el identificador del medio, que es lo que se le pasa luego a `enviar.mjs`.

**El texto alternativo describe lo que se ve; no repite el título.** Es obligatorio y es lo
que lee quien no puede ver la foto. «Qué mide de verdad un motor adaptativo» no describe
nada. «Dos estudiantes trabajando con un portátil junto a una ventana» sí.

Si el artículo pide alguna imagen más dentro del cuerpo, se sube igual y su identificador
va en el marcador `![texto](medio:ID)` que explica `references/formato.md`.

## Paso 4 · Revisa con quien te lo pidió

Enséñalo entero. Recoge correcciones, aplícalas y vuelve a enseñarlo. Las vueltas que
hagan falta: revisar no cuesta nada y mandar un borrador flojo cuesta el tiempo de quien
lo tenga que arreglar en el panel.

Si te traen un texto suyo en vez de pedirte que escribas, **no reescribas el fondo**.
Corrige la voz con `a2r-brand-voice` y respeta su orden, sus argumentos y sus cifras. Si
algo de fondo chirría, dilo en vez de cambiarlo.

## Paso 5 · Pasa el checklist

Antes de enviar, pasa los **17 puntos** de `references/linea-editorial.md`. Si alguno no
se cumple, dilo y corrige. No mandes un artículo que no los pase: el panel no los
comprueba, y quien revisa allí se fía de que vengan pasados.

## Paso 6 · Envía

Solo cuando te den el visto bueno. **Nunca publica**: lo que llega al panel es un borrador.

```bash
node <SKILL>/scripts/enviar.mjs \
  --titulo "Qué mide de verdad un motor adaptativo" \
  --entradilla "Señales, umbrales y decisiones, contados sin misticismo." \
  --categoria que-mide-el-motor \
  --foto-id 17 \
  --fichero articulo.md
```

`<SKILL>` es la carpeta de esta skill: el `Base directory` que Claude Code indica al
invocarla. Cambia según cómo se instale, así que no uses una ruta fija.

El script **revisa el formato antes de mandar nada** y, si algo no encaja, te dice la
línea y por qué. Con `--solo-validar` comprueba y no envía. La categoría es opcional —se
puede elegir en el panel— pero ponla si la sabes.

Lo escrito con esta skill llega con origen **«Redacción propia»**. Si el texto viene
entero del generador de brand voice y aquí solo se manda, añade `--origen generador`.

Los dos scripts necesitan dos variables de entorno:

| Variable | Qué es |
|---|---|
| `BLOG_CMS_URL` | La dirección del blog, por ejemplo `https://a2r.com` |
| `BLOG_API_KEY` | La clave de tu cuenta del gestor |

**La clave es de cada persona.** Se genera una vez en el panel del blog (`/admin`):
entras con tu cuenta de Google de A2R, abres tu cuenta (arriba a la derecha), pulsas
**«Generar Nueva Clave API»**, la copias y le das a **«Guardar»**. Solo se ve al generarla; si se pierde,
se genera otra. Con ella el artículo queda a tu nombre en el panel, en **«Lo
escribió»**. No la pegues en el chat ni en el artículo: va en el entorno.

Si no están, el script lo dice y no manda nada.

## Qué pasa después, y no lo haces tú

En el panel, una persona revisa el borrador, confirma la **categoría** y la **foto**, le
da a **«Traducir a los demás idiomas»** y marca las traducciones con **«Dar por buenas
las traducciones»** antes de publicar. Dilo al terminar, para que quien
te lo pidió sepa que el artículo todavía no está en la web.

## Límites que conviene conocer

- **Figuras sí; piezas interactivas, todavía no.** Un gráfico o un diagrama va como
  figura, con animación si hace falta, pero nada que responda al lector (botones,
  deslizadores, cosas que se pulsan). Si el artículo lo pide, cuéntalo con una figura
  quieta y dilo al entregar.
- **Quién lo escribió es un dato interno.** El panel lo apunta por tu clave, pero en la
  web no sale: firma la casa.
- **La firma pública es de la casa.** El artículo sale a nombre de A2R, que es el valor
  por defecto del gestor. No lo cambies salvo que te lo pidan.
