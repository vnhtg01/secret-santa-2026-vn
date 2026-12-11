# 🏘️ Làng Noel 2026 🎄

> Secret Santa phiên bản 3D: 9 căn nhà quây quần quanh đống lửa trại giữa rừng.

## Cách chơi

**Trước tiệc (từ hôm nay đến 19/12)**
1. Mỗi người mở web, bấm vào **nhà của mình** và nhập mật khẩu 🔑
2. Trong nhà có **cuộn giấy bí mật**: bạn là Santa của ai, kèm **nhiệm vụ bí mật** phải làm trong tiệc 🎯
3. Đi mua quà và giữ bí mật 🤫

**Đêm 19/12**: chủ làng mở `show.html` trên laptop nối TV. Không cần điện thoại hay mạng nội bộ: cả làng hô to đáp án, chủ làng bấm để lật.
Kết quả bốc thăm là **một vòng tròn qua cả 9 người**, được mở ra từng lượt:

| Lượt | Sự kiện | Chuyện gì xảy ra |
|---|---|---|
| 1 | 🎯 Đoán đích đến | Santa ra khỏi nhà, cả làng hô xem Santa sẽ tới nhà ai |
| 2, 5, 8 | 🥷 Santa bịt mặt | Sương mù, một Santa trùm áo choàng bước ra từ rừng và gõ cửa. Người nhận đoán to; đoán sai thì bốc thẻ phạt và Santa thành "Santa ninja" |
| 3, 7 | 🤡 Chạy lộn nhà | Santa gõ nhầm 1–2 nhà, chủ nhà bị gõ nhầm phải bốc thẻ phạt |
| 4 | 😈 Grinch cướp quà | Grinch giật quà giữa đường, Santa phải vượt thử thách (thua thì bốc thẻ phạt) |
| 6 | 🌰 Ném quả thông | Cả làng ném quả thông vào Santa, sau đó chơi một mini game |
| 9 | 🦌 Vòng tròn khép lại | Xe tuần lộc chở món quà cuối cùng thả xuống ống khói |
| Kết | 🎯 Nhiệm vụ bí mật → 🎄 Tổng kết | Đọc to nhiệm vụ của từng người, cả làng quây quanh lửa trại, hiện cả vòng tròn ai tặng ai |

Phím **Space / Enter** trên màn hình show = bấm nút chính (dùng bàn phím hoặc remote cho tiện).
Tiến trình show được lưu trên máy chủ làng: lỡ tải lại trang thì bấm **“Tiếp tục từ lượt …”**.

## Cấu trúc

```
├── index.html          # Ngôi làng (người chơi)
├── show.html           # Trình diễn đêm 19/12 (chủ làng)
├── css/style.css
├── js/
│   ├── data.js         # người chơi, luật loại trừ, nhiệm vụ, thẻ phạt, kịch bản show
│   ├── assignments.js  # (tự sinh) kết quả bốc thăm ĐÃ MÃ HOÁ
│   ├── crypto.js       # mã hoá AES-GCM theo mật khẩu
│   ├── scene.js        # engine 3D (Three.js): làng, nhà, nhân vật, hiệu ứng
│   ├── village.js      # logic trang làng
│   ├── show.js         # logic trình diễn + các sự kiện
│   └── sfx.js          # âm thanh 8-bit
├── scripts/
│   ├── draw.js         # bốc thăm + mã hoá
│   └── verify.js       # kiểm tra kết quả mà không in ra ai tặng ai
└── secrets/            # mật khẩu (KHÔNG commit, đã có trong .gitignore)
```

## 🐺 Ma sói

Chơi suốt buổi tiệc **13/12** (gợi ý cho phe người tự mở lúc 18:00). Thứ tự đêm tiệc: Ma sói → vote → show tặng quà → tổng kết Ma sói → công bố nhiệm vụ bí mật.

- **Vai thật** của từng người nằm trong `secrets/roles.json` (không bị push). Đổi vai: sửa file đó rồi chạy `node scripts/roles.js`. Ai tặng ai vẫn giữ nguyên.
- Trong nhà mỗi người có nút **🎲 Bốc vai**. Nút này chỉ là hiệu ứng, vai đã được định sẵn.
- **Trưởng làng**: mở `show.html` trên điện thoại → **📱 Trọng tài Ma sói** (tick nhiệm vụ, tiên tri hỏi, sói đoán, vote, cảnh sát bắn: app tự tính phe thắng).
- **TV**: mở `show.html` trên laptop → **📺 Chiếu Ma sói lên TV** (hiện người chết, kết quả vote, phe thắng; không lộ vai).
- **Sói đoán trên máy của sói**, kết quả tự truyền tới máy trưởng làng qua [ntfy.sh](https://ntfy.sh) (miễn phí, không cần tài khoản). Tin nhắn được mã hoá, ntfy chỉ thấy chuỗi vô nghĩa. Cần có mạng lúc chơi. Nếu máy sói mất mạng thì trưởng làng bấm **Nhập tay** trên bảng trọng tài.
- Luật và câu chữ của các vai: `ROLE_INFO` và `WW` trong `js/data.js`.

## Bí mật hoạt động thế nào?

- `scripts/draw.js` bốc thăm một lần trên máy chủ làng, sau đó **mã hoá** kết quả của từng người bằng **mật khẩu nhà** của người đó.
- Web chỉ chứa dữ liệu đã mã hoá, nên mở View Source cũng không đọc được gì.
- Màn hình show có mật khẩu riêng của chủ làng và chỉ hé lộ từng lượt khi đang chiếu.
- Script **không in kết quả ra màn hình**. Chủ làng cũng không biết ai tặng ai, chỉ biết mình tặng ai.

```bash
node scripts/draw.js --force         # bốc lại, giữ mật khẩu cũ
node scripts/rekey.js                # đổi mật khẩu (sửa secrets/passwords.txt trước), giữ kết quả
node scripts/roles.js                # gắn lại vai Ma sói (sửa secrets/roles.json trước), giữ kết quả
node scripts/verify.js               # kiểm tra: 1 vòng, đúng luật, không ai tự tặng, vai Ma sói đúng
```

⚠️ Bốc lại **sau khi** mọi người đã xem kết quả thì kết quả cũ mất hiệu lực. Chỉ bốc lại khi thật cần.

## Đưa lên mạng

**GitHub Pages** (khuyên dùng, vì `secrets/` đã được loại trừ trong `.gitignore`):
```bash
git init && git add . && git commit -m "Làng Noel 2026"
gh repo create secret-santa-2026-vn --public --source=. --push
gh api repos/{owner}/secret-santa-2026-vn/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```
Link sẽ có dạng `https://<username>.github.io/secret-santa-2026-vn/`.

⚠️ Nếu dùng Netlify Drop hoặc kéo thả thư mục lên host khác, **phải xoá hoặc chuyển thư mục `secrets/` ra ngoài trước**.

## Chạy trên máy

Không cần server hay cơ sở dữ liệu. Mở thẳng `index.html` là được, hoặc chạy:
```bash
python3 -m http.server 8000   # rồi mở http://localhost:8000
```

## Tuỳ chỉnh nhanh (`js/data.js`)

- `EVENT.budget` / `EVENT.date`: budget và ngày tiệc
- `MISSIONS`, `PENALTIES`, `CHALLENGES`, `SNOW_GAMES`: thêm nội dung troll tuỳ ý
- `SHOW_PLAN`: thứ tự sự kiện (đúng 9 lượt; lượt cuối phải là `sleigh`; số lượt `masked` + số lượt còn lại = 8)
- Sửa `PLAYERS` hoặc `FORBIDDEN` thì **phải chạy lại** `node scripts/draw.js`

---

**Made by Vinh with ❤️ (+ Claude) cho Làng Noel 2026**
