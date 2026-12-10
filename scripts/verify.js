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
  console.log(`✅ OK: ${PLAYERS.length} nhà mở được, mỗi người tặng 1 & nhận 1, 1 vòng duy nhất, đúng luật loại trừ, show khớp.`);
})();
