# My Fish

Game nuôi cá thư giãn trên trình duyệt (tối ưu iPad / Safari), tiếng Việt.

Người chơi đặt tên cá, chọn chủng loại + giới tính, cho ăn, chơi ném bóng, và **đi làm** (freelancer) để kiếm **xu** mua thức ăn.

## Chơi online

https://dariellucas.github.io/my-fish/

## Chạy local

```bash
npm start
```

Mở [http://localhost:5173](http://localhost:5173).

Hoặc mở bằng bất kỳ static server nào phục vụ thư mục dự án (cần HTTP vì dùng ES modules — không dùng `file://`).

## Tài liệu tra cứu

| File | Nội dung |
|------|----------|
| [docs/GAME.md](docs/GAME.md) | Gameplay, loài cá, trạng thái, hành vi |
| [docs/ECONOMY.md](docs/ECONOMY.md) | Xu, cho ăn, bảng job |
| [docs/TECH.md](docs/TECH.md) | Stack, cấu trúc file, lưu dữ liệu |
| [docs/MAINTENANCE.md](docs/MAINTENANCE.md) | Quy ước cập nhật tài liệu khi đổi game |

**Quan trọng:** Khi thay đổi thiết kế / số liệu / hành vi game, cập nhật các file `docs/*.md` tương ứng (xem [docs/MAINTENANCE.md](docs/MAINTENANCE.md)).

## Chi phí hạ tầng

Toàn bộ miễn phí: web tĩnh + `localStorage`, không backend.
