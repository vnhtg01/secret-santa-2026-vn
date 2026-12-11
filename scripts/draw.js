#!/usr/bin/env node
// =============================================================
//  BỐC THĂM + MÃ HOÁ
//    node scripts/draw.js --force                 → bốc lại, GIỮ mật khẩu cũ (nếu có)
//    node scripts/draw.js --force --new-passwords → bốc lại + tạo mật khẩu mới
//  ⚠️ Bốc lại = kết quả cũ mất hiệu lực. Chỉ đổi mật khẩu thì dùng scripts/rekey.js
//  Kết quả KHÔNG in ra màn hình. Chỉ ghi:
//    js/assignments.js        (đã mã hoá, đưa lên web được)
//    secrets/passwords.txt    (mật khẩu để gửi riêng từng người, KHÔNG commit)
// =============================================================
if (!globalThis.crypto) globalThis.crypto = require("crypto").webcrypto;
const fs = require("fs");
const path = require("path");
const { randomInt } = require("crypto");
const { PLAYERS, FORBIDDEN, MISSIONS } = require("../js/data.js");
const SSCrypto = require("../js/crypto.js");

const ROOT = path.join(__dirname, "..");
const SECRETS = path.join(ROOT, "secrets");
const PW_JSON = path.join(SECRETS, "passwords.json");

const WORDS = [
  "tuanloc", "bongtuyet", "keogay", "banhgung", "chuongbac", "ongkhoi", "nguoituyet", "caythong",
  "tatlen", "hopqua", "ngoisao", "khanchoang", "gangtay", "socola", "caccao", "xetruot", "nenthom",
  "banhquy", "keomut", "losuoi", "dayden", "phaohoa", "kimtuyen", "chimcanhcut", "gaubac", "mattrang",
  "quethong", "hatde", "khoailang", "bapnuong", "tradao", "lauthai", "phobo", "banhmi", "nemran",
];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = randomInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const makePw = () => `${WORDS[randomInt(WORDS.length)]}-${WORDS[randomInt(WORDS.length)]}-${10 + randomInt(90)}`;

(async () => {
  if (fs.existsSync(path.join(ROOT, "js/assignments.js")) && !process.argv.includes("--force")) {
    console.log("⛔ Đã có kết quả bốc thăm. Chạy lại sẽ BỐC LẠI TỪ ĐẦU, ai đã xem kết quả cũ sẽ bị sai.");
    console.log("   Chỉ đổi mật khẩu: node scripts/rekey.js");
    console.log("   Thật sự muốn bốc lại: node scripts/draw.js --force");
    process.exit(1);
  }
  // 1. mật khẩu
  let pws = null;
  if (fs.existsSync(PW_JSON) && !process.argv.includes("--new-passwords")) {
    pws = JSON.parse(fs.readFileSync(PW_JSON, "utf8"));
    console.log("🔑 Giữ mật khẩu cũ (thêm --new-passwords để tạo mới)");
  } else {
    pws = { show: "chulang-" + makePw(), houses: {} };
    PLAYERS.forEach((p) => (pws.houses[p.id] = makePw()));
    console.log("🔑 Đã tạo mật khẩu mới");
  }

  // 2. bốc thăm: 1 vòng tròn duy nhất qua 9 người, tôn trọng luật loại trừ
  const forb = new Set(FORBIDDEN.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const ids = PLAYERS.map((p) => p.id);
  let chain = null;
  for (let i = 0; i < 100000 && !chain; i++) {
    const o = shuffle(ids);
    if (o.every((g, k) => !forb.has(`${g}>${o[(k + 1) % o.length]}`))) chain = o;
  }
  if (!chain) throw new Error("Không bốc được: luật loại trừ quá chặt");

  // 3. nhiệm vụ bí mật
  const ms = shuffle(MISSIONS);
  const name = (id) => PLAYERS.find((p) => p.id === id).name;
  const missions = {};
  chain.forEach((g, k) => (missions[g] = ms[k % ms.length].replaceAll("{r}", name(chain[(k + 1) % chain.length]))));

  // 4. mã hoá
  const out = { version: Date.now().toString(36), houses: {}, show: null };
  // Ghi theo thứ tự PLAYERS cố định (KHÔNG theo thứ tự vòng, nếu không sẽ lộ kết quả qua thứ tự khoá)
  for (const p of PLAYERS) {
    const k = chain.indexOf(p.id);
    out.houses[p.id] = await SSCrypto.encrypt({ receiver: chain[(k + 1) % chain.length], mission: missions[p.id] }, pws.houses[p.id]);
  }
  out.show = await SSCrypto.encrypt({ chain, missions }, pws.show);

  fs.writeFileSync(
    path.join(ROOT, "js/assignments.js"),
    `// TỰ SINH bởi scripts/draw.js lúc ${new Date().toLocaleString("vi-VN")}. Đừng sửa tay.\n` +
      `// Đã mã hoá theo mật khẩu từng nhà: xem source cũng không đọc được.\n` +
      `const ASSIGNMENTS = ${JSON.stringify(out, null, 1)};\n`
  );

  fs.mkdirSync(SECRETS, { recursive: true });
  fs.writeFileSync(PW_JSON, JSON.stringify(pws, null, 2));
  const lines = [
    "MẬT KHẨU LÀNG NOEL 2026 — gửi RIÊNG cho từng người. File này KHÔNG chứa kết quả bốc thăm.",
    "",
    ...PLAYERS.map((p) => `${p.emoji} ${p.name.padEnd(18)} ${pws.houses[p.id]}`),
    "",
    `🎬 Chủ làng (show.html): ${pws.show}`,
    "",
    "Mẫu tin nhắn:",
    `"🏘️ Chào mừng về Làng Noel 2026! Vào <LINK>, bấm vào nhà của bạn và nhập mật khẩu: <MẬT KHẨU>. Đừng cho ai biết nha 🤫"`,
  ];
  fs.writeFileSync(path.join(SECRETS, "passwords.txt"), lines.join("\n") + "\n");
  console.log("✅ Đã bốc thăm xong: 1 vòng 9 người, đúng luật loại trừ. Kết quả đã mã hoá vào js/assignments.js");
  if (fs.existsSync(path.join(SECRETS, "roles.json"))) await require("./roles.js").applyRoles();
  console.log("📄 Mật khẩu: secrets/passwords.txt");
})();
