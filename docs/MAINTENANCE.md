# Cập nhật tài liệu

Các file trong `docs/` và `README.md` dùng để **tra cứu nhanh**. Chúng phải khớp với code đang chạy.

## Khi nào phải sửa docs

| Thay đổi trong code | File docs cần cập nhật |
|---------------------|-------------------------|
| Gameplay, loài, hành vi cá, bóng, thoại | [GAME.md](GAME.md) |
| Xu, giá cho ăn, thưởng job, loại job, độ khó | [ECONOMY.md](ECONOMY.md) |
| Stack, cấu trúc file, storage key, cách chạy | [TECH.md](TECH.md) |
| Mô tả dự án / lệnh chạy / bảng mục lục docs | [../README.md](../README.md) |

Sau mỗi lần sửa docs: chỉnh dòng **“Lần rà soát gần nhất”** (ngày `YYYY-MM-DD`).

## Checklist trước khi kết thúc task đổi game

- [ ] Số liệu trong docs trùng `js/config.js` / `js/jobs.js`
- [ ] Mô tả hành vi trùng `js/fish.js` / `js/game.js` / `js/ball.js`
- [ ] Danh sách file trong TECH.md còn đúng
- [ ] README link tới docs vẫn hợp lệ

## Không ghi gì vào docs

- Secret / API key (game này không dùng)
- Nội dung từng câu job chi tiết trừ khi cần (giữ ở `js/jobs.js`; docs chỉ mô tả loại + độ khó + thưởng)
