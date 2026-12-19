# My Fish — Gameplay

> Cập nhật khi đổi cơ chế chơi, loài cá, hoặc hành vi.  
> Lần rà soát gần nhất: 2026-12-19 (trang bị cho cá)

## Tóm tắt

- Thể loại: nuôi thú (cá) thư giãn, không thắng/thua cứng
- Nền tảng: web trên trình duyệt (iPad)
- Ngôn ngữ UI: tiếng Việt
- Tên game: **My Fish**

## Luồng chính

1. **Tạo cá** — nhập tên, chọn chủng loại và giới tính (màu cố định theo loài)
2. **Nuôi trong bể** — parallax, cá bơi, bubble thoại manga. Bể mới chỉ có nước và bãi cát; rong, đá và mọi đồ trang trí phải mua rồi đặt
3. **Cho ăn** — tốn xu, cá đớp từng viên thức ăn
4. **Lọc nước** — nước đục dần khi đang mở game; mua máy lọc, rồi mua bông lọc khi bông bẩn
5. **Chơi bóng** — kéo–thả ném (lực theo độ dài kéo), cá nhặt mang về
6. **Hover chơi** — di chuột (hoặc chạm) trên bể → cá chạy theo, tăng cảm xúc
7. **Đi làm** — chọn job freelancer, làm đúng mới nhận xu
8. **Vẻ ngoài** — đổi chủng bất cứ lúc nào
9. **Trang bị** — mua mũ, kính, tóc giả, áo, tạ, sách rồi thả vào bể; cá bơi tới nhặt và tự đeo (xem [Trang bị](#trang-bị))
10. **Mua cá** — mua thêm bạn; trong danh sách **Cá trong bể** có thể đổi tên từng con (Lưu / Enter)
11. **Chơi lại từ đầu** — trong Vẻ ngoài; phải giải đúng một phép tính hoặc dịch Anh→Việt (`RESET_CHALLENGES`) rồi mới xóa save và về màn tạo cá
12. **Tiếng** — nút 🔊 trên thanh trên (và lúc tạo cá). Nhạc nền pentatonic nhẹ cùng tiếng đớp, ném bóng, xu, và trả lời sai. Tắt/bật được nhớ ở `localStorage` (`my-fish-audio-v1`). Nhạc bắt đầu sau lần chạm đầu tiên.

## Loài cá

Art: **ảnh PNG nền trong suốt** cắt từ ảnh mẫu (`assets/fish/*.png`, xem [TECH.md](TECH.md#hình-cá-ảnh-png)). Mặt cười đã vẽ sẵn trong ảnh; game chỉ vẽ đè mí mắt, miệng há / mếu, nước mắt, mồ hôi khi nét mặt đổi. Mỗi loài **một màu cố định** như ảnh (`tint` trong `SPECIES` dùng cho chấm màu danh sách cá). Khi ảnh chưa tải xong, cá vẽ tạm bằng Canvas (`SPECIES_ART`).

| ID | Tên | Shape | Ảnh | Đặc điểm nhìn |
|----|-----|-------|-----|----------------|
| `vang` | Cá vàng | `goldfish` | `goldfish.png` | Thân tròn cam vàng, vảy, đuôi kép xòe, hai mắt to, miệng cười há |
| `he` | Cá hề | `clown` | `clownfish.png` | Thân cam, ba dải trắng viền đen, vây viền đen, hai mắt to, cười há |
| `betta` | Cá betta | `betta` | `betta.png` | Thân xanh ánh kim, vây và đuôi halfmoon đỏ–xanh rất dài, mỉm cười |
| `neon` | Cá neon | `neon` | `neon.png` | Thân thon xám bạc, dải xanh neon, bụng đỏ, vây trong, mỉm cười |
| `mun` | Cá mún | `blob` | `platy.png` | Thân bầu cam đỏ, đốm đen gốc đuôi, miệng cười há |

Nét mặt (xem [`js/face.js`](../js/face.js)): mặt là bộ tham số liên tục, đổi mượt chứ không nhảy bậc. Với ảnh, chỉ phần mí mắt, độ há / mếu của miệng, nước mắt và mồ hôi hiện ra; lông mày, má hồng và hướng nhìn nằm cố định trong ảnh.

- **Cảm xúc nền** theo mood và độ no: vui (mắt cười cong, má đỏ, miệng cười to kiểu riêng từng loài, mắt long lanh), bình thường (mỉm nhẹ), buồn (mày xếch lo lắng, mắt to rưng rưng, nước mắt, miệng mếu), đói (mí sụp, đồng tử nhỏ, miệng há nhỏ).
- **Phản ứng ngắn**: giật mình khi thả mồi hoặc ném bóng (mắt tròn, miệng O, dấu `!`), hào hứng khi ăn xong / chơi xong (mắt cười, miệng cười há, sao lấp lánh), háo hức khi đuổi mồi / bóng / con trỏ, đang đớp, tò mò khi soi đồ trang trí, sợ khi trốn (mày xếch, giọt mồ hôi), buồn ngủ khi nằm nghỉ (mí sụp, nháy chậm, chữ `Z`), đang hỏi bài (nhướn một bên mày), hắt xì.
- **Tính cách trên mặt**: Nhát (mày lo lắng, đồng tử to, má đỏ, hay liếc ra sau), Tò mò (một mày nhướn, mắt to, hay nhìn quanh), Tham ăn (mắt lấp lánh, miệng hé, thỉnh thoảng liếm môi), Nghịch (cười toe, nháy mắt, lè lưỡi), Điềm đạm (mí hơi sụp, mỉm nhẹ).
- Mắt nhìn theo hướng bơi hoặc theo mồi / bóng / con trỏ. Thỉnh thoảng nháy đôi; buồn ngủ nháy chậm.

Màu: ô chọn màu đã ẩn (`hidden` trong `index.html`). `COLORS` và field `color` vẫn còn để save cũ đọc được, nhưng không còn ảnh hưởng tới hình cá.

## Trạng thái cá (persist)

| Field | Ý nghĩa | Ghi chú |
|-------|---------|---------|
| `name` | Tên cá | Bắt buộc lúc tạo |
| `species` | ID loài | |
| `color` | Mã màu hex | Không còn dùng để vẽ (màu theo loài) |
| `hunger` | Độ no 0–100 | Chỉ giảm khi **đang mở game** |
| `mood` | Tâm trạng 0–100 | Nền cho **cảm xúc**; tụt khi lâu không chơi bóng |
| `growth` | Độ lớn / béo 0.35–1.2 | Tăng khi ăn, giảm nhẹ khi rất đói |
| `coins` | Xu | Xem [ECONOMY.md](ECONOMY.md) |
| `cleanliness` | Độ sạch nước 0–100 | Chỉ giảm khi **đang mở game** và máy không chạy. Bể cũ thiếu field = 100 |
| `hasFilter` | Đã mua máy lọc | Một lần. Chưa mua thì bể không có máy |
| `padLife` | Bông đang lắp 0–100 | 0 thì máy ngừng lọc |
| `filterPads` | Bông trong kho | Đồ tiêu hao |
| `completedJobs` | Job đã làm xong | Reset chu kỳ khi hết pool |
| `lastPlayAt` | Timestamp chơi bóng gần nhất | Lưu khi fetch xong; **không** dùng để trừ mood khi reload (neglect là timer phiên) |
| `companions` | Cá mua thêm và cá con | Cá mua không có `size` (đã lớn). Cá con có `size` 0.1–1 |
| `sex` | Giới tính `"m"` (trống) / `"f"` (mái) của cá chính (cũng nằm trong mỗi `companions[]`) | Người chơi chọn lúc tạo cá và lúc mua cá; cá con random 50/50. Save cũ thiếu field: mỗi cá nhận giới ngược với con gần nhất cùng loài (cá chính trước) nên cá cũ vẫn đẻ được |
| `look` | Gen ngoại hình riêng của cá chính (cũng nằm trong mỗi `companions[]`) | Tỉ lệ thân, mắt, miệng, vây, lông mày, má hồng; random trong khoảng cho phép. Cá con thừa hưởng từ bố mẹ + biến dị nhẹ. Save cũ thiếu field = sinh cố định theo id |
| `breedAt` | Lần đẻ gần nhất theo loài | Timestamp giờ thật. Tắt game không nở thêm cá |
| `pairWait` | Giây đã chờ đẻ theo loài | Chỉ tăng khi game đang mở và đủ điều kiện. Tải lại trang không mất |
| `breedTipSeen` | Đã hiện tip cách có cá con | `false` lúc tạo cá mới. Save cũ thiếu field = đã xem |
| `gear` | Món cá chính đang đeo `{ chỗ: id món }` (cá mua / cá con: `companions[].gear`) | Mỗi chỗ một món. Save cũ thiếu field = không đeo gì |
| `gearInventory` | Trang bị trong kho `{ id món: số lượng }` | |
| `looseGear` | Món đang chìm / nằm trong bể chờ cá nhặt `{ uid, itemId, xNorm, yNorm }` | Tối đa `MAX_LOOSE_GEAR` (6). Tải lại trang thì món vẫn ở đó |

## Cảm xúc (vui → bình thường → buồn)

| Cảm xúc | Điều kiện mood | UI |
|---------|----------------|-----|
| **Vui** | mood ≥ 70 | Nhãn “Vui”, mặt cười |
| **Bình thường** | 35 ≤ mood < 70 | Nhãn “Bình thường” |
| **Buồn** | mood < 35 | Nhãn “Buồn”, mặt buồn |

Tiến trình khi **đang mở game**, **không chơi bóng**, **không đang sắp đồ**, và **không mở modal** Đi làm / Vẻ ngoài / Lọc nước / cửa hàng (timer phiên `neglectSec`, reset mỗi lần mở tab — không trừ khi đóng tab):

1. ~0–2 phút: mood giảm rất chậm, vẫn vui
2. ~2–4 phút: mood kéo về vùng bình thường (~52)
3. > ~4 phút: mood kéo về buồn (~18); bubble nhắc chơi

**Chơi bóng** (fetch xong) → reset timer neglect, `lastPlayAt = now`, mood ≥ 88 (vui lại).

**Hover / chạm trên bể** → cá đuổi theo con trỏ; tính là đang chơi: mood tăng dần (`HOVER_PLAY`), reset neglect, cập nhật `lastPlayAt`. Không xen khi đang cho ăn, chơi bóng, hoặc mở modal.

Không tăng neglect / không tụt cảm xúc theo neglect khi:

- Đang trong chế độ **Chơi bóng**
- Đang **hover chơi** trên canvas
- Modal **Đi làm**, **Vẻ ngoài**, **Lọc nước**, cửa hàng cá hoặc trang trí đang mở (`Game.uiPaused`)

Hằng số: `EMOTION_THRESHOLDS`, `PLAY_NEGLECT`, `PLAY_MOOD_BOOST`, `HOVER_PLAY` trong [`js/config.js`](../js/config.js).

## Hành vi bơi

| Trạng thái | Điều kiện gần đúng | Hành vi |
|------------|--------------------|---------|
| No + vui | hunger > 65, mood > 55 | Bơi nhanh, chọn hướng ngẫu nhiên khắp bể |
| Bình thường | — | Bơi vừa, chọn hướng ngẫu nhiên khắp bể |
| Đói | hunger < 32 | Bơi chậm theo hướng ngẫu nhiên, đôi khi **nằm im** một lúc |

Nguồn: [`js/fish.js`](../js/fish.js) (`energy`, `isLively`, `isSluggish`, `updateWander`).

Cá không bị kéo về giữa bể, về đồ trang trí, hay về đàn. Cá con còn nhỏ vẫn bơi theo bố mẹ cho đến khi tự bơi được. Đang ăn, chơi bóng, hoặc bị vuốt thì đi theo việc đó.

## Cho ăn

- **Mỗi lượt cho ăn thành công → `hunger = 100%`** (ngay khi trừ xu)
- Rắc viên thức ăn; cá bơi tới **há miệng đớp** từng viên
- Mỗi viên: tăng mood / growth nhỏ (hunger đã full)
- Hết viên → thoại “no rồi” / tương đương
- **Phải có đủ xu** (xem economy)
- Nút **Cho ăn** disable khi thiếu xu hoặc đang đớp (tránh spam trừ xu)
- Nhãn giá lấy từ `FEED_COST` (không hardcode)

## Lọc nước

Nước bẩn và bông lọc hao **chỉ khi game đang chạy**, không trừ khi đóng tab.

- Chưa có máy, hoặc `padLife` về 0: `cleanliness` giảm `WATER_DIRT_PER_SEC` (**0.1**/giây, khoảng 17 phút từ 100 về 0)
- Chưa mua thì **không vẽ máy trong bể**. Cửa hàng vẫn có hình máy. Sau khi mua, máy treo **góc phải**, kích thước dưới một nửa bản trước, vẽ **sau** cá và sau lớp nước
- **Mua máy · 50 xu** (`FILTER_COST`) một lần → `hasFilter`, bông mới `padLife = 100`, đèn xanh và có bọt
- Máy đang chạy (`padLife > 0`): độ sạch tăng `WATER_CLEAN_PER_SEC` (**0.4**/giây) rồi giữ 100. Bông hao `PAD_WEAR_PER_SEC` (**0.035**/giây, khoảng 48 phút) kể cả khi nước đã sạch
- Hết bông: máy còn, đèn đỏ, hết bọt, nước đục lại. Cá nói một lần
- **Mua bông · 18 xu** (`FILTER_PAD_COST`) chỉ khi đã có máy, cộng `filterPads`
- **Thay bông** trừ 1 trong kho và đặt `padLife = 100`. Nút tắt khi chưa có máy, hết bông kho, hoặc bông đang dùng vẫn đầy
- Lần đầu độ sạch xuống dưới 70 mà chưa có máy: hint “Nước đang đục — hãy mua máy lọc”
- Nước càng bẩn, một lớp **nâu mờ** càng đậm phủ kín bể, làm cá, máy lọc và cảnh bên trong nhìn không rõ. Dưới 40 cá nói một lần, và **thỉnh thoảng một con hắt xì** (nhắm mắt, há miệng, giật lùi, bắn bọt, thoại “Hắt xì!”). Nước dưới 15 thì hắt xì dày hơn (khoảng 6–13 giây), còn lại khoảng 10–22 giây. Nếu mood đang trên 50 thì kéo xuống về 50 (`DIRTY_WATER_MOOD_PULL` **0.12**/giây). Chơi bóng và vuốt cá vẫn kéo vui lên được
- Nút **Lọc nước** mở modal; thanh **Nước** trên header. Hết xu thì thoại `noMoney` (cùng `spendCoins`)

## Đẻ và lớn

Đẻ không tốn xu và **không thay cho việc mua cá** (200 xu, cá vào bể đã lớn, đúng loài và giới tính). Muốn thêm một con theo ý mình thì vẫn mua.

Chỉ chạy khi **game đang mở**. Tắt máy không nở cá và không làm bé lớn thêm.

### Người chơi biết cách nào

- Modal **Mua cá**: khối **Muốn có cá con?** với checklist live (một trống + một mái cùng loài, nhà trên cát, no, nước trong, chờ/nghỉ). Blurb nói rõ mua để chọn loài/giới tính; đẻ trong bể không tốn xu
- Modal **Trang trí**: cửa hàng và tab Sắp đặt nhắc cần **2** món trên cát để bố mẹ có nhà
- Tip **một lần** (`breedTipSeen`) khi bể lần đầu có cặp trống + mái trưởng thành cùng loài: hint “Một trống và một mái cùng loài có thể có bé nếu no, nước sạch và có nhà trên cát”. Có hai cá lớn cùng loài nhưng cùng giới thì hint “Cần một trống và một mái cùng loài để có bé” (và thoại `needMate`). Save cũ thiếu field = đã xem
- Thanh **next-step** ưu tiên gợi ý đẻ khi đã có cặp (sau đói / nước bẩn khẩn cấp): thiếu nhà, cần ăn, cần lọc, hoặc đếm phút đang chờ
- Hint đáy + thoại cá khi thiếu nhà / thiếu chăm / đang chờ (kèm ước lượng phút)

### Điều kiện

- Cần **một trống và một mái trưởng thành cùng loài** (`size` không có hoặc ≥ 1). Bé chưa đủ 1 thì chưa đẻ. Cùng giới thì không đẻ (`breedPairOf` trong `game.js`)
- **Dấu hiệu giới tính** (chỉ khi trưởng thành, hệ số `SEX_TRAITS` trong `config.js`): mái có thân tròn hơn. Cá vẽ bằng ảnh nên vây to hơn của cá trống, màu rực hơn và má hồng chỉ hiện ở bản vẽ Canvas dự phòng. Cá con trông trung tính. Danh sách **Cá trong bể** hiện ♂/♀
- Cần **nhà**: ít nhất **2** món đã đặt trên cát (`BREED_HOME_MIN`). Đồ còn trong kho chưa tính. Thiếu thì giờ chờ dừng, hint “Đặt thêm đồ lên cát để bố mẹ có nhà nhé”
- Độ no **trên 40** và nước **sạch hơn 50**. Thiếu thì giờ chờ dừng, hint “Bố mẹ cần no và nước trong hơn đã”
- **Lần đầu** của loài: chờ **8 phút** (`BREED_DELAY_SEC`). Hint “Bố mẹ đang ở bên nhau… khoảng N phút nữa”. `pairWait` lưu trong save
- **Những lần sau:** nghỉ **2 giờ** đồng hồ (`BREED_COOLDOWN_SEC`). Hết giờ lúc tắt máy thì chưa nở. Buổi sau cần thêm **3 phút** chơi (`BREED_RETURN_DELAY_SEC`)
- Mỗi lần **1 con** (`BROOD_SIZE`), cắt nếu bể đã đủ `MAX_FISH` (11). Field `color` lấy từ bố hoặc mẹ (hình vẫn theo loài)
- Bé bắt đầu ở `size` **0.1**. Lớn `BABY_GROW_PER_SEC` **0.0002** mỗi giây đang mở: lên 0.5 (tự bơi, không bám bố mẹ) khoảng **33 phút**, lên 1.0 (trưởng thành) khoảng **75 phút**

## Trang bị

18 món, 6 chỗ đeo (`GEAR_SLOTS`, `GEAR_ITEMS` trong [`js/config.js`](../js/config.js)), ảnh PNG ở `assets/gear/`:

| Chỗ | Món |
|-----|-----|
| Mũ (`hat`) | Mũ rơm, Mũ hải tặc, Vương miện |
| Kính (`glasses`) | Kính sao, Kính tròn, Kính một mắt |
| Tóc giả (`wig`) | Tóc bồng, Tóc hai bím, Tóc cầu vồng |
| Áo (`shirt`) | Áo thủy thủ, Áo hoa, Áo choàng vua |
| Tạ gym (`gym`) | Tạ ấm, Tạ tay, Tạ đòn |
| Sách (`book`) | Sách biển, Sách khoa học, Sách phép thuật |

1. Nút **Trang bị** (header) mở modal 3 tab: **Cửa hàng** (mua bằng xu), **Kho**, **Cá đang đeo**
2. Trong Kho bấm **Thả vào bể** → chế độ thả: thanh dưới có các món trong kho và nút **Xong**. Chạm lên bể để thả món đang chọn (tối đa 6 món cùng lúc trong bể). Món chìm chậm rồi nằm trên cát
3. Cá lớn rảnh bơi tới nhặt. Mỗi món giao cho một cá; ưu tiên cá **chưa đeo** gì ở chỗ đó, rồi mới tới cá gần nhất. Cá đã đeo đúng món đó thì không nhặt lại. Cá con còn bám bố mẹ, cá đang hỏi bài, cá đang nhặt bóng không nhặt; đang cho ăn thì cá ăn trước
4. Nhặt được: cá đeo ngay, vui (+5 mood, `GEAR_MOOD_BOOST`), nói một câu (`DIALOGUE.gearOn` / `gearSlot` / `gearSwap`). Chỗ đó đã có món thì **món cũ về kho**
5. Tab **Cá đang đeo**: chạm vào món để tháo về kho
6. Thả cá về biển: đồ cá đó đang đeo về kho

Đồ vẽ theo thân cá: áo ôm thân, tóc trên đỉnh đầu, mũ trên tóc, kính khớp vào mắt, tạ dưới bụng (nhấc lên xuống), sách trước miệng. Mọi món (kể cả sách và tạ) lật theo hướng bơi và nghiêng theo cá.

## Thả về biển

Trong **Mua cá**, mỗi con mua thêm hoặc cá con có nút **Thả về biển**. Bấm lần nữa (“Bơi đi nhé?”) thì con đó bơi ra mép bể và rời đi. **Không cộng xu.** Đồ con đó đang đeo về kho trang bị. Cá tạo lúc đầu không thả được. Bể đầy 11 con thì thả bớt để mua loài mình muốn.

## Cá mới

- Trong modal **Vẻ ngoài** → **Cá mới…** (confirm) → xóa `localStorage` và về màn tạo cá

## Chơi bóng

- Kéo bóng rồi thả (slingshot)
- **Quãng bay ∝ độ dài cánh tay lực** (kéo càng dài càng xa; tối đa ~170px)
- Cá đuổi → nhặt → mang về điểm thả → tăng mood

Nguồn: [`js/ball.js`](../js/ball.js).

## Cá hỏi bài

Khi bể yên (không chơi bóng, sắp đồ, thả trang bị, cho ăn, không còn món trang bị nào chờ nhặt, không mở modal, không có câu thoại nào đang hiện), sau một khoảng ngẫu nhiên ([`ASK_FISH`](../js/config.js)) một chú cá lớn đứng im và hiện bong bóng câu hỏi lấy từ kho câu hỏi (ưu tiên câu chưa làm). Bấm vào cá hoặc bong bóng thì mở thẳng câu đó trong modal Đi làm, đúng thì nhận xu như bình thường. Không ai bấm sau `ttl` giây, hoặc bắt đầu cho ăn / chơi bóng / mở modal, thì cá bơi lại. Cá con (`dependent`) không hỏi.

Nguồn: [`js/ask.js`](../js/ask.js), `Game.updateAsk` / `Game.tryAnswerAsk`, `Fish.askHold`.

## Thoại manga

Bubble canvas neo trên cá; câu theo ngữ cảnh trong `DIALOGUE` ([`js/config.js`](../js/config.js)):

- Đớp / ăn xong / nhặt bóng / fetch xong
- Đói / buồn / idle
- Hết xu khi bấm Cho ăn
- Nước bẩn / bông lọc hết / vừa lắp máy / vừa thay bông / hắt xì
- Bố mẹ đang chờ đẻ / chưa có nhà / vừa có một cá con
- Một con vừa bơi ra biển
- Vừa nhặt và đeo trang bị / đổi đồ mới

Hint đáy màn hình dùng cho **hướng dẫn UI** (vd. “Kéo bóng rồi thả…”) và cho lúc bố mẹ chờ đẻ, tip lần đầu về đẻ, bể chưa có nhà, hoặc chưa đủ no / nước chưa đủ trong.
