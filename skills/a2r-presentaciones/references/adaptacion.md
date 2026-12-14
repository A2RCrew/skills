# Cómo se adaptan el contenido y las animaciones

El modelo es siempre el mismo. Lo que se adapta lo hace a dos niveles.

## 1 · Por tipo de presentación (`DECK.type`, perfiles en `layouts.js` → `PROFILES`)

| | Comercial | Interna | Tutorial |
|---|---|---|---|
| Ritmo (`tempo`) | 1 (el del deck de referencia) | 0,85: más ágil | 1,2: más pausado, para leer |
| Elementos por clic | Hasta 4 | Ninguno: cascada, menos clics | Hasta 6: un punto por clic |
| Fondos | Azul en portada, capítulos y cierre (y alguna cifra); oscuro y claro alternos en el contenido | Claro y oscuro alternos; azul solo en portada y cierre | Claro para leer las pantallas, con oscuros intercalados; capítulos en azul |
| Transiciones de contenido (por turnos) | frame · cols · rows · push · grid · zoom · shapes | fade · push · rows · frame · grid | shapes · push · grid · rows · page · frame |
| Transiciones de capítulo (por turnos) | shapes · ellipses · page | frame · ellipses | frame · ellipses |
| Sonido | Completo, con base ambiental | Discreto: base ambiental baja y efectos al 70 % | Discreto |
| Cierre | CTA directa («Agenda una demo») | «Gracias. ¿Preguntas?» y las decisiones pendientes | Recursos o contacto de soporte |

**Fondos y transiciones se combinan solos**, como en el deck de referencia:
- Cada layout tiene una lista de fondos por preferencia y se coge el primero que no repite el de la página anterior. Así
  se alternan azul (con fluido), oscuro y claro (con retícula de intensidad variable).
- Las transiciones van por turnos dentro de su lista y nunca se repite la de la página anterior.
- La portada entra con fundido y el cierre con zoom.
- Cualquier página puede fijar su `theme`, `trans` o `steps` si el contenido lo pide.

Transiciones (todas con formas del brandbook, sin brillos ni desenfoques):
- `frame`: el Box Frame se abre desde el centro.
- `shapes`: Expanding Shapes en columnas.
- `rows`: Expanding Shapes en franjas.
- `ellipses`: la columna de elipses del cartel.
- `grid`: la retícula 8 × 5 en diagonal, con nodos.
- `cols`: columnas alternas.
- `push`: empuje con filo Core Blue.
- `zoom`: alejar y acercar.
- `page`: paso de página.
- `fade`: fundido. Es la que se usa siempre al retroceder.

## 2 · Por contenido (lo deciden los layouts solos)

- **Cantidad**: la rejilla de `points` pasa de 3 columnas a 2×2 o 3×2. `list` pasa a dos columnas con más de 5
  elementos. `steps` y `timeline` estrechan las tarjetas y bajan el cuerpo con más de 4.
- **Longitud**: los títulos se parten solos y bajan de cuerpo para no pasar de dos líneas. Las tarjetas toman el alto
  de la más larga y se centran en el espacio libre. Las cifras de `metrics` bajan de 180 a 120 px según cuántas haya.
- **Revelado**: si hay pocos elementos y el perfil lo permite, cada uno es un paso: el ponente los saca uno a uno y el
  actual se resalta. Si hay muchos o el perfil es interno, entran en cascada en un solo paso.
- **Énfasis**: la palabra entre `*` se selecciona con el Box Frame cuando termina de entrar. Las marcas a mano
  (`mark`) son para la frase que hay que recordar, una por capítulo como mucho.
- **Medios**:
  - Si hay capturas, `screen` las enmarca en una ventana con la URL del producto.
  - Si hay vídeo, el clip suena mudo y se reinicia cada vez que vuelves a la página.
  - Si no hay medios, mejor `points` o `steps` que una ventana vacía.
- **Sonido**: cada layout trae sus cues:
  - nodos al aparecer tarjetas;
  - datos al contar cifras;
  - tic en los checks;
  - golpe suave y campana en capítulos.
  - No hace falta escribirlos; se pueden sustituir con `cues: [fn, …]` (uno por paso).

## Cómo elegir el layout para cada contenido

| Si el contenido es… | Usa |
|---|---|
| El problema, una tesis o una frase para recordar | `statement` |
| 2–6 capacidades, beneficios o principios | `points` |
| Un proceso o un orden | `steps` |
| Números que impresionan | `metrics` (y `chart` si hay serie temporal) |
| Lo que cambia | `compare` |
| Fechas o fases | `timeline` |
| Requisitos, decisiones, tareas o comprobaciones | `list` |
| El producto funcionando | `screen` |
| API, configuración o datos | `code` |
