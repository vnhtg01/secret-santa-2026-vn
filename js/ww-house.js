// =============================================================
//  MA SÓI — phần hiện trong từng nhà
//  (bốc vai giả · lá bài vai · gợi ý phe người · bảng đoán của sói)
// =============================================================
const WWHouse = (() => {
  const ROLL_ORDER = ["villager", "seer", "wolf", "sheriff", "fool", "villager", "wolf"];
  let unsub = null, timer = null;

  const nameOf = (id) => { const p = playerById(id); return `${p.emoji} ${esc(p.name)}`; };
  const fmtLeft = (ms) => {
    const m = Math.ceil(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    return (d ? d + " ngày " : "") + (h ? h + " giờ " : "") + (m % 60) + " phút";
  };
  const hintTime = () => new Date(WW.hintsAt);
  const hintLabel = () => { const t = hintTime(); return `${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")} ngày ${t.getDate()}/${t.getMonth() + 1}`; };

  function stop() { unsub && unsub(); unsub = null; clearInterval(timer); timer = null; }

  // ---------- khung chính ----------
  function render(box, id, data) {
    stop();
    const ww = data.ww;
    if (!ww) { box.innerHTML = ""; return; }
    const rollKey = `ss26_wwroll_${ASSIGNMENTS.version}_${id}`;
    const rolled = localStorage.getItem(rollKey) === "1";
    box.innerHTML = `
      <h3 class="ww-title">🐺 Ma sói</h3>
      ${rolled ? "" : `
        <div class="ww-roll" id="wwRollBox">
          <div class="ww-slot" id="wwSlot">❓</div>
          <p>Mỗi người được bốc vai <b>1 lần duy nhất</b>. Che màn hình lại nhé! 🙈</p>
          <button class="px-btn gold" id="wwRoll">🎲 Bốc vai</button>
        </div>`}
      <div class="ww-card ${rolled ? "" : "hidden"}" id="wwCard">
        <div class="ww-back" id="wwBack">🃏<span>Bấm để lật lá bài vai<br/><small>(nhớ che màn hình!)</small></span></div>
        <div class="ww-front hidden" id="wwFront"></div>
      </div>`;

    if (!rolled) $("#wwRoll").onclick = () => roll(id, ww.role, () => {
      localStorage.setItem(rollKey, "1");
      $("#wwRollBox").remove();
      $("#wwCard").classList.remove("hidden");
      flip(true, id, data);
    });
    $("#wwBack").onclick = () => flip(true, id, data);
  }

  // ---------- hiệu ứng bốc vai (vai thật đã định sẵn) ----------
  function roll(id, role, done) {
    const slot = $("#wwSlot");
    $("#wwRoll").disabled = true;
    let i = 0, delay = 60;
    const step = () => {
      const r = ROLL_ORDER[i++ % ROLL_ORDER.length];
      slot.textContent = ROLE_INFO[r].icon;
      slot.classList.remove("tick"); void slot.offsetWidth; slot.classList.add("tick");
      Sfx.click();
      delay *= 1.13;
      if (delay < 420) setTimeout(step, delay);
      else {
        setTimeout(() => {
          slot.textContent = ROLE_INFO[role].icon;
          slot.classList.add("land");
          role === "wolf" || role === "fool" ? Sfx.evil() : Sfx.fanfare();
          setTimeout(done, 1100);
        }, 300);
      }
    };
    step();
  }

  // ---------- lật bài ----------
  function flip(open, id, data) {
    $("#wwBack").classList.toggle("hidden", open);
    $("#wwFront").classList.toggle("hidden", !open);
    if (!open) { stop(); return; }
    const info = ROLE_INFO[data.ww.role];
    $("#wwFront").innerHTML = `
      <div class="ww-role ${info.team}">
        <span class="ww-icon">${info.icon}</span>
        <div><b>${info.name}</b><small>${TEAM_NAME[info.team]}</small></div>
        <button class="px-btn ghost small" id="wwHide">🙈 Úp bài</button>
      </div>
      <p class="ww-goal">${esc(info.goal)}</p>
      <div id="wwExtra"></div>`;
    $("#wwHide").onclick = () => flip(false, id, data);
    if (info.team === "village") villageExtra(data.ww);
    if (data.ww.role === "wolf") wolfExtra(id, data.ww);
    if (data.ww.role === "chief") $("#wwExtra").innerHTML = `<p class="ww-note">👉 Bảng trọng tài: <a href="show.html">show.html</a> → “🐺 Trọng tài Ma sói”.</p>`;
  }

  // ---------- phe người: gợi ý mở theo giờ ----------
  function villageExtra(ww) {
    const el = $("#wwExtra");
    const draw = () => {
      const left = hintTime() - Date.now();
      if (left > 0) {
        el.innerHTML = `<div class="ww-hint locked">💡 Trưởng làng có <b>2 gợi ý</b> cho bạn.<br/>Tự mở lúc <b>${hintLabel()}</b> (còn ${fmtLeft(left)}) 🔒</div>`;
        return;
      }
      clearInterval(timer); timer = null;
      el.innerHTML = `
        <div class="ww-hint">💡 <b>Gợi ý của trưởng làng</b>
          <p>🐺 Trong 3 người này có <b>1 con sói</b>: ${ww.hints.wolf.map(nameOf).join(", ")}</p>
          <p>🤪 <b>Thằng khờ</b> là 1 trong 3 người: ${ww.hints.fool.map(nameOf).join(", ")}</p>
        </div>
        <p class="ww-note">🎯 Nhớ: nhiệm vụ trong cuộn giấy phải làm <b>trước mặt trưởng làng</b> thì mới được tính!</p>`;
    };
    draw();
    timer = setInterval(draw, 30000);
  }

  // ---------- sói: manh mối + đoán + giết ----------
  function wolfExtra(id, ww) {
    const pendKey = `ss26_wwpend_${ASSIGNMENTS.version}_${id}`;
    const pend = () => { try { return JSON.parse(localStorage.getItem(pendKey)) || []; } catch { return []; } };
    const setPend = (a) => localStorage.setItem(pendKey, JSON.stringify(a));
    let st = { guesses: [], left: WW.wolfGuesses, kill: 0, dead: [], done: [], seq: -1, epoch: 0 };
    let online = false, live = false;
    setTimeout(() => (live = true), 2500); // tin cũ phát lại lúc mới mở thì không kêu

    const el = $("#wwExtra");
    const others = PLAYERS.filter((p) => p.id !== id);
    const opts = (list) => `<option value="">— chọn người —</option>` + list.map((p) => `<option value="${p.id}">${p.emoji} ${esc(p.name)}</option>`).join("");

    function draw() {
      const pending = pend().filter((x) => !st.done.includes(x.nonce));
      setPend(pending);
      const guessed = Object.fromEntries(st.guesses.map((g) => [g.k, g]));
      const pendK = Object.fromEntries(pending.filter((x) => x.t === "guess").map((x) => [x.k, x]));
      const left = st.left - pending.filter((x) => x.t === "guess").length;
      el.innerHTML = `
        <div class="ww-net ${online ? "on" : ""}">${online ? "🟢 Đã kết nối với trưởng làng" : "🟠 Đang kết nối…"}</div>
        <h4>🔎 3 manh mối nhiệm vụ <small>(còn <b>${Math.max(0, left)}</b>/${WW.wolfGuesses} lượt đoán)</small></h4>
        ${ww.clues.map((c, i) => {
          const g = guessed[c.k], p = pendK[c.k];
          let foot;
          if (g) foot = `<div class="ww-res ${g.correct ? "ok" : "no"}">Bạn đoán ${nameOf(g.guess)}: ${g.correct ? "✅ ĐÚNG! " + (g.chief ? "Đó là nhiệm vụ của trưởng làng 👑 → bạn được giết 1 người!" : "Người đó đã chết ☠️") : "❌ Sai rồi"}</div>`;
          else if (p) foot = `<div class="ww-res wait">⏳ Đã gửi: ${nameOf(p.guess)}. Đang chờ trưởng làng xác nhận…</div>`;
          else if (left > 0) foot = `<div class="ww-guess"><select data-k="${c.k}">${opts(others)}</select><button class="px-btn small" data-go="${c.k}">🎯 Đoán</button></div>`;
          else foot = "";
          return `<div class="ww-clue"><span>#${i + 1}</span> ${esc(c.text)}${foot}</div>`;
        }).join("")}
        ${st.kill > 0 ? `
          <div class="ww-kill">
            <h4>🔪 Bạn được giết 1 người!</h4>
            ${pending.some((x) => x.t === "kill") ? `<p>⏳ Đang chờ trưởng làng xác nhận…</p>` :
              `<div class="ww-guess"><select id="wwKillSel">${opts(others.filter((p) => !st.dead.includes(p.id) && p.id !== ww.chief))}</select><button class="px-btn small" id="wwKillGo">🔪 Giết</button></div>`}
          </div>` : ""}
        ${st.info ? `<div class="ww-info">🤝 Hai sói đã tìm ra nhau! <b>${ROLE_INFO[st.info.role].icon} ${ROLE_INFO[st.info.role].name}</b> là <b>${nameOf(st.info.id)}</b></div>` :
          `<p class="ww-note">🤝 Tìm ra con sói còn lại? Hai bạn cùng tới gặp trưởng làng để được biết <b>cảnh sát trưởng</b> hoặc <b>thằng khờ</b> là ai.</p>`}
        ${st.note ? `<p class="ww-note">⚠️ ${esc(st.note)}</p>` : ""}
        ${st.dead.length ? `<p class="ww-note">☠️ Đã chết: ${st.dead.map(nameOf).join(", ")}</p>` : ""}`;

      el.querySelectorAll("[data-go]").forEach((b) => (b.onclick = async () => {
        const k = +b.dataset.go, sel = el.querySelector(`select[data-k="${k}"]`);
        if (!sel.value) return;
        const clue = ww.clues.find((c) => c.k === k);
        if (!confirm(`Đoán nhiệm vụ “${clue.text}” là của ${playerById(sel.value).name}?\nMỗi sói chỉ có ${WW.wolfGuesses} lượt!`)) return;
        const msg = { t: "guess", nonce: Net.nonce(), k, guess: sel.value, from: id };
        setPend([...pend(), msg]); draw(); Sfx.click();
        if (!(await Net.pub(ww.up, msg, ww.key))) alert("Không gửi được, kiểm tra mạng rồi thử lại 🙏");
      }));
      const kg = $("#wwKillGo");
      if (kg) kg.onclick = async () => {
        const t = $("#wwKillSel").value;
        if (!t || !confirm(`Giết ${playerById(t).name}?`)) return;
        const msg = { t: "kill", nonce: Net.nonce(), target: t, from: id };
        setPend([...pend(), msg]); draw(); Sfx.evil();
        if (!(await Net.pub(ww.up, msg, ww.key))) alert("Không gửi được, kiểm tra mạng rồi thử lại 🙏");
      };
    }
    draw();
    unsub = Net.sub(ww.down, ww.key, (m) => {
      if (m.t !== "status") return;
      if ((m.epoch || 0) < (st.epoch || 0) || ((m.epoch || 0) === (st.epoch || 0) && m.seq < st.seq)) return;
      const before = JSON.stringify(st.guesses);
      st = m;
      if (live && JSON.stringify(st.guesses) !== before && st.guesses.length) { const g = st.guesses[st.guesses.length - 1]; g.correct ? Sfx.fanfare() : Sfx.error(); }
      draw();
    }, (on) => { online = on; draw(); });
  }

  return { render, stop };
})();
