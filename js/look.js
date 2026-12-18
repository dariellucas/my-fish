/**
 * "Gen ngoại hình": mỗi con cá có một bộ hệ số nhỏ để tỉ lệ thân, mắt, miệng,
 * vây khác nhau — cùng loài nhưng nhìn là nhận ra từng con.
 *
 * Mọi gen nằm trong LOOK_RANGES nên cá vẫn trông đúng loài.
 * Đơn vị: hệ số nhân (≈1 là chuẩn) hoặc độ lệch (≈0 là chuẩn) tính theo
 * chiều rộng w / chiều cao h của thân.
 */

/** [min, max] cho từng gen. */
export const LOOK_RANGES = {
  /** Thân dài / ngắn (nhân). */
  bodyLen: [0.86, 1.14],
  /** Thân cao / thấp (nhân). */
  bodyH: [0.86, 1.16],
  /** Cỡ mắt (nhân). */
  eyeSize: [0.78, 1.3],
  /** Mắt dịch về phía mõm (+) hoặc về phía đuôi (-), đơn vị w. */
  eyeX: [-0.03, 0.03],
  /** Mắt dịch xuống (+) hoặc lên (-), đơn vị h. */
  eyeY: [-0.045, 0.045],
  /** Miệng dịch tới / lui, đơn vị w. */
  mouthX: [-0.025, 0.025],
  /** Miệng dịch xuống / lên, đơn vị h. */
  mouthY: [-0.04, 0.04],
  /** Cỡ miệng (nhân). */
  mouthSize: [0.8, 1.3],
  /** Cỡ vây đuôi (nhân). */
  tailSize: [0.78, 1.32],
  /** Cỡ vây lưng + vây bụng (nhân). */
  dorsalSize: [0.78, 1.32],
  /** Cỡ vây ngực (nhân). */
  pectoralSize: [0.75, 1.4],
  /** Độ nghiêng lông mày: âm = hiền, dương = dữ. */
  browTilt: [-0.6, 0.6],
  /** Độ đậm má hồng (nhân). */
  blush: [0.4, 1.6],
};

export const LOOK_KEYS = Object.keys(LOOK_RANGES);

function neutralValue(key) {
  const [lo, hi] = LOOK_RANGES[key];
  return lo < 0 && hi > 0 ? 0 : 1;
}

/** Cá "chuẩn", không lệch gì. */
export const NEUTRAL_LOOK = Object.freeze(
  Object.fromEntries(LOOK_KEYS.map((k) => [k, neutralValue(k)]))
);

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function clampGene(key, value) {
  const [lo, hi] = LOOK_RANGES[key];
  const n = Number(value);
  if (!Number.isFinite(n)) return neutralValue(key);
  return round3(Math.min(hi, Math.max(lo, n)));
}

/** Random đều trong khoảng cho phép. */
export function makeLook(rng = Math.random) {
  const look = {};
  for (const key of LOOK_KEYS) {
    const [lo, hi] = LOOK_RANGES[key];
    look[key] = round3(lo + rng() * (hi - lo));
  }
  return look;
}

/**
 * Cá con: mỗi gen lấy từ bố, từ mẹ, hoặc ở giữa, rồi thêm biến dị nhẹ.
 * Nên con có nét giống bố mẹ nhưng không y hệt.
 */
export function mixLook(a, b, rng = Math.random) {
  const pa = isLook(a) ? a : makeLook(rng);
  const pb = isLook(b) ? b : pa;
  const out = {};
  for (const key of LOOK_KEYS) {
    const [lo, hi] = LOOK_RANGES[key];
    const roll = rng();
    let base;
    if (roll < 0.4) base = pa[key];
    else if (roll < 0.8) base = pb[key];
    else base = (pa[key] + pb[key]) / 2;
    const mutation = (rng() + rng() - 1) * (hi - lo) * 0.18;
    out[key] = clampGene(key, base + mutation);
  }
  return out;
}

/** Gen cố định từ một chuỗi (id cá), dùng cho cá của save cũ chưa có look. */
export function lookFromId(id) {
  return makeLook(seededRng(String(id ?? "fish")));
}

/** @returns {boolean} đủ mọi gen và đều là số */
export function isLook(value) {
  if (!value || typeof value !== "object") return false;
  return LOOK_KEYS.every((k) => Number.isFinite(value[k]));
}

/** Ép dữ liệu bất kỳ về một look hợp lệ; không phải object thì trả undefined. */
export function sanitizeLook(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out = {};
  for (const key of LOOK_KEYS) out[key] = clampGene(key, raw[key]);
  return out;
}

function seededRng(seed) {
  // FNV-1a để băm chuỗi, mulberry32 để sinh số.
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = h >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
