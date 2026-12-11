// Âm thanh 8-bit tạo bằng WebAudio (không cần file mp3)
const Sfx = (() => {
  let ac = null;
  let muted = localStorage.getItem("ss26_muted") === "1";
  const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());

  function tone(freq, dur = 0.12, type = "square", vol = 0.06, delay = 0) {
    if (muted) return;
    try {
      const a = ctx();
      const t = a.currentTime + delay;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {}
  }
  const N = { C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047, G4: 392, C4: 262 };

  return {
    get muted() { return muted; },
    ctx,
    toggle() { muted = !muted; localStorage.setItem("ss26_muted", muted ? "1" : "0"); window.Music && Music.sync(); return muted; },
    click() { tone(880, 0.05, "square", 0.04); },
    step() { tone(140 + Math.random() * 30, 0.03, "triangle", 0.03); },
    knock() { tone(180, 0.07, "square", 0.09); tone(160, 0.07, "square", 0.09, 0.14); },
    error() { tone(200, 0.15, "sawtooth", 0.06); tone(140, 0.25, "sawtooth", 0.06, 0.15); },
    door() { tone(330, 0.08, "triangle", 0.06); tone(494, 0.12, "triangle", 0.06, 0.08); },
    hit() { tone(90, 0.12, "sawtooth", 0.08); },
    poof() { for (let i = 0; i < 6; i++) tone(300 + i * 120, 0.06, "square", 0.04, i * 0.03); },
    boom() { tone(80, 0.3, "sawtooth", 0.07); tone(1200, 0.08, "square", 0.03, 0.05); },
    evil() { [330, 311, 294, 277].forEach((f, i) => tone(f, 0.18, "sawtooth", 0.06, i * 0.18)); },
    jingle() {
      const s = ["E5", "E5", "E5", "_", "E5", "E5", "E5", "_", "E5", "G5", "C5", "D5", "E5"];
      const d = [1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 1.5, 0.5, 3];
      let t = 0;
      s.forEach((n, i) => { if (n !== "_") tone(N[n], 0.16 * d[i], "square", 0.05, t); t += 0.16 * (d[i] || 0.5); });
    },
    // sấm: tiếng nổ rền bằng nhiễu nâu qua bộ lọc
    thunder() {
      if (muted) return;
      try {
        const a = ctx(), len = 3, sr = a.sampleRate;
        const buf = a.createBuffer(1, sr * len, sr), d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
        const src = a.createBufferSource(); src.buffer = buf;
        const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
        const g = a.createGain(), t = a.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.9, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        src.connect(lp).connect(g).connect(a.destination);
        src.start(t); src.stop(t + len);
      } catch {}
    },
    fanfare() {
      ["C5", "E5", "G5", "C6", "G5", "C6"].forEach((n, i) => tone(N[n], i === 5 ? 0.5 : 0.14, "square", 0.05, i * 0.14));
    },
  };
})();
