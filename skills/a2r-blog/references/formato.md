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
- **Bloques de código.** Tampoco.
- **HTML en crudo y SVG incrustado.** No hay dónde ponerlos. Hoy se pierden.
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

## El gestor es indulgente, pero no te apoyes en eso

Si los títulos llegan mal, el gestor desplaza el conjunto para que el más alto quede en
`##`. Es una red para lo que llega de fuera, no un paso del circuito. Escribe ya correcto.
