// WebGL background: the A2R hero shader, verbatim (brand skill, references/webgl-hero-shader.md), on its own canvas.
// As on a2r.com the canvas is semi-transparent over a solid section colour; here the colour, the canvas opacity and
// the colour multiplier/addition are driven by the slide's mood and ease between slides, so the room changes with the
// story. The shader's mouse wake is also the deck's choreography: a virtual cursor drifts by itself and, on every
// transition, sweeps across the screen leaving the fluid stirred behind it. The real mouse still works on top.
const BG = (() => {
  const cv = document.getElementById('bg');
  const FS = `precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_color_multiplier;
uniform vec3 u_color_addition;
uniform vec2 u_mouse;
uniform vec2 u_mouse_trail[15];
uniform float u_trail_times[15];
uniform int u_trail_length;

float tanh(float x) {
    x = clamp(x, -10.0, 10.0);
    float ex = exp(2.0 * x);
    return (ex - 1.0) / (ex + 1.0);
}

vec2 tanh(vec2 v) {
    return vec2(tanh(v.x), tanh(v.y));
}

void main() {
    vec4 o;
    vec2 u = gl_FragCoord.xy;

    vec2 v = u_resolution;
    u = .15 * (u + u - v) / v.y;
    vec4 z = o = vec4(0.152, 0.39, 0.95, 0.2);

    vec2 mouse = (u_mouse - u_resolution * 0.5) / u_resolution.y * 0.3;
    float mouseDistance = length(u - mouse);

    vec2 mouseScreen = u_mouse;
    float mouseScreenDistance = length(gl_FragCoord.xy - mouseScreen);

    vec2 fluidDisplacement = vec2(0.0);

    vec2 toMouse = mouse - u;
    float swirl = exp(-mouseDistance * 4.0) * 0.15;
    fluidDisplacement += vec2(-toMouse.y, toMouse.x) * swirl;

    vec2 radialPush = normalize(u - mouse) * exp(-mouseDistance * 3.5) * 0.12;
    fluidDisplacement += radialPush;

    for(int i = 0; i < 12; i++) {
        if(i >= u_trail_length) break;

        vec2 trailPos = (u_mouse_trail[i] - u_resolution * 0.5) / u_resolution.y * 0.3;
        float trailDistance = length(u - trailPos);
        float trailAge = (u_time * 1000.0 - u_trail_times[i]) / 3000.0;

        if(trailAge < 1.0 && trailAge > 0.0 && trailDistance < 1.2) {
            vec2 trailDirection = vec2(0.0);
            if(i > 0 && i < u_trail_length) {
                vec2 prevPos = (u_mouse_trail[i-1] - u_resolution * 0.5) / u_resolution.y * 0.3;
                trailDirection = normalize(trailPos - prevPos);
            }

            float ageDecay = 1.0 - smoothstep(0.0, 1.0, trailAge);
            float distanceDecay = exp(-trailDistance * 2.5);
            float trailIntensity = ageDecay * distanceDecay * 0.08;

            fluidDisplacement += trailDirection * trailIntensity;

            vec2 toTrail = trailPos - u;
            float miniSwirl = exp(-trailDistance * 4.0) * trailIntensity * 0.4;
            fluidDisplacement += vec2(-toTrail.y, toTrail.x) * miniSwirl;
        }
    }

    float a = 0.2;
    float t = u_time;

    for(float i = 1.0; i < 22.0; i++) {
        v = cos(++t - 7. * u * pow(a += .03, i)) - 5. * u;

        float fluidFactor = 1.0 / (1.0 + i * 0.15);
        u += fluidDisplacement * fluidFactor * 0.1;

        u += tanh(40. * dot(u *= mat2(cos(i + .02 * t - vec4(0, 11, 33, 0))), u) * cos(1e2 * u.yx + t)) / 2e2 + .2 * a * u + cos(4. / exp(dot(o, o) / 1e2) + t) / 3e2;
        o += (1. + cos(z + t)) / length((1. + i * dot(v, v)) * sin(1.5 * u / (.5 - dot(u, u)) - 9. * u.yx + t));
    }

    o = 16.0 / (min(o, 13.) + 164. / o) - dot(u, u) / 250.;

    float glowDistance = mouseScreenDistance / max(u_resolution.x, u_resolution.y);

    float coreGlow = exp(-glowDistance * 200.0) * 0.4;
    float outerGlow = exp(-glowDistance * 80.0) * 0.2;
    float totalGlow = 0.0;

    o += vec4(totalGlow * 0.7, totalGlow * 0.8, totalGlow * 1.2, 0.0);

    for(int i = 0; i < 10; i++) {
        if(i >= u_trail_length) break;

        vec2 trailPos = (u_mouse_trail[i] - u_resolution * 0.5) / u_resolution.y * 0.3;
        float trailDistance = length(u - trailPos);
        float trailAge = (u_time * 1000.0 - u_trail_times[i]) / 3000.0;

        if(trailAge < 1.0 && trailAge > 0.0) {
            float wavePhase = trailDistance * 8.0 - (u_time - u_trail_times[i] / 1000.0) * 2.0;
            float wave = sin(wavePhase) * (1.0 - trailAge) * exp(-trailDistance * 3.0) * 0.02;

            o += vec4(wave * 0.4, wave * 0.6, wave * 1.0, 0.0);
        }
    }

    o.rgb = o.rgb * u_color_multiplier + u_color_addition;
    gl_FragColor = o;
}`;
  const VS = `attribute vec4 a_position;
void main() {
    gl_Position = a_position;
}`;
  const attrs = { antialias: false, alpha: true, depth: false, stencil: false, preserveDrawingBuffer: true, desynchronized: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false };
  const gl = cv.getContext('webgl2', attrs) || cv.getContext('webgl', attrs);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a_position'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['u_resolution', 'u_time', 'u_color_multiplier', 'u_color_addition', 'u_mouse', 'u_mouse_trail', 'u_trail_times', 'u_trail_length']) U[k] = gl.getUniformLocation(pr, k);

  const GRAIN = 2;                 // RESOLUTION_GRAIN: the brand renders the shader at half CSS resolution
  let scale = 1;                   // extra downscale (heavy screens)
  function resize() { cv.width = Math.floor(innerWidth / GRAIN * scale); cv.height = Math.floor(innerHeight / GRAIN * scale); gl.viewport(0, 0, cv.width, cv.height); }
  addEventListener('resize', resize); resize();

  // Moods: section colour, canvas opacity and the brand's colour presets (shaderConfigs.ts: default, projects=green,
  // solutions=yellow, technology=cyan, about=warm). Night is the same fluid over Solid Black.
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const MOODS = {
    blue: { bg: '#2764F4', op: 0.5, mul: [1, 1, 1], add: [0, 0, 0] },
    // Marca: el flow header solo vive en las pantallas azules (portada, capítulos, cierre) y en monocromo.
    // Las pantallas de contenido van sobre fondo plano Solid Black o Silver Gray: una sola textura por pantalla.
    cyan: { bg: '#2764F4', op: 0.5, mul: [1, 1, 1], add: [0, 0, 0] },
    green: { bg: '#2764F4', op: 0.5, mul: [1, 1, 1], add: [0, 0, 0] },
    yellow: { bg: '#2764F4', op: 0.5, mul: [1, 1, 1], add: [0, 0, 0] },
    warm: { bg: '#2764F4', op: 0.5, mul: [1, 1, 1], add: [0, 0, 0] },
    night: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    deep: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    ink: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    nightCyan: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    nightGreen: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    nightWarm: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    nightYellow: { bg: '#111218', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
    light: { bg: '#FBFCFD', op: 0.0, mul: [1, 1, 1], add: [0, 0, 0] },
    mist: { bg: '#FBFCFD', op: 0, mul: [1, 1, 1], add: [0, 0, 0] },
  };
  const cur = { bg: hex('#111218'), op: 0, mul: [1, 1, 1], add: [0, 0, 0] };
  let last = 0;

  // The cursor: a slow wandering point (Lissajous), the real mouse when it moves, a sweep on transitions.
  const trail = [];
  let mouse = [0, 0], real = null, sweep = null;
  addEventListener('mousemove', e => { real = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  const toCanvas = (x, y) => [x / GRAIN * scale, (innerHeight - y) / GRAIN * scale];
  function push(x, y) { const now = Date.now(); trail.push({ x, y, time: now }); if (trail.length > 15) trail.shift(); while (trail.length && now - trail[0].time > 3000) trail.shift(); }
  let lastPush = 0;

  function render(now, moodName, rate = 2.2) {
    const m = MOODS[moodName] || MOODS.night, dt = Math.min(0.1, now - (last || now)); last = now;
    const k = 1 - Math.exp(-dt * rate);
    const tb = hex(m.bg);
    for (let i = 0; i < 3; i++) { cur.bg[i] += (tb[i] - cur.bg[i]) * k; cur.mul[i] += (m.mul[i] - cur.mul[i]) * k; cur.add[i] += (m.add[i] - cur.add[i]) * k; }
    cur.op += (m.op - cur.op) * k;
    document.body.style.backgroundColor = `rgb(${cur.bg.map(v => Math.round(v * 255)).join(',')})`;
    cv.style.opacity = cur.op.toFixed(3);
    if (cur.op < 0.004) return;

    // where the cursor is
    let x, y, trailOn = false;
    if (sweep && now - sweep.t0 < sweep.dur) {
      const u = E.ios((now - sweep.t0) / sweep.dur);
      x = lerp(sweep.x0, sweep.x1, u) * innerWidth; y = (lerp(sweep.y0, sweep.y1, u) + Math.sin(u * Math.PI) * sweep.arc) * innerHeight; trailOn = true;
    } else if (real && performance.now() - real.t < 4000) { x = real.x; y = real.y; trailOn = true; }
    else { x = (0.5 + 0.34 * Math.sin(now * 0.071) + 0.06 * Math.sin(now * 0.23)) * innerWidth; y = (0.55 + 0.26 * Math.sin(now * 0.053 + 1.3)) * innerHeight; }
    const [cx, cy] = toCanvas(x, y);
    mouse[0] += (cx - mouse[0]) * (trailOn ? 1 : 0.06); mouse[1] += (cy - mouse[1]) * (trailOn ? 1 : 0.06);
    if (trailOn && now - lastPush > 0.03) { push(mouse[0], mouse[1]); lastPush = now; }

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr);
    gl.uniform2f(U.u_resolution, cv.width, cv.height);
    gl.uniform1f(U.u_time, performance.now() * 0.0005);
    gl.uniform3fv(U.u_color_multiplier, cur.mul); gl.uniform3fv(U.u_color_addition, cur.add);
    gl.uniform2f(U.u_mouse, mouse[0], mouse[1]);
    const tp = new Float32Array(30), tt = new Float32Array(15), nT = Math.min(trail.length, 15), t0 = Date.now();
    while (trail.length && t0 - trail[0].time > 3000) trail.shift();
    for (let i = 0; i < Math.min(trail.length, 15); i++) { tp[i * 2] = trail[i].x; tp[i * 2 + 1] = trail[i].y; tt[i] = trail[i].time; }
    gl.uniform2fv(U.u_mouse_trail, tp); gl.uniform1fv(U.u_trail_times, tt); gl.uniform1i(U.u_trail_length, Math.min(trail.length, 15));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return {
    render, MOODS,
    // a swirl across the room (dir 1: left → right, -1: right → left)
    sweep(now, dir = 1, o = {}) { sweep = { t0: now, dur: o.dur || 1.1, x0: dir > 0 ? -0.05 : 1.05, x1: dir > 0 ? 1.05 : -0.05, y0: o.y0 ?? 0.62, y1: o.y1 ?? 0.38, arc: o.arc ?? -0.12 }; },
    // a short stir around a point (0..1 screen coords)
    stir(now, px, py, o = {}) { sweep = { t0: now, dur: o.dur || 0.8, x0: px - 0.12, x1: px + 0.12, y0: py + 0.06, y1: py - 0.06, arc: 0.1 }; },
    setScale: s => { scale = s; resize(); },
    get opacity() { return cur.op; },
  };
})();
