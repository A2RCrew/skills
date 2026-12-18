# El formato que el artículo sabe dibujar

El endpoint de entrada recibe **Markdown** y lo convierte con el conversor del propio
gestor. El editor del panel solo tiene habilitadas unas pocas cosas: lo que no esté en
esta lista, o se pierde o sale como código a la vista del lector.

## Lo que sí

| Elemento | Cómo |
|---|---|
| Párrafos | Texto corrido, línea en blanco entre ellos |
| Apartados | `## Título del apartado` |
| Subapartados | `### Subapartado` |
| Negrita | `**así**` |
| Cursiva | `*así*` |
| Enlaces | `[texto](https://…)` |
| Listas | `- ` o `1. ` |
| Citas | `> ` |
| Separador | `---` en su propia línea |

## Lo que no

- **`#` (h1).** El título del artículo es un campo aparte, no va en el cuerpo.
- **`####` y por debajo.** El editor solo tiene h2 y h3.
- **Tablas.** No existen en este editor.
- **Bloques de código.** Tampoco. El único bloque cercado que existe es ```` ```figura ````
  (ver abajo).
- **HTML en crudo y SVG suelto.** No hay dónde ponerlos: se pierden. Un SVG va dentro de
  una figura.
- **Imágenes normales `![alt](url)`.** Ver abajo.

## Tres reglas que no son obvias

**Cada apartado va en `##`.** El índice lateral del artículo se construye con los `##`.
Un artículo entero en `###` se queda sin índice y además salta de h1 a h3, que es lo que
la regla de accesibilidad R04 prohíbe.

**Las imágenes llevan marcador propio.** El medio se sube antes a «Medios», con su texto
alternativo, y en el cuerpo se deja un párrafo que sea **solo** esto:

```
![texto](medio:12)
```

donde `12` es el identificador del medio. El conversor de Markdown no entiende imágenes;
es el gestor quien cambia ese marcador por el bloque de imagen. Una imagen escrita de la
forma normal se queda como texto.

**Nada de nota final.** Una coletilla del tipo «Pilar: … Evidencia: …» no es parte del
artículo. El gestor la detecta y la borra, pero se publicó tal cual en un artículo real
antes de que existiera esa red. No la escribas.

## Figuras

Un gráfico, un diagrama o un esquema va como **figura**: un SVG que se pinta dentro del
artículo, se adapta al ancho y se traduce con el resto. Se escribe como un bloque cercado
```` ```figura ```` con un JSON dentro, en su propio sitio entre párrafos:

````
```figura
{
  "dibujo": "<svg viewBox=\"0 0 640 320\">…</svg>",
  "textos": { "titulo": "Minutos de práctica a la semana", "sin": "Sin tutor" },
  "descripcion": "Gráfico de barras: sin tutor, 12 minutos a la semana; con tutor adaptativo, 54.",
  "pie": "Opcional: lo que se lee debajo."
}
```
````

**El dibujo no lleva palabras.** El blog sale en seis idiomas y lo que está escrito dentro
del SVG el traductor no lo ve. Cada texto es un hueco vacío con nombre y su texto va en
`textos`, con la misma clave:

```
<text x="320" y="28" text-anchor="middle" data-texto="titulo"/>
```

Las cifras sueltas («12», «54 %») sí pueden ir escritas: no se traducen. Cualquier cosa con
letras, no.

**Los colores van por clase, nunca escritos.** Así el contraste lo garantiza el sistema de
diseño y no quien dibuja. `fill`, `stroke` y `stop-color` solo admiten `none`,
`currentColor` o `url(#id)` (un degradado del propio dibujo). Las clases:

| Para | Clase |
|---|---|
| Rellenar | `fig-relleno-<color>` |
| Trazar | `fig-trazo-<color>` |
| Una parada de degradado | `fig-parada-<color>` |

con `<color>` uno de: `tinta`, `suave`, `marca`, `marca-honda`, `marca-clara`, `verde`,
`amarillo`, `naranja`, `apagado`, `fondo`, `linea`. Los claros (`marca-clara`, `verde`,
`amarillo`, `naranja`, `fondo`) son para áreas, no para texto. El texto sin clase sale en
el color del texto del artículo.

**Lo que admite el dibujo:** `svg`, `g`, `path`, `rect`, `circle`, `ellipse`, `line`,
`polyline`, `polygon`, `text`, `tspan`, `defs`, `linearGradient`, `radialGradient`, `stop`,
`clipPath`, `mask`, `marker`, y para mover cosas `animate` y `animateTransform`. Con sus
atributos de geometría y presentación (`x`, `d`, `stroke-width`, `font-size`,
`text-anchor`…). El `<svg>` necesita `viewBox`; `width` y `height` sobran, el ancho lo pone
la columna.

**Lo que no:** `script`, `style` (etiqueta o atributo), `foreignObject`, `image`, `a`,
`href`, eventos `on…`, `set`, `animateMotion`, `title`/`desc` propios (los pone el gestor
con la descripción), y cualquier dirección que no sea `#id` del propio dibujo. No se
arregla en silencio: el gestor rechaza el artículo entero y dice qué y en qué línea.

**La descripción es obligatoria.** Es lo que lee quien no puede ver la figura: lo que
diría alguien que la describe en voz alta, con las cifras. No es el pie; el pie lo lee
todo el mundo y es opcional.

**Las animaciones se paran solas** para quien tiene pedido movimiento reducido: la figura
salta a su último fotograma. Diseña ese fotograma para que se entienda sin la animación
(`fill="freeze"` en cada `animate`).

## El gestor es indulgente, pero no te apoyes en eso

Si los títulos llegan mal, el gestor desplaza el conjunto para que el más alto quede en
`##`. Es una red para lo que llega de fuera, no un paso del circuito. Escribe ya correcto.
