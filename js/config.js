export const SPECIES = [
  {
    id: "vang",
    name: "Cá vàng",
    price: 200,
    shape: "goldfish", // ảnh assets/fish/goldfish.png; tall khớp khung thân ảnh 218x157
    tint: "#ff9d2e", // màu chuẩn của loài (cá vẽ bằng ảnh nên không đổi màu)
    body: 1.06,
    tall: 1.42,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "he",
    name: "Cá hề",
    price: 200,
    shape: "clown", // ảnh assets/fish/clownfish.png; tall khớp khung thân ảnh 229x158
    tint: "#ff6a00",
    body: 1.2,
    tall: 1.54,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "betta",
    name: "Cá betta",
    price: 200,
    shape: "betta", // ảnh assets/fish/betta.png; tall khớp khung thân ảnh 190x100
    tint: "#2f5fd0",
    body: 1.12,
    tall: 1.1,
    fin: 1.1,
    eye: 1.0,
  },
  {
    id: "neon",
    name: "Cá neon",
    price: 200,
    shape: "neon", // ảnh assets/fish/neon.png; tall khớp khung thân ảnh 253x105
    tint: "#2ad8ff",
    body: 1.2,
    tall: 0.92,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "mun",
    name: "Cá mún",
    price: 200,
    shape: "blob", // cá mún (platy), ảnh assets/fish/platy.png; tall khớp khung thân ảnh 229x143
    tint: "#ff7a1a",
    body: 1.04,
    tall: 1.2,
    fin: 1.0,
    eye: 1.0,
  },
];

export const COLORS = [
  "#ff6b6b",
  "#ff9f43",
  "#ffd166",
  "#6bcB77",
  "#4ecdc4",
  "#45aaf2",
  "#a55eea",
  "#f78fb3",
];

export const STORAGE_KEY = "my-fish-v1";

/** Giới tính cá: "m" = trống, "f" = mái. */
export const SEX = { male: "m", female: "f" };
export const SEX_LABELS = { m: "Trống", f: "Mái" };
export const SEX_SYMBOLS = { m: "♂", f: "♀" };

/** @returns {boolean} */
export function isSex(value) {
  return value === SEX.male || value === SEX.female;
}

/** Cá trưởng thành trống / mái trông khác nhau ở các hệ số này (nhân vào look). */
export const SEX_TRAITS = {
  m: { tailSize: 1.18, dorsalSize: 1.18, pectoralSize: 1.05, blush: 0.8 },
  f: { bodyH: 1.06, blush: 1.25 },
};
/** Cá trống rực hơn: tăng độ bão hòa màu thân (cộng thêm vào HSL s). Không dùng từ khi cá vẽ bằng ảnh. */
export const MALE_SATURATION_BOOST = 0.1;

export const DEFAULT_STATE = {
  name: "",
  species: "vang",
  color: COLORS[0],
  /** Giới tính: "m" trống, "f" mái (xem SEX). */
  sex: "f",
  /** Gen ngoại hình riêng (xem look.js). null = tạo khi vào game. */
  look: null,
  hunger: 72,
  mood: 78,
  growth: 0.55, // 0.35..1.2 visual plump/size factor from feeding
  coins: 25,
  /** Độ sạch nước 0–100. Bể cũ thiếu field được coi là sạch. */
  cleanliness: 100,
  /** Đã mua máy lọc (gắn sẵn, mua một lần). */
  hasFilter: false,
  /** Bông đang lắp, 0–100. 0 = máy ngừng lọc. */
  padLife: 0,
  /** Bông lọc dự trữ trong kho. */
  filterPads: 0,
  completedJobs: [],
  /** { [typeId]: count } đồ trang trí trong kho */
  inventory: {},
  /** { uid, typeId, xNorm, yNorm } đồ đã đặt trên bể */
  placedDecor: [],
  /** Cá chính đang đeo: { [slot]: gearId } */
  gear: {},
  /** { [gearId]: count } trang bị trong kho */
  gearInventory: {},
  /** { uid, itemId, xNorm, yNorm } trang bị đang chìm / nằm trong bể chờ cá nhặt */
  looseGear: [],
  /** Timestamp lần chơi bóng gần nhất (Date.now) */
  lastPlayAt: 0,
  createdAt: 0,
  /** Cá mua thêm và cá con: { id, name, species, color, size? } */
  companions: [],
  /** { [speciesId]: timestamp lần đẻ gần nhất } */
  breedAt: {},
  /**
   * { [speciesId]: giây đã chờ đẻ khi đủ điều kiện }
   * Lưu cùng cá để tải lại trang không mất thời gian đã chờ.
   */
  pairWait: {},
  /** 0–2: câu gợi ý lần đầu. 3: đã xem xong. Save cũ không có field = đã chơi. */
  coachStep: 0,
  /** Đã hiện tip một lần về cách bố mẹ có cá con. Save cũ không có field = đã xem. */
  breedTipSeen: false,
};

/** Số cá tối đa trong bể, kể cả cá tạo lúc đầu và cá con */
export const MAX_FISH = 11;

/**
 * Lần đầu đẻ: giây game đang mở, khi đã có hai cá lớn cùng loài,
 * độ no trên BREED_HUNGER_MIN và nước sạch hơn BREED_CLEAN_MIN.
 */
export const BREED_DELAY_SEC = 8 * 60;
/**
 * Những lần sau, khi đã hết BREED_COOLDOWN_SEC: thêm vài phút chơi rồi mới đẻ.
 * Tắt máy lúc hết giờ nghỉ thì không nở sẵn.
 */
export const BREED_RETURN_DELAY_SEC = 3 * 60;
/** Giờ thật giữa hai lần đẻ của cùng một loài (2 giờ). */
export const BREED_COOLDOWN_SEC = 2 * 60 * 60;
/** Độ no phải cao hơn mức này thì giờ chờ đẻ mới chạy. */
export const BREED_HUNGER_MIN = 40;
/** Nước phải sạch hơn mức này thì giờ chờ đẻ mới chạy. */
export const BREED_CLEAN_MIN = 50;
/** Số món đã đặt trên cát để bể được tính là có nhà. */
export const BREED_HOME_MIN = 2;
/** Số cá con mỗi lần đẻ, cắt theo chỗ trống trong bể */
export const BROOD_SIZE = 1;
/** Tỉ lệ kích thước lúc mới đẻ so với bố mẹ */
export const BABY_START_SIZE = 0.1;
/** Đủ tỉ lệ này thì tự bơi, không còn bám bố mẹ */
export const BABY_FREE_SIZE = 0.5;
/**
 * Tỉ lệ lớn thêm mỗi giây khi game đang mở.
 * 0.1 → 0.5 khoảng 33 phút, tới 1.0 khoảng 75 phút.
 */
export const BABY_GROW_PER_SEC = 0.0002;

/** @returns {typeof SPECIES[number] | undefined} */
export function getSpecies(id) {
  return SPECIES.find((s) => s.id === id);
}

/** Giá xu để mua thêm một con theo chủng loại */
export function fishPrice(speciesId) {
  return getSpecies(speciesId)?.price ?? 200;
}

/** Catalog trang trí bể (vẽ procedural trên canvas) */
export const DECORATIONS = [
  {
    id: "seaweed",
    name: "Rong biển",
    price: 12,
    kind: "seaweed",
    scale: 0.85,
    color: "#1fa86a",
    hitR: 28,
  },
  {
    id: "starfish",
    name: "Sao biển",
    price: 14,
    kind: "starfish",
    scale: 1.35,
    color: "#ff7a28",
    hitR: 30,
  },
  {
    id: "stripe-shell",
    name: "Vỏ sò sọc",
    price: 14,
    kind: "stripeShell",
    scale: 1,
    color: "#f0b15a",
    hitR: 28,
  },
  {
    id: "rock",
    name: "Đá",
    price: 15,
    kind: "rock",
    rw: 42,
    rh: 22,
    color: "#c4a07a",
    hitR: 36,
  },
  {
    id: "spiral",
    name: "Ốc xoắn",
    price: 16,
    kind: "spiral",
    scale: 1,
    color: "#f2a24a",
    hitR: 24,
  },
  {
    id: "lettuce",
    name: "Rong lá",
    price: 18,
    kind: "lettuce",
    scale: 1,
    color: "#3dcb6e",
    hitR: 32,
  },
  {
    id: "clams",
    name: "Sò xanh",
    price: 20,
    kind: "clams",
    scale: 1,
    color: "#5b7cff",
    hitR: 30,
  },
  {
    id: "tubes",
    name: "Ống biển",
    price: 22,
    kind: "tubes",
    scale: 1,
    color: "#2ec4b6",
    hitR: 28,
    thumbScale: 0.46,
  },
  {
    id: "coral-gold",
    name: "San hô vàng",
    price: 24,
    kind: "branch",
    scale: 0.74,
    color: "#ffc233",
    hitR: 32,
    thumbScale: 0.4,
  },
  {
    id: "coral",
    name: "San hô",
    price: 25,
    kind: "coral",
    scale: 1,
    color: "#ff5d8f",
    hitR: 32,
  },
  {
    id: "bloom",
    name: "Hải quỳ tím",
    price: 26,
    kind: "bloom",
    scale: 1,
    color: "#e85ad4",
    hitR: 32,
    thumbScale: 0.44,
  },
  {
    id: "anemone",
    name: "Hải quỳ cam",
    price: 30,
    kind: "anemone",
    scale: 1,
    color: "#ff5a1f",
    hitR: 36,
    thumbScale: 0.38,
  },
  {
    id: "coral-purple",
    name: "San hô tím",
    price: 32,
    kind: "branch",
    scale: 0.92,
    color: "#c86bff",
    hitR: 38,
    thumbScale: 0.34,
  },
  {
    id: "coral-branch",
    name: "San hô nhánh",
    price: 38,
    kind: "branch",
    scale: 1.08,
    color: "#ff6a2a",
    hitR: 46,
    thumbScale: 0.3,
  },
  {
    id: "chest",
    name: "Rương",
    price: 40,
    kind: "chest",
    scale: 1,
    hitR: 34,
  },
  {
    id: "arch",
    name: "Vòm đá",
    price: 50,
    kind: "arch",
    scale: 1,
    color: "#8d7460",
    hitR: 48,
    thumbScale: 0.4,
  },
  {
    id: "castle",
    name: "Lâu đài",
    price: 60,
    kind: "castle",
    scale: 1,
    hitR: 48,
  },
  // Ảnh PNG nền trong suốt (thử nghiệm nhúng)
  {
    id: "img-pearl",
    name: "Sò ngọc",
    price: 28,
    kind: "sprite",
    src: "assets/decor/pearl-clam.png",
    drawH: 72,
    hitR: 38,
  },
  {
    id: "img-seaweed",
    name: "Cỏ biển",
    price: 30,
    kind: "sprite",
    src: "assets/decor/seaweed-wave.png",
    drawH: 118,
    hitR: 40,
  },
  {
    id: "img-plant-purple",
    name: "Cây tím",
    price: 32,
    kind: "sprite",
    src: "assets/decor/plant-purple.png",
    drawH: 122,
    hitR: 40,
  },
  {
    id: "img-plant-green",
    name: "Cây lá",
    price: 32,
    kind: "sprite",
    src: "assets/decor/plant-green.png",
    drawH: 116,
    hitR: 40,
  },
  {
    id: "img-anchor",
    name: "Mỏ neo",
    price: 36,
    kind: "sprite",
    src: "assets/decor/anchor.png",
    drawH: 112,
    hitR: 44,
  },
  {
    id: "img-welcome",
    name: "Biển chào",
    price: 38,
    kind: "sprite",
    src: "assets/decor/welcome.png",
    drawH: 120,
    hitR: 42,
  },
  {
    id: "img-helmet",
    name: "Mũ lặn",
    price: 42,
    kind: "sprite",
    src: "assets/decor/helmet.png",
    drawH: 100,
    hitR: 44,
  },
  {
    id: "img-bridge",
    name: "Cầu đá",
    price: 44,
    kind: "sprite",
    src: "assets/decor/bridge.png",
    drawH: 92,
    hitR: 48,
  },
  {
    id: "img-wheel",
    name: "Cối xay",
    price: 46,
    kind: "sprite",
    src: "assets/decor/waterwheel.png",
    drawH: 128,
    hitR: 46,
  },
  {
    id: "img-column",
    name: "Cột đá",
    price: 48,
    kind: "sprite",
    src: "assets/decor/column.png",
    drawH: 140,
    hitR: 44,
  },
  {
    id: "img-column-fallen",
    name: "Cột đổ",
    price: 48,
    kind: "sprite",
    src: "assets/decor/column-fallen.png",
    drawH: 88,
    hitR: 50,
  },
  {
    id: "img-treasure",
    name: "Rương vàng",
    price: 55,
    kind: "sprite",
    src: "assets/decor/treasure-open.png",
    drawH: 104,
    hitR: 46,
  },
  {
    id: "img-cave",
    name: "Hang đá",
    price: 58,
    kind: "sprite",
    src: "assets/decor/rock-cave.png",
    drawH: 128,
    hitR: 54,
  },
  {
    id: "img-ship",
    name: "Tàu đắm",
    price: 70,
    kind: "sprite",
    src: "assets/decor/shipwreck.png",
    drawH: 140,
    hitR: 62,
  },
  {
    id: "img-castle-moss",
    name: "Lâu đài rêu",
    price: 72,
    kind: "sprite",
    src: "assets/decor/castle-mossy.png",
    drawH: 150,
    hitR: 60,
  },
  {
    id: "img-reef",
    name: "Rạn san hô",
    price: 78,
    kind: "sprite",
    src: "assets/decor/reef-cluster.png",
    drawH: 150,
    hitR: 64,
  },
  {
    id: "img-sub",
    name: "Tàu ngầm",
    price: 85,
    kind: "sprite",
    src: "assets/decor/submarine.png",
    drawH: 128,
    hitR: 58,
  },
  {
    id: "img-castle-fancy",
    name: "Lâu đài 3D",
    price: 95,
    kind: "sprite",
    src: "assets/decor/castle-fancy.png",
    drawH: 165,
    hitR: 66,
  },
];

/** Số đồ trang trí tối đa trên bể */
export const MAX_PLACED_DECOR = 15;

/**
 * Chỗ đeo trang bị trên cá, theo thứ tự vẽ (áo dưới cùng, sách trên cùng).
 * Mỗi cá đeo tối đa một món mỗi chỗ.
 */
export const GEAR_SLOTS = [
  { id: "shirt", name: "Áo" },
  { id: "wig", name: "Tóc giả" },
  { id: "hat", name: "Mũ" },
  { id: "glasses", name: "Kính" },
  { id: "gym", name: "Tạ gym" },
  { id: "book", name: "Sách" },
];

/** Thứ tự hiện trong cửa hàng / kho */
export const GEAR_SHOP_ORDER = ["hat", "glasses", "wig", "shirt", "gym", "book"];

/**
 * Trang bị cho cá (ảnh cắt bằng tools/cut-gear-sprites.py).
 * w: độ rộng khi đeo, tính theo bodyW của cá.
 */
export const GEAR_ITEMS = [
  { id: "hat-straw", name: "Mũ rơm", slot: "hat", price: 25, src: "assets/gear/hat-straw.png", w: 0.78 },
  { id: "hat-pirate", name: "Mũ hải tặc", slot: "hat", price: 35, src: "assets/gear/hat-pirate.png", w: 0.76 },
  { id: "hat-crown", name: "Vương miện", slot: "hat", price: 60, src: "assets/gear/hat-crown.png", w: 0.44 },
  // lens: tâm tròng [x, y] theo phần của ảnh gốc (từ trái sang phải: tròng xa, tròng gần); kính lật ngang để càng kính hướng ra sau đầu
  { id: "glasses-star", name: "Kính sao", slot: "glasses", price: 20, src: "assets/gear/glasses-star.png", w: 0.56, lens: [[0.175, 0.43], [0.513, 0.5]], lensR: 0.14 },
  { id: "glasses-round", name: "Kính tròn", slot: "glasses", price: 22, src: "assets/gear/glasses-round.png", w: 0.54, lens: [[0.17, 0.44], [0.495, 0.495]], lensR: 0.15 },
  { id: "glasses-monocle", name: "Kính một mắt", slot: "glasses", price: 30, src: "assets/gear/glasses-monocle.png", w: 0.24, lens: [[0.344, 0.36]], lensR: 0.28 },
  { id: "wig-pomp", name: "Tóc bồng", slot: "wig", price: 28, src: "assets/gear/wig-pomp.png", w: 0.6 },
  { id: "wig-pigtails", name: "Tóc hai bím", slot: "wig", price: 28, src: "assets/gear/wig-pigtails.png", w: 0.84 },
  { id: "wig-clown", name: "Tóc cầu vồng", slot: "wig", price: 32, src: "assets/gear/wig-clown.png", w: 0.66 },
  { id: "shirt-sailor", name: "Áo thủy thủ", slot: "shirt", price: 30, src: "assets/gear/shirt-sailor.png", w: 0.78 },
  { id: "shirt-hawaii", name: "Áo hoa", slot: "shirt", price: 30, src: "assets/gear/shirt-hawaii.png", w: 0.74 },
  { id: "shirt-royal", name: "Áo choàng vua", slot: "shirt", price: 55, src: "assets/gear/shirt-royal.png", w: 0.86 },
  { id: "gym-kettle", name: "Tạ ấm", slot: "gym", price: 20, src: "assets/gear/gym-kettle.png", w: 0.26 },
  { id: "gym-dumbbell", name: "Tạ tay", slot: "gym", price: 24, src: "assets/gear/gym-dumbbell.png", w: 0.48 },
  { id: "gym-barbell", name: "Tạ đòn", slot: "gym", price: 35, src: "assets/gear/gym-barbell.png", w: 0.7 },
  { id: "book-ocean", name: "Sách biển", slot: "book", price: 18, src: "assets/gear/book-ocean.png", w: 0.4 },
  { id: "book-science", name: "Sách khoa học", slot: "book", price: 22, src: "assets/gear/book-science.png", w: 0.4 },
  { id: "book-magic", name: "Sách phép thuật", slot: "book", price: 40, src: "assets/gear/book-magic.png", w: 0.4 },
];

/** Số món trang bị tối đa đang chìm / nằm trong bể chờ cá nhặt */
export const MAX_LOOSE_GEAR = 6;
/** Mood cộng thêm khi cá đeo món mới */
export const GEAR_MOOD_BOOST = 5;

/** @returns {typeof GEAR_ITEMS[number] | undefined} */
export function getGearItem(id) {
  return GEAR_ITEMS.find((g) => g.id === id);
}

/** @returns {typeof GEAR_SLOTS[number] | undefined} */
export function getGearSlot(id) {
  return GEAR_SLOTS.find((s) => s.id === id);
}

/** Hunger drain per second while app open (~4x chậm hơn trước → cá no lâu hơn) */
export const HUNGER_DRAIN = 0.08;
/**
 * Nước đục khi không có máy đang chạy.
 * 0.1 điểm/giây → từ 100 về 0 khoảng 17 phút (chỉ khi game đang mở).
 */
export const WATER_DIRT_PER_SEC = 0.1;
/** Máy đang lọc: độ sạch hồi rồi giữ ở 100. */
export const WATER_CLEAN_PER_SEC = 0.4;
/** Bông hao khi máy đang lọc. 0.035 điểm/giây → một bông khoảng 48 phút. */
export const PAD_WEAR_PER_SEC = 0.035;
/** Dưới mức này: nước bẩn, cá than, mood bị kéo xuống. */
export const WATER_DIRTY_AT = 40;
/** Lần đầu xuống dưới mức này (chưa có máy): hint mua máy lọc. */
export const WATER_MURKY_HINT_AT = 70;
/** Mood cao hơn mức này bị kéo xuống khi nước bẩn. */
export const DIRTY_WATER_MOOD_TARGET = 50;
export const DIRTY_WATER_MOOD_PULL = 0.12;
/** Mood drain per second khi mới thôi chơi (chậm) */
export const MOOD_DRAIN = 0.05;

/**
 * Cảm xúc theo mood:
 * - vui: mood >= happy
 * - bình thường: normal <= mood < happy
 * - buồn: mood < normal
 */
export const EMOTION_THRESHOLDS = {
  happy: 70,
  normal: 35,
};

/**
 * Giây không chơi bóng (khi đang mở game) → cảm xúc tụt bậc
 * vui → bình thường → buồn
 */
export const PLAY_NEGLECT = {
  /** Sau khoảng 2 phút ngồi xem, mood kéo về vùng bình thường */
  toNormalSec: 120,
  /** Sau khoảng 4 phút ngồi xem, mood kéo về vùng buồn */
  toSadSec: 240,
  /** Tốc độ kéo mood về mức mục tiêu (điểm/giây) */
  pullNormal: 0.55,
  pullSad: 0.7,
  /** Mood mục tiêu từng giai đoạn */
  targetNormal: 52,
  targetSad: 18,
};

/** Mood khi chơi bóng xong (vui) */
export const PLAY_MOOD_BOOST = 88;

/** Hover chuột trên bể → cá đuổi theo = đang chơi */
export const HOVER_PLAY = {
  /** Mood tăng mỗi giây khi đang đuổi theo con trỏ */
  moodPerSec: 7,
  /** Trần mood khi chơi hover */
  moodCap: 95,
};

/** Cá thỉnh thoảng đứng im hỏi một câu trong kho câu hỏi (xem ask.js). */
export const ASK_FISH = {
  /** Giây chờ trước lần hỏi đầu tiên (khoảng ngẫu nhiên) */
  firstDelay: [40, 70],
  /** Giây giữa hai lần hỏi (khoảng ngẫu nhiên) */
  interval: [70, 130],
  /** Giây câu hỏi ở lại trên bể nếu không ai bấm */
  ttl: 20,
};

/**
 * Biểu tượng cảm xúc nhỏ nổi cạnh đầu cá (Z khi ngủ, ! khi giật mình,
 * lấp lánh khi vui). Chỉ là phụ trợ cho nét mặt; tắt bằng enabled: false.
 */
export const FACE_EMOTES = {
  enabled: true,
};

export const EMOTION_LABELS = {
  happy: "Vui",
  normal: "Bình thường",
  sad: "Buồn",
};

/** @returns {"happy"|"normal"|"sad"} */
export function getEmotion(mood) {
  const m = Number(mood) || 0;
  if (m >= EMOTION_THRESHOLDS.happy) return "happy";
  if (m >= EMOTION_THRESHOLDS.normal) return "normal";
  return "sad";
}

/** Economy */
export const FEED_COST = 10;
/** Máy lọc nước, mua một lần, kèm bông mới. */
export const FILTER_COST = 50;
/** Một bông lọc thay thế. */
export const FILTER_PAD_COST = 18;
export const JOB_REWARDS = {
  math: 15,
  quiz: 18,
  vietnamese: 18,
  science: 18,
  translate: 20,
};

/** @returns {typeof DECORATIONS[number] | undefined} */
export function getDecoration(id) {
  return DECORATIONS.find((d) => d.id === id);
}

/** Contextual fish dialogue (Vietnamese, manga bubbles) */
export const DIALOGUE = {
  chomp: ["Ngon!", "Ốp!", "Ngon quá!", "Nạm!", "Thơm quá!"],
  fedDone: ["No rồi~", "Ngon quá đi!", "Ưm... no bụng!", "Cảm ơn bạn~"],
  pickBall: ["Bắt được rồi!", "Yay!", "Của mình!", "Hihi!"],
  fetchDone: ["Vui quá!", "Chơi tiếp đi!", "Thích quá!", "Hehe vui!"],
  hungry: ["Đói quá...", "Cho mình ăn đi", "Bụng đói rồi...", "Thèm đồ ăn..."],
  sad: ["Buồn quá...", "Chơi với mình đi", "Huhu...", "Nhớ bạn..."],
  becomeNormal: ["Hơi nhớ bạn...", "Chơi bóng đi!", "Bình thường thôi~"],
  becomeSad: ["Buồn quá...", "Lâu rồi không chơi...", "Nhớ bạn quá..."],
  idle: ["Bơi bơi~", "Hehe", "Nước mát quá!", "Hmm~"],
  noMoney: [
    "Hết xu rồi!",
    "Mình cùng kiếm xu nhé!",
    "Mua đồ ăn cần xu đó...",
    "Chơi một thử thách rồi cho mình ăn nhé!",
  ],
  newFriend: ["Có bạn mới!", "Chào bạn~", "Đông vui quá!", "Bơi cùng nhau!"],
  tankFull: ["Bể đông rồi!", "Hết chỗ mất rồi~", "Thả một bạn về biển nhé!"],
  needHome: ["Nhà chưa có...", "Đặt đồ lên cát đi~", "Cần một cái nhà..."],
  needMate: ["Mình cần một người bạn...", "Có bạn khác giới không nhỉ?", "Cô đơn quá~"],
  release: ["Tạm biệt nha!", "Bơi ra biển rồi~", "Đi vui vẻ nhé!"],
  nesting: ["Bố mẹ đang ở bên nhau...", "Sắp có bé rồi~", "Đợi một chút nhé..."],
  babies: ["Có cá con kìa!", "Đẻ rồi nè!", "Bé xíu quá!", "Một bé mới!"],
  babyFree: ["Tự bơi được rồi!", "Lớn rồi nha!", "Con đi chơi đây!"],
  dirtyWater: ["Nước đục quá...", "Lọc nước đi!", "Mình khó thở...", "Nước bẩn rồi..."],
  sneeze: ["Hắt xì!", "Hắt... xì!", "Á... xì!"],
  padSpent: ["Miếng lọc bẩn rồi!", "Máy ngừng lọc...", "Thay miếng lọc đi!"],
  filterOn: ["Máy lọc chạy rồi~", "Nước sắp trong!", "Sạch sẽ nào~"],
  padFresh: ["Miếng lọc mới rồi!", "Lọc tiếp nào~", "Thơm nước quá!"],
  gearOn: ["Đẹp không?", "Của mình nè!", "Xinh quá đi~", "Hợp với mình ghê!"],
  gearSwap: ["Đổi đồ mới!", "Thay đồ nào~", "Cái này đẹp hơn!"],
  gearSlot: {
    hat: ["Mũ đẹp quá!", "Đội mũ nè~"],
    glasses: ["Nhìn rõ quá!", "Kính ngầu chưa?"],
    wig: ["Tóc mới nè!", "Kiểu tóc xinh ghê~"],
    shirt: ["Áo mới nè!", "Mặc áo đẹp nè~"],
    gym: ["Khỏe quá!", "Tập tạ nào!", "Cơ bắp nè!"],
    book: ["Đọc sách nè!", "Học giỏi nha~", "Sách hay quá!"],
  },
};

/**
 * Thử thách xác nhận chơi lại từ đầu (toán hoặc dịch Anh→Việt).
 * answers: danh sách đáp án chấp nhận (đã lowercase khi so khớp).
 */
export const RESET_CHALLENGES = [
  { kind: "math", prompt: "7 + 5 = ?", answers: ["12"] },
  { kind: "math", prompt: "9 + 6 = ?", answers: ["15"] },
  { kind: "math", prompt: "12 − 4 = ?", answers: ["8"] },
  { kind: "math", prompt: "8 × 3 = ?", answers: ["24"] },
  { kind: "math", prompt: "20 − 7 = ?", answers: ["13"] },
  { kind: "math", prompt: "4 × 5 = ?", answers: ["20"] },
  { kind: "math", prompt: "15 + 8 = ?", answers: ["23"] },
  { kind: "math", prompt: "18 − 9 = ?", answers: ["9"] },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "fish"',
    answers: ["cá", "con cá"],
  },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "water"',
    answers: ["nước"],
  },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "ball"',
    answers: ["bóng", "quả bóng", "trái bóng"],
  },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "happy"',
    answers: ["vui", "hạnh phúc", "vui vẻ"],
  },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "food"',
    answers: ["thức ăn", "đồ ăn", "ăn"],
  },
  {
    kind: "translate",
    prompt: 'Dịch sang tiếng Việt: "friend"',
    answers: ["bạn", "bạn bè", "người bạn"],
  },
];

/** @returns {typeof RESET_CHALLENGES[number]} */
export function pickResetChallenge() {
  const i = Math.floor(Math.random() * RESET_CHALLENGES.length);
  return RESET_CHALLENGES[i];
}