// =============================================================
//  NHẠC NỀN GIÁNG SINH — hộp nhạc (music box) tạo bằng WebAudio
//  Các bài đều là nhạc cổ điển hết bản quyền (public domain).
//  Trình duyệt chỉ cho phát nhạc sau cú bấm/chạm đầu tiên.
//  🎵 bật/tắt nhạc · 🔊/🔇 tắt toàn bộ âm thanh
// =============================================================
const Music = (() => {
  // ---- bài hát: mel = [nốt, số phách], chords = [hợp âm, số phách] ----
  const SONGS = [
    {
      name: "Silent Night", bpm: 92, bar: 3,
      mel: [
        ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["D5", 2], ["D5", 1], ["B4", 3], ["C5", 2], ["C5", 1], ["G4", 3],
        ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1], ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
        ["D5", 2], ["D5", 1], ["F5", 1.5], ["D5", 0.5], ["B4", 1], ["C5", 3], ["E5", 3],
        ["C5", 1.5], ["G4", 0.5], ["E4", 1], ["G4", 1.5], ["F4", 0.5], ["D4", 1], ["C4", 6],
      ],
      chords: "C C C C G G C C F F C C F F C C G G C C C G C C",
    },
    {
      name: "Jingle Bells", bpm: 112, bar: 4,
      mel: [
        ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
        ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
        ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
        ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
        ["F5", 1], ["F5", 1], ["F5", 1], ["F5", 1], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
        ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
      ],
      chords: "C C C C F C D G C C C C F C G C",
    },
    {
      name: "We Wish You a Merry Christmas", bpm: 120, bar: 3, pickup: 1,
      mel: [
        ["G4", 1],
        ["C5", 1], ["C5", 0.5], ["D5", 0.5], ["C5", 0.5], ["B4", 0.5], ["A4", 1], ["A4", 1], ["A4", 1],
        ["D5", 1], ["D5", 0.5], ["E5", 0.5], ["D5", 0.5], ["C5", 0.5], ["B4", 1], ["G4", 1], ["G4", 1],
        ["E5", 1], ["E5", 0.5], ["F5", 0.5], ["E5", 0.5], ["D5", 0.5], ["C5", 1], ["A4", 1], ["G4", 0.5], ["G4", 0.5],
        ["A4", 1], ["D5", 1], ["B4", 1], ["C5", 3],
      ],
      chords: "C F D G C F G C",
    },
  ];
  // hợp âm: nốt trầm + 2 nốt đệm
  const CH = {
    C: ["C3", "E4", "G4"], F: ["F3", "A4", "C5"], G: ["G2", "B3", "D4"], D: ["D3", "F#4", "A4"],
  };
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freq = (n) => {
    const m = /^([A-G])(#|b)?(\d)$/.exec(n);
    const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  };

  // biên dịch bài hát thành danh sách sự kiện {t (phách), f, v, len}
  const compiled = SONGS.map((s) => {
    const ev = [];
    let t = 0;
    s.mel.forEach(([n, d]) => { ev.push({ t, f: freq(n), v: 0.22, len: 1.8 }); t += d; });
    let ct = s.pickup || 0;
    s.chords.split(/\s+/).forEach((c) => {
      const [root, a, b] = CH[c];
      ev.push({ t: ct, f: freq(root), v: 0.13, len: 2.6, bass: true });
      for (let k = 1; k < s.bar; k++) {
        ev.push({ t: ct + k, f: freq(a), v: 0.045, len: 1 });
        ev.push({ t: ct + k, f: freq(b), v: 0.045, len: 1 });
      }
      ct += s.bar;
    });
    ev.sort((x, y) => x.t - y.t);
    return { ...s, ev, beats: Math.max(t, ct) };
  });

  let on = localStorage.getItem("ss26_music") !== "0";
  let ac = null, master = null, timer = null, playing = false;
  let songIdx = (Math.random() * compiled.length) | 0, evIdx = 0, t0 = 0;

  function setup() {
    if (master) return;
    ac = Sfx.ctx();
    master = ac.createGain();
    master.gain.value = 0;
    // vang nhẹ: delay có phản hồi
    const delay = ac.createDelay(1);
    delay.delayTime.value = 0.32;
    const fb = ac.createGain(); fb.gain.value = 0.28;
    const wet = ac.createGain(); wet.gain.value = 0.22;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3200;
    master.connect(lp);
    lp.connect(ac.destination);
    lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(ac.destination);
  }

  // một nốt hộp nhạc: sin + bồi âm, tắt dần
  function note(f, t, v, len, bass) {
    const parts = bass ? [[1, 1, "triangle"]] : [[1, 1, "sine"], [2.001, 0.28, "sine"], [3.003, 0.08, "sine"]];
    parts.forEach(([mul, amp, type], i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.value = f * mul;
      const dur = len / (i + 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }

  function tick() {
    const s = compiled[songIdx], spb = 60 / s.bpm, now = ac.currentTime;
    while (evIdx < s.ev.length) {
      const e = s.ev[evIdx], at = t0 + e.t * spb;
      if (at > now + 0.6) break;
      if (at >= now - 0.05) note(e.f, at, e.v, e.len, e.bass);
      evIdx++;
    }
    // hết bài: nghỉ 3 giây rồi sang bài tiếp
    if (evIdx >= s.ev.length && now > t0 + s.beats * spb + 3) {
      songIdx = (songIdx + 1) % compiled.length;
      evIdx = 0;
      t0 = now + 0.2;
    }
    // tab bị ẩn lâu: bỏ qua phần đã trôi qua
    if (now - (t0 + (s.ev[evIdx]?.t ?? 0) * spb) > 2) { evIdx = 0; t0 = now + 0.2; }
  }

  function start() {
    if (playing || !on || Sfx.muted) return;
    try {
      setup();
      if (ac.state === "suspended") ac.resume();
      playing = true;
      evIdx = 0;
      t0 = ac.currentTime + 0.3;
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.setTargetAtTime(0.9, ac.currentTime, 0.6);
      timer = setInterval(tick, 120);
      tick();
    } catch {}
  }
  function stop() {
    if (!playing) return;
    playing = false;
    clearInterval(timer);
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, 0.15);
    songIdx = (songIdx + 1) % compiled.length;
  }
  const sync = () => (on && !Sfx.muted ? start() : stop());

  // bắt đầu sau cú bấm/chạm/gõ phím đầu tiên (luật của trình duyệt)
  const kick = () => { sync(); if (playing) ["pointerdown", "keydown", "touchstart"].forEach((e) => removeEventListener(e, kick)); };
  ["pointerdown", "keydown", "touchstart"].forEach((e) => addEventListener(e, kick));

  // nút 🎵 (nếu trang có)
  addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("musicBtn");
    if (!b) return;
    const paint = () => { b.style.opacity = on ? 1 : 0.45; b.title = on ? "Tắt nhạc" : "Bật nhạc"; };
    paint();
    b.addEventListener("click", () => { on = !on; localStorage.setItem("ss26_music", on ? "1" : "0"); paint(); sync(); });
  });

  return { sync, get on() { return on; } };
})();
