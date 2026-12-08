export const SPECIES = [
  {
    id: "vang",
    name: "Cá vàng",
    price: 30,
    shape: "goldfish", // chibi tròn sọc cam vàng, mắt hạt đậu (Ảnh 1)
    body: 1.06,
    tall: 1.52,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "he",
    name: "Cá hề",
    price: 40,
    shape: "clown", // bầu thuôn, sọc trắng viền navy, mắt xa nhô trán (Ảnh 2)
    body: 1.1,
    tall: 1.38,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "betta",
    name: "Cá betta",
    price: 55,
    shape: "betta", // đầu vàng thân xanh sọc, vây lưng gai + vây cam dài (Ảnh 4)
    body: 1.12,
    tall: 1.32,
    fin: 1.1,
    eye: 1.0,
  },
  {
    id: "neon",
    name: "Cá neon",
    price: 45,
    shape: "neon", // xanh ngọc sọc sóng chấm cam, miệng cười chữ D (Ảnh 5)
    body: 1.08,
    tall: 1.4,
    fin: 1.0,
    eye: 1.0,
  },
  {
    id: "mun",
    name: "Cá mún",
    price: 35,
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
export const BREED_DELAY_SEC = 20;
/** Nghỉ giữa hai lần đẻ của cùng một loài */
export const BREED_COOLDOWN_SEC = 180;
/** Số cá con mỗi lần đẻ, cắt theo chỗ trống trong bể */
export const BROOD_SIZE = 3;
/** Tỉ lệ kích thước lúc mới đẻ so với bố mẹ */
export const BABY_START_SIZE = 0.2;
/** Đủ tỉ lệ này thì tự bơi, không còn bám bố mẹ */
export const BABY_FREE_SIZE = 0.5;
/**
 * Tỉ lệ lớn thêm mỗi giây khi game đang mở.
 * 0.2 → 0.5 khoảng 90 giây, tới 1.0 khoảng 4 phút.
 */
export const BABY_GROW_PER_SEC = 0.0034;

/** @returns {typeof SPECIES[number] | undefined} */
export function getSpecies(id) {
  return SPECIES.find((s) => s.id === id);
}

/** Giá xu để mua thêm một con theo chủng loại */
export function fishPrice(speciesId) {
  return getSpecies(speciesId)?.price ?? 40;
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
    id: "coral",
    name: "San hô",
    price: 25,
    kind: "coral",
    scale: 1,
    color: "#e87a9a",
    hitR: 32,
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
};