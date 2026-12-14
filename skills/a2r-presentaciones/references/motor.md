# El motor (assets/engine) y las diapositivas a medida

Ficheros, en orden de carga:

1. `core.js`: tokens (`C`), temas (`THEMES`, `TH`), easing (`E`, `ease`, `seg`), tipografía (`F.d` display, `F.s`
   texto, `F.m` mono) y primitivas.
   - Texto: `T`, `rich`, `head`, `body`, `para`, `decode`.
   - Formas de marca: `boxFrame`, `card`, `tag`, `panel`, `flowArrow`, `odometer`, `code`.
   - Logo: `logoMark`, `logoSymbol`, `symbolBuild`, `symbolReveal`.
   - Expanding Shapes: `ellipseColumn`.
2. `icons.js`: rutas Phosphor (`PH`). `icon(ctx, nombre, cx, cy, tamaño, color)`.
3. `bg.js`: el shader de fluido de a2r.com. Solo es visible en el tema azul.
4. `sfx.js`: sonido con Web Audio. `SFX.play(nombre, { gain, delay, rate })`. Sonidos:
   - whoosh, whoosh_back, swish, tick, key, blip;
   - data, glitch, ping, node, bell, chime, frame;
   - scan, boom, riser, soft_boom, shimmer, button, reveal.
5. `pieces.js`: `bubble`, `typingDots`, `cite`, `nodeBox`, `meter`, `checkMark`, `crossMark`, `scanBeam`, `sparkline`,
   `toggle`, `appShot`, `vid`, `proofMark`, `marginNote`.
6. `layouts.js`: los perfiles por tipo y los layouts (`L.*`).
7. `main.js`: el bucle, las transiciones, la paginación, el teclado y la vista de presentador. **No se toca.**

## Una diapositiva a medida con L.custom

```js
L.custom({
  kind: 'points', title: 'Arquitectura', chapter: 'II · Cómo funciona', steps: 2,
  cues: [now => SFX.nodes(), now => SFX.play('reveal', { gain: 0.3 })],
  draw(ctx, S, now) {
    S.L(0, t => head(ctx, t, 'Arquitectura', 'Tres capas, *un flujo*', { now }));   // paso 0 en adelante
    const p = S.p(1, 0.2, 0.8);                                                       // progreso del paso 1
    nodeBox(ctx, 960, 560, 300, 160, 'API', p, { icon: 'Plug', sub: 'REST · JSON' });
  },
});
```

La vista `S` tiene:

- `S.k`: paso actual.
- `S.L(j, fn)`: dibuja desde el paso j; `fn` recibe los segundos desde ese paso.
- `S.span(a, b, fn)`: dibuja solo entre los pasos a y b.
- `S.p(j, delay, dur)`: progreso 0..1 del paso j.
- `S.v([...])`: valor que sigue al paso con suavidad.

Coordenadas: siempre en el escenario lógico de 1920×1080. El tema actual está en `TH`, con `TH.ink`, `TH.ink2`,
`TH.dim`, `TH.hi`, `TH.hiText`, `TH.line`, `TH.panel` y `TH.node`.

Reglas de marca del motor (no las rompas en una diapositiva a medida):

- Sin halos, sin desenfoques y sin partículas.
- Una sola textura por pantalla: el fluido solo en azul y la retícula solo en oscuro o claro.
- El texto siempre nítido y quieto cuando ya ha entrado.

## Atajos de ensayo (consola del navegador)

- `__at(i, k)`: salta a la página i (desde 0), en el paso k, ya construida.
- `__shot(i, pasos)`: reproduce los pasos.
- `__checkOverflow()`: lista el texto que se sale.
