// Sonido: el kit «suave» de A2R (re mayor), con Web Audio. La base ambiental suena en bucle; los cues suenan en las
// transiciones y en cada paso. M silencia. DECK.sound: 'full' | 'soft' (efectos y base más bajos) | 'off' (sin sonido:
// no se embeben los mp3 y no sale el botón). Montar con --no-sound equivale a 'off'.
const SFX = (() => {
  const NAMES = ['whoosh', 'whoosh_back', 'swish', 'tick', 'key', 'blip', 'data', 'glitch', 'ping', 'node', 'bell', 'chime', 'frame', 'scan', 'boom', 'riser', 'soft_boom', 'shimmer', 'button', 'reveal'];
  let ac = null, master = null, bedGain = null, fxGain = null, buffers = {}, started = false, muted = false, bedSrc = null;
  const noAudio = window.AUDIO_SRC && !Object.keys(window.AUDIO_SRC).length;
  const MODE = noAudio ? 'off' : (typeof DECK !== 'undefined' && (DECK.sound || { interna: 'soft', tutorial: 'soft' }[DECK.type])) || 'full';
  let bedLevel = MODE === 'full' ? 0.25 : 0.12;   // discreto: base ambiental más baja
  muted = MODE === 'off';

  async function init() {
    if (ac || MODE === 'off') return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ac.destination);
    bedGain = ac.createGain(); bedGain.gain.value = 0; bedGain.connect(master);
    fxGain = ac.createGain(); fxGain.gain.value = 0.85; fxGain.connect(master);
    await Promise.all(['bed', ...NAMES].map(async n => {
      try {
        const src = (window.AUDIO_SRC && window.AUDIO_SRC[n]) || `audio/${n}.mp3`;
        // los sonidos van embebidos en base64: se decodifican aquí, sin fetch (los artifacts bloquean fetch de data:)
        let buf;
        if (src.startsWith('data:')) { const b = atob(src.slice(src.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); buf = u.buffer; }
        else buf = await (await fetch(src)).arrayBuffer();
        buffers[n] = await ac.decodeAudioData(buf);
      } catch (e) { console.warn('sonido', n, e); }
    }));
  }
  // Browsers start audio only after a gesture: the first key or click.
  async function unlock() {
    if (MODE === 'off') return;
    await init();
    if (ac.state === 'suspended') await ac.resume();
    if (!started && buffers.bed) {
      started = true;
      bedSrc = ac.createBufferSource(); bedSrc.buffer = buffers.bed; bedSrc.loop = true; bedSrc.connect(bedGain); bedSrc.start();
      bedGain.gain.setTargetAtTime(muted ? 0 : bedLevel, ac.currentTime, 2.5);
    }
  }
  function play(name, o = {}) {
    if (window.__sfxTap) window.__sfxTap(name, o);     // the video render (tools/video_render.mjs) logs the cues to mix them later
    if (!ac || muted || !buffers[name]) return;
    if (MODE === 'soft') o = { ...o, gain: (o.gain ?? 1) * 0.7 };
    const s = ac.createBufferSource(); s.buffer = buffers[name];
    if (o.rate) s.playbackRate.value = o.rate;
    const g = ac.createGain(); g.gain.value = o.gain ?? 1;
    let node = g;
    if (o.pan !== undefined && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); node = p; }
    s.connect(g); node.connect(fxGain); s.start(ac.currentTime + (o.delay || 0));
  }
  // Runs of notes (clacks, ticks) read as toy-like in a serious deck: each run is now one discreet sound.
  function clacks(n = 6, gap = 0.045, gain = 0.5) { play('swish', { gain: Math.min(0.22, gain * 0.6) }); }
  function ticks(n = 6, gap = 0.06, gain = 0.4) { play('tick', { gain: Math.min(0.25, gain * 0.7) }); }
  function bed(level) { if (bedGain && !muted) bedGain.gain.setTargetAtTime(level ?? bedLevel, ac.currentTime, 1.2); }
  function toggle() {
    if (MODE === 'off') return true;
    muted = !muted;
    if (bedGain) bedGain.gain.setTargetAtTime(muted ? 0 : bedLevel, ac.currentTime, 0.4);
    return muted;
  }
  return { unlock, play, clacks, ticks, bed, toggle, off: MODE === 'off', get muted() { return muted; }, get loaded() { return Object.keys(buffers).length; }, get started() { return started && ac && ac.state === 'running'; } };
})();
// A run of data blips (packets, vectors, rows arriving).
SFX.datas = (n = 6, gap = 0.06, gain = 0.25) => { SFX.play('data', { gain: Math.min(0.2, gain * 0.8) }); };
// Nodes snapping into place (box frames, graph nodes).
SFX.nodes = (n = 4, gap = 0.07, gain = 0.3) => { SFX.play('node', { gain: Math.min(0.22, gain * 0.8) }); };
