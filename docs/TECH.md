# My Fish — Kỹ thuật

> Cập nhật khi đổi stack, cấu trúc file, hoặc cách lưu dữ liệu.  
> Lần rà soát gần nhất: 2026-12-19 (trang bị cho cá)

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
    ├── fish.js         # Vẽ cá (ảnh PNG + vẽ đè nét mặt; Canvas dự phòng) + hành vi bơi
    ├── brain.js        # AI cá: tính cách, utility AI, bầy đàn (boids)
    ├── look.js         # Gen ngoại hình: makeLook, mixLook, lookFromId, sanitizeLook
    ├── face.js         # Nét mặt: tham số liên tục, cảm xúc / phản ứng, easing
    ├── tank.js         # Parallax bể
    ├── ball.js         # Ném bóng kéo–thả
    ├── gear.js         # Trang bị: tải ảnh, vẽ món trong bể, vẽ món cá đang đeo
    ├── decorations.js  # Đồ trang trí trên cát
    ├── speech.js       # Manga speech bubbles
    ├── jobs.js         # Pool job local + chấm đáp án
    ├── jobs-remote.js  # Fetch Sheet qua Apps Script + cache
    └── ui.js           # Meters, chips loài/giới tính, preview
assets/fish/            # Ảnh cá PNG nền trong suốt + source.png (ảnh mẫu)
assets/gear/            # 18 ảnh trang bị PNG + source.webp (ảnh mẫu)
tools/cut-fish-sprites.py  # Cắt ảnh mẫu thành 5 PNG
tools/cut-gear-sprites.py  # Cắt ảnh mẫu trang bị thành 18 PNG
```

## Vòng lặp game

[`Game`](../js/game.js):

1. `update(dt)` — đói/tâm trạng, thức ăn, eating, fetch, fish, speech
2. `draw(t)` — tank → decor → food → sparks → trang bị trong bể → ball → fish (kèm đồ đang đeo) → speech bubble

Đói, tâm trạng, độ sạch nước và độ hao bông lọc **chỉ** tick khi tab đang mở (không trừ theo thời gian thật khi đóng app).

## AI cá (offline)

[`js/brain.js`](../js/brain.js), mỗi cá có một `Brain`:

- **Tính cách** (`shy`, `curious`, `greedy`, `playful`, `calm`): lưu ở `state.personality` (cá chính) hoặc `record.personality` (cá mua thêm / cá con; cá con có 60% thừa hưởng từ bố mẹ). Ảnh hưởng tốc độ, độ thích bầy, tốc độ đuổi mồi, khoảng đứng cách con trỏ.
- **Utility AI**: chấm điểm `explore / rest / friend / decor / hide / surface / school` theo năng lượng (đói + vui) và tính cách, chọn việc điểm cao nhất. Một số việc kéo dài vài giây quanh đích.
- **Bạn thân**: `friendId` lưu cùng bản ghi cá, ưu tiên cùng loài.
- **Boids**: tách nhau, bám đàn, cùng hướng (loài giống nhau và bạn thân hút mạnh hơn). Chỉ áp dụng khi cá bơi tự do; lúc ăn / chơi bóng / cá con theo bố mẹ thì giữ logic cũ.
- Lời thoại theo tính cách đi qua `Game.brainSay` (chỉ nói khi bubble rảnh, cooldown 14s). Tên cá trên bể kèm icon tính cách.

## Nét mặt (face)

[`js/face.js`](../js/face.js) giữ bộ tham số liên tục của mặt (`NEUTRAL_FACE`: lông mày nâng / nghiêng / nhướn một bên, mí trên và mí dưới, cỡ mắt, đồng tử, hướng nhìn, độ cong và độ há miệng, má hồng, nước mắt, mồ hôi, long lanh, lè lưỡi). Mặt đích là mặt trung tính cộng các lớp, mỗi lớp là một bộ độ lệch:

1. **Cảm xúc nền** (`EMOTION_POSES`): `joy`, `sad`, `hungry` theo `mood` và `hunger`, trộn liên tục (không nhảy bậc).
2. **Phản ứng ngắn hạn** (`REACTION_POSES`, ưu tiên theo `REACTION_ORDER`): `sneeze`, `surprised`, `scared`, `asking`, `eating`, `excited`, `eager`, `curious`, `sleepy`. Một số tự suy ra từ trạng thái cá (`askHold`, `chompT`, `mode`, `restT`, `Brain.activity`); số còn lại do `Fish.react(kind, giây)` bật, `Game` gọi ở các sự kiện (thả mồi, ném bóng, nhặt bóng, ăn xong, chơi xong).
3. **Sắc thái tính cách**: khối `face` trong `PERSONALITIES` ([`js/brain.js`](../js/brain.js)), giảm tối đa 40% khi cảm xúc mạnh. Khối `idle` là cử chỉ nhỏ ngẫu nhiên (`glance` liếc, `wink` nháy mắt, `lick` liếm môi, `tongue` lè lưỡi).
4. `SPECIES_EXAG` cường điệu thêm cho loài mắt nhỏ (neon).

`Fish.updateFace(dt)` tính mặt đích rồi `easeFace` đưa mặt hiển thị về đó. Hướng nhìn lấy từ mục tiêu (mồi, bóng, con trỏ) hoặc hướng bơi. `paintEye` cắt lòng mắt bằng `clipEye` (mí trên xiên theo mày, mí dưới thành vòm) nên da lộ ra tự nhiên. `Fish.drawEmotes` vẽ Z / ! / sao nhỏ cạnh đầu, tắt bằng `FACE_EMOTES.enabled` trong [`js/config.js`](../js/config.js). `drawFishPreview` gọi `snapFace(personality)` để preview có mặt ngay.

## Gen ngoại hình (look)

[`js/look.js`](../js/look.js): mỗi cá có một object số (`bodyLen`, `bodyH`, `eyeSize`, `eyeX/eyeY`, `mouthX/mouthY/mouthSize`, `tailSize`, `dorsalSize`, `pectoralSize`, `browTilt`, `blush`), mỗi gen nằm trong `LOOK_RANGES` để cá vẫn đúng loài.

- Lưu ở `state.look` (cá chính) hoặc `record.look` (cá mua thêm / cá con). `storage.js` ép về khoảng hợp lệ.
- Cá mua / tạo mới: `makeLook()` (có nút "Đổi gương mặt" ở màn tạo cá và Mua cá). Cá con: `mixLook(lookBố, lookMẹ)`.
- Save cũ chưa có `look`: `Game` gán `lookFromId(id)` (cố định theo id, không đổi mặt khi tải lại).
- `Fish.bodySize()` nhân `bodyLen/bodyH/eyeSize`; `styledSpec()` dịch mắt/miệng; vây đuôi/lưng/ngực co giãn quanh gốc vây trong `backFins`/`pectoral`. `mouthPos()` cộng độ lệch miệng nên hit-test ăn mồi khớp hình vẽ.

## Giới tính (sex)

- `sex` là `"m"` hoặc `"f"` (`SEX`, `isSex`, `SEX_TRAITS` trong [`js/config.js`](../js/config.js)). Cá chính: `state.sex`. Cá mua / con: `record.sex`. `companionView` đưa `sex` vào `fish.state.sex` để cá chính và cá mua dùng chung một cách đọc.
- `storage.js` (`migrateSex`) gán giới cho save cũ: giới ngược với con gần nhất cùng loài.
- `Game.breedPairOf(parents)` trả `{ male, female }` hoặc `null`; mọi chỗ kiểm tra điều kiện đẻ dùng hàm này. `spawnBrood` nhận `[trống, mái]`, bé random `sex`.
- `Fish.look` nhân `SEX_TRAITS` vào look gốc (có cache), chỉ khi `scaleMul >= 1` (trưởng thành). Với ảnh PNG chỉ `bodyH` (mái tròn hơn) còn thấy được.

## Hình cá (ảnh PNG)

- Ảnh: `assets/fish/goldfish.png`, `clownfish.png`, `betta.png`, `neon.png`, `platy.png` (cá mún, shape `blob`). Cá trong ảnh **quay mặt sang trái**; `Fish.draw` lật ngang.
- Tạo lại ảnh: đặt ảnh mẫu mới (5 con, hàng trên cá vàng / cá hề / betta, hàng dưới neon / mún, nền trong suốt hoặc trắng) vào `assets/fish/source.png` rồi chạy `python tools/cut-fish-sprites.py` (cần `python -m pip install pillow`).
- `SPRITE_META` trong [`js/fish.js`](../js/fish.js) phải đo lại sau khi đổi ảnh: `box` là khung thân (không tính đuôi, vây) theo pixel ảnh; mắt / miệng tính theo phần của khung thân từ tâm, x dương = phía mõm; `skin` là màu da quanh mắt / miệng. `tall` trong `SPECIES` chỉnh sao cho `42 * tall / (78 * body)` bằng tỉ lệ cao / dài của `box`.
- `Fish.draw`: co ảnh để `box` khớp `bodyW x bodyH` (nên cá vẫn lớn, gầy khi đói, theo gen), rồi `paintSpriteFace` vẽ đè mí mắt (chớp, nháy, buồn ngủ, sụp mí), miệng há (ăn, hắt xì, ngạc nhiên), miệng mếu (`mouthCurve < -0.3`), nước mắt, mồ hôi. Ảnh chưa tải xong thì vẽ `SPECIES_ART` (Canvas).
- `Fish.mouthLocal()` lấy miệng từ `SPRITE_META` khi có ảnh; ăn mồi, ngậm ngọc, hắt xì đều dùng nó.
- Màu cố định theo loài: `tint` trong `SPECIES`. Ô chọn màu ẩn trong `index.html`; field `color` vẫn lưu để không phải đổi save.

## Trang bị (gear)

- Danh mục: `GEAR_SLOTS` (thứ tự vẽ: áo, tóc, mũ, kính, tạ, sách) và `GEAR_ITEMS` trong [`js/config.js`](../js/config.js). `w` là độ rộng khi đeo theo `bodyW`; kính có `lens` (tâm tròng theo phần ảnh) và `lensR` để khớp tròng vào mắt cá.
- Ảnh: đặt ảnh mẫu mới (cột nhãn bên trái, rồi 6 hàng x 3 món theo thứ tự `ROWS` trong script) vào `assets/gear/source.webp`, chạy `python tools/cut-gear-sprites.py`. Script làm tròng kính tròn / một mắt gần trong suốt.
- `GEAR_ANCHORS` trong [`js/fish.js`](../js/fish.js): điểm đỉnh đầu / giữa thân / dưới bụng theo loài, cùng đơn vị với `SPRITE_META`. `Fish.gearAnchors()` gộp thêm mắt (`SPRITE_META.eyes`) và miệng (`mouthLocal`). Đổi ảnh cá thì đo lại.
- [`js/gear.js`](../js/gear.js): `paintFishGear` vẽ trong hệ tọa độ của cá (sau `scale(facing)`), áo bị cắt theo elip thân; mọi món lật cùng cá. `drawLooseGear` vẽ món đang chìm.
- `Game.updateGear`: cho món chìm (vận tốc trong `gearFall`, không lưu), chia món cho cá theo điểm = khoảng cách + 600 nếu cá đã có món ở chỗ đó, cá đuổi bằng `setTarget(..., "seek")` (`fish.gearUid` đánh dấu đang đuổi đồ). Miệng cách món dưới 34px thì `equipGear`.
- Ghi món vào `fishRecord(fish)`: `state` cho cá chính, `record` cho cá mua / cá con (`companionView.gear`).

## Persist

- Key: `my-fish-v1`
- Load: [`js/storage.js`](../js/storage.js) — merge `DEFAULT_STATE`, clamp hunger/mood/growth/`cleanliness`/`padLife`, mặc định `coins` / `completedJobs` / `hasFilter: false` / `filterPads: 0` nếu thiếu (bể cũ bắt đầu nước sạch, chưa có máy)
- Trang bị: `sanitizeGear` (chỉ giữ món có thật và đúng chỗ, dùng cho cả `gear` cá chính và `companions[].gear`), `sanitizeGearInventory`, `sanitizeLooseGear` (tối đa `MAX_LOOSE_GEAR`). Save cũ thiếu field = rỗng
- `coachStep` thiếu → `3` (đã xem hết gợi ý lần đầu). `breedTipSeen` thiếu → `true` (không spam tip đẻ cho save cũ)

## Ghi chú iPad

- `viewport` + `touch-action` / pointer events cho kéo bóng
- Nút action lớn; job list `touch-action: pan-y` để scroll
- `devicePixelRatio` giới hạn ≤ 2 khi resize canvas
