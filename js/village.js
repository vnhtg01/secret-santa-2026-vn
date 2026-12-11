// =============================================================
//  TRANG LÀNG: 9 căn nhà, mật khẩu, bên trong nhà
// =============================================================
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const DISS = [
  "Sai rồi! Cho xin con beat số 2 diss khứa 😭",
  "Cửa không mở… nhà người ta mà đòi vào hả 🤨",
  "Mật khẩu sai, chó nhà bên cạnh sủa rồi kìa 🐕",
  "Sai! Ông già Noel đã ghi tên bạn vào sổ hư 📕",
  "Nhập sai nữa là Grinch tới đó 😈",
  "Sai nữa gọi bác Tô Lâm xuống bắt đi nha 👮",
  "Sai gì sai miết vậy cha ??!!"
];

const scene = new Scene($("#stage"), { interactive: true });
let session = null; // { id, data: {receiver, mission} }

$("#sub").innerHTML = `Năm nay ông già Noel về làng! 9 căn nhà, 9 Santa bí mật 🎅 · Budget <b>${EVENT.budget}</b>`;

// ---------- mở màn: bão Ma sói kéo qua làng rồi trời lại quang ----------
(async function stormIntro() {
  const h1 = $(".hero-title h1"), sub = $("#sub"), hdr = $(".hero-title");
  const oldH1 = h1.innerHTML, oldSub = sub.innerHTML;
  scene.paradeT = 1e9; // tạm hoãn đoàn biểu tình
  await scene.after(1.5);
  scene.tween(scene, { storm: 1 }, 2.5);
  scene.after(0.9).then(() => scene.lightning());
  await scene.after(1.2);
  hdr.classList.add("storm");
  h1.innerHTML = `<span class="swap">🐺 Ma sói 2026 tới rồi 🌩️</span>`;
  sub.innerHTML = `<span class="swap">Tin ai, ngờ ai… 👀</span>`;
  scene.sheepFlee = true;
  await scene.after(1.5);
  scene.parade({ wolf: true });
  await scene.after(13);
  scene.tween(scene, { storm: 0 }, 3);
  scene.sheepFlee = false;
  await scene.after(1.2);
  hdr.classList.remove("storm");
  h1.innerHTML = `<span class="swap">${oldH1}</span>`;
  sub.innerHTML = `<span class="swap">${oldSub}</span>`;
  scene.paradeT = 40 + Math.random() * 30; // đoàn biểu tình Paris quay lại như thường
})();

// Nhà nào đã mở trên máy này thì sáng đèn (chỉ lưu trên máy này)
const pwKey = (id) => "ss26_pw_" + id;
function refresh() {
  PLAYERS.forEach((p) => scene.setHouse(p.id, { lit: !!localStorage.getItem(pwKey(p.id)) }));
  $("#houseList").innerHTML = PLAYERS.map((p) =>
    `<button class="house-btn" data-id="${p.id}"><span>${p.emoji} ${esc(p.name)}</span><span>🔒</span></button>`).join("");
}
refresh();
$("#houseList").addEventListener("click", (e) => {
  const b = e.target.closest(".house-btn");
  if (b) knockHouse(b.dataset.id);
});

// ---------- tương tác canvas ----------
const cv = $("#stage canvas");
cv.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || e.buttons) return;
  scene.hover = scene.pick(e.clientX, e.clientY);
  cv.style.cursor = scene.hover ? "pointer" : "grab";
});
cv.addEventListener("mouseleave", () => (scene.hover = null));
cv.addEventListener("click", (e) => {
  if (scene.wasDrag()) return;
  const id = scene.pick(e.clientX, e.clientY);
  if (id) knockHouse(id);
});
$("#muteBtn").textContent = Sfx.muted ? "🔇" : "🔊";
$("#muteBtn").onclick = () => ($("#muteBtn").textContent = Sfx.toggle() ? "🔇" : "🔊");

// ---------- mật khẩu ----------
let pwFor = null;

async function knockHouse(id) {
  Sfx.knock();
  if (window.scrollY > 10) window.scrollTo({ top: 0, behavior: "smooth" });
  const saved = localStorage.getItem(pwKey(id));
  if (saved) {
    const data = await SSCrypto.decrypt(ASSIGNMENTS.houses[id], saved);
    if (data) return enterHouse(id, data);
    localStorage.removeItem(pwKey(id));
  }
  pwFor = id;
  const p = playerById(id);
  $("#pwTitle").textContent = `${p.emoji} Nhà của ${p.name}`;
  $("#pwInput").value = "";
  $("#pwErr").textContent = "";
  $("#pwModal").classList.remove("hidden");
  setTimeout(() => $("#pwInput").focus(), 50);
}
async function tryPassword() {
  const pw = $("#pwInput").value;
  if (!pw.trim()) return;
  $("#pwGo").disabled = true;
  $("#pwErr").textContent = "🔑 Đang tra chìa khoá…";
  const data = await SSCrypto.decrypt(ASSIGNMENTS.houses[pwFor], pw);
  $("#pwGo").disabled = false;
  if (!data) {
    Sfx.error();
    $("#pwErr").textContent = DISS[(Math.random() * DISS.length) | 0];
    $("#pwBox").classList.remove("shake");
    void $("#pwBox").offsetWidth;
    $("#pwBox").classList.add("shake");
    return;
  }
  if ($("#pwRemember").checked) localStorage.setItem(pwKey(pwFor), pw);
  $("#pwModal").classList.add("hidden");
  enterHouse(pwFor, data);
}
$("#pwGo").onclick = tryPassword;
$("#pwInput").addEventListener("keydown", (e) => e.key === "Enter" && tryPassword());
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => b.closest(".modal-bg").classList.add("hidden")));

// ---------- vào nhà ----------
async function enterHouse(id, data) {
  const p = playerById(id);
  const s = slotOf(id);
  // nhân vật đi bộ về nhà
  const start = scene.ringPt(s.a + 0.35);
  const ch = scene.addChar(p, { ...start, carry: false, speed: 6 });
  scene.focusHouse(id, 1.6);
  await ch.walk([scene.ringPt(s.a), scene.door(id)]);
  scene.setHouse(id, { doorOpen: true });
  Sfx.door();
  await ch.walk([{ x: s.door.x + (s.x - s.door.x) * 0.35, y: s.door.y + (s.y - s.door.y) * 0.35 }], 3);
  scene.removeChar(ch);
  await wait(200);
  scene.setHouse(id, { doorOpen: false, lit: true });
  session = { id, data };
  renderHouse();
  $("#houseModal").classList.remove("hidden");
}
function leaveHouse() {
  session = null;
  WWHouse.stop();
  scene.reset();
  refresh();
  $("#houseModal").classList.add("hidden");
}
$("#houseModal").addEventListener("click", (e) => { if (e.target.id === "houseModal") leaveHouse(); });

function renderHouse() {
  const { id, data } = session;
  const me = playerById(id);
  const rc = playerById(data.receiver);
  const revKey = "ss26_revealed_" + ASSIGNMENTS.version + "_" + id;
  const revealed = localStorage.getItem(revKey) === "1";
  $("#houseBox").innerHTML = `
    <div class="house-head">
      <img class="mini-char" id="meChar" alt="" />
      <div style="flex:1"><h2>🏠 Nhà của ${esc(me.name)}</h2><p>Chào mừng về nhà! Lò sưởi đang ấm 🔥</p></div>
      <button class="px-btn ghost small" id="leaveBtn">🚪 Ra ngoài</button>
    </div>
    <section class="tab">
      ${revealed ? "" : `<div class="seal" id="seal"><span class="big-emoji">📜</span><p>Ông già Noel để lại một cuộn giấy niêm phong…</p><button class="px-btn gold" id="unseal">✨ Mở cuộn giấy</button></div>`}
      <div class="scroll ${revealed ? "" : "hidden"}" id="scroll">
        <div class="lead">Santa Claus giao cho bạn nhiệm vụ: tặng quà cho</div>
        <div class="who"><img id="rcChar" alt="" />${rc.emoji} ${esc(rc.name)}</div>
        <div class="meta">💸 Budget ${EVENT.budget} · 🤫 Tuyệt đối bí mật!</div>
        <div class="mission">🎯 <b>Nhiệm vụ bí mật trong tiệc:</b><br/>${esc(data.mission)}<br/><small>Làm <b>trước mặt trưởng làng</b> mà không bị phát hiện nhé. Cuối tiệc chủ làng sẽ công bố! 🏆</small></div>
      </div>
      <div class="ww-box" id="wwBox"></div>
    </section>
    <div class="house-foot">
      <span></span>
      <button class="px-btn ghost small" id="forgetBtn">🔒 Quên mật khẩu trên máy này</button>
    </div>`;
  $("#meChar").src = portrait(me, { wave: true });
  $("#rcChar").src = portrait(rc);
  $("#leaveBtn").onclick = leaveHouse;
  WWHouse.render($("#wwBox"), id, data);
  $("#forgetBtn").onclick = () => { localStorage.removeItem(pwKey(id)); $("#forgetBtn").textContent = "✔ Đã quên"; };
  const un = $("#unseal");
  if (un) un.onclick = () => {
    localStorage.setItem(revKey, "1");
    $("#seal").remove();
    $("#scroll").classList.remove("hidden");
    $("#scroll").classList.add("unroll");
    Sfx.jingle();
    const s = slotOf(id);
    scene.confettiAt(s.door.x, s.door.y);
    scene.fireworks(s.x, s.y, 3);
  };
}
