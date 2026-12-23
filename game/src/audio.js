// Tiny WebAudio synth: engine hum, countdown beeps, item jingles. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function beep(freq, dur = 0.14, type = 'square', vol = 0.12, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    countdown(final) { beep(final ? 880 : 440, final ? 0.4 : 0.16, 'square', 0.14); },
    item() { beep(660, 0.1); beep(990, 0.14, 'square', 0.12, 0.09); },
    boost() { beep(220, 0.3, 'sawtooth', 0.1); beep(440, 0.3, 'sawtooth', 0.08, 0.08); },
    spin() { beep(700, 0.35, 'triangle', 0.14); beep(350, 0.35, 'triangle', 0.12, 0.12); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.28, 'square', 0.12, i * 0.16)); },
    engine(speedRatio, racing) {
      if (!ctx || !engine) return;
      engine.frequency.value = 55 + Math.abs(speedRatio) * 165;
      engineGain.gain.value = muted || !racing ? 0 : 0.028 + Math.abs(speedRatio) * 0.03;
    },
  };
}
