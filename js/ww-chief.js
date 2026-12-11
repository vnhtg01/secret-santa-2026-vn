// =============================================================
//  MA SÓI — phía trưởng làng (dùng trong show.html)
//    WWChief.open(SHOW)   bảng trọng tài trên điện thoại
//    WWTV.open(SHOW)      chiếu lên TV (không lộ vai)
//    WWSummary.html(SHOW) tổng kết sau show tặng quà
// =============================================================
const WWStore = (() => {
  const key = () => "ss26_ww_" + ASSIGNMENTS.version;
  const fresh = () => ({
    epoch: Math.floor(Date.now() / 1000) - 5, seq: 0,
    dead: {}, done: {}, seer: [], guesses: {}, kills: {}, nonces: {}, notes: {},
    partner: null, vote: null, voted: [], shot: null, winner: null, reason: "", log: [],
  });
  const load = () => { try { return JSON.parse(localStorage.getItem(key())) || null; } catch { return null; } };
  return { key, fresh, load, save: (s) => localStorage.setItem(key(), JSON.stringify(s)) };
})();

const wwName = (id) => { const p = playerById(id); return p ? `${p.emoji} ${esc(p.name)}` : "?"; };
const WIN_TEXT = {
  village: { icon: "🧑‍🌾", title: "PHE NGƯỜI THẮNG!", cls: "village" },
  wolf: { icon: "🐺", title: "PHE SÓI THẮNG!", cls: "wolf" },
  fool: { icon: "🤪", title: "THẰNG KHỜ THẮNG!", cls: "fool" },
};

// =============================================================
//  BẢNG TRỌNG TÀI
// =============================================================
const WWChief = (() => {
  let S, W, st, tab = "people", online = {}, voteSel = null;
  const ids = () => PLAYERS.map((p) => p.id);
  const role = (id) => W.roles[id];
  const team = (id) => ROLE_INFO[role(id)].team;
  const who = (r) => ids().filter((id) => role(id) === r);
  const chief = () => who("chief")[0];
  const wolves = () => who("wolf");
  const village = () => ids().filter((id) => team(id) === "village");
  const alive = (id) => !st.dead[id];
  const owner = (k) => Object.values(W.clues).flat().find((c) => c.k === k);

  function log(text) { st.log.unshift({ t: Date.now(), text }); }
  function commit() {
    st.seq++;
    WWStore.save(st);
    render();
    broadcast();
  }

  // ---------- gửi trạng thái cho sói + TV ----------
  // gộp các thay đổi liên tiếp, chỉ gửi kênh nào thật sự có thay đổi (ntfy giới hạn số tin)
  let bTimer = null;
  const lastSent = {};
  function broadcast() { clearTimeout(bTimer); bTimer = setTimeout(sendNow, 900); }
  function sendNow() {
    const dead = Object.keys(st.dead);
    const send = (topic, key, body) => {
      const sig = JSON.stringify(body);
      if (lastSent[topic] === sig) return;
      lastSent[topic] = sig;
      Net.pub(topic, { ...body, epoch: st.epoch, seq: st.seq }, key);
    };
    for (const w of wolves()) {
      const g = st.guesses[w] || [];
      send(W.down[w], W.keys[w], {
        t: "status", guesses: g.map(({ k, guess, correct, chief }) => ({ k, guess, correct, chief })),
        left: WW.wolfGuesses - g.length, kill: st.kills[w] || 0, dead,
        done: Object.keys(st.nonces).filter((n) => st.nonces[n] === w),
        info: st.partner && st.partner.info, note: st.notes[w] || "", e: st.epoch,
      });
    }
    send(W.tv.topic, W.tv.key, {
      t: "tv", dead: st.dead, voted: st.voted, shot: st.shot, winner: st.winner, reason: st.reason,
      roles: st.winner ? W.roles : null, e: st.epoch,
    });
  }

  // ---------- tin từ máy sói ----------
  function onWolfMsg(w, m, time) {
    if (time < st.epoch || !m.nonce || st.nonces[m.nonce]) return;
    st.nonces[m.nonce] = w;
    const pn = playerById(w).name;
    if (st.winner) { st.notes[w] = "Ván đã kết thúc."; return commit(); }
    if (!alive(w)) { st.notes[w] = "Bạn đã chết nên không đoán/giết được nữa ☠️"; log(`🐺 ${pn} (đã chết) gửi lệnh: bị từ chối`); return commit(); }
    if (m.t === "guess") {
      const g = (st.guesses[w] ||= []);
      const c = W.clues[w].find((x) => x.k === m.k);
      if (!c || g.length >= WW.wolfGuesses || g.some((x) => x.k === m.k)) { st.notes[w] = "Lượt đoán không hợp lệ."; return commit(); }
      const correct = c.owner === m.guess, isChief = correct && c.owner === chief();
      g.push({ k: m.k, guess: m.guess, correct, chief: isChief, nonce: m.nonce });
      st.notes[w] = "";
      if (isChief) {
        st.kills[w] = (st.kills[w] || 0) + 1;
        log(`🐺 ${pn} đoán trúng nhiệm vụ của trưởng làng 👑 → được giết 1 người`);
        toast(`🐺 ${pn} đoán TRÚNG nhiệm vụ của bạn 👑<br/>Sói được giết 1 người!`, "wolf");
      } else if (correct) {
        const was = alive(m.guess);
        if (was) st.dead[m.guess] = { cause: "guess", by: w, t: Date.now() };
        log(`🐺 ${pn} đoán trúng nhiệm vụ của ${playerById(m.guess).name} → ☠️ ${was ? "chết" : "(đã chết từ trước)"}`);
        toast(`☠️ ${wwName(m.guess)} đã bị sói đoán trúng nhiệm vụ!<br/><small>Báo người đó: không được bàn bạc & vote nữa.</small>`, "dead");
      } else {
        log(`🐺 ${pn} đoán “${c.text}” là của ${playerById(m.guess).name} → ❌ sai`);
        toast(`🐺 ${pn} đoán sai 1 nhiệm vụ`, "");
      }
    } else if (m.t === "kill") {
      if (!(st.kills[w] > 0) || !m.target || m.target === chief() || !alive(m.target)) { st.notes[w] = "Lệnh giết không hợp lệ."; return commit(); }
      st.kills[w]--;
      st.dead[m.target] = { cause: "kill", by: w, t: Date.now() };
      st.notes[w] = "";
      log(`🔪 ${pn} giết ${playerById(m.target).name}`);
      toast(`🔪 Sói đã giết ${wwName(m.target)}!<br/><small>Báo người đó: không được bàn bạc & vote nữa.</small>`, "dead");
    }
    checkWin();
    commit();
  }

  function toast(html, cls) {
    const t = document.createElement("div");
    t.className = "ww-toast " + cls;
    t.innerHTML = html + `<button>OK</button>`;
    t.querySelector("button").onclick = () => t.remove();
    document.body.appendChild(t);
    navigator.vibrate && navigator.vibrate([200, 100, 200]);
    cls === "dead" ? Sfx.evil() : Sfx.knock();
  }

  // ---------- thắng / thua ----------
  function setWin(w, reason) { st.winner = w; st.reason = reason; log(`🏁 ${WIN_TEXT[w].title} ${reason}`); Sfx.fanfare(); }
  function checkWin() {
    if (st.winner) return;
    const v = village();
    if (v.length && v.every((id) => st.done[id])) setWin("village", "Phe người đã làm xong cả 5 nhiệm vụ!");
  }
  function resolveVote() {
    const voted = st.voted;
    if (voted.some((id) => role(id) === "fool")) return setWin("fool", `Cả làng vote trúng thằng khờ ${playerById(who("fool")[0]).name} 🤪`);
    const left = wolves().filter((w) => alive(w) && !voted.includes(w));
    if (left.length === 0) return setWin("village", "Không còn con sói nào!");
    if (left.length === 2) return setWin("wolf", "Không con sói nào bị vote!");
    const sh = who("sheriff")[0];
    if (!alive(sh) || voted.includes(sh)) return setWin("wolf", "Còn 1 sói, cảnh sát trưởng không bắn được nữa.");
    st.vote.phase = "shoot";
  }

  // ---------- giao diện ----------
  function open(show) {
    S = show; W = show.ww;
    st = WWStore.load() || WWStore.fresh();
    WWStore.save(st);
    scene.sleep = true;
    document.body.classList.add("ww-mode");
    const el = document.createElement("div");
    el.id = "wwPanel";
    document.body.appendChild(el);
    wolves().forEach((w) => Net.sub(W.up[w], W.keys[w], (m, time) => onWolfMsg(w, m, time), (on) => { online[w] = on; renderNet(); }));
    render();
    broadcast();
  }

  function renderNet() {
    const n = $("#wwNet");
    if (n) n.innerHTML = wolves().every((w) => online[w]) ? "🟢 Đang nghe máy 2 sói" : "🟠 Đang kết nối…";
  }

  function render() {
    const el = $("#wwPanel");
    const v = village(), doneN = v.filter((id) => st.done[id]).length;
    const brokenMission = v.some((id) => st.dead[id] && !st.done[id]);
    el.innerHTML = `
      <header class="wwp-head">
        <div><b>🐺 Trọng tài Ma sói</b><small id="wwNet"></small></div>
        <div class="wwp-stats">🎯 ${doneN}/${v.length} · ❤️ ${ids().filter((id) => id !== chief() && alive(id)).length}/8</div>
      </header>
      ${st.winner ? `<div class="wwp-win ${WIN_TEXT[st.winner].cls}">${WIN_TEXT[st.winner].icon} ${WIN_TEXT[st.winner].title}<small>${esc(st.reason)}</small></div>` : ""}
      ${brokenMission && !st.winner ? `<div class="wwp-warn">⚠️ Có người phe người đã chết khi chưa xong nhiệm vụ → phe người không thể thắng bằng nhiệm vụ nữa.</div>` : ""}
      <nav class="wwp-tabs">
        ${[["people", "👥 Dân"], ["seer", "🔮 Tiên tri"], ["wolf", "🐺 Sói"], ["vote", "🗳️ Vote"], ["log", "📜"]].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}
      </nav>
      <section class="wwp-body">${({ people, seer, wolf: wolfTab, vote, log: logTab })[tab]()}</section>
      <footer class="wwp-foot">
        <button class="px-btn ghost small" id="wwReset">⟲ Chơi lại từ đầu</button>
        <button class="px-btn ghost small" id="wwExit">⬅ Thoát</button>
      </footer>`;
    renderNet();
    el.querySelectorAll(".wwp-tabs button").forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); }));
    $("#wwReset").onclick = () => { if (confirm("Xoá toàn bộ tiến trình Ma sói và chơi lại?")) { st = WWStore.fresh(); commit(); } };
    $("#wwExit").onclick = () => location.reload();
    bind[tab] && bind[tab](el);
  }

  // ----- tab: dân làng -----
  function people() {
    return `<p class="wwp-hint">Tick ✅ khi bạn <b>tận mắt</b> thấy nhiệm vụ được làm. Bấm ☠️ để đánh dấu chết bằng tay.</p>` +
      PLAYERS.map((p) => {
        const r = ROLE_INFO[role(p.id)], isV = team(p.id) === "village", dead = st.dead[p.id];
        const mission = S.missions[p.id];
        return `<div class="wwp-row ${dead ? "dead" : ""}">
          <div class="wwp-who"><span>${r.icon}</span><div><b>${esc(p.name)}</b><small>${r.name}${dead ? " · ☠️ " + (dead.cause === "kill" ? "bị giết" : dead.cause === "manual" ? "chết" : "bị đoán trúng") : ""}</small></div></div>
          <div class="wwp-mis">${W.fake[p.id] ? "🎭 <i>giả:</i> " : ""}${esc(mission)}</div>
          <div class="wwp-act">
            ${isV ? `<label class="wwp-chk"><input type="checkbox" data-done="${p.id}" ${st.done[p.id] ? "checked" : ""} ${st.winner ? "disabled" : ""}/> ✅ Đã làm</label>` : ""}
            ${p.id !== chief() ? `<button class="px-btn ghost small" data-dead="${p.id}">${dead ? "↩ Hồi sinh" : "☠️"}</button>` : ""}
          </div>
        </div>`;
      }).join("");
  }
  const bind = {
    people(el) {
      el.querySelectorAll("[data-done]").forEach((c) => (c.onchange = () => {
        const id = c.dataset.done;
        if (c.checked) { st.done[id] = true; log(`✅ ${playerById(id).name} đã làm xong nhiệm vụ`); } else { delete st.done[id]; log(`↩ Bỏ tick nhiệm vụ của ${playerById(id).name}`); }
        checkWin(); commit();
      }));
      el.querySelectorAll("[data-dead]").forEach((b) => (b.onclick = () => {
        const id = b.dataset.dead;
        if (st.dead[id]) { delete st.dead[id]; log(`↩ ${playerById(id).name} sống lại`); }
        else { if (!confirm(`Đánh dấu ${playerById(id).name} đã chết?`)) return; st.dead[id] = { cause: "manual", t: Date.now() }; log(`☠️ ${playerById(id).name} chết (đánh dấu tay)`); }
        commit();
      }));
    },
    seer(el) {
      const go = $("#wwSeerGo");
      if (go) go.onclick = () => {
        const t = $("#wwSeerWho").value, tm = $("#wwSeerTeam").value;
        if (!t || !tm) return;
        const answer = team(t) === tm;
        st.seer.push({ target: t, team: tm, answer });
        log(`🔮 Tiên tri hỏi: ${playerById(t).name} là ${TEAM_NAME[tm]}? → ${answer ? "CÓ" : "KHÔNG"}`);
        commit();
      };
    },
    wolf(el) {
      el.querySelectorAll("[data-mguess]").forEach((b) => (b.onclick = () => {
        const [w, k] = b.dataset.mguess.split(":"), sel = el.querySelector(`select[data-mg="${b.dataset.mguess}"]`);
        if (!sel.value) return;
        onWolfMsg(w, { t: "guess", nonce: "m" + Net.nonce(), k: +k, guess: sel.value }, Date.now() / 1000);
      }));
      el.querySelectorAll("[data-mkill]").forEach((b) => (b.onclick = () => {
        const w = b.dataset.mkill, sel = el.querySelector(`select[data-mk="${w}"]`);
        if (!sel.value) return;
        onWolfMsg(w, { t: "kill", nonce: "m" + Net.nonce(), target: sel.value }, Date.now() / 1000);
      }));
      const pg = $("#wwPairGo");
      if (pg) pg.onclick = () => {
        const a = $("#wwPairA").value, b = $("#wwPairB").value;
        if (!a || !b || a === b) return;
        const ok = role(a) === "wolf" && role(b) === "wolf";
        if (!ok) { log(`🤝 ${playerById(a).name} + ${playerById(b).name} nhận là 2 sói → ❌ sai`); alert("❌ Không phải 2 con sói!"); return commit(); }
        st.partner = { found: true, info: null };
        log(`🤝 Hai sói đã tìm ra nhau`);
        commit();
      };
      el.querySelectorAll("[data-info]").forEach((b) => (b.onclick = () => {
        const r = b.dataset.info, id = who(r)[0];
        st.partner.info = { role: r, id };
        log(`🤝 Sói chọn biết ${ROLE_INFO[r].name}: ${playerById(id).name}`);
        commit();
      }));
    },
    vote(el) {
      el.querySelectorAll("[data-plus]").forEach((b) => (b.onclick = () => { const id = b.dataset.plus; st.vote.counts[id] = (st.vote.counts[id] || 0) + (+b.dataset.d); if (st.vote.counts[id] < 0) st.vote.counts[id] = 0; WWStore.save(st); render(); }));
      const start = $("#wwVoteStart");
      if (start) start.onclick = () => { st.vote = { phase: "input", counts: {}, pool: voteCandidates(), slots: 2, picked: [], round: 0 }; log("🗳️ Bắt đầu vote"); commit(); };
      const lock = $("#wwVoteLock");
      if (lock) lock.onclick = () => {
        const v = st.vote, groups = {};
        v.pool.forEach((id) => (groups[v.counts[id] || 0] ||= []).push(id));
        const levels = Object.keys(groups).map(Number).sort((a, b) => b - a);
        for (const lv of levels) {
          const g = groups[lv];
          if (v.picked.length + g.length <= 2) v.picked.push(...g);
          else { v.tie = g; break; }
          if (v.picked.length === 2) break;
        }
        if (v.picked.length === 2) { finishVote(); return commit(); }
        v.round++;
        v.slots = 2 - v.picked.length;
        log(`🗳️ Hòa phiếu giữa ${v.tie.map((id) => playerById(id).name).join(", ")} (cần ${v.slots})`);
        if (v.round >= 2) v.phase = "pick";
        else { v.phase = "input"; v.pool = v.tie; v.counts = {}; }
        commit();
      };
      el.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => {
        const v = st.vote;
        v.picked.push(b.dataset.pick);
        v.tie = v.tie.filter((x) => x !== b.dataset.pick);
        log(`👑 Trưởng làng chọn ${playerById(b.dataset.pick).name}`);
        if (v.picked.length === 2) finishVote();
        commit();
      }));
      const sg = $("#wwShootGo");
      if (sg) sg.onclick = () => {
        const t = $("#wwShootWho").value;
        if (!t || !confirm(`Cảnh sát trưởng bắn ${playerById(t).name}?`)) return;
        const hit = role(t) === "wolf";
        st.shot = { target: t, hit };
        log(`🔫 Cảnh sát trưởng bắn ${playerById(t).name} → ${hit ? "trúng sói!" : "trật!"}`);
        st.vote.phase = "done";
        setWin(hit ? "village" : "wolf", hit ? `Cảnh sát trưởng bắn trúng sói ${playerById(t).name}!` : `Cảnh sát trưởng bắn nhầm ${playerById(t).name}…`);
        commit();
      };
    },
  };
  function voteCandidates() { return ids().filter((id) => id !== chief() && alive(id)); }
  function finishVote() {
    st.voted = st.vote.picked.slice();
    st.vote.phase = "done";
    log(`🗳️ Cả làng vote: ${st.voted.map((id) => playerById(id).name).join(" + ")}`);
    resolveVote();
  }

  // ----- tab: tiên tri -----
  function seer() {
    const s = who("seer")[0], left = WW.seerQuestions - st.seer.length;
    const hist = st.seer.map((q) => `<div class="wwp-q">${wwName(q.target)} là <b>${TEAM_NAME[q.team]}</b>? → <b class="${q.answer ? "yes" : "no"}">${q.answer ? "CÓ" : "KHÔNG"}</b></div>`).join("");
    let form;
    if (!alive(s)) form = `<p class="wwp-warn">☠️ Tiên tri (${wwName(s)}) đã chết, không hỏi được nữa.</p>`;
    else if (left <= 0) form = `<p class="wwp-hint">Đã hết ${WW.seerQuestions} lượt hỏi.</p>`;
    else form = `
      <div class="wwp-form">
        <select id="wwSeerWho"><option value="">— hỏi về ai —</option>${PLAYERS.filter((p) => p.id !== s && p.id !== chief()).map((p) => `<option value="${p.id}">${p.emoji} ${esc(p.name)}</option>`).join("")}</select>
        <select id="wwSeerTeam"><option value="">— là phe gì —</option><option value="village">🧑‍🌾 Phe người</option><option value="wolf">🐺 Sói</option><option value="fool">🤪 Thằng khờ</option></select>
        <button class="px-btn gold" id="wwSeerGo">🔮 Trả lời</button>
      </div>`;
    return `<p class="wwp-hint">Tiên tri: ${wwName(s)} · còn <b>${Math.max(0, left)}</b>/${WW.seerQuestions} lượt. App tự trả lời, bạn chỉ cần đọc CÓ / KHÔNG cho tiên tri.</p>${hist}${form}`;
  }

  // ----- tab: sói -----
  function wolfTab() {
    const opts = (list) => `<option value="">— chọn —</option>` + list.map((id) => `<option value="${id}">${wwName(id)}</option>`).join("");
    const w2 = wolves().map((w) => {
      const g = st.guesses[w] || [];
      return `<div class="wwp-wolf ${alive(w) ? "" : "dead"}">
        <h4>🐺 ${wwName(w)} ${alive(w) ? "" : "☠️"} <small>còn ${WW.wolfGuesses - g.length} lượt đoán${st.kills[w] ? ` · 🔪 được giết ${st.kills[w]}` : ""}</small></h4>
        ${W.clues[w].map((c) => {
          const gg = g.find((x) => x.k === c.k);
          return `<div class="wwp-clue"><div>${esc(c.text)} <small>→ của <b>${wwName(c.owner)}</b></small></div>
            ${gg ? `<div class="${gg.correct ? "yes" : "no"}">Đoán ${wwName(gg.guess)}: ${gg.correct ? "✅ đúng" : "❌ sai"}</div>` :
              g.length < WW.wolfGuesses && alive(w) && !st.winner ? `<div class="wwp-form small"><select data-mg="${w}:${c.k}">${opts(ids().filter((x) => x !== w))}</select><button class="px-btn ghost small" data-mguess="${w}:${c.k}">Nhập tay</button></div>` : ""}
          </div>`;
        }).join("")}
        ${st.kills[w] > 0 && alive(w) ? `<div class="wwp-form small"><select data-mk="${w}">${opts(ids().filter((x) => x !== chief() && alive(x)))}</select><button class="px-btn ghost small" data-mkill="${w}">🔪 Giết (nhập tay)</button></div>` : ""}
      </div>`;
    }).join("");
    let pair;
    if (!st.partner) pair = `
      <div class="wwp-form"><select id="wwPairA">${opts(ids().filter((x) => x !== chief()))}</select><select id="wwPairB">${opts(ids().filter((x) => x !== chief()))}</select>
      <button class="px-btn gold" id="wwPairGo">🤝 Kiểm tra</button></div>`;
    else if (!st.partner.info) pair = `<p>✅ Đúng 2 sói! Sói muốn biết ai?</p><div class="wwp-form"><button class="px-btn" data-info="sheriff">🤠 Cảnh sát trưởng</button><button class="px-btn" data-info="fool">🤪 Thằng khờ</button></div>`;
    else pair = `<p>✅ Đã cho sói biết: <b>${ROLE_INFO[st.partner.info.role].name}</b> là <b>${wwName(st.partner.info.id)}</b> (đã gửi tới máy 2 sói).</p>`;
    return `<p class="wwp-hint">Sói đoán trên máy của họ, app tự chấm và báo cho bạn. Nếu máy sói hỏng mạng thì dùng nút “Nhập tay”.</p>${w2}
      <h4>🤝 Hai sói báo đã tìm ra nhau</h4>${pair}`;
  }

  // ----- tab: vote -----
  function vote() {
    const v = st.vote;
    if (st.winner && (!v || v.phase === "done")) {
      return `${st.voted.length ? `<p>🗳️ Đã vote: <b>${st.voted.map(wwName).join(" + ")}</b></p>` : ""}${st.shot ? `<p>🔫 Cảnh sát trưởng bắn ${wwName(st.shot.target)} → ${st.shot.hit ? "trúng sói" : "trật"}</p>` : ""}<p class="wwp-hint">Ván đã kết thúc.</p>`;
    }
    if (!v) return `<p class="wwp-hint">Khi cả làng tranh luận xong, bấm bắt đầu vote. Chỉ người <b>còn sống</b> được vote và bị vote. Mỗi vòng vote chọn ra <b>2 người</b>.</p><button class="px-btn gold" id="wwVoteStart">🗳️ Bắt đầu vote</button>`;
    if (v.phase === "input") {
      return `<p class="wwp-hint">${v.round ? `🔁 Vote lại giữa những người hòa (cần chọn ${v.slots}).` : "Nhập số phiếu của từng người."} Đã chắc: ${v.picked.map(wwName).join(", ") || "—"}</p>` +
        v.pool.map((id) => `<div class="wwp-vote"><span>${wwName(id)}</span><button class="px-btn ghost small" data-plus="${id}" data-d="-1">−</button><b>${v.counts[id] || 0}</b><button class="px-btn small" data-plus="${id}" data-d="1">+</button></div>`).join("") +
        `<button class="px-btn green" id="wwVoteLock">✅ Chốt kết quả</button>`;
    }
    if (v.phase === "pick") {
      return `<p class="wwp-hint">Hòa lần nữa → <b>trưởng làng quyết</b>. Chọn thêm ${2 - v.picked.length} người. Đã chắc: ${v.picked.map(wwName).join(", ") || "—"}</p>` +
        v.tie.map((id) => `<button class="px-btn" data-pick="${id}">${wwName(id)}</button>`).join(" ");
    }
    if (v.phase === "shoot") {
      const sh = who("sheriff")[0];
      return `<p>🗳️ Đã vote: <b>${st.voted.map(wwName).join(" + ")}</b></p>
        <p class="wwp-warn">Vẫn còn 1 con sói sống! 🤠 Cảnh sát trưởng ${wwName(sh)} được bắn 1 người.</p>
        <div class="wwp-form"><select id="wwShootWho"><option value="">— bắn ai —</option>${ids().filter((id) => id !== chief() && id !== sh && alive(id) && !st.voted.includes(id)).map((id) => `<option value="${id}">${wwName(id)}</option>`).join("")}</select>
        <button class="px-btn gold" id="wwShootGo">🔫 Bắn</button></div>`;
    }
    return "";
  }

  function logTab() {
    return st.log.length ? st.log.map((l) => `<div class="wwp-log"><time>${new Date(l.t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time>${esc(l.text)}</div>`).join("") : `<p class="wwp-hint">Chưa có gì.</p>`;
  }

  return { open };
})();

// =============================================================
//  CHIẾU LÊN TV (không lộ vai)
// =============================================================
const WWTV = (() => {
  let known = {}, shownVote = false, shownShot = false, shownWin = false, live = false, queue = Promise.resolve(), epoch = 0, seq = -1;
  const alivePlayers = () => PLAYERS.filter((p) => !known[p.id]);
  function hud() {
    $("#round").classList.remove("hidden");
    $("#round").textContent = `🐺 Ma sói · ❤️ ${alivePlayers().length - 1}/8`;
  }
  function open(show) {
    const W = show.ww;
    $("#gate").classList.add("hidden");
    banner("🐺 Ma sói đang diễn ra…", "Coi chừng! Sói đang rình trong làng 👀");
    hud();
    setTimeout(() => (live = true), 3000);
    Net.sub(W.tv.topic, W.tv.key, (m) => { if (m.t === "tv") queue = queue.then(() => apply(m)); });
  }
  async function apply(m) {
    if ((m.epoch || 0) < epoch || ((m.epoch || 0) === epoch && m.seq <= seq)) return;
    if ((m.epoch || 0) > epoch) {
      // trưởng làng bấm "chơi lại": xoá hết trạng thái cũ
      epoch = m.epoch || 0;
      Object.keys(known).forEach((id) => { scene.setTomb(id, false); scene.setHouse(id, { lit: true }); });
      known = {}; shownVote = shownShot = shownWin = false;
      hud();
    }
    seq = m.seq;
    // người chết mới
    for (const id of Object.keys(m.dead || {})) {
      if (known[id]) continue;
      known[id] = m.dead[id];
      scene.setHouse(id, { lit: false });
      scene.setTomb(id, true);
      hud();
      if (!live) continue;
      const how = m.dead[id].cause === "kill" ? "đã bị sói giết! 🔪" : m.dead[id].cause === "manual" ? "đã chết ☠️" : "đã bị sói ăn thịt! 🐺";
      Sfx.evil();
      scene.focusHouse(id, 1.7);
      banner(`☠️ ${wwName(id)} ${how}`, "Người chết không được bàn bạc và vote nữa");
      await wait(5000);
      scene.reset();
      banner("🐺 Ma sói đang diễn ra…", "Coi chừng! Sói đang rình trong làng 👀");
    }
    // người sống lại (trọng tài sửa nhầm)
    for (const id of Object.keys(known)) if (!(m.dead || {})[id]) { delete known[id]; scene.setTomb(id, false); scene.setHouse(id, { lit: true }); hud(); }
    if (m.voted && m.voted.length === 2 && !shownVote) {
      shownVote = true;
      Sfx.knock();
      banner("🗳️ Cả làng đã vote", m.voted.map(wwName).join(" + "));
      if (live) await wait(4500);
    }
    if (m.shot && !shownShot) {
      shownShot = true;
      Sfx.boom();
      scene.focusHouse(m.shot.target, 1.7);
      banner("🔫 Cảnh sát trưởng nổ súng!", `Bắn vào ${wwName(m.shot.target)}…`);
      if (live) await wait(4000);
      scene.reset();
    }
    if (m.winner && !shownWin) {
      shownWin = true;
      const w = WIN_TEXT[m.winner];
      banner(null);
      Sfx.fanfare();
      scene.fireworks(0, 0, 10);
      await card({ title: `${w.icon} ${w.title}`, html: `<p>${esc(m.reason)}</p><p style="font-size:.8em">Vai của mọi người sẽ được lật sau show tặng quà 😏</p>`, buttons: [{ label: "🎉 Yeah!", cls: "gold" }] });
    }
  }
  return { open };
})();

// =============================================================
//  TỔNG KẾT (sau show tặng quà)
// =============================================================
const WWSummary = (() => {
  async function result(W) {
    const local = WWStore.load();
    if (local && local.winner) return { winner: local.winner, reason: local.reason, dead: local.dead, voted: local.voted };
    const all = await Net.fetchAll(W.tv.topic, W.tv.key);
    const last = all && all.filter((m) => m.t === "tv").sort((a, b) => (a.epoch || 0) - (b.epoch || 0) || a.seq - b.seq).pop();
    return last || null;
  }
  async function html(show) {
    const W = show.ww;
    const r = await result(W);
    const order = ["wolf", "fool", "sheriff", "seer", "villager", "chief"];
    const rows = PLAYERS.slice().sort((a, b) => order.indexOf(W.roles[a.id]) - order.indexOf(W.roles[b.id])).map((p) => {
      const ri = ROLE_INFO[W.roles[p.id]], dead = r && r.dead && r.dead[p.id], voted = r && r.voted && r.voted.includes(p.id);
      return `<div class="srow"><span>${ri.icon} ${wwName(p.id)}</span><b>${ri.name}${dead ? " ☠️" : ""}${voted ? " 🗳️" : ""}</b></div>`;
    }).join("");
    const win = r && r.winner ? `<div class="ww-sum-win ${WIN_TEXT[r.winner].cls}">${WIN_TEXT[r.winner].icon} ${WIN_TEXT[r.winner].title}<small>${esc(r.reason || "")}</small></div>` : `<p>🏁 Phe thắng: trưởng làng công bố!</p>`;
    return `${win}<div class="leader">${rows}</div>`;
  }
  return { html };
})();
