#!/usr/bin/env node
// =============================================================
//  ĐỔI MẬT KHẨU, GIỮ NGUYÊN KẾT QUẢ BỐC THĂM
//    1. Sửa mật khẩu trong secrets/passwords.txt (cột cuối mỗi dòng)
//    2. node scripts/rekey.js
//  Giải mã bằng mật khẩu cũ (secrets/passwords.json) rồi mã hoá lại
//  bằng mật khẩu mới. Kết quả KHÔNG in ra màn hình.
// =============================================================
if (!globalThis.crypto) globalThis.crypto = require("crypto").webcrypto;
const fs = require("fs");
const path = require("path");
const { PLAYERS } = require("../js/data.js");
const SSCrypto = require("../js/crypto.js");

const ROOT = path.join(__dirname, "..");
const PW_JSON = path.join(ROOT, "secrets/passwords.json");
const PW_TXT = path.join(ROOT, "secrets/passwords.txt");
const AS_JS = path.join(ROOT, "js/assignments.js");

(async () => {
  // đọc mật khẩu mới: 9 dòng người chơi theo đúng thứ tự PLAYERS, mật khẩu = chữ cuối dòng
  const lines = fs.readFileSync(PW_TXT, "utf8").split("\n");
  const showLine = lines.find((l) => l.includes("Chủ làng"));
  const start = lines.findIndex((l) => l.trim() === "") + 1;
  const rows = lines.slice(start).filter((l) => l.trim()).slice(0, PLAYERS.length);
  const next = { show: showLine.split(":").pop().trim(), houses: {} };
  PLAYERS.forEach((p, i) => (next.houses[p.id] = rows[i].trim().split(/\s+/).pop()));
  rows.forEach((r, i) => console.log(`  ${PLAYERS[i].emoji} ${PLAYERS[i].name.padEnd(16)} ← dòng: ${r.trim().split(/\s{2,}/)[0]}`));

  const all = [next.show, ...Object.values(next.houses)];
  if (all.some((x) => !x)) throw new Error("Thiếu mật khẩu trong passwords.txt");
  const norm = (s) => s.toLowerCase().replace(/\s+/g, "");
  const houseNorm = Object.values(next.houses).map(norm);
  if (new Set(houseNorm).size !== houseNorm.length) throw new Error("Có 2 nhà trùng mật khẩu");

  // giải mã bằng mật khẩu cũ
  const old = JSON.parse(fs.readFileSync(PW_JSON, "utf8"));
  const src = fs.readFileSync(AS_JS, "utf8");
  const A = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));
  const out = { version: A.version, houses: {}, show: null };
  for (const p of PLAYERS) {
    const d = await SSCrypto.decrypt(A.houses[p.id], old.houses[p.id]);
    if (!d) throw new Error("Không mở được nhà " + p.name + " bằng mật khẩu cũ");
    out.houses[p.id] = await SSCrypto.encrypt(d, next.houses[p.id]);
  }
  const sd = await SSCrypto.decrypt(A.show, old.show);
  if (!sd) throw new Error("Không mở được show bằng mật khẩu cũ");
  out.show = await SSCrypto.encrypt(sd, next.show);

  const header = src.slice(0, src.indexOf("const ASSIGNMENTS"));
  fs.writeFileSync(AS_JS, header + `const ASSIGNMENTS = ${JSON.stringify(out, null, 1)};\n`);
  fs.writeFileSync(PW_JSON, JSON.stringify(next, null, 2));
  console.log("✅ Đã mã hoá lại bằng mật khẩu mới. Kết quả bốc thăm giữ nguyên.");
})();
