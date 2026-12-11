#!/usr/bin/env node
// =============================================================
//  MA SÓI — gắn vai vào từng nhà (GIỮ NGUYÊN kết quả tặng quà)
//    1. Sửa vai trong secrets/roles.json
//    2. node scripts/roles.js
//  Ghi vào js/assignments.js (đã mã hoá theo mật khẩu từng nhà):
//    - vai của từng người
//    - sói: 3 manh mối nhiệm vụ (đã che tên), nhiệm vụ giả, khoá + kênh ntfy
//    - khờ: nhiệm vụ giả
//    - phe người: gợi ý về sói / khờ (tự mở vào giờ chơi)
//  Không in kết quả tặng quà ra màn hình.
//  (scripts/draw.js tự chạy file này sau khi bốc thăm)
// =============================================================
if (!globalThis.crypto) globalThis.crypto = require("crypto").webcrypto;
const fs = require("fs");
const path = require("path");
const { randomInt, randomBytes } = require("crypto");
const { PLAYERS, MISSIONS, ROLE_INFO } = require("../js/data.js");
const SSCrypto = require("../js/crypto.js");

const ROOT = path.join(__dirname, "..");
const ROLES_JSON = path.join(ROOT, "secrets/roles.json");
const PW_JSON = path.join(ROOT, "secrets/passwords.json");
const AS_JS = path.join(ROOT, "js/assignments.js");

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = randomInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pickN = (a, n) => shuffle(a).slice(0, n);
const topic = () => "lang-noel-" + randomBytes(12).toString("hex");
const name = (id) => PLAYERS.find((p) => p.id === id).name;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templateOf = (text) => MISSIONS.find((m) => new RegExp("^" + esc(m).replace(/\\\{r\\\}/g, ".+") + "$").test(text));

async function applyRoles({ quiet = false } = {}) {
  const roles = JSON.parse(fs.readFileSync(ROLES_JSON, "utf8"));
  const ids = PLAYERS.map((p) => p.id);
  // ---- kiểm tra vai ----
  ids.forEach((id) => { if (!ROLE_INFO[roles[id]]) throw new Error(`Thiếu hoặc sai vai của ${id} trong secrets/roles.json`); });
  const who = (r) => ids.filter((id) => roles[id] === r);
  const count = (r) => who(r).length;
  if (count("chief") !== 1) throw new Error("Cần đúng 1 trưởng làng (chief)");
  if (count("wolf") !== 2) throw new Error("Cần đúng 2 sói (wolf)");
  if (count("fool") !== 1) throw new Error("Cần đúng 1 thằng khờ (fool)");
  if (count("seer") !== 1) throw new Error("Cần đúng 1 tiên tri (seer)");
  if (count("sheriff") !== 1) throw new Error("Cần đúng 1 cảnh sát trưởng (sheriff)");
  const chief = who("chief")[0], wolves = who("wolf"), fool = who("fool")[0];
  const village = ids.filter((id) => ROLE_INFO[roles[id]].team === "village");
  if (village.length !== 5) throw new Error("Phe người phải có đúng 5 người");

  // ---- giải mã kết quả hiện tại ----
  const pws = JSON.parse(fs.readFileSync(PW_JSON, "utf8"));
  const src = fs.readFileSync(AS_JS, "utf8");
  const A = JSON.parse(src.slice(src.indexOf("{"), src.lastIndexOf("}") + 1));
  const house = {};
  for (const id of ids) {
    house[id] = await SSCrypto.decrypt(A.houses[id], pws.houses[id]);
    if (!house[id]) throw new Error("Không mở được nhà " + id);
  }
  const show = await SSCrypto.decrypt(A.show, pws.show);
  if (!show) throw new Error("Không mở được dữ liệu chủ làng");

  // ---- nhiệm vụ thật (5 phe người + trưởng làng) → 6 manh mối chia đôi cho 2 sói ----
  const realOwners = [...village, chief];
  const clueList = shuffle(realOwners).map((owner, k) => ({
    k, owner,
    text: house[owner].mission.split(name(house[owner].receiver)).join("•••"),
  }));
  const clues = { [wolves[0]]: clueList.slice(0, 3), [wolves[1]]: clueList.slice(3, 6) };

  // ---- nhiệm vụ giả cho sói + khờ (không trùng mẫu nhiệm vụ thật nào) ----
  const used = new Set(realOwners.map((o) => templateOf(house[o].mission)));
  const freeTpl = shuffle(MISSIONS.filter((m) => !used.has(m)));
  const fake = {};
  [...wolves, fool].forEach((id, i) => {
    const target = pickN(ids.filter((x) => x !== id && x !== chief), 1)[0];
    fake[id] = freeTpl[i % freeTpl.length].replaceAll("{r}", name(target));
  });

  // ---- kênh ntfy + khoá ----
  const keys = {}, up = {}, down = {};
  wolves.forEach((w) => { keys[w] = SSCrypto.newKey(); up[w] = topic(); down[w] = topic(); });
  const tv = { topic: topic(), key: SSCrypto.newKey() };

  // ---- gợi ý cho phe người ----
  const hints = {};
  village.forEach((v) => {
    const pool = ids.filter((x) => x !== v && x !== chief);
    hints[v] = {
      wolf: shuffle([pickN(wolves, 1)[0], ...pickN(pool.filter((x) => !wolves.includes(x)), 2)]),
      fool: shuffle([fool, ...pickN(pool.filter((x) => x !== fool), 2)]),
    };
  });

  // ---- gói lại ----
  const out = { version: A.version, houses: {}, show: null };
  for (const id of ids) {
    const r = roles[id];
    const h = { receiver: house[id].receiver, mission: fake[id] || house[id].mission };
    h.ww = { role: r };
    if (r === "wolf") Object.assign(h.ww, { clues: clues[id].map(({ k, text }) => ({ k, text })), key: keys[id], up: up[id], down: down[id], chief });
    if (ROLE_INFO[r].team === "village") h.ww.hints = hints[id];
    out.houses[id] = await SSCrypto.encrypt(h, pws.houses[id]);
  }
  const missions = { ...show.missions };
  Object.keys(fake).forEach((id) => (missions[id] = fake[id]));
  out.show = await SSCrypto.encrypt({
    chain: show.chain,
    missions,
    ww: { roles, clues, keys, up, down, tv, fake: Object.fromEntries(Object.keys(fake).map((id) => [id, true])), hints },
  }, pws.show);

  const header = src.slice(0, src.indexOf("const ASSIGNMENTS"));
  fs.writeFileSync(AS_JS, header + `const ASSIGNMENTS = ${JSON.stringify(out, null, 1)};\n`);
  if (!quiet) console.log("🐺 Đã gắn vai Ma sói vào 9 nhà (kết quả tặng quà giữ nguyên).");
}

module.exports = { applyRoles };
if (require.main === module) applyRoles().catch((e) => { console.error("❌ " + e.message); process.exit(1); });
