// Synthesized garden sounds with Web Audio: no audio files, nothing to download.
export function makeSoundBox() {
  let context = null; let muted = false;
  function ensureContext() {
    if (!context && typeof AudioContext !== 'undefined') context = new AudioContext();
    if (context && context.state === 'suspended') context.resume();
    return context;
  }
  function tone(freq, at, length, type = 'sine', gain = 0.12) {
    const ctx = ensureContext(); if (!ctx || muted) return;
    const osc = ctx.createOscillator(); const amp = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + length);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + length + 0.02);
  }
  function noise(at, length, gain = 0.06) {
    const ctx = ensureContext(); if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const amp = ctx.createGain(); amp.gain.value = gain;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(ctx.currentTime + at);
  }
  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    play(event) {
      if (event === 'step') { noise(0, 0.07, 0.035); tone(210, 0, 0.06, 'triangle', 0.03); }
      else if (event === 'bump') tone(95, 0, 0.12, 'square', 0.05);
      else if (event === 'gateShut') { tone(140, 0, 0.16, 'square', 0.07); tone(105, 0.05, 0.18, 'square', 0.06); }
      else if (event === 'wait') tone(330, 0, 0.09, 'sine', 0.05);
      else if (event === 'lever') { noise(0, 0.2, 0.08); tone(520, 0.02, 0.1, 'triangle', 0.07); tone(780, 0.12, 0.12, 'triangle', 0.07); }
      else if (event === 'key') { tone(880, 0, 0.14); tone(1318, 0.1, 0.2); }
      else if (event === 'star') { tone(1046, 0, 0.12); tone(1568, 0.08, 0.16); }
      else if (event === 'gearWarn') { noise(0, 0.25, 0.07); tone(196, 0, 0.22, 'triangle', 0.08); }
      else if (event === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.3, 'triangle', 0.11));
      else if (event === 'denied') tone(160, 0, 0.12, 'square', 0.05);
    },
  };
}
