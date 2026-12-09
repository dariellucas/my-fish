# My Fish — Kinh tế & Job

> Cập nhật khi đổi giá xu, thưởng job, hoặc nội dung bài.  
> Lần rà soát gần nhất: 2026-12-09 (thêm đồ trang trí đáy biển)  
> Nguồn số: [`js/config.js`](../js/config.js), [`js/jobs.js`](../js/jobs.js)

## Xu

- Đơn vị: **xu**
- Hiển thị trên top-bar
- Lưu trong `localStorage` cùng state cá

## Bảng số

| Hạng mục | Xu |
|----------|----|
| Xu lúc tạo cá / mặc định | **25** |
| Mỗi lần Cho ăn | **-10** |
| Job toán (`math`) | **+15** |
| Job đố vui / đoán từ (`quiz`) | **+18** |
| Job dịch Việt → Anh (`translate`) | **+20** |
| Mua Rong biển | **-12** |
| Mua Sao biển | **-14** |
| Mua Vỏ sò sọc | **-14** |
| Mua Đá | **-15** |
| Mua Ốc xoắn | **-16** |
| Mua Rong lá | **-18** |
| Mua Sò xanh | **-20** |
| Mua Ống biển | **-22** |
| Mua San hô vàng | **-24** |
| Mua San hô | **-25** |
| Mua Hải quỳ tím | **-26** |
| Mua Hải quỳ cam | **-30** |
| Mua San hô tím | **-32** |
| Mua San hô nhánh | **-38** |
| Mua Rương | **-40** |
| Mua Vòm đá | **-50** |
| Mua Lâu đài | **-60** |

Hằng số:

- `FEED_COST = 10`
- `JOB_REWARDS = { math: 15, quiz: 18, translate: 20 }`
- `DEFAULT_STATE.coins = 25`
- `DECORATIONS[].price` — giá từng món trang trí
- `MAX_PLACED_DECOR = 15`

## Trang trí bể

1. Nút **Trang trí** (header) → modal **Cửa hàng** / **Sắp đặt**
2. **Mua** trừ xu (`Game.spendCoins` / `buyDecoration`) → cộng vào `state.inventory`
3. **Sắp đặt**: chọn món trong kho → đặt / kéo trên canvas; **Nhặt lại** trả về kho
4. Lưu `inventory` + `placedDecor` cùng save cá (`localStorage`)

## Cho ăn & hết tiền

1. Bấm **Cho ăn · 10 xu**
2. Nếu `coins < FEED_COST` hoặc đang đớp → nút Cho ăn **disabled**; nếu vẫn gọi `feed()` khi hết xu: bubble `DIALOGUE.noMoney` + hint “Cần … xu…”
3. Nếu đủ và không đang đớp → trừ `FEED_COST` xu, **`hunger = 100`**, rồi rắc thức ăn / animation đớp

## Đi làm (freelancer)

- Nút **Đi làm** mở **Bảng việc làm** (danh sách dài, scroll)
- Mỗi job có: title story, loại, thưởng xu, nút **Nhận việc**
- 3 loại:
  - **Toán trẻ em** (lớp 2): cộng/trừ trong khoảng nhỏ
  - **Dịch Việt → Anh**: từ/cụm ngắn
  - **Đố vui / đoán từ**
- Cách trả lời: `mode: "choice"` (A/B/C/D) hoặc `mode: "type"` (gõ chữ)
- **Sai → thử lại** đến đúng mới nhận xu
- Đúng → `coins += reward`, đánh dấu `completedJobs`, đóng modal
- Hết pool job → reset chu kỳ `completedJobs`

Độ khó mục tiêu: khoảng **7 tuổi / lớp 2**.

## Pool job

- **Nguồn chính:** Google Sheet **My Fish Jobs** (tab `Jobs`) qua Apps Script Web App → [`js/jobs-remote.js`](../js/jobs-remote.js)
- **Fallback:** pool cứng trong [`js/jobs.js`](../js/jobs.js) + cache `localStorage` (`my-fish-jobs-cache-v1`)
- Khoảng 30 câu mẫu (10 mỗi loại); sửa Sheet rồi refresh game là đủ
- Field: `id`, `type`, `reward`, `title`, `story`, `prompt`, `mode`, `choice1..4` / `choices`, `answer`, `answers` (pipe `|`)

So khớp typed: trim, lower-case, gom khoảng trắng; có thể nhiều biến thể trong `answers`.

Sửa câu hỏi: mở Sheet → tab Jobs → sửa ô. Seed lại từ Apps Script menu **My Fish → Seed dữ liệu mẫu** (chỉ khi sheet trống).
