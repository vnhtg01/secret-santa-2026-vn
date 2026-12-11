// =============================================================
//  CHẾ ĐỘ TRÌNH DIỄN — đêm 19/12
//  Kết quả bốc thăm là 1 vòng tròn 9 người. Mỗi lượt mở thêm 1
//  mũi tên của vòng: biết người tặng → đoán người nhận, hoặc
//  biết người nhận → đoán Santa (Santa bịt mặt).
// =============================================================
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = (a) => a[(Math.random() * a.length) | 0];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
const nm = (id) => { const p = playerById(id); return `${p.emoji} ${esc(p.name)}`; };
const sh = (id) => esc(playerById(id).short);
const easeOut = (k) => 1 - (1 - k) * (1 - k);
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

const scene = new Scene($("#stage"));
PLAYERS.forEach((p) => scene.setHouse(p.id, { lit: true }));
let SHOW = null; // { chain, missions } — giải mã bằng mật khẩu chủ làng

// Tiến trình show lưu trên máy chủ làng (lỡ tải lại trang vẫn chơi tiếp được)
const SAVE_KEY = "ss26_show_" + ASSIGNMENTS.version;
let ST = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const save = (patch) => { Object.assign(ST, patch); localStorage.setItem(SAVE_KEY, JSON.stringify(ST)); };
const addStat = (key, id) => { const st = ST.stats || {}; st[key] = st[key] || {}; st[key][id] = (st[key][id] || 0) + 1; save({ stats: st }); };

// ---------- UI helpers ----------
function banner(title, desc) {
  const el = $("#banner");
  if (!title) return el.classList.add("hidden");
  el.innerHTML = `<h2>${title}</h2>${desc ? `<p>${desc}</p>` : ""}`;
  el.classList.remove("hidden");
}
function controls(buttons) {
  return new Promise((res) => {
    const el = $("#controls");
    el.innerHTML = "";
    buttons.forEach((b) => {
      const x = document.createElement("button");
      x.className = "px-btn " + (b.cls || "");
      x.textContent = b.label;
      x.onclick = () => { Sfx.click(); el.innerHTML = ""; res(b.value ?? b.label); };
      el.appendChild(x);
    });
  });
}
function card({ title, html = "", buttons = [{ label: "▶ Tiếp" }] }) {
  return new Promise((res) => {
    const wrap = $("#card");
    wrap.innerHTML = `<div class="card px-box"><h2>${title}</h2>${html}<div class="btns"></div></div>`;
    const btns = $(".btns", wrap);
    buttons.forEach((b) => {
      const x = document.createElement("button");
      x.className = "px-btn " + (b.cls || "");
      x.textContent = b.label;
      x.onclick = () => { Sfx.click(); wrap.classList.add("hidden"); res(b.value ?? b.label); };
      btns.appendChild(x);
    });
    wrap.classList.remove("hidden");
  });
}
// Phím Space / Enter = bấm nút đầu tiên (dùng remote / bàn phím cho tiện)
document.addEventListener("keydown", (e) => {
  if (e.key !== " " && e.key !== "Enter") return;
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  const b = !$("#card").classList.contains("hidden") ? $("#card .btns button") : $("#controls button");
  if (b) { e.preventDefault(); b.click(); }
});
$("#muteBtn").textContent = Sfx.muted ? "🔇" : "🔊";
$("#muteBtn").onclick = () => ($("#muteBtn").textContent = Sfx.toggle() ? "🔇" : "🔊");
$("#fsBtn").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

// ---------- cổng vào ----------
function renderGate() {
  const box = $("#gateBox");
  if (!SHOW) {
    box.innerHTML = `
      <h1>🎬 Đêm Giáng Sinh</h1>
      <p>Chế độ trình diễn của chủ làng. Nhập mật khẩu chủ làng:</p>
      <input class="px-input" id="showPw" type="password" placeholder="mật khẩu chủ làng" />
      <div class="row" style="justify-content:center"><button class="px-btn green" id="showGo">🔑 Vào</button></div>
      <p class="err" id="showErr" style="color:#ff8fa0"></p>`;
    const go = async () => {
      $("#showErr").textContent = "🔑 Đang mở…";
      const pw = $("#showPw").value;
      const data = await SSCrypto.decrypt(ASSIGNMENTS.show, pw);
      if (!data) { Sfx.error(); $("#showErr").textContent = "Sai mật khẩu chủ làng 😤"; return; }
      SHOW = data;
      renderGate();
    };
    $("#showGo").onclick = go;
    $("#showPw").addEventListener("keydown", (e) => e.key === "Enter" && go());
    setTimeout(() => $("#showPw")?.focus(), 50);
    return;
  }
  const inProgress = ST.status === "running" && ST.round > 0;
  const done = ST.status === "done";
  box.innerHTML = `
    <h1>🎄 Làng Noel ${EVENT.year}</h1>
    <p>Mọi người đã mang quà tới đủ chưa? Tắt đèn, bật loa, lên màn hình lớn nào! 🎬</p>
    <p style="font-size:.9em;color:#8a6a4a">Mẹo: bấm <b>Space</b> hoặc <b>Enter</b> để qua bước tiếp theo.</p>
    <div class="row" style="justify-content:center;margin-top:10px">
      ${inProgress ? `<button class="px-btn green" id="contBtn">▶ Tiếp tục từ lượt ${ST.round + 1}</button>` : ""}
      ${done ? `<button class="px-btn gold" id="replayFinale">🎄 Xem lại kết quả</button>` : ""}
      <button class="px-btn ${inProgress || done ? "ghost" : "green"}" id="startBtn">🎬 Bắt đầu${inProgress || done ? " lại từ đầu" : ""}</button>
    </div>
    ${SHOW.ww ? `
    <div class="ww-gate">
      <h3>🐺 Ma sói</h3>
      <div class="row" style="justify-content:center">
        <button class="px-btn" id="wwChiefBtn">📱 Trọng tài Ma sói</button>
        <button class="px-btn" id="wwTvBtn">📺 Chiếu Ma sói lên TV</button>
      </div>
      <p style="font-size:.85em;color:#8a6a4a">Trọng tài: mở trên điện thoại của bạn suốt buổi tiệc. Chiếu TV: mở trên laptop nối TV.</p>
    </div>` : ""}`;
  $("#startBtn").onclick = () => {
    if ((inProgress || done) && !confirm("Chơi lại từ đầu?")) return;
    ST = {};
    save({ status: "running", start: (Math.random() * SHOW.chain.length) | 0, round: 0 });
    play(0);
  };
  if ($("#contBtn")) $("#contBtn").onclick = () => play(ST.round);
  if ($("#wwChiefBtn")) $("#wwChiefBtn").onclick = () => { $("#gate").classList.add("hidden"); WWChief.open(SHOW); };
  if ($("#wwTvBtn")) $("#wwTvBtn").onclick = () => WWTV.open(SHOW);
  if ($("#replayFinale")) $("#replayFinale").onclick = () => { $("#gate").classList.add("hidden"); leaderboard(); };
}
renderGate();

// ---------- logic vòng tròn ----------
function segmentAt(r) {
  const n = SHOW.chain.length;
  let head = ST.start, tail = ST.start;
  for (let i = 0; i < r; i++) {
    const ev = SHOW_PLAN[i];
    if (ev === "masked") head = (head - 1 + n) % n;
    else if (ev !== "sleigh") tail = (tail + 1) % n;
  }
  const ids = [];
  for (let i = head; ; i = (i + 1) % n) { ids.push(SHOW.chain[i]); if (i === tail) break; }
  return { head, tail, ids };
}

async function play(from) {
  $("#gate").classList.add("hidden");
  $("#round").classList.remove("hidden");
  if (SHOW_PLAN.length !== SHOW.chain.length) alert("SHOW_PLAN phải có đúng " + SHOW.chain.length + " lượt");
  for (let r = from; r < SHOW_PLAN.length; r++) await runRound(r);
  await finale();
}

async function runRound(r) {
  const ch = SHOW.chain, n = ch.length;
  const { head, tail, ids } = segmentAt(r);
  const ev = SHOW_PLAN[r];
  let giver, receiver;
  if (ev === "masked") { receiver = ch[head]; giver = ch[(head - 1 + n) % n]; }
  else if (ev === "sleigh") { giver = ch[tail]; receiver = ch[head]; }
  else { giver = ch[tail]; receiver = ch[(tail + 1) % n]; }
  const options = PLAYERS.map((p) => p.id).filter((id) => !ids.includes(id));
  const known = ev === "masked" ? receiver : giver;

  $("#round").textContent = `Lượt ${r + 1}/${n}`;
  save({ round: r });
  scene.reset();
  banner(null);
  scene.highlight = known;
  const info = EVENT_INFO[ev];
  let intro;
  if (ev === "masked") intro = `<p>Ai là Santa bí mật của</p><div class="huge">${nm(receiver)}</div><p>?</p>`;
  else if (ev === "sleigh") intro = `<p>Chỉ còn một món quà cuối cùng…</p><div class="huge">${nm(giver)}<span class="arrow">➜</span>?</div><p>Chắc cả làng đoán ra rồi nhỉ 😏</p>`;
  else intro = `<p>${r === 0 ? "🎄 Đêm Giáng Sinh bắt đầu! Ngôi nhà mở màn là…" : "Người vừa nhận quà sẽ là Santa tiếp theo!"}</p><div class="huge">${nm(giver)}</div><p>${info.desc}</p>`;
  if (r === 0) scene.fireworks(0, 0, 5);
  await card({ title: `Lượt ${r + 1}: ${info.title}`, html: intro, buttons: [{ label: "▶ Bắt đầu", cls: "green" }] });
  scene.highlight = null;
  banner(info.title, ev === "masked" ? `Santa của ${sh(receiver)} là ai?` : ev === "sleigh" ? "Món quà cuối cùng 🎁" : `${sh(giver)} đi tặng quà`);
  await EVENTS[ev]({ giver, receiver, options, r });
  banner(null);
  save({ round: r + 1 });
}

// ---------- cả làng hô đáp án ----------
async function askVillage(question, options) {
  const vb = $("#votebox");
  vb.innerHTML = `<h3>📣 ${esc(question)}</h3><p style="font-size:.85em">Cả làng hô to đáp án! Còn lại:</p>` +
    `<div class="opts-list">${options.map((o) => `<span>${playerById(o).emoji} ${sh(o)}</span>`).join("")}</div>`;
  vb.classList.remove("hidden");
  await controls([{ label: "🔓 Xem đáp án", cls: "gold" }]);
}

// ---------- hành động chung ----------
const inside = (id) => { const s = slotOf(id); return { x: s.door.x + (s.x - s.door.x) * 0.38, y: s.door.y + (s.y - s.door.y) * 0.38 }; };
const nearestGap = (a) => { const st = TAU / NH; return Math.PI / 2 + Math.round((a - Math.PI / 2) / st) * st + 0.08; };
async function exitHouse(id, o = {}) {
  const d = scene.door(id);
  Sfx.door();
  scene.setHouse(id, { doorOpen: true });
  await wait(300);
  const ch = scene.addChar(playerById(id), { ...inside(id), carry: true, ...o });
  ch.face(d.x, d.y);
  await ch.walk([d], 3);
  scene.setHouse(id, { doorOpen: false });
  return ch;
}
async function goHome(ch, id) {
  await ch.walk(scene.homePath(ch, id), 7);
  scene.setHouse(id, { doorOpen: true });
  await ch.walk([inside(id)], 3);
  scene.removeChar(ch);
  scene.setHouse(id, { doorOpen: false });
}
async function deliver(ch, giver, receiver, o = {}) {
  const s = slotOf(receiver);
  if (ch && !o.noKnock) await scene.knock(ch, receiver);
  scene.setHouse(receiver, { doorOpen: true });
  Sfx.door();
  scene.sayHouse(receiver, pick(["Quà cho mình hả?! 😍", "Ôi trời ơi! 🥹", "Hô hô hô! 🎅", "Cảm ơn Santa! ❤️"]), 2200);
  scene.focusHouse(receiver, 1.8);
  await wait(700);
  if (ch) ch.carry = false;
  Sfx.jingle();
  scene.confettiAt(s.door.x, s.door.y);
  scene.fireworks(s.x, s.y, 5);
  await wait(900);
  scene.setHouse(receiver, { doorOpen: false });
  $("#votebox").classList.add("hidden");
  await card({
    title: "🎁 Quà đã tới nơi!",
    html: `<div class="huge">${nm(giver)}<span class="arrow">➜</span>${nm(receiver)}</div><p>Trao quà ngoài đời nào! 🎉</p>${o.extra || ""}`,
    buttons: [{ label: "▶ Tiếp", cls: "green" }],
  });
  if (ch) { ch.wave = false; goHome(ch, giver); }
  scene.reset();
}
async function penaltyCard(id, title) {
  await card({ title, html: `<p>${nm(id)} bốc thẻ phạt:</p><div class="penalty">${esc(pick(PENALTIES))}</div>`, buttons: [{ label: "😂 Xong", cls: "green" }] });
}
const GRINCH = { id: "grinch", name: "Grinch", short: "Grinch", emoji: "😈", shirt: "#3f7a28", hair: "#3f7a28", look: "grinch" };

// =============================================================
//  CÁC SỰ KIỆN
// =============================================================
const EVENTS = {
  async guess({ giver, receiver, options, r }) {
    const ch = await exitHouse(giver);
    scene.track(ch, 1.9);
    scene.say(ch, "Đi tặng quà đây! 🎁", 2500);
    await askVillage(`${playerById(giver).short} sẽ tặng quà cho ai?`, options);
    scene.track(ch, 1.9);
    await ch.walk(scene.path(giver, receiver), 5.5);
    await deliver(ch, giver, receiver);
  },

  async wrong({ giver, receiver, options, r }) {
    const wrongs = shuffle(options.filter((id) => id !== receiver)).slice(0, Math.min(2, options.length - 1));
    const ch = await exitHouse(giver);
    scene.track(ch, 1.9);
    scene.say(ch, "Nhà ai ta… 🤔", 2500);
    await askVillage(`${playerById(giver).short} sẽ tặng quà cho ai?`, options);
    let at = giver;
    for (const w of wrongs) {
      scene.track(ch, 1.9);
      await ch.walk(scene.path(at, w), 6);
      await scene.knock(ch, w);
      scene.setHouse(w, { doorOpen: true });
      Sfx.door();
      scene.focusHouse(w, 1.9);
      scene.sayHouse(w, pick(["Ủa? 😳", "Hả, cho tui hả?", "Ai đó?? 👀"]), 1800);
      await wait(1000);
      scene.say(ch, pick(["Ơ… nhầm nhà 😅", "Ối xin lỗi! 🙈", "Hông phải nhà này 🤡"]), 1800);
      await wait(900);
      addStat("knocks", w);
      await penaltyCard(w, `🤡 Gõ nhầm cửa nhà ${nm(w)}!`);
      scene.setHouse(w, { doorOpen: false });
      at = w;
    }
    scene.track(ch, 1.9);
    scene.say(ch, "Lần này chắc chắn đúng! 💪", 1800);
    await ch.walk(scene.path(at, receiver), 6);
    await deliver(ch, giver, receiver);
  },

  async grinch({ giver, receiver }) {
    const ch = await exitHouse(giver);
    scene.track(ch, 1.9);
    const pts = scene.path(giver, receiver);
    const half = Math.max(1, Math.floor(pts.length / 2));
    await ch.walk(pts.slice(0, half), 5.5);
    Sfx.evil();
    banner("😈 GRINCH XUẤT HIỆN!", "Hắn nhảy ra từ trong rừng!");
    const g = nearestGap(Math.atan2(ch.y, ch.x));
    const spawn = scene.edgePoint(g), ringP = scene.ringPt(g);
    const gr = scene.addChar(GRINCH, { ...spawn, carry: false, skin: "#7bc043", eyes: "#ffe14d", speed: 9 });
    scene.focus((ch.x + ringP.x) / 2, (ch.y + ringP.y) / 2, 1.5);
    scene.say(gr, "Hehehe… 😈", 1500);
    const near = () => ({ x: ch.x * 1.07, y: ch.y * 1.07 });
    await gr.walk([ringP, near()]);
    gr.face(ch.x, ch.y); ch.face(gr.x, gr.y);
    ch.carry = false; gr.carry = true;
    Sfx.hit();
    scene.say(ch, "ÊÊÊ!! 😱", 1200);
    await wait(900);
    scene.say(gr, "Quà là của ta!! 😈", 2000);
    const hide = { x: Math.cos(g) * 19, y: Math.sin(g) * 19 };
    await gr.walk([ringP, hide], 10);
    gr.face(ch.x, ch.y);
    scene.say(gr, "Muốn lấy lại thì làm thử thách đi! 😏", 2500);
    await wait(900);
    const res = await card({
      title: "😈 Grinch cướp quà!",
      html: `<p>${nm(giver)} phải vượt thử thách để đòi lại quà:</p><div class="penalty">${esc(pick(CHALLENGES))}</div>`,
      buttons: [{ label: "✅ Santa thắng", value: "win", cls: "green" }, { label: "❌ Santa thua", value: "lose" }],
    });
    if (res === "win") scene.say(ch, "Trả quà đây! 💪", 1800);
    else await penaltyCard(giver, "😈 Thua Grinch rồi!");
    await gr.walk([ringP, near()], 8);
    gr.carry = false; ch.carry = true;
    scene.say(gr, res === "win" ? "Hừ… trả nè 😒" : "Thôi tội nghiệp, trả nè 🙄", 1800);
    await wait(800);
    gr.walk([ringP, spawn], 11).then(() => scene.removeChar(gr));
    banner(EVENT_INFO.grinch.title, `${sh(giver)} đi tặng quà`);
    scene.track(ch, 1.9);
    await ch.walk(pts.slice(half), 5.5);
    await deliver(ch, giver, receiver);
  },

  async snowball({ giver, receiver }) {
    const ch = await exitHouse(giver);
    scene.track(ch, 1.7);
    scene.say(ch, "Trời đẹp ghê ☀️", 1500);
    let walking = true;
    const walkP = ch.walk(scene.path(giver, receiver), 4.2).then(() => (walking = false));
    const throwers = PLAYERS.map((p) => p.id).filter((id) => id !== giver && id !== receiver);
    (async () => {
      await wait(800);
      while (walking) {
        const src = pick(throwers);
        scene.sayHouse(src, "Hự! 🌰", 700);
        await scene.throwPinecone(src, ch);
        Sfx.hit();
        if (!walking) break;
        ch.paused = true;
        ch.hop();
        scene.say(ch, pick(["Á!", "Ui da! 😵", "Ai ném đó!!", "Đau quá!!"]), 700);
        await wait(380);
        ch.paused = false;
        await wait(350 + Math.random() * 500);
      }
    })();
    await walkP;
    await card({ title: "🌰 Trận ném quả thông!", html: `<p>Mini game cho cả làng:</p><div class="penalty">${esc(pick(SNOW_GAMES))}</div>`, buttons: [{ label: "😂 Xong", cls: "green" }] });
    await deliver(ch, giver, receiver);
  },

  async masked({ giver, receiver, options, r }) {
    const s = slotOf(receiver);
    Sfx.evil();
    await scene.tween(scene, { blizzard: 1 }, 1.4);
    const g = scene.gapAngle(receiver) + 0.08;
    const ch = scene.addChar(playerById(giver), { ...scene.edgePoint(g), masked: true, carry: true, speed: 4.5 });
    scene.track(ch, 1.7);
    scene.tween(scene, { blizzard: 0.55 }, 2.5);
    await ch.walk([scene.ringPt(g), ...scene.arc(g, s.a), scene.door(receiver)]);
    scene.say(ch, "Hô… hô… hô… 🥷", 2600);
    await scene.knock(ch, receiver);
    scene.focusHouse(receiver, 1.9);
    await askVillage(`Ai là Santa của ${playerById(receiver).short}?`, options);
    $("#votebox").classList.add("hidden");
    await card({
      title: `🤔 ${nm(receiver)} đoán đi!`,
      html: `<p>${nm(receiver)} nói to tên người mà bạn nghĩ là Santa bí mật của mình!</p>`,
      buttons: [{ label: "🎭 Lật mặt!", cls: "gold" }],
    });
    scene.poof(ch.x, ch.y, 1.2);
    ch.masked = false;
    ch.hop();
    scene.tween(scene, { blizzard: 0 }, 1);
    Sfx.fanfare();
    scene.say(ch, "Là tui nè! 😎", 2600);
    await wait(900);
    const res = await card({
      title: "🎭 Lộ diện!",
      html: `<div class="huge">${nm(giver)}</div><p>${nm(receiver)} có đoán đúng không?</p>`,
      buttons: [
        { label: `✅ Đoán đúng`, value: "yes", cls: "green" },
        { label: `❌ Đoán sai`, value: "no" },
      ],
    });
    if (res === "no") { addStat("ninja", giver); await penaltyCard(receiver, `🙈 ${sh(receiver)} không nhận ra Santa của mình!`); }
    await deliver(ch, giver, receiver, { noKnock: true, extra: res === "no" ? `<p>🥷 ${nm(giver)} là Santa ninja!</p>` : `<p>🕵️ ${nm(receiver)} đoán chuẩn!</p>` });
  },

  async sleigh({ giver, receiver }) {
    const gs = slotOf(giver), rs = slotOf(receiver);
    const ch = await exitHouse(giver);
    ch.carry = false;
    scene.focusHouse(giver, 1.6);
    scene.say(ch, "Món quà cuối cùng! 🦌", 2000);
    await wait(900);
    const sl = scene.makeSleigh();
    const land = scene.ringPt(gs.a), from = scene.edgePoint(gs.a + 0.9);
    Object.assign(sl, { x: from.x, y: from.y, h: 16, lastX: from.x, lastY: from.y });
    Sfx.jingle();
    await scene.tween(sl, { x: land.x, y: land.y, h: 0 }, 2.4, easeOut);
    await ch.walk([land], 4);
    ch.riding = true;
    sl.rider = ch;
    ch.wave = true;
    scene.say(ch, "Lên xe nào! 🛷", 1500);
    scene.track(ch, 1.4);
    await wait(600);
    await scene.tween(sl, { h: 7 }, 1.0, easeInOut);
    const c = scene.H[receiver].chimneyW;
    await scene.tween(sl, { x: c.x, y: c.z, h: c.y + 2.4 }, 2.8, easeInOut);
    sl.gifts = false;
    const gift = scene.makeGift();
    Object.assign(gift, { x: c.x, y: c.z, h: c.y + 2.2 });
    scene.focusHouse(receiver, 1.8);
    await scene.tween(gift, { h: c.y }, 0.7, (k) => k * k);
    gift.remove();
    scene.poof(c.x, c.z, c.y);
    const away = scene.edgePoint(rs.a + 2);
    scene.tween(sl, { x: away.x * 2.5, y: away.y * 2.5, h: 30 }, 3.5, (k) => k * k).then(() => { sl.remove(); scene.removeChar(ch); });
    await deliver(null, giver, receiver, { extra: `<p>🔁 Vòng tròn đã khép lại. Ai cũng có quà rồi! 🎄</p>` });
  },
};

// =============================================================
//  KẾT THÚC: nhiệm vụ bí mật + bảng vàng
// =============================================================
async function finale() {
  $("#round").textContent = "🏁 Kết thúc";
  // tổng kết Ma sói: lật vai của cả làng
  if (SHOW.ww) {
    banner("🐺 Tổng kết Ma sói", "Lật bài! Ai là ai?");
    Sfx.evil();
    await card({ title: "🐺 Tổng kết Ma sói", html: await WWSummary.html(SHOW), buttons: [{ label: "▶ Công bố nhiệm vụ", cls: "green" }] });
  }
  banner("🎯 Nhiệm vụ bí mật", "Ai đã hoàn thành nhiệm vụ mà không bị phát hiện?");
  const fake = (SHOW.ww && SHOW.ww.fake) || {};
  const list = SHOW.chain.map((g) => `<label><span><b>${nm(g)}</b>: ${fake[g] ? "🎭 <i>(nhiệm vụ giả)</i> " : ""}${esc(SHOW.missions[g])}</span></label>`).join("");
  await card({ title: "🎯 Công bố nhiệm vụ bí mật", html: `<p style="font-size:.8em">Đọc to từng nhiệm vụ: ai đã làm được mà không bị phát hiện? 👀</p><div class="missions">${list}</div>`, buttons: [{ label: "🎄 Kết thúc", cls: "green" }] });
  save({ status: "done" });
  banner(null);
  await leaderboard();
}

async function leaderboard() {
  scene.chars.slice().forEach((c) => scene.removeChar(c));
  scene.reset();
  const stats = ST.stats || {};
  // cả làng ra quây quanh lửa trại
  PLAYERS.forEach(async (p, i) => {
    const s = slotOf(p.id);
    await wait(i * 250);
    scene.setHouse(p.id, { doorOpen: true });
    const ch = scene.addChar(p, { ...inside(p.id), carry: false, speed: 5 });
    setTimeout(() => scene.setHouse(p.id, { doorOpen: false }), 1000);
    await ch.walk([s.door, scene.ringPt(s.a), { x: Math.cos(s.a) * 6.8, y: Math.sin(s.a) * 6.8 }]);
    ch.face(0, 0);
    ch.wave = true;
  });
  Sfx.fanfare();
  const fw = setInterval(() => scene.firework((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 11 + Math.random() * 6), 700);
  setInterval(() => { const c = pick(scene.chars); c && c.hop(); scene.userAz += 0.004; }, 400);
  setInterval(() => (scene.userAz += 0.002), 16);

  const top = (obj) => {
    const e = Object.entries(obj || {});
    if (!e.length) return null;
    const m = Math.max(...e.map((x) => x[1]));
    return e.filter((x) => x[1] === m).map((x) => x[0]);
  };
  const names = (ids) => (ids && ids.length ? ids.map((id) => playerById(id).emoji + " " + sh(id)).join(", ") : "—");
  const ch = SHOW.chain;
  const recap = `<div class="leader">${ch.map((g, i) => `<div class="srow"><span>${nm(g)}</span><b>🎁 ➜ ${nm(ch[(i + 1) % ch.length])}</b></div>`).join("")}</div>
           <div class="awards">
             <div><b>🥷 Santa ninja</b>${names(Object.keys(stats.ninja || {}))}</div>
             <div><b>🤡 Nhà hay bị gõ nhầm</b>${names(top(stats.knocks))}</div>
           </div>`;
  await wait(4500);
  await card({ title: `🎄 Merry Christmas ${EVENT.year}! 🎄`, html: `<p>🔁 Vòng tròn Santa của cả làng:</p>${recap}`, buttons: [{ label: "🎆 Ăn mừng", cls: "gold" }] });
  banner("🎄 Merry Christmas! 🎄", "Cảm ơn cả làng đã chơi cùng nhau ❤️");
  setTimeout(() => clearInterval(fw), 20000);
  for (;;) {
    await controls([{ label: "🔁 Xem lại vòng tròn Santa", cls: "ghost" }]);
    await card({ title: "🔁 Ai tặng ai", html: recap, buttons: [{ label: "Đóng" }] });
  }
}
