# My Fish — Kỹ thuật

> Cập nhật khi đổi stack, cấu trúc file, hoặc cách lưu dữ liệu.  
> Lần rà soát gần nhất: 2026-12-16 (breedTipSeen + hướng dẫn đẻ)

## Stack

| Phần | Công nghệ |
|------|-----------|
| UI | HTML + CSS |
| Logic | JavaScript ES modules |
| Vẽ / game | Canvas 2D + `requestAnimationFrame` |
| Lưu | `localStorage` (`STORAGE_KEY = "my-fish-v1"`) |
| Host | Static (local / GitHub Pages / Netlify / Vercel free) |
| Font | Nunito (Google Fonts) |

Không dùng backend, database cloud, hay engine trả phí.

## Chạy

```bash
npm start
# → http://localhost:5173
```

Cần HTTP (không mở trực tiếp `file://` vì module ES).

## Cấu trúc thư mục

```
Fish-app/
├── index.html          # UI: setup, play, modal skin, modal job
├── css/style.css
├── package.json
├── README.md
├── docs/               # Tài liệu tra cứu
└── js/
    ├── main.js         # Boot, wiring UI, job board
    ├── audio.js        # Nhạc nền + tiếng (Web Audio, không file)
    ├── config.js       # SPECIES, COLORS, economy, DIALOGUE
    ├── storage.js      # load/save state
    ├── game.js         # Loop, feed, fetch, hunger/mood tick
    ├── fish.js         # Cá procedural + hành vi bơi
    ├── tank.js         # Parallax bể
    ├── ball.js         # Ném bóng kéo–thả
    ├── speech.js       # Manga speech bubbles
    ├── jobs.js         # Pool job local + chấm đáp án
    ├── jobs-remote.js  # Fetch Sheet qua Apps Script + cache
    └── ui.js           # Meters, chips màu/loài, preview
```

## Vòng lặp game

[`Game`](../js/game.js):

1. `update(dt)` — đói/tâm trạng, thức ăn, eating, fetch, fish, speech
2. `draw(t)` — tank → food → sparks → ball → fish → speech bubble

Đói, tâm trạng, độ sạch nước và độ hao bông lọc **chỉ** tick khi tab đang mở (không trừ theo thời gian thật khi đóng app).

## Persist

- Key: `my-fish-v1`
- Load: [`js/storage.js`](../js/storage.js) — merge `DEFAULT_STATE`, clamp hunger/mood/growth/`cleanliness`/`padLife`, mặc định `coins` / `completedJobs` / `hasFilter: false` / `filterPads: 0` nếu thiếu (bể cũ bắt đầu nước sạch, chưa có máy)
- `coachStep` thiếu → `3` (đã xem hết gợi ý lần đầu). `breedTipSeen` thiếu → `true` (không spam tip đẻ cho save cũ)

## Ghi chú iPad

- `viewport` + `touch-action` / pointer events cho kéo bóng
- Nút action lớn; job list `touch-action: pan-y` để scroll
- `devicePixelRatio` giới hạn ≤ 2 khi resize canvas
