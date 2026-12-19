# My Fish — Kinh tế & Job

> Cập nhật khi đổi giá xu, thưởng job, hoặc nội dung bài.  
> Lần rà soát gần nhất: 2026-12-19 (trang bị cho cá)  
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
| Mua máy lọc nước (một lần, kèm bông mới) | **-50** |
| Mua một bông lọc | **-18** |
| Job toán (`math`) | **+15** |
| Job đố vui / đoán từ (`quiz`) | **+18** |
| Job Tiếng Việt lớp 2 (`vietnamese`) | **+18** |
| Job khoa học tự nhiên (`science`) | **+18** |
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
| Mua Sò ngọc / Cỏ biển / Cây tím / Cây lá (ảnh) | **-28…-32** |
| Mua Mỏ neo / Biển chào / Mũ lặn / Cầu đá / Cối xay (ảnh) | **-36…-46** |
| Mua Cột đá / Cột đổ / Rương vàng / Hang đá (ảnh) | **-48…-58** |
| Mua Tàu đắm / Lâu đài rêu / Rạn san hô / Tàu ngầm / Lâu đài 3D (ảnh) | **-70…-95** |
| Trang bị: Mũ rơm / Mũ hải tặc / Vương miện | **-25 / -35 / -60** |
| Trang bị: Kính sao / Kính tròn / Kính một mắt | **-20 / -22 / -30** |
| Trang bị: Tóc bồng / Tóc hai bím / Tóc cầu vồng | **-28 / -28 / -32** |
| Trang bị: Áo thủy thủ / Áo hoa / Áo choàng vua | **-30 / -30 / -55** |
| Trang bị: Tạ ấm / Tạ tay / Tạ đòn | **-20 / -24 / -35** |
| Trang bị: Sách biển / Sách khoa học / Sách phép thuật | **-18 / -22 / -40** |

Hằng số:

- `FEED_COST = 10`
- `FILTER_COST = 50`
- `FILTER_PAD_COST = 18`
- `JOB_REWARDS = { math: 15, quiz: 18, vietnamese: 18, science: 18, translate: 20 }`
- `DEFAULT_STATE.coins = 25`
- `DECORATIONS[].price` — giá từng món trang trí
- `MAX_PLACED_DECOR = 15`
- `GEAR_ITEMS[].price` — giá từng món trang bị
- `MAX_LOOSE_GEAR = 6` — số món trang bị cùng lúc trong bể chờ cá nhặt

Mua thêm một con trong cửa hàng tốn **200** xu và cá vào bể đã lớn. Cá con đẻ trong bể không tốn xu, mỗi lần một con, và **không thay cho việc mua** — muốn đúng loài, đúng giới tính thì vẫn trả xu. Thả một con về biển cũng **không cộng xu**; chỉ mở chỗ trong bể. Nhịp đẻ và thói quen ở [GAME.md](GAME.md).

## Trang trí bể

Bể mới chỉ có bãi cát. Rong, đá và mọi món khác không có sẵn — phải mua rồi đặt.

1. Nút **Trang trí** (header) → modal **Cửa hàng** / **Sắp đặt**
2. **Mua** trừ xu (`Game.spendCoins` / `buyDecoration`) → cộng vào `state.inventory`
3. **Sắp đặt**: chọn món trong kho → đặt / kéo trên canvas; **Nhặt lại** trả về kho
4. Lưu `inventory` + `placedDecor` cùng save cá (`localStorage`)

## Trang bị cho cá

1. Nút **Trang bị** (header) → modal **Cửa hàng** / **Kho** / **Cá đang đeo**
2. **Mua** trừ xu (`Game.buyGear`) → cộng vào `state.gearInventory`
3. **Thả vào bể** trừ 1 trong kho → món vào `looseGear`; cá nhặt thì món chuyển sang `gear` của cá đó
4. Cá nhặt món cùng chỗ với món đang đeo → món cũ **về kho** (không mất, không hoàn xu). Tháo ở tab Cá đang đeo cũng về kho

## Lọc nước

1. Nút **Lọc nước** → modal độ sạch, trạng thái máy, kho bông
2. **Mua máy · 50 xu** (`Game.buyFilter`): một lần, gắn sẵn, bông đang dùng = 100%. Chưa có máy thì không mua được bông
3. **Mua bông · 18 xu** (`Game.buyFilterPad`) cộng vào `filterPads`
4. **Thay bông** (`Game.replaceFilterPad`) khi đã có máy, còn bông trong kho, và bông đang dùng chưa đầy
5. Thiếu xu → nút mua **disabled**; nếu vẫn gọi mua thì `spendCoins` thoại hết xu + hint “Cần … xu”

Máy làm sạch khoảng 48 phút mỗi bông (khi game đang mở). Không có máy hoặc bông hết thì nước đục khoảng 17 phút từ sạch đến hết. Xem [GAME.md](GAME.md).

## Cho ăn & hết tiền

1. Bấm **Cho ăn · 10 xu**
2. Nếu `coins < FEED_COST` hoặc đang đớp → nút Cho ăn **disabled**; nếu vẫn gọi `feed()` khi hết xu: bubble `DIALOGUE.noMoney` + hint “Cần … xu…”
3. Nếu đủ và không đang đớp → trừ `FEED_COST` xu, **`hunger = 100`**, rồi rắc thức ăn / animation đớp

## Đi làm (freelancer)

- Nút **Đi làm** mở **Bảng việc làm** (danh sách dài, scroll)
- Mỗi job có: title story, loại, thưởng xu, nút **Nhận việc**
- 5 loại:
  - **Toán trẻ em** (lớp 2): cộng/trừ có nhớ trong 100, tìm số chưa biết, nhân/chia 2 và 5, so sánh số, đơn vị đo, giờ và lịch, bài toán có lời văn, hình học
  - **Tiếng Việt** (lớp 2): chính tả (s/x, ch/tr, r/d/gi, l/n, g/gh, ng/ngh, c/k/q), vần, từ trái nghĩa và đồng nghĩa, từ chỉ sự vật/hoạt động/đặc điểm, dấu câu, viết hoa, sắp xếp câu
  - **Khoa học**: động vật, thực vật, cơ thể người, Trái Đất và thời tiết, vũ trụ, nam châm / nổi chìm / âm thanh / bóng đổ
  - **Dịch Việt → Anh**: từ/cụm ngắn
  - **Đố vui / đoán từ**
- Cách trả lời: `mode: "choice"` (A/B/C/D) hoặc `mode: "type"` (gõ chữ)
- **Sai → thử lại** đến đúng mới nhận xu
- Đúng → `coins += reward`, đánh dấu `completedJobs`, đóng modal
- Hết pool job → reset chu kỳ `completedJobs`
- **Cá hỏi bài**: thỉnh thoảng (khoảng 70–130 giây một lần) một chú cá đứng im hỏi một câu chưa làm trong kho; bấm vào cá hoặc bong bóng để trả lời. Cùng luồng với "Đi làm": cùng `reward`, cùng `completedJobs`

Độ khó mục tiêu: khoảng **7 tuổi / lớp 2**.

## Pool job

- **Nguồn chính:** Google Sheet **My Fish Jobs** (tab `Jobs`) qua Apps Script Web App → [`js/jobs-remote.js`](../js/jobs-remote.js)
- **Fallback:** pool cứng trong [`js/jobs.js`](../js/jobs.js) + cache `localStorage` (`my-fish-jobs-cache-v1`)
- 120 câu mẫu: 40 Toán (`math-1..40`), 30 Tiếng Việt (`vn-1..30`), 30 Khoa học (`sci-1..30`), 10 dịch (`tr-1..10`), 10 đố vui (`quiz-1..10`); sửa Sheet rồi refresh game là đủ
- Thêm câu mới vào Sheet đang dùng: dán các dòng mới từ [`jobs-sheet.tsv`](jobs-sheet.tsv) (bỏ dòng tiêu đề) vào cuối tab `Jobs`
- Field: `id`, `type`, `reward`, `title`, `story`, `prompt`, `mode`, `choice1..4` / `choices`, `answer`, `answers` (pipe `|`)

So khớp typed: trim, lower-case, gom khoảng trắng; có thể nhiều biến thể trong `answers`.

Sửa câu hỏi: mở Sheet → tab Jobs → sửa ô. Bản sao lưu 120 câu nằm ở [`jobs-sheet.tsv`](jobs-sheet.tsv); nếu tạo sheet mới thì dán các dòng dữ liệu vào ô A2 của tab `Jobs`.
