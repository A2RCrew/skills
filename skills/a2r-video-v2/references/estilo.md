# Estilo de los vídeos de A2R

Sale de cuatro vídeos del equipo y de las especificaciones de animación del Kit de marca
(a2r.com/kit → Motion). El motor (`engine/src/`) ya lo aplica. Este documento sirve para
entender por qué cada pieza es como es y para revisar un vídeo.

## Vídeos de referencia

| Vídeo | Duración | Palabras/s | Qué aporta |
|---|---|---|---|
| Pódcast y listening | 42 s | 2,7 | **Entrada y cierre**, y la voz. El Logo Reveal forma el imagotipo, el logo sube y el título se enfoca. Pasos con el panel azul e ilustraciones (documento → resultados con ondas) |
| De Excel a audio | 36 s | 2,7 | Pasos numerados («1 Importa · 2 Revisa · 3 Genera»), barra de pasos, chips con ✓, contador «3 de 24» y píldora negra «24 filas → 24 páginas» |
| Framework: nuevo motor | 58 s | 1,8 | Gancho de cortes rápidos («Un clic», «Y otro», «¿Lo notas?»), escenas oscuras con texto que sube, comparativa antes/ahora, mosaico de iconos con ✓, cierre de contraste («No cambias nada / Lo notas todo») |
| Corrector de estilo | 134 s | 2,2 | Vídeo largo y explicativo: el problema primero, pasos con capturas reales, subtítulos en píldora, cifras («47 correcciones, poco más de un minuto») y claim final («La IA lee. Tú decides.») |

## Gramática del guion

1. **Entrada:** el nombre en grande y una palabra en azul. La voz empieza con «En A2R, …»
   sobre el Logo Reveal (a los 1,4 s).
2. **Pasos:**
   - A la izquierda: el logo, el antetítulo (o el número del paso), un título de 2 a 6
     palabras en 2–3 líneas, la barra azul y una frase corta.
   - A la derecha: el panel azul con la pantalla.
3. **Contraste o cifra:** opcional.
4. **Cierre:** el Logo Reveal vuelve a formarse; logo, título, subtítulo y antetítulo debajo.
   La voz dice el claim.

## Locución

- Frases de 3 a 12 palabras. Tú y nosotros.
- Contrastes y tríadas: «Veinticuatro, doscientos o dos mil.», «Aceptas lo que te convence,
  rechazas lo que no.»
- El título de la pantalla resume y la voz cuenta: no repiten las mismas palabras.

## Medidas en 16:9 (1920 × 1080)

| Elemento | Medida |
|---|---|
| Logo de esquina | x 96, y 78, alto 52 |
| Columna de texto | x 96, ancho 600. Título Faculty Glyphic de 92 px; antetítulo Plus Jakarta 600 de 22 px con espaciado 0,12 em |
| Panel | x 730, y 64, alto 952, radio 44; sangra por la derecha |
| Pantalla blanca | x 796, y 142, 1060 × 794, radio 22 |
| Entrada | logo final de 340 px de ancho centrado; título de 116 px |

Los demás formatos están en `engine/src/brand.ts`:
- **4:3:** texto a la izquierda, como en 16:9.
- **1:1 y 9:16:** el texto encima y el panel abajo.

## Logo Reveal

El archivo es `assets/brand/logo-reveal.mp4`, el del Kit: 15 s a 60 fps sobre blanco. Se
multiplica sobre el fondo para que solo se vean las formas.

| Momento | Tramo del archivo | Velocidad |
|---|---|---|
| Entrada | De 3,9 s (trazo y círculo) a 10,2 s (imagotipo completo) | Doble |
| Cierre | De 7,6 s (el «a2r» que se separa) a 10,2 s | Doble |

En los dos casos, después el imagotipo se encoge con el Box Frame hasta su sitio. El Kit pide
no cambiar el ritmo del Reveal. El vídeo de Pódcast, que es la referencia que eligió el
equipo, lo usa al doble.
