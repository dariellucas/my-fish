export const SPECIES = [
  {
    id: "vang",
    name: "Cá vàng",
    price: 200,
    shape: "goldfish", // chibi tròn sọc cam vàng, mắt hạt đậu (Ảnh 1)
    body: 1.06,
    tall: 1.52,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "he",
    name: "Cá hề",
    price: 200,
    shape: "clown", // oval cá: mõm, cuống đuôi, 3 sọc, mắt trong đầu
    body: 1.2,
    tall: 1.18,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "betta",
    name: "Cá betta",
    price: 200,
    shape: "betta", // đầu vàng thân xanh sọc, vây lưng gai + vây cam dài (Ảnh 4)
    body: 1.12,
    tall: 1.32,
    fin: 1.1,
    eye: 1.0,
  },
  {
    id: "neon",
    name: "Cá neon",
    price: 200,
    shape: "neon", // thân thon, một mắt, sọc xanh ngang, bụng đỏ
    body: 1.2,
    tall: 1.12,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "mun",
    name: "Cá mún",
    price: 200,
    shape: "blob", // tròn bầu xanh ngọc–xanh dương có vảy, mắt anime, vây lime (Ảnh 3)
    body: 1.04,
    tall: 1.62,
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

export const DEFAULT_STATE = {
  name: "",
  species: "vang",
  color: COLORS[0],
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
  /** Timestamp lần chơi bóng gần nhất (Date.now) */
  lastPlayAt: 0,
  createdAt: 0,
  /** Cá mua thêm và cá con: { id, name, species, color, size? } */
  companions: [],
  /** { [speciesId]: timestamp lần đẻ gần nhất } */
  breedAt: {},
};

/** Số cá tối đa trong bể, kể cả cá tạo lúc đầu và cá con */
export const MAX_FISH = 11;

/** Hai cá trưởng thành cùng loài ở cạnh nhau bao lâu thì đẻ */
export const BREED_DELAY_SEC = 60;
/** Nghỉ giữa hai lần đẻ của cùng một loài */
export const BREED_COOLDOWN_SEC = 540;
/** Số cá con mỗi lần đẻ, cắt theo chỗ trống trong bể */
export const BROOD_SIZE = 3;
/** Tỉ lệ kích thước lúc mới đẻ so với bố mẹ */
export const BABY_START_SIZE = 0.1;
/** Đủ tỉ lệ này thì tự bơi, không còn bám bố mẹ */
export const BABY_FREE_SIZE = 0.5;
/**
 * Tỉ lệ lớn thêm mỗi giây khi game đang mở.
 * 0.1 → 0.5 khoảng 12 phút, tới 1.0 khoảng 28 phút.
 */
export const BABY_GROW_PER_SEC = 0.00053;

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
    color: "#1c8f72",
    hitR: 28,
  },
  {
    id: "starfish",
    name: "Sao biển",
    price: 14,
    kind: "starfish",
    scale: 1.35,
    color: "#f08a3c",
    hitR: 30,
  },
  {
    id: "stripe-shell",
    name: "Vỏ sò sọc",
    price: 14,
    kind: "stripeShell",
    scale: 1,
    color: "#e2c36a",
    hitR: 28,
  },
  {
    id: "rock",
    name: "Đá",
    price: 15,
    kind: "rock",
    rw: 42,
    rh: 22,
    color: "#5c8794",
    hitR: 36,
  },
  {
    id: "spiral",
    name: "Ốc xoắn",
    price: 16,
    kind: "spiral",
    scale: 1,
    color: "#e6b34a",
    hitR: 24,
  },
  {
    id: "lettuce",
    name: "Rong lá",
    price: 18,
    kind: "lettuce",
    scale: 1,
    color: "#3cb87a",
    hitR: 32,
  },
  {
    id: "clams",
    name: "Sò xanh",
    price: 20,
    kind: "clams",
    scale: 1,
    color: "#4a6ec4",
    hitR: 30,
  },
  {
    id: "tubes",
    name: "Ống biển",
    price: 22,
    kind: "tubes",
    scale: 1,
    color: "#f08a3a",
    hitR: 28,
    thumbScale: 0.46,
  },
  {
    id: "coral-gold",
    name: "San hô vàng",
    price: 24,
    kind: "branch",
    scale: 0.74,
    color: "#f0b03a",
    hitR: 32,
    thumbScale: 0.4,
  },
  {
    id: "coral",
    name: "San hô",
    price: 25,
    kind: "coral",
    scale: 1,
    color: "#e87a9a",
    hitR: 32,
  },
  {
    id: "bloom",
    name: "Hải quỳ tím",
    price: 26,
    kind: "bloom",
    scale: 1,
    color: "#e090d0",
    hitR: 32,
    thumbScale: 0.44,
  },
  {
    id: "anemone",
    name: "Hải quỳ cam",
    price: 30,
    kind: "anemone",
    scale: 1,
    color: "#ff6a2a",
    hitR: 36,
    thumbScale: 0.38,
  },
  {
    id: "coral-purple",
    name: "San hô tím",
    price: 32,
    kind: "branch",
    scale: 0.92,
    color: "#c47ad8",
    hitR: 38,
    thumbScale: 0.34,
  },
  {
    id: "coral-branch",
    name: "San hô nhánh",
    price: 38,
    kind: "branch",
    scale: 1.08,
    color: "#ff7a32",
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
    color: "#6a7d92",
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
];

/** Số đồ trang trí tối đa trên bể */
export const MAX_PLACED_DECOR = 15;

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
  /** Sau khoảng này mood kéo về vùng bình thường */
  toNormalSec: 45,
  /** Sau khoảng này mood kéo về vùng buồn */
  toSadSec: 100,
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
    "Đi làm kiếm tiền với!",
    "Mua đồ ăn cần xu đó...",
    "Làm job rồi cho mình ăn nhé!",
  ],
  newFriend: ["Có bạn mới!", "Chào bạn~", "Đông vui quá!", "Bơi cùng nhau!"],
  tankFull: ["Bể đông rồi!", "Hết chỗ mất rồi~"],
  babies: ["Có cá con kìa!", "Đẻ rồi nè!", "Bé xíu quá!", "Đàn con đây rồi!"],
  babyFree: ["Tự bơi được rồi!", "Lớn rồi nha!", "Con đi chơi đây!"],
  dirtyWater: ["Nước đục quá...", "Lọc nước đi!", "Mình khó thở...", "Nước bẩn rồi..."],
  padSpent: ["Bông lọc bẩn rồi!", "Máy ngừng lọc...", "Thay bông đi!"],
  filterOn: ["Máy lọc chạy rồi~", "Nước sắp trong!", "Sạch sẽ nào~"],
  padFresh: ["Bông mới rồi!", "Lọc tiếp nào~", "Thơm nước quá!"],
};