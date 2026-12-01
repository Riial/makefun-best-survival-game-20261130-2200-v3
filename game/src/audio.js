// Tiny WebAudio synth: wind, fire crackle, pickups, hits, and rescue. No audio files.
export function createAudio() {
  let ctx = null; let master = null; let wind = null;
  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
      const len = ctx.sampleRate * 2; const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.025 * white) / 1.025; data[i] = last * 3.2; }
      wind = ctx.createBufferSource(); wind.buffer = buffer; wind.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      const gain = ctx.createGain(); gain.gain.value = 0.05;
      wind.connect(filter); filter.connect(gain); gain.connect(master); wind.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime; const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t + dur);
  }
  function noise(dur, vol = 0.3, freq = 900) {
    if (!ensure()) return;
    const len = Math.floor(ctx.sampleRate * dur); const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0); for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(master); src.start();
  }
  return {
    unlock: ensure,
    setMuted(muted) { if (master) master.gain.value = muted ? 0 : 0.16; },
    play(name) {
      if (name === 'pickup') { tone(660, 0.09, 'triangle', 0.35); tone(880, 0.12, 'triangle', 0.25); }
      else if (name === 'craft') { noise(0.12, 0.25, 1200); tone(520, 0.16, 'triangle', 0.3); }
      else if (name === 'hit') { noise(0.16, 0.5, 500); tone(120, 0.18, 'sawtooth', 0.35, -50); }
      else if (name === 'swing') noise(0.08, 0.18, 1600);
      else if (name === 'eat') { tone(240, 0.1, 'triangle', 0.3); tone(320, 0.12, 'triangle', 0.25); }
      else if (name === 'heal') tone(740, 0.22, 'sine', 0.3, 160);
      else if (name === 'fire') noise(0.25, 0.3, 700);
      else if (name === 'wolves') tone(180, 0.5, 'sawtooth', 0.16, -60);
      else if (name === 'bear') { tone(82, 0.55, 'sawtooth', 0.45, -25); noise(0.3, 0.3, 300); }
      else if (name === 'signal') { tone(520, 0.2, 'triangle', 0.35); tone(780, 0.3, 'triangle', 0.3); }
      else if (name === 'win') { tone(523, 0.22, 'triangle', 0.35); tone(659, 0.22, 'triangle', 0.35); tone(784, 0.4, 'triangle', 0.35); }
      else if (name === 'lose') tone(220, 0.7, 'sawtooth', 0.3, -140);
      else if (name === 'deny') tone(160, 0.12, 'square', 0.18);
      else if (name === 'dodge') noise(0.1, 0.2, 1100);
      else if (name === 'wall') noise(0.22, 0.4, 420);
    },
  };
}
