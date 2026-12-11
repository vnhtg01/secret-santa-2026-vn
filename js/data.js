// =============================================================
//  LÀNG NOEL 2026 — dữ liệu công khai (ai xem source cũng thấy)
//  KHÔNG để mật khẩu / kết quả bốc thăm ở đây.
// =============================================================

const EVENT = {
  year: 2026,
  date: "13/12",
  budget: "tầm 10€", // ← sửa nếu năm nay budget khác
};

// Thứ tự trong mảng = vị trí nhà trong làng (5 nhà hàng trên, 4 nhà hàng dưới)
// look: phụ kiện của nhân vật pixel
const PLAYERS = [
  { id: "vinh",    name: "Vinh T",          short: "Vinh T",   emoji: "🎅", shirt: "#d62839", hair: "#2b1b10", look: "santa",     roof: "#b83b3b", wall: "#f1e3c6" },
  { id: "chi",     name: "Chi Hiha",        short: "Chi Hiha", emoji: "😆", shirt: "#ff7eb6", hair: "#3a2414", look: "bow",       roof: "#d9668f", wall: "#f6e0e6" },
  { id: "huyrat",  name: "Huy Ratatouille", short: "Huy Rat",  emoji: "🐭", shirt: "#8d99ae", hair: "#1f1f1f", look: "chef",      roof: "#5a6f9e", wall: "#efefef" },
  { id: "huyjr",   name: "Huy Junior",      short: "Huy Jr",   emoji: "👶", shirt: "#4cc9f0", hair: "#2b1b10", look: "cap",       roof: "#5ba3d0", wall: "#d8e8f0" },
  { id: "tuanh",   name: "Tú Anh mẹ già",   short: "Tú Anh",   emoji: "👵", shirt: "#9d4edd", hair: "#b8b8c8", look: "grandma",   roof: "#7d5ba6", wall: "#e8dcc6" },
  { id: "duy",     name: "Duy Dứa",         short: "Duy Dứa",  emoji: "🍍", shirt: "#f4c430", hair: "#3a2414", look: "pineapple", roof: "#e0a526", wall: "#f3ead0" },
  { id: "han",     name: "Hân Sói",         short: "Hân Sói",  emoji: "🐺", shirt: "#495057", hair: "#2b2b2b", look: "wolf",      roof: "#4a4e5a", wall: "#c9c3b8" },
  { id: "quyen",   name: "PQuyên",          short: "PQuyên",   emoji: "🌸", shirt: "#ff9f80", hair: "#1f1410", look: "flower",    roof: "#e07a5f", wall: "#f7e6d8" },
  { id: "thuyanh", name: "Thùy Anh",        short: "Thùy Anh", emoji: "⭐", shirt: "#2a9d8f", hair: "#24160d", look: "star",      roof: "#2a9d8f", wall: "#e0efe8" },
];

// Cặp KHÔNG được tặng nhau (áp dụng cả 2 chiều)
const FORBIDDEN = [
  ["vinh", "quyen"], ["vinh", "thuyanh"],
  ["chi", "quyen"],  ["chi", "thuyanh"],
  ["vinh", "chi"],
];

// Nhiệm vụ bí mật trong buổi tiệc. {r} = tên người nhận quà
const MISSIONS = [
  "Làm cho {r} nói từ “Trường Giang” mà không lộ là cố tình 🧪",
  "Lấy đồ ăn hoặc rót nước cho {r} 3 lần 🥤",
  "Khen {r} 3 lần trong buổi tiệc mà {r} không thấy lạ 💐",
  "Rủ được {r} quay chung 1 clip 📸",
  "Đập tay (high-five) với {r} 3 lần ✋",
  "Làm cho {r} hát theo ít nhất 1 câu hát 🎶",
  "Làm cho {r} cười thành tiếng 3 lần 😂",
  "Làm cho {r} nói câu “Merry Christmas” 🎄",
  "Ngồi cạnh {r} lúc ăn ít nhất 10 phút mà không bị nghi 🍽️",
  "Làm cho {r} kể về chuyến đi chơi gần nhất ít nhất 1 phút 🗺️",
  "Đưa cho {r} một món đồ bất kỳ và để {r} nói “cảm ơn” 2 lần 🙏",
];

// Thẻ phạt (bị gõ nhầm cửa / thua Grinch)
const PENALTIES = [
  "Nũng nịu với người cùng giới bất kỳ trong 1 phút 🎤",
  "Nhảy điệu tuần lộc 10 giây 🦌",
  "Kể 1 chuyện xấu hổ nhất năm 2026 😳",
  "Khen người ngồi bên trái 3 câu thật ngọt 🍯",
  "Gửi lời chúc đến từng người trong vòng tròn 🎅",
  "Đi ra rửa bát 📸",
  "Bắt chước 1 người trong làng, cả nhóm đoán là ai 🎭",
  "Giới thiệu món quà mình mang tới như đang livestream bán hàng 🛍️",
  "Đi ra rửa bát cùng 1 người nữa 💃",
  "Uống 1 ly 🌀",
  "Nhìn vào mắt người bên phải 10 giây không được cười 😐",
];

// Thử thách đòi lại quà từ Grinch
const CHALLENGES = [
  "Oẳn tù tì với chủ làng (Grinch). Thắng 2/3 ván ✊✋✌️",
  "Kể tên 5 bài hát của ATVGNCG trong 15 giây ⏱️",
  "Mô tả món quà mình đang tặng bằng đúng 3 từ (không nói tên nó) 🎁",
  "Nói “hello” bằng 8 thứ tiếng 🌍",
  "Quỳ gối 30 giây, không được vịn 🦩",
  "Kể tên đủ 9 người trong làng trong 10 giây 🏘️",
];

// Mini game khi bị ném quả thông
const SNOW_GAMES = [
  "Cả làng giơ tay lên! Ai giơ CUỐI CÙNG phải uống 1 ly 🙋",
  "“Ông già Noel bảo…”: chủ làng hô, ai làm sai bị búng tai nhẹ 🎅",
  "Cả làng đứng dậy! Ai ngồi xuống cuối cùng phải kể 1 bí mật nhỏ 🤫",
  "Santa chọn 1 người: hai người nhìn nhau 10 giây, ai cười trước bị phạt 😐",
];

// Kịch bản đêm 19/12 — 9 lượt.
// guess/wrong/grinch/snowball: biết người tặng, đoán người nhận
// masked: biết người nhận, đoán Santa · sleigh: món quà cuối khép vòng
const SHOW_PLAN = ["guess", "masked", "wrong", "grinch", "masked", "snowball", "wrong", "masked", "sleigh"];

const EVENT_INFO = {
  guess:    { title: "🎯 Đoán đích đến",       desc: "Santa sắp rời nhà. Santa sẽ gõ cửa nhà ai? Cả làng hô to đáp án!" },
  wrong:    { title: "🤡 Chạy lộn nhà",         desc: "Santa hơi lú… Ai bị gõ nhầm cửa phải bốc thẻ phạt!" },
  grinch:   { title: "😈 Grinch cướp quà",      desc: "Coi chừng! Có kẻ đang rình trong bóng tối…" },
  snowball: { title: "🌰 Ném quả thông",        desc: "Cả làng ném quả thông vào Santa đang chạy!" },
  masked:   { title: "🥷 Santa bịt mặt",        desc: "Sương mù kéo đến… Một Santa bí ẩn bước ra từ rừng. Đó là ai?" },
  sleigh:   { title: "🦌 Vòng tròn khép lại",   desc: "Món quà cuối cùng được chở bằng xe tuần lộc!" },
};

// =============================================================
//  MA SÓI — luật & câu chữ (vai THẬT của từng người nằm trong
//  secrets/roles.json, được mã hoá vào từng nhà bởi scripts/roles.js)
// =============================================================
const WW = {
  hintsAt: "2026-12-13T18:00:00", // giờ gợi ý cho phe người tự mở (giờ máy người chơi)
  ntfy: "https://ntfy.sh",         // kênh nhắn tin giữa máy sói và máy trưởng làng
  wolfGuesses: 2,                  // mỗi sói được đoán 2 lần
  seerQuestions: 2,                // tiên tri được hỏi 2 lần
  villageMissions: 5,              // đủ 5 nhiệm vụ của phe người = phe người thắng luôn
};

const ROLE_INFO = {
  villager: {
    icon: "🧑‍🌾", name: "Dân làng", team: "village",
    goal: "Làm xong nhiệm vụ bí mật TRƯỚC MẶT trưởng làng mà không để sói phát hiện. Cuối game vote đúng 2 con sói (và đừng vote nhầm thằng khờ!).",
  },
  seer: {
    icon: "🔮", name: "Tiên tri", team: "village",
    goal: "Bạn thuộc phe người. Bạn được hỏi trưởng làng 2 lần, mỗi lần: “X có phải là người / sói / khờ không?”. Trưởng làng chỉ trả lời CÓ hoặc KHÔNG. Vẫn phải làm nhiệm vụ bí mật trước mặt trưởng làng.",
  },
  sheriff: {
    icon: "🤠", name: "Cảnh sát trưởng", team: "village",
    goal: "Bạn thuộc phe người. Nếu sau khi vote vẫn còn 1 con sói sống, bạn được bắn 1 người: trúng sói thì phe người thắng, bắn trật thì phe sói thắng. Vẫn phải làm nhiệm vụ bí mật trước mặt trưởng làng.",
  },
  wolf: {
    icon: "🐺", name: "Sói", team: "wolf",
    goal: "Nhiệm vụ trong cuộn giấy của bạn là GIẢ, dùng để đóng kịch. Việc thật: ngăn người khác làm nhiệm vụ. Bạn có 3 manh mối nhiệm vụ (không biết của ai). Có 2 lượt đoán “nhiệm vụ này của ai”: đoán trúng thì người đó chết. Trúng nhiệm vụ của trưởng làng thì được giết 1 người bất kỳ. Còn 1 con sói nữa: tìm ra nhau rồi cùng báo trưởng làng để được biết cảnh sát trưởng hoặc thằng khờ là ai. Cuối game: đừng để bị vote!",
  },
  fool: {
    icon: "🤪", name: "Thằng khờ", team: "fool",
    goal: "Nhiệm vụ trong cuộn giấy của bạn là GIẢ. Bạn không biết nhiệm vụ của ai cả, nhưng hãy giả bộ như biết, giả bộ phá như sói… để cuối game cả làng vote bạn. Bị vote là bạn THẮNG một mình!",
  },
  chief: {
    icon: "👑", name: "Trưởng làng", team: "chief",
    goal: "Bạn là trọng tài. Mở show.html → “Trọng tài Ma sói” để quản lý ván chơi. Bạn vẫn có 1 nhiệm vụ thật: nếu sói đoán trúng, sói được giết 1 người.",
  },
};
const TEAM_NAME = { village: "Phe người", wolf: "Phe sói", fool: "Thằng khờ", chief: "Trọng tài" };

const playerById = (id) => PLAYERS.find((p) => p.id === id);

if (typeof module !== "undefined") {
  module.exports = { EVENT, PLAYERS, FORBIDDEN, MISSIONS, PENALTIES, CHALLENGES, SNOW_GAMES, SHOW_PLAN, EVENT_INFO, WW, ROLE_INFO, TEAM_NAME };
}
