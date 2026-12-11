#!/usr/bin/env node
// Kiểm tra kết quả bốc thăm mà KHÔNG in ra ai tặng ai.
//   node scripts/verify.js
if (!globalThis.crypto) globalThis.crypto = require("crypto").webcrypto;
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { PLAYERS, FORBIDDEN } = require("../js/data.js");
const SSCrypto = require("../js/crypto.js");

const ROOT = path.join(__dirname, "..");
const pws = JSON.parse(fs.readFileSync(path.join(ROOT, "secrets/passwords.json"), "utf8"));
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/assignments.js"), "utf8") + ";this.A=ASSIGNMENTS;", ctx);
const A = ctx.A;

(async () => {
  const fail = (m) => { console.log("❌ " + m); process.exit(1); };
  const forb = new Set(FORBIDDEN.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const map = {};
  for (const p of PLAYERS) {
    const d = await SSCrypto.decrypt(A.houses[p.id], pws.houses[p.id]);
    if (!d) fail(`Không mở được nhà ${p.name}`);
    if (!d.mission) fail(`Thiếu nhiệm vụ: ${p.name}`);
    map[p.id] = d.receiver;
    // mật khẩu nhà khác không được mở nhà này
    const other = PLAYERS.find((q) => q.id !== p.id);
    if (await SSCrypto.decrypt(A.houses[p.id], pws.houses[other.id])) fail("Mật khẩu chéo mở được nhà khác");
  }
  const recv = Object.values(map);
  if (new Set(recv).size !== PLAYERS.length) fail("Có người nhận 2 quà");
  if (Object.entries(map).some(([g, r]) => g === r)) fail("Có người tự tặng mình");
  if (Object.entries(map).some(([g, r]) => forb.has(`${g}>${r}`))) fail("Vi phạm luật loại trừ");
  let cur = PLAYERS[0].id, n = 0;
  do { cur = map[cur]; n++; } while (cur !== PLAYERS[0].id && n < 100);
  if (n !== PLAYERS.length) fail("Không phải 1 vòng duy nhất");
  const show = await SSCrypto.decrypt(A.show, pws.show);
  if (!show) fail("Không mở được dữ liệu chủ làng");
  if (show.chain.some((g, k) => map[g] !== show.chain[(k + 1) % show.chain.length])) fail("Dữ liệu show lệch với dữ liệu nhà");
  for (const p of PLAYERS) if (await SSCrypto.decrypt(A.show, pws.houses[p.id])) console.log(`⚠️  Mật khẩu nhà ${p.name} trùng mật khẩu chủ làng: ai biết mật khẩu nhà này sẽ xem được toàn bộ kết quả.`);
  // ---- Ma sói ----
  if (show.ww) {
    const R = show.ww.roles, ids = PLAYERS.map((p) => p.id);
    const by = (r) => ids.filter((id) => R[id] === r);
    if (by("chief").length !== 1 || by("wolf").length !== 2 || by("fool").length !== 1 || by("seer").length !== 1 || by("sheriff").length !== 1 || by("villager").length !== 3) fail("Số lượng vai Ma sói sai");
    const village = [...by("villager"), by("seer")[0], by("sheriff")[0]];
    const owners = Object.values(show.ww.clues).flat().map((c) => c.owner).sort();
    if (owners.join() !== [...village, by("chief")[0]].sort().join()) fail("Manh mối sói không phải đúng 6 nhiệm vụ thật");
    if (Object.values(show.ww.clues).some((c) => c.length !== 3)) fail("Mỗi sói phải có 3 manh mối");
    for (const p of PLAYERS) {
      const d = await SSCrypto.decrypt(A.houses[p.id], pws.houses[p.id]);
      if (!d.ww || d.ww.role !== R[p.id]) fail("Vai trong nhà " + p.name + " không khớp");
      if (d.mission !== show.missions[p.id]) fail("Nhiệm vụ nhà " + p.name + " lệch với show");
      if (R[p.id] === "wolf" && (!d.ww.key || d.ww.clues.length !== 3)) fail("Nhà sói thiếu manh mối/khoá");
      if (["villager", "seer", "sheriff"].includes(R[p.id]) && !d.ww.hints) fail("Nhà phe người thiếu gợi ý");
      if (d.ww.clues && d.ww.clues.some((c) => PLAYERS.some((q) => c.text.includes(q.name)))) fail("Manh mối của sói còn lộ tên");
    }
    console.log("🐺 Ma sói OK: 1 trưởng làng · 5 phe người (1 tiên tri, 1 cảnh sát) · 2 sói · 1 khờ · 6 manh mối chia 3/3, đã che tên.");
  }
  console.log(`✅ OK: ${PLAYERS.length} nhà mở được, mỗi người tặng 1 & nhận 1, 1 vòng duy nhất, đúng luật loại trừ, show khớp.`);
})();
