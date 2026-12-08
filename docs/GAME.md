# My Fish — Gameplay

> Cập nhật khi đổi cơ chế chơi, loài cá, hoặc hành vi.  
> Lần rà soát gần nhất: 2026-12-08 (QA Phase 1: feed guard, ball held, uiPaused, cá mới)

## Tóm tắt

- Thể loại: nuôi thú (cá) thư giãn, không thắng/thua cứng
- Nền tảng: web trên trình duyệt (iPad)
- Ngôn ngữ UI: tiếng Việt
- Tên game: **My Fish**

## Luồng chính

1. **Tạo cá** — nhập tên, chọn chủng loại, chọn màu (nút màu có sẵn)
2. **Nuôi trong bể** — parallax, cá bơi, bubble thoại manga
3. **Cho ăn** — tốn xu, cá đớp từng viên thức ăn
4. **Chơi bóng** — kéo–thả ném (lực theo độ dài kéo), cá nhặt mang về
5. **Hover chơi** — di chuột (hoặc chạm) trên bể → cá chạy theo, tăng cảm xúc
6. **Đi làm** — chọn job freelancer, làm đúng mới nhận xu
7. **Vẻ ngoài** — đổi chủng / màu bất cứ lúc nào; có thể tạo cá mới
8. **Tiếng** — nút 🔊 trên thanh trên (và lúc tạo cá). Nhạc nền pentatonic nhẹ cùng tiếng đớp, ném bóng, xu, và trả lời sai. Tắt/bật được nhớ ở `localStorage` (`my-fish-audio-v1`). Nhạc bắt đầu sau lần chạm đầu tiên.

## Loài cá

Art: **kawaii góc 3/4** vẽ bằng Canvas ([`js/fish.js`](../js/fish.js)) — luôn **hai mắt** (mắt gần to hơn, mắt xa hẹp hơn; cá hề và betta có mắt xa nhô khỏi trán), mồm nằm giữa hai mắt, má hồng, viền đậm, hoa tiết clip trong thân. **Không** dùng sprite PNG. Màu trong `COLORS` là **màu chủ đạo** của thân. Sọc, đốm, vây và mống mắt là màu phụ tự phối (cùng họ màu hoặc lệch khoảng 150°) để vẫn tương phản. Dải trắng của cá hề giữ màu trắng.

| ID | Tên | Shape | Đặc điểm nhìn |
|----|-----|-------|----------------|
| `vang` | Cá vàng | `goldfish` | Thân tròn viền tím, mặt vàng, sọc cam về phía đuôi, mắt hạt đậu, miệng chữ U |
| `he` | Cá hề | `clown` | Thân cam bầu, hai dải trắng viền navy, mắt cartoon xanh (mắt xa nhô trán), cười rộng |
| `betta` | Cá betta | `betta` | Đầu vàng, thân xanh sọc vàng, vây cam gai / xẻ, mắt xa nhô trán, miệng tam giác |
| `neon` | Cá neon | `neon` | Mặt ngọc, sọc sóng và đốm cam, mắt tím, miệng chữ D có lưỡi, vây sọc cam–xanh |
| `mun` | Cá mún | `blob` | Tròn hai tông ngọc–xanh dương, vảy lưng, mắt anime, môi chữ c, vây xanh chuyển lime |

Cảm xúc trên mặt: `happy` (lông mày nâng, má rõ, miệng cười riêng từng loài), `neutral` (mỉm ngắn), `sad` / `hungry` (lông mày cụp, mí trễ), `chomp` (há miệng + lưỡi). Nháy mắt: `^ ^` khi vui, `u u` khi bình thường / buồn / đói.

Màu: 8 nút preset trong `COLORS` ([`js/config.js`](../js/config.js)).

## Trạng thái cá (persist)

| Field | Ý nghĩa | Ghi chú |
|-------|---------|---------|
| `name` | Tên cá | Bắt buộc lúc tạo |
| `species` | ID loài | |
| `color` | Mã màu hex | |
| `hunger` | Độ no 0–100 | Chỉ giảm khi **đang mở game** |
| `mood` | Tâm trạng 0–100 | Nền cho **cảm xúc**; tụt khi lâu không chơi bóng |
| `growth` | Độ lớn / béo 0.35–1.2 | Tăng khi ăn, giảm nhẹ khi rất đói |
| `coins` | Xu | Xem [ECONOMY.md](ECONOMY.md) |
| `completedJobs` | Job đã làm xong | Reset chu kỳ khi hết pool |
| `lastPlayAt` | Timestamp chơi bóng gần nhất | Lưu khi fetch xong; **không** dùng để trừ mood khi reload (neglect là timer phiên) |

## Cảm xúc (vui → bình thường → buồn)

| Cảm xúc | Điều kiện mood | UI |
|---------|----------------|-----|
| **Vui** | mood ≥ 70 | Nhãn “Vui”, mặt cười |
| **Bình thường** | 35 ≤ mood < 70 | Nhãn “Bình thường” |
| **Buồn** | mood < 35 | Nhãn “Buồn”, mặt buồn |

Tiến trình khi **đang mở game**, **không chơi bóng**, và **không mở modal** Đi làm / Vẻ ngoài (timer phiên `neglectSec`, reset mỗi lần mở tab — không trừ khi đóng tab):

1. ~0–45s: mood giảm rất chậm, vẫn vui
2. ~45–100s: mood kéo về vùng bình thường (~52)
3. > ~100s: mood kéo về buồn (~18); bubble nhắc chơi

**Chơi bóng** (fetch xong) → reset timer neglect, `lastPlayAt = now`, mood ≥ 88 (vui lại).

**Hover / chạm trên bể** → cá đuổi theo con trỏ; tính là đang chơi: mood tăng dần (`HOVER_PLAY`), reset neglect, cập nhật `lastPlayAt`. Không xen khi đang cho ăn, chơi bóng, hoặc mở modal.

Không tăng neglect / không tụt cảm xúc theo neglect khi:

- Đang trong chế độ **Chơi bóng**
- Đang **hover chơi** trên canvas
- Modal **Đi làm** hoặc **Vẻ ngoài** đang mở (`Game.uiPaused`)

Hằng số: `EMOTION_THRESHOLDS`, `PLAY_NEGLECT`, `PLAY_MOOD_BOOST`, `HOVER_PLAY` trong [`js/config.js`](../js/config.js).

## Hành vi bơi

| Trạng thái | Điều kiện gần đúng | Hành vi |
|------------|--------------------|---------|
| No + vui | hunger > 65, mood > 55 | Bơi nhanh, đi xa mép bể |
| Bình thường | — | Bơi vừa, quanh giữa |
| Đói | hunger < 32 | Bơi chậm, gần giữa, đôi khi **nằm im** |

Nguồn: [`js/fish.js`](../js/fish.js) (`energy`, `isLively`, `isSluggish`, `updateWander`).

## Cho ăn

- **Mỗi lượt cho ăn thành công → `hunger = 100%`** (ngay khi trừ xu)
- Rắc viên thức ăn; cá bơi tới **há miệng đớp** từng viên
- Mỗi viên: tăng mood / growth nhỏ (hunger đã full)
- Hết viên → thoại “no rồi” / tương đương
- **Phải có đủ xu** (xem economy)
- Nút **Cho ăn** disable khi thiếu xu hoặc đang đớp (tránh spam trừ xu)
- Nhãn giá lấy từ `FEED_COST` (không hardcode)

## Cá mới

- Trong modal **Vẻ ngoài** → **Cá mới…** (confirm) → xóa `localStorage` và về màn tạo cá

## Chơi bóng

- Kéo bóng rồi thả (slingshot)
- **Quãng bay ∝ độ dài cánh tay lực** (kéo càng dài càng xa; tối đa ~170px)
- Cá đuổi → nhặt → mang về điểm thả → tăng mood

Nguồn: [`js/ball.js`](../js/ball.js).

## Thoại manga

Bubble canvas neo trên cá; câu theo ngữ cảnh trong `DIALOGUE` ([`js/config.js`](../js/config.js)):

- Đớp / ăn xong / nhặt bóng / fetch xong
- Đói / buồn / idle
- Hết xu khi bấm Cho ăn

Hint đáy màn hình chỉ dùng cho **hướng dẫn UI** (vd. “Kéo bóng rồi thả…”).
