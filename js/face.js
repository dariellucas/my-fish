/**
 * Mô hình nét mặt cá: một bộ tham số liên tục (lông mày, mí, đồng tử, miệng,
 * má, nước mắt...) thay vì vài biểu cảm cố định, nên chuyển cảm xúc mượt và
 * trộn được nhiều lớp:
 *
 *   mặt trung tính
 *   + cảm xúc nền (vui / buồn / đói, theo mood + hunger)
 *   + phản ứng ngắn hạn (ngạc nhiên, hào hứng, sợ, buồn ngủ...)
 *   + sắc thái tính cách (xem PERSONALITIES[x].face trong brain.js)
 *
 * Mọi bộ chỉnh bên dưới là ĐỘ LỆCH cộng vào NEUTRAL_FACE.
 * Việc vẽ nằm ở fish.js (paintFace / paintEye / paintMouth).
 */

/**
 * browLift   lông mày nâng (+) / hạ (-)
 * browSlant  độ nghiêng: + = đầu mày phía mõm hạ (dữ), - = nhướn lo lắng / buồn
 * browNear   nâng thêm riêng mày của mắt gần (nhướn một bên)
 * lid        mí trên sụp 0..1
 * lidLow     mí dưới đẩy lên 0..1 (mắt cười)
 * eyeScale   mắt to / nhỏ (nhân)
 * pupil      đồng tử giãn (+) / co (-)  (nhân)
 * gazeX/Y    hướng nhìn -1..1 (x dương = về phía mõm)
 * mouthCurve cong miệng: + cười, - mếu
 * mouthOpen  độ há 0..1
 * mouthW     độ rộng miệng (nhân)
 * blush      độ đậm má hồng (nhân)
 * tear       nước mắt 0..1
 * sweat      giọt mồ hôi 0..1
 * sparkle    mắt long lanh 0..1
 * tongue     thè lưỡi 0..1
 */
export const NEUTRAL_FACE = Object.freeze({
  browLift: 0,
  browSlant: 0,
  browNear: 0,
  lid: 0,
  lidLow: 0,
  eyeScale: 1,
  pupil: 1,
  gazeX: 0,
  gazeY: 0,
  mouthCurve: 0.25,
  mouthOpen: 0,
  mouthW: 1,
  blush: 1,
  tear: 0,
  sweat: 0,
  sparkle: 0,
  tongue: 0,
});

export const FACE_KEYS = Object.keys(NEUTRAL_FACE);

/** Cảm xúc nền (nhân với mức độ 0..1 tính từ mood / hunger). */
export const EMOTION_POSES = {
  joy: {
    browLift: 0.55,
    lidLow: 0.6,
    pupil: 0.15,
    mouthCurve: 0.85,
    mouthW: 0.22,
    blush: 0.65,
    sparkle: 0.5,
  },
  sad: {
    browLift: 0.15,
    browSlant: -1.05,
    lid: 0.18,
    pupil: 0.22,
    mouthCurve: -1.1,
    mouthW: -0.15,
    blush: -0.55,
    tear: 1,
    sparkle: 0.35,
    gazeY: 0.25,
  },
  hungry: {
    browLift: -0.05,
    browSlant: -0.7,
    lid: 0.3,
    pupil: -0.2,
    mouthCurve: -0.55,
    mouthOpen: 0.12,
    mouthW: -0.1,
    blush: -0.4,
    gazeY: 0.2,
  },
};

/** Phản ứng ngắn hạn, theo thứ tự ưu tiên (đứng trước thắng). */
export const REACTION_ORDER = [
  "sneeze",
  "surprised",
  "scared",
  "asking",
  "eating",
  "excited",
  "eager",
  "curious",
  "sleepy",
];

export const REACTION_POSES = {
  sneeze: {
    lid: 1,
    browLift: 0.3,
    browSlant: 0.5,
    mouthCurve: -0.3,
    mouthOpen: 0.75,
    mouthW: -0.1,
  },
  surprised: {
    browLift: 1,
    browSlant: -0.15,
    eyeScale: 0.22,
    pupil: -0.45,
    mouthCurve: -0.15,
    mouthOpen: 0.65,
    mouthW: -0.3,
    blush: -0.3,
  },
  scared: {
    browLift: 0.8,
    browSlant: -1.1,
    eyeScale: 0.15,
    pupil: -0.5,
    mouthCurve: -0.75,
    mouthOpen: 0.1,
    mouthW: -0.25,
    blush: -0.6,
    sweat: 1,
  },
  asking: {
    browLift: 0.4,
    browNear: 0.8,
    eyeScale: 0.1,
    pupil: 0.25,
    mouthCurve: -0.15,
    mouthOpen: 0.22,
    mouthW: -0.35,
    sparkle: 0.3,
    gazeY: -0.35,
  },
  eating: {
    browLift: 0.4,
    lidLow: 0.85,
    mouthCurve: 0.7,
    blush: 0.8,
    sparkle: 0.4,
  },
  excited: {
    browLift: 0.8,
    lidLow: 0.7,
    pupil: 0.25,
    mouthCurve: 0.85,
    mouthOpen: 0.35,
    mouthW: 0.3,
    blush: 0.7,
    sparkle: 1,
  },
  eager: {
    browLift: 0.5,
    browSlant: 0.15,
    lidLow: 0.15,
    eyeScale: 0.08,
    pupil: 0.25,
    mouthCurve: 0.6,
    mouthOpen: 0.15,
    sparkle: 0.6,
  },
  curious: {
    browNear: 0.9,
    browSlant: 0.15,
    eyeScale: 0.08,
    pupil: 0.2,
    mouthCurve: -0.05,
    mouthOpen: 0.1,
    mouthW: -0.3,
  },
  sleepy: {
    lid: 0.55,
    browLift: -0.35,
    browSlant: -0.2,
    pupil: -0.1,
    mouthCurve: -0.05,
    mouthOpen: 0.1,
    blush: 0.1,
    gazeY: 0.3,
  },
};

/** Mặt cá nhỏ / mắt bé thì cường điệu thêm cho dễ đọc. */
export const SPECIES_EXAG = {
  goldfish: 1.1,
  clown: 1,
  blob: 0.95,
  betta: 1.1,
  neon: 1.3,
};

/** Mỗi tham số đổi về đích nhanh chậm khác nhau (lần/giây). */
const RATES = { lid: 7, lidLow: 7, gazeX: 11, gazeY: 11, tear: 3, sweat: 4, sparkle: 5 };
const DEFAULT_RATE = 8;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function addPose(out, pose, weight) {
  if (!pose || weight <= 0) return;
  for (const key in pose) out[key] += pose[key] * weight;
}

/**
 * Tính mặt đích (ghi vào out). Chưa gồm hướng nhìn: caller tự cộng gazeX/gazeY.
 * @param {object} out    object có đủ FACE_KEYS
 * @param {{mood:number,hunger:number,reaction?:string|null,personality?:object,exag?:number}} s
 */
export function computeFaceTarget(out, s) {
  for (const key of FACE_KEYS) out[key] = NEUTRAL_FACE[key];

  const mood = Number.isFinite(s.mood) ? s.mood : 60;
  const hunger = Number.isFinite(s.hunger) ? s.hunger : 100;
  const hungry = clamp((40 - hunger) / 22, 0, 1);
  const joy = clamp((mood - 55) / 20, 0, 1) * (1 - hungry);
  const sad = clamp((55 - mood) / 25, 0, 1) * (1 - hungry * 0.6);
  const reactionPose = s.reaction ? REACTION_POSES[s.reaction] : null;

  const strong = Math.max(joy, sad, hungry, reactionPose ? 1 : 0);
  addPose(out, s.personality, 1 - 0.4 * strong);
  addPose(out, EMOTION_POSES.joy, joy);
  addPose(out, EMOTION_POSES.sad, sad);
  addPose(out, EMOTION_POSES.hungry, hungry);
  if (reactionPose) addPose(out, reactionPose, 1);

  const exag = s.exag ?? 1;
  if (exag !== 1) {
    for (const key of FACE_KEYS) {
      if (key === "gazeX" || key === "gazeY") continue;
      out[key] = NEUTRAL_FACE[key] + (out[key] - NEUTRAL_FACE[key]) * exag;
    }
  }
  clampFace(out);
  return out;
}

/** Giữ mọi tham số trong khoảng vẽ được. */
export function clampFace(f) {
  f.browLift = clamp(f.browLift, -1, 1.2);
  f.browSlant = clamp(f.browSlant, -1.3, 1.3);
  f.browNear = clamp(f.browNear, 0, 1.2);
  f.lid = clamp(f.lid, 0, 1);
  f.lidLow = clamp(f.lidLow, 0, 1);
  f.eyeScale = clamp(f.eyeScale, 0.85, 1.3);
  f.pupil = clamp(f.pupil, 0.45, 1.6);
  f.gazeX = clamp(f.gazeX, -1, 1);
  f.gazeY = clamp(f.gazeY, -1, 1);
  f.mouthCurve = clamp(f.mouthCurve, -1, 1.2);
  f.mouthOpen = clamp(f.mouthOpen, 0, 1);
  f.mouthW = clamp(f.mouthW, 0.6, 1.5);
  f.blush = clamp(f.blush, 0, 2.4);
  f.tear = clamp(f.tear, 0, 1);
  f.sweat = clamp(f.sweat, 0, 1);
  f.sparkle = clamp(f.sparkle, 0, 1);
  f.tongue = clamp(f.tongue, 0, 1);
}

/** Đưa mặt đang hiển thị về mặt đích, mượt theo dt. */
export function easeFace(face, target, dt) {
  for (const key of FACE_KEYS) {
    const k = 1 - Math.exp(-(RATES[key] ?? DEFAULT_RATE) * dt);
    face[key] += (target[key] - face[key]) * k;
  }
}

export function makeFace() {
  return { ...NEUTRAL_FACE };
}
