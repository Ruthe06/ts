/* Sparrow sounds, made in the browser: wing beats and chirps. No audio files.
   Browsers stay silent until the visitor's first click, tap or key press. */
window.TownSparrow = window.TownSparrow || {};
(() => {
  const { TownSparrow } = window;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rand = (a, b) => a + Math.random() * (b - a);
  let ctx, out, noise, voices = 0;

  const unlock = () => {
    if (!ctx) {
      ctx = new Context();
      const limit = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = 1.6;
      out.connect(limit).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  };
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((type) => window.addEventListener(type, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (ctx && document.hidden) ctx.suspend().catch(() => {}); else if (ctx) ctx.resume().catch(() => {}); });

  const lane = (x, volume) => {
    const gain = ctx.createGain();
    gain.gain.value = volume;
    if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-0.8, Math.min(0.8, (x / window.innerWidth) * 2 - 1)); gain.connect(pan).connect(out); } else gain.connect(out);
    return gain;
  };
  const chirp = (to, at) => {
    const tone = ctx.createOscillator(), env = ctx.createGain(), top = rand(4300, 5400), length = rand(0.05, 0.085);
    tone.frequency.setValueAtTime(top * 0.72, at);
    tone.frequency.exponentialRampToValueAtTime(top, at + length * 0.35);
    tone.frequency.exponentialRampToValueAtTime(top * 0.62, at + length);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(0.16, at + length * 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(env).connect(to);
    tone.start(at); tone.stop(at + length + 0.02);
  };
  /* Wing beats: short puffs of air that fade as the bird gets away */
  const beats = (to, at, count) => {
    const source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), env = ctx.createGain();
    source.buffer = noise; source.loop = true;
    tone.type = 'bandpass'; tone.Q.value = 0.9;
    env.gain.setValueAtTime(0.0001, at);
    let t = at;
    for (let i = 0; i < count; i += 1) {
      const loud = 0.75 * (1 - i / count) ** 1.3 + 0.02, gap = 0.058 + i * 0.0022;
      tone.frequency.setValueAtTime(rand(900, 1300), t);
      tone.frequency.linearRampToValueAtTime(420, t + gap * 0.9);
      env.gain.linearRampToValueAtTime(loud, t + gap * 0.28);
      env.gain.linearRampToValueAtTime(loud * 0.08, t + gap * 0.95);
      t += gap;
    }
    env.gain.linearRampToValueAtTime(0.0001, t + 0.04);
    source.connect(tone).connect(env).connect(to);
    source.start(at, Math.random() * 0.8); source.stop(t + 0.06);
    return t - at;
  };
  const ready = () => ctx && !document.hidden && voices < 6;
  const hold = (seconds) => { voices += 1; setTimeout(() => { voices -= 1; }, seconds * 1000); };

  TownSparrow.sound = {
    /* x is the bird's position on screen, volume runs from 0 to 1 */
    flight(x, volume = 1, call = true) {
      if (!ready()) return;
      const to = lane(x, volume), at = ctx.currentTime + 0.01;
      hold(beats(to, at, Math.round(rand(11, 16))));
      if (call) for (let i = 0, n = Math.round(rand(1, 3)); i < n; i += 1) chirp(to, at + 0.04 + i * rand(0.1, 0.16));
    },
    call(x, volume = 0.8) {
      if (!ready()) return;
      const to = lane(x, volume), at = ctx.currentTime + 0.01;
      chirp(to, at); chirp(to, at + 0.13); chirp(to, at + 0.24);
      hold(0.35);
    },
    /* one syllable of sparrow talk */
    word(x, volume = 0.45) {
      if (!ready()) return;
      chirp(lane(x, volume), ctx.currentTime + 0.01);
      hold(0.12);
    },
    get state() { return ctx ? ctx.state : 'locked'; },
    get playing() { return voices; },
  };
})();
