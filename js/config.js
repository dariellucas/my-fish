export const SPECIES = [
  {
    id: "vang",
    name: "Cá vàng",
    shape: "goldfish", // tròn, đuôi xòe quạt
    body: 1.0,
    tall: 1.25,
    fin: 1.15,
    eye: 1.15,
  },
  {
    id: "he",
    name: "Cá hề",
    shape: "clown", // oval + sọc trắng đậm
    body: 1.05,
    tall: 0.95,
    fin: 0.95,
    eye: 1.0,
  },
  {
    id: "betta",
    name: "Cá betta",
    shape: "betta", // vây dài bay
    body: 0.92,
    tall: 0.88,
    fin: 1.7,
    eye: 0.95,
  },
  {
    id: "neon",
    name: "Cá neon",
    shape: "neon", // thon dài + sọc neon
    body: 1.15,
    tall: 0.55,
    fin: 0.65,
    eye: 0.75,
  },
  {
    id: "mun",
    name: "Cá mún",
    shape: "blob", // ú nu, má phồng
    body: 0.95,
    tall: 1.35,
    fin: 0.85,
    eye: 1.35,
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
  /** Timestamp lần chơi bóng gần nhất (Date.now) */
  lastPlayAt: 0,
  createdAt: 0,
};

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
};