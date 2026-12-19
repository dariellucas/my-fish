import { SPECIES, getEmotion, SEX_TRAITS, FACE_EMOTES } from "./config.js";
import { NEUTRAL_LOOK } from "./look.js";
import { PERSONALITIES } from "./brain.js";
import {
  REACTION_ORDER,
  SPECIES_EXAG,
  computeFaceTarget,
  easeFace,
  makeFace,
} from "./face.js";
import { paintFishGear } from "./gear.js";

/* ==================== ẢNH PNG CHO 5 LOÀI CÁ ====================
 * Ảnh cắt bằng tools/cut-fish-sprites.py từ assets/fish/source.png, cá quay mặt sang TRÁI.
 * SPRITE_META đo trên từng ảnh:
 *   box   [x, y, dài, cao] khung thân (không tính đuôi, vây) theo pixel ảnh; khung này khớp bodyW x bodyH.
 *   eyes / mouth  tính theo phần của bodyW / bodyH từ tâm thân, x dương = phía mõm (như SPECIES_ART).
 *   eyes[0] là mắt gần (mắt nháy); skin là màu da quanh mắt / miệng để vẽ mí và che miệng cười.
 */
const SPRITE_SRC = {
  goldfish: "./assets/fish/goldfish.png",
  clown: "./assets/fish/clownfish.png",
  betta: "./assets/fish/betta.png",
  neon: "./assets/fish/neon.png",
  blob: "./assets/fish/platy.png",
};

const SPRITE_META = {
  goldfish: {
    box: [17, 58, 218, 157],
    ink: "#7a3410",
    eyes: [
      { x: 0.117, y: -0.048, rx: 0.0849, ry: 0.121, skin: "#fb9a28" },
      { x: 0.392, y: -0.054, rx: 0.0665, ry: 0.1083, skin: "#f49831" },
    ],
    mouth: { x: 0.289, y: 0.14, w: 0.0596, h: 0.0637, skin: "#f7bb4d" },
  },
  clown: {
    box: [9, 37, 229, 158],
    ink: "#2b140a",
    eyes: [
      { x: 0.194, y: -0.065, rx: 0.0742, ry: 0.1076, skin: "#f77f1d" },
      { x: 0.391, y: -0.085, rx: 0.0611, ry: 0.0949, skin: "#ea8026" },
    ],
    mouth: { x: 0.341, y: 0.146, w: 0.0568, h: 0.0696, skin: "#f2771c" },
  },
  betta: {
    box: [10, 70, 190, 100],
    ink: "#16224f",
    eyes: [{ x: 0.234, y: 0.04, rx: 0.0684, ry: 0.13, skin: "#4f6fb9" }],
    mouth: { x: 0.421, y: 0.12, w: 0.0421, h: 0.04, skin: "#4474ba" },
  },
  neon: {
    box: [9, 55, 253, 105],
    ink: "#1d2b3c",
    eyes: [{ x: 0.332, y: 0.167, rx: 0.0593, ry: 0.1524, skin: "#52798e" }],
    mouth: { x: 0.445, y: 0.329, w: 0.0316, h: 0.0381, skin: "#89aabc" },
  },
  blob: {
    box: [11, 47, 229, 143],
    ink: "#6e240c",
    eyes: [
      { x: 0.203, y: -0.038, rx: 0.0699, ry: 0.1329, skin: "#f3641f" },
      // Mắt xa nằm trên mép mõm: mí vẽ khít lòng mắt để không tràn ra ngoài thân
      { x: 0.461, y: -0.094, rx: 0.0393, ry: 0.0909, skin: "#c7622f", pad: 0.95 },
    ],
    mouth: { x: 0.395, y: 0.164, w: 0.0655, h: 0.0909, skin: "#f0972e" },
  },
};

/**
 * Điểm đeo trang bị theo phần của bodyW / bodyH từ tâm thân (x dương = phía mõm), khớp ảnh PNG:
 * head = đỉnh đầu (mũ, tóc), body = giữa thân (áo), belly = dưới bụng (tạ).
 * Kính lấy mắt, sách lấy miệng từ SPRITE_META.
 */
const GEAR_ANCHORS = {
  goldfish: { head: { x: 0.24, y: -0.44 }, body: { x: -0.26, y: 0.18 }, belly: { x: 0.02, y: 0.5 } },
  clown: { head: { x: 0.28, y: -0.44 }, body: { x: -0.2, y: 0.14 }, belly: { x: 0.04, y: 0.5 } },
  betta: { head: { x: 0.26, y: -0.3 }, body: { x: -0.12, y: 0.12 }, belly: { x: 0.08, y: 0.5 } },
  neon: { head: { x: 0.32, y: -0.26 }, body: { x: -0.08, y: 0.16 }, belly: { x: 0.08, y: 0.55 } },
  blob: { head: { x: 0.28, y: -0.44 }, body: { x: -0.22, y: 0.16 }, belly: { x: 0.04, y: 0.5 } },
};

const FISH_SPRITES = {};
if (typeof Image !== "undefined") {
  for (const [shape, src] of Object.entries(SPRITE_SRC)) {
    const img = new Image();
    img.src = src;
    FISH_SPRITES[shape] = img;
  }
}

/** Ảnh của loài nếu đã tải xong, không thì null (vẽ bằng SPECIES_ART). */
function getFishSprite(shape) {
  const img = FISH_SPRITES[shape];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Procedural cartoon fish redesigned in a soft Disney / Insaniquarium style.
 * Preserves 100% compatibility with brain.js, face.js, look.js, and config.js.
 */
export class Fish {
  constructor(state) {
    this.state = state;
    this.x = 0;
    this.y = 0;
    this.vx = 40;
    this.vy = 0;
    this.facing = 1;
    this.phase = 0;
    this.targetX = null;
    this.targetY = null;
    this.mode = "wander"; // wander | seek | return | celebrate | follow
    this.carrying = false;
    this.bob = 0;
    this.blinkT = 3 + Math.random() * 3;
    this.blink = 0;
    this.wiggleBoost = 0;
    /** Seconds left in chomp animation (mouth open → close) */
    this.chompT = 0;
    /** Seconds left in a sneeze (dirty water) */
    this.sneezeT = 0;
    /** Resting / nằm im khi đói */
    this.restT = 0;
    /** Đang đứng im chờ bé trả lời câu hỏi (xem ask.js) */
    this.askHold = false;
    this.wanderTx = null;
    this.wanderTy = null;
    this.wanderRetarget = 0;
    /** 1 = lớn bằng bố mẹ; cá con nhỏ hơn */
    this.scaleMul = 1;
    /** Bộ não (tính cách + bầy đàn). Game gắn vào sau khi tạo. */
    this.brain = null;
    /** Nét mặt đang hiển thị / đích (xem face.js) */
    this.face = makeFace();
    this.faceT = makeFace();
    this.faceClock = Math.random() * 10;
    /** Phản ứng ngắn hạn: kind → giây còn lại (xem react) */
    this.reactT = {};
    /** Phản ứng đang thắng (một trong REACTION_ORDER) hoặc null */
    this.reaction = null;
    /** Cử chỉ nhỏ ngẫu nhiên theo tính cách (liếc, nháy mắt, lè lưỡi...) */
    this.idle = { kind: null, left: 0, dur: 1, next: 2 + Math.random() * 5, gx: 0, gy: 0 };
    /** Giây còn lại nháy một mắt */
    this.winkT = 0;
    this.blinkSlow = false;
    this.blinkAgain = false;
  }

  /**
   * Bật một phản ứng nét mặt trong `seconds` giây
   * (surprised, scared, asking, eating, excited, eager, curious, sleepy).
   */
  react(kind, seconds = 1) {
    this.reactT[kind] = Math.max(this.reactT[kind] || 0, seconds);
  }

  /** Phản ứng ưu tiên cao nhất đang diễn ra. */
  pickReaction() {
    const act = this.brain?.activity;
    const free = this.targetX == null;
    const brainBusy = this.brain && this.brain.timeLeft > 0;
    for (const kind of REACTION_ORDER) {
      switch (kind) {
        case "sneeze":
          if (this.sneezeT > 0) return kind;
          break;
        case "scared":
          if (this.reactT.scared > 0) return kind;
          if (free && !this.askHold && act === "hide" && brainBusy) return kind;
          break;
        case "asking":
          if (this.askHold) return kind;
          break;
        case "eating":
          if (this.chompT > 0 || this.reactT.eating > 0) return kind;
          break;
        case "eager":
          if (!free && (this.mode === "seek" || this.mode === "follow" || this.mode === "return")) {
            return kind;
          }
          break;
        case "curious":
          if (this.reactT.curious > 0) return kind;
          if (free && act === "decor" && brainBusy) return kind;
          break;
        case "sleepy":
          if (this.reactT.sleepy > 0) return kind;
          if (free && this.restT > 0 && this.state.hunger >= 25) return kind;
          break;
        default:
          if (this.reactT[kind] > 0) return kind;
      }
    }
    return null;
  }

  /** Cử chỉ nhỏ ngẫu nhiên: mỗi tính cách có bộ riêng (brain.js `idle`). */
  updateIdle(dt) {
    const idle = this.idle;
    if (idle.left > 0) {
      idle.left -= dt;
      if (idle.left <= 0) idle.kind = null;
      return;
    }
    const list = this.brain?.p.idle;
    if (!list || !list.length) return;
    idle.next -= dt;
    if (idle.next > 0) return;
    idle.next = 3.5 + Math.random() * 6;
    if (this.reaction && this.reaction !== "eager" && this.reaction !== "curious") return;
    const kind = list[Math.floor(Math.random() * list.length)];
    idle.kind = kind;
    idle.dur = kind === "wink" ? 0.3 : kind === "glance" ? 0.9 : 0.75;
    idle.left = idle.dur;
    if (kind === "glance") {
      const shy = this.brain?.store.personality === "shy";
      idle.gx = (shy ? -1 : Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.3);
      idle.gy = (Math.random() - 0.5) * 0.8;
    }
    if (kind === "wink") this.winkT = idle.dur;
  }

  /** Cập nhật nét mặt đích rồi đưa nét mặt hiển thị về đó. */
  updateFace(dt) {
    this.faceClock += dt;
    for (const kind in this.reactT) {
      this.reactT[kind] -= dt;
      if (this.reactT[kind] <= 0) delete this.reactT[kind];
    }
    if (this.winkT > 0) this.winkT = Math.max(0, this.winkT - dt);
    this.updateIdle(dt);
    this.reaction = this.pickReaction();

    const t = this.faceT;
    computeFaceTarget(t, {
      mood: this.state.mood,
      hunger: this.state.hunger,
      reaction: this.reaction,
      personality: this.brain?.p.face,
      exag: SPECIES_EXAG[this.species.shape] ?? 1,
    });

    let gx = 0;
    let gy = 0;
    if (this.targetX != null) {
      const dx = (this.targetX - this.x) * this.facing;
      const dy = this.targetY - this.y;
      const d = Math.hypot(dx, dy) || 1;
      gx = (dx / d) * 0.95;
      gy = (dy / d) * 0.95;
    } else {
      const sp = Math.hypot(this.vx, this.vy);
      const k = sp / (sp + 40);
      gx = ((this.vx * this.facing) / (sp || 1)) * 0.6 * k;
      gy = (this.vy / (sp || 1)) * 0.6 * k;
    }
    const idle = this.idle;
    if (idle.kind === "glance" && idle.left > 0) {
      const p = Math.sin((1 - idle.left / idle.dur) * Math.PI);
      gx += (idle.gx - gx) * Math.min(1, p * 1.6);
      gy += (idle.gy - gy) * Math.min(1, p * 1.6);
    }
    t.gazeX = Math.max(-1, Math.min(1, gx + t.gazeX));
    t.gazeY = Math.max(-1, Math.min(1, gy + t.gazeY));

    if ((idle.kind === "lick" || idle.kind === "tongue") && idle.left > 0) {
      const p = 1 - idle.left / idle.dur;
      if (idle.kind === "lick") {
        t.tongue = Math.sin(p * Math.PI) * (0.7 + 0.3 * Math.sin(p * 18));
        t.mouthOpen = Math.max(t.mouthOpen, 0.1);
      } else {
        t.tongue = Math.min(1, Math.sin(p * Math.PI) * 2);
        t.lidLow = Math.max(t.lidLow, 0.45);
        t.browLift = Math.max(t.browLift, 0.4);
        t.mouthCurve = Math.max(t.mouthCurve, 0.7);
      }
    }
    easeFace(this.face, t, dt);
  }

  /** Gen ngoại hình riêng của con cá này (xem look.js). */
  get look() {
    const base = this.state.look || NEUTRAL_LOOK;
    const traits = this.isGrown ? SEX_TRAITS[this.state.sex] : null;
    if (!traits) return base;
    if (this._sexLookBase !== base || this._sexLookSex !== this.state.sex) {
      const out = { ...base };
      for (const [key, mul] of Object.entries(traits)) out[key] = base[key] * mul;
      this._sexLook = out;
      this._sexLookBase = base;
      this._sexLookSex = this.state.sex;
    }
    return this._sexLook;
  }

  get isGrown() {
    return (this.scaleMul ?? 1) >= 1;
  }

  /** Màu cố định theo loài (khớp ảnh); màu người chơi chọn không còn dùng để vẽ. */
  get displayColor() {
    return this.species.tint || this.state.color || "#ffd166";
  }

  bodySize() {
    const sp = this.species;
    const look = this.look;
    const mul = this.scaleMul ?? 1;
    const scale = (0.55 + this.plump * 0.55) * mul;
    const hungerH = 0.85 + (this.state.hunger / 100) * 0.3;
    const tall = sp.tall ?? 1;
    return {
      scale,
      bodyW: 78 * sp.body * scale * look.bodyLen,
      bodyH: 42 * tall * scale * hungerH * look.bodyH,
      eyeMul: (sp.eye ?? 1) * look.eyeSize,
      finMul: sp.fin ?? 1,
      shape: sp.shape || "goldfish",
    };
  }

  /** Miệng theo phần của bodyW / bodyH (x dương = phía mõm), khớp ảnh nếu ảnh đã tải. */
  mouthLocal(shape = this.species.shape || "goldfish") {
    if (getFishSprite(shape)) return SPRITE_META[shape].mouth;
    const m = MOUTH_LOCAL[shape] || MOUTH_LOCAL.goldfish;
    return { x: m.x + this.look.mouthX, y: m.y + this.look.mouthY };
  }

  /** Điểm đeo trang bị (xem GEAR_ANCHORS). */
  gearAnchors(shape = this.species.shape || "goldfish") {
    const base = GEAR_ANCHORS[shape] || GEAR_ANCHORS.goldfish;
    const meta = SPRITE_META[shape] || SPRITE_META.goldfish;
    return { ...base, eyes: meta.eyes, mouth: this.mouthLocal(shape) };
  }

  mouthPos() {
    const { bodyW, bodyH, shape } = this.bodySize();
    const m = this.mouthLocal(shape);
    return {
      x: this.x + this.facing * bodyW * m.x,
      y: this.y + bodyH * m.y,
    };
  }

  triggerChomp() {
    this.chompT = 0.42;
    this.wiggleBoost = Math.max(this.wiggleBoost, 3.5);
    this.react("eating", 0.9);
  }

  get mouthOpen() {
    if (this.chompT <= 0) return 0;
    const p = 1 - this.chompT / 0.42;
    if (p < 0.28) return p / 0.28;
    if (p < 0.58) return 1;
    return Math.max(0, 1 - (p - 0.58) / 0.42);
  }

  get species() {
    return SPECIES.find((s) => s.id === this.state.species) || SPECIES[0];
  }

  get energy() {
    const h = this.state.hunger / 100;
    const m = this.state.mood / 100;
    const raw = h * 0.72 + m * 0.28;
    if (h < 0.28) return Math.max(0.04, raw * 0.45);
    if (h > 0.7 && m > 0.65) return Math.min(1, raw * 1.15);
    return Math.max(0.08, raw);
  }

  get isLively() {
    return this.state.hunger > 65 && this.state.mood > 55;
  }

  get isSluggish() {
    return this.state.hunger < 32;
  }

  get plump() {
    const hungerFactor = 0.72 + (this.state.hunger / 100) * 0.38;
    return this.state.growth * hungerFactor;
  }

  get expression() {
    const hunger = this.state.hunger;
    if (hunger < 25) return "hungry";
    const emotion = getEmotion(this.state.mood);
    if (emotion === "happy") return "happy";
    if (emotion === "sad") return "sad";
    return "neutral";
  }

  get emotion() {
    return getEmotion(this.state.mood);
  }

  sneeze() {
    if (this.sneezeT > 0) return false;
    this.sneezeT = 0.7;
    this.blink = 0.4;
    this.chompT = 0.28;
    this.wiggleBoost = Math.max(this.wiggleBoost, 3);
    this.vx -= this.facing * 86;
    this.vy -= 18;
    return true;
  }

  setTarget(x, y, mode = "seek") {
    this.targetX = x;
    this.targetY = y;
    this.mode = mode;
  }

  clearTarget(mode = "wander") {
    this.targetX = null;
    this.targetY = null;
    this.mode = mode;
  }

  update(dt, bounds, world) {
    const energy = this.energy;
    this.phase += dt * (3.2 + energy * 7 + this.wiggleBoost);
    this.wiggleBoost = Math.max(0, this.wiggleBoost - dt * 2);
    this.bob += dt * (0.7 + energy * 1.8);

    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      const sleepy = this.reaction === "sleepy";
      this.blink = sleepy ? 0.34 : 0.12;
      this.blinkT = sleepy
        ? 1.2 + Math.random() * 1.8
        : !this.blinkAgain && Math.random() < 0.2
          ? 0.22
          : 2.5 + Math.random() * 4;
      this.blinkAgain = !sleepy && this.blinkT < 0.5;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt);
    if (this.chompT > 0) this.chompT = Math.max(0, this.chompT - dt);
    if (this.sneezeT > 0) {
      this.sneezeT = Math.max(0, this.sneezeT - dt);
      this.blink = Math.max(this.blink, 0.08);
    }
    if (this.restT > 0) this.restT = Math.max(0, this.restT - dt);
    this.updateFace(dt);

    const seekBoost =
      this.mode === "seek" || this.mode === "return" || this.mode === "follow"
        ? 1.45
        : 1;
    let maxSpeed = (28 + energy * 210) * seekBoost;
    if (this.isLively) maxSpeed *= 1.25;
    if (this.isSluggish) maxSpeed *= 0.45;
    if (this.brain) {
      const p = this.brain.p;
      maxSpeed *= seekBoost > 1 ? p.seek : p.speed;
    }

    if (this.askHold) {
      this.restT = 0;
      this.vx *= Math.pow(0.02, dt);
      this.vy *= Math.pow(0.02, dt);
      this.vy += Math.sin(this.bob * 2) * 4 * dt;
    } else if (this.targetX != null) {
      this.restT = 0;
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredVx = (dx / dist) * maxSpeed;
      const desiredVy = (dy / dist) * maxSpeed * 0.95;
      this.vx += (desiredVx - this.vx) * Math.min(1, dt * 3.2);
      this.vy += (desiredVy - this.vy) * Math.min(1, dt * 3.2);
      if (dist < 18) {
        this.vx *= 0.7;
        this.vy *= 0.7;
      }
    } else {
      this.updateWander(dt, bounds, maxSpeed, energy, world);
      this.applyFlock(dt, world, maxSpeed);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const padX = Math.max(40, bounds.w * 0.05);
    const padY = Math.max(36, bounds.h * 0.06);
    if (this.x < padX) {
      this.x = padX;
      this.vx = Math.abs(this.vx) * 0.75;
    }
    if (!this.departing && this.x > bounds.w - padX) {
      this.x = bounds.w - padX;
      this.vx = -Math.abs(this.vx) * 0.75;
    }
    if (this.y < padY) {
      this.y = padY;
      this.vy = Math.abs(this.vy) * 0.75;
    }
    const bottom = Math.max(padY, 72);
    if (this.y > bounds.h - bottom) {
      this.y = bounds.h - bottom;
      this.vy = -Math.abs(this.vy) * 0.75;
    }

    if (Math.abs(this.vx) > 6) this.facing = this.vx >= 0 ? 1 : -1;
  }

  applyFlock(dt, world, maxSpeed) {
    if (!this.brain || !world || this.departing || this.dependent) return;
    const { ax, ay } = this.brain.steer(world);
    this.vx += ax * dt;
    this.vy += ay * dt;
    const limit = maxSpeed * 1.1 + 12;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > limit) {
      this.vx = (this.vx / speed) * limit;
      this.vy = (this.vy / speed) * limit;
    }
  }

  updateWander(dt, bounds, maxSpeed, energy, world) {
    if (this.isSluggish && this.restT <= 0 && Math.random() < dt * 0.35) {
      this.restT = 1.8 + Math.random() * 3.2;
      this.wanderTx = null;
      this.wanderTy = null;
    }

    if (this.restT > 0) {
      this.vx *= Math.pow(0.08, dt);
      this.vy *= Math.pow(0.08, dt);
      this.vy += Math.sin(this.bob * 2) * 4 * dt;
      return;
    }

    this.wanderRetarget -= dt;
    const useBrain = !!(this.brain && world);
    if (useBrain) this.brain.tick(dt);
    const needTarget =
      this.wanderTx == null ||
      this.wanderRetarget <= 0 ||
      Math.hypot(this.x - this.wanderTx, this.y - this.wanderTy) < 28;

    if (needTarget) {
      if (useBrain) {
        this.brain.choose(world, bounds);
      } else {
        const padX = Math.max(40, bounds.w * 0.05);
        const padY = Math.max(36, bounds.h * 0.06);
        const bottom = Math.max(padY, 72);
        const spanX = Math.max(24, bounds.w - padX * 2);
        const spanY = Math.max(24, bounds.h - bottom - padY);
        this.wanderTx = padX + Math.random() * spanX;
        this.wanderTy = padY + Math.random() * spanY;
        this.wanderRetarget = this.isLively
          ? 1.6 + Math.random() * 2.2
          : this.isSluggish
            ? 2.6 + Math.random() * 2.2
            : 2 + Math.random() * 2.2;
      }
    }

    const cruiseMul = useBrain ? this.brain.cruise : 1;
    const dx = this.wanderTx - this.x;
    const dy = this.wanderTy - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const cruise = maxSpeed * (0.4 + energy * 0.6) * cruiseMul;
    const desiredVx = (dx / dist) * cruise;
    const desiredVy = (dy / dist) * cruise * 0.9;
    const steer = this.isLively ? 2.8 : this.isSluggish ? 1.4 : 2.1;
    this.vx += (desiredVx - this.vx) * Math.min(1, dt * steer);
    this.vy += (desiredVy - this.vy) * Math.min(1, dt * steer);

    const speed = Math.hypot(this.vx, this.vy);
    const cap = maxSpeed * (this.isLively ? 0.95 : 0.35 + energy * 0.55) * cruiseMul;
    if (speed > cap) {
      this.vx = (this.vx / speed) * cap;
      this.vy = (this.vy / speed) * cap;
    }
  }

  draw(ctx) {
    const { bodyW, bodyH, shape } = this.bodySize();
    const und = Math.sin(this.phase) * (2.6 + this.energy * 3.8);
    const pitch = Math.atan2(this.vy, Math.abs(this.vx) + 20) * 0.32;
    const sneeze = this.sneezeT > 0 ? Math.sin((1 - this.sneezeT / 0.7) * Math.PI) : 0;
    const pal = paletteFor(shape, this.displayColor);
    const flap = Math.sin(this.phase * 1.15) * (0.16 + this.energy * 0.22);

    ctx.save();
    if (this.departing) {
      ctx.globalAlpha *= Math.max(0, 1 - (this.leaveT || 0) / 2.6);
    }
    ctx.translate(
      this.x - sneeze * this.facing * 8,
      this.y + Math.sin(this.bob) * (2 + this.energy * 2.4)
    );
    ctx.scale(this.facing, 1);
    ctx.rotate(pitch + sneeze * 0.38);

    // Bóng mềm dưới thân cá (giống Insaniquarium)
    ctx.save();
    ctx.translate(0, bodyH * 0.78);
    ctx.scale(1, 0.24);
    const sh = ctx.createRadialGradient(0, 0, bodyW * 0.1, 0, 0, bodyW * 0.65);
    sh.addColorStop(0, "rgba(8,40,65,0.26)");
    sh.addColorStop(1, "rgba(8,40,65,0)");
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyW * 0.65, bodyH * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = sh;
    ctx.fill();
    ctx.restore();

    const sprite = getFishSprite(shape);
    if (sprite) {
      // Co giãn nhẹ theo nhịp bơi (ảnh liền nên vây không vẫy riêng được)
      const s = Math.sin(this.phase) * (0.025 + this.energy * 0.02);
      const w = bodyW * (1 + s);
      const h = bodyH * (1 - s * 0.6);
      const meta = SPRITE_META[shape];
      const [bx, by, bl, bh] = meta.box;
      ctx.save();
      ctx.imageSmoothingQuality = "high";
      // Ảnh quay mặt sang trái: lật ngang để mõm về phía +x như hệ tọa độ của cá
      ctx.scale(-w / bl, h / bh);
      ctx.drawImage(sprite, -(bx + bl / 2), -(by + bh / 2));
      ctx.restore();
      this.paintSpriteFace(ctx, meta, w, h);
    } else {
      const spec = styledSpec(SPECIES_ART[shape] || SPECIES_ART.goldfish, this.look);
      const blinking = this.blink > 0;
      const protrude = !!spec.far.out && (!blinking || spec.far.peek);
      if (protrude) {
        this.paintEye(ctx, spec.far, bodyW, bodyH, pal, spec.eye, false, false);
      }
      spec.backFins(ctx, bodyW, bodyH, und, flap, pal, this.look, this.phase);
      this.paintBody(ctx, spec, bodyW, bodyH, pal);
      this.paintFace(ctx, spec, bodyW, bodyH, pal, protrude);
      spec.pectoral(ctx, bodyW, bodyH, flap, pal, this.look, this.phase);
    }

    if (this.state.gear) {
      paintFishGear(ctx, this.state.gear, this.gearAnchors(shape), bodyW, bodyH, {
        t: this.phase * 0.25,
      });
    }

    if (this.carrying) {
      const m = this.mouthLocal(shape);
      const mx = bodyW * m.x;
      const my = bodyH * m.y;
      const r = Math.max(6, bodyH * 0.12);
      const pg = ctx.createRadialGradient(mx - r * 0.3, my - r * 0.3, r * 0.1, mx, my, r);
      pg.addColorStop(0, "#fff2a6");
      pg.addColorStop(1, "#f59e0b");
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
      strokeOutline(ctx, pal.ink, 1.8);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawSneeze(ctx) {
    if (this.sneezeT <= 0.28) return;
    const { bodyW, bodyH, shape } = this.bodySize();
    const sneeze = Math.sin((1 - this.sneezeT / 0.7) * Math.PI);
    const pitch = Math.atan2(this.vy, Math.abs(this.vx) + 20) * 0.32;
    ctx.save();
    ctx.translate(
      this.x - sneeze * this.facing * 8,
      this.y + Math.sin(this.bob) * (2 + this.energy * 2.4)
    );
    ctx.scale(this.facing, 1);
    ctx.rotate(pitch + sneeze * 0.38);
    this.paintSneeze(ctx, this.mouthLocal(shape), bodyW, bodyH);
    ctx.restore();
  }

  /**
   * Mặt cá đã vẽ sẵn trong ảnh; chỉ vẽ đè khi nét mặt khác mặt cười mặc định:
   * mí mắt (chớp, nháy, buồn ngủ, sụp mí), miệng há (ăn, hắt hơi, ngạc nhiên),
   * miệng mếu (buồn, đói, sợ), nước mắt và mồ hôi.
   */
  paintSpriteFace(ctx, meta, w, h) {
    const f = this.face;
    const ink = meta.ink;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    meta.eyes.forEach((e, i) => {
      const winking = i === 0 && this.winkT > 0;
      const closed = this.blink > 0 || winking || f.lid > 0.93;
      const lid = closed ? 1 : f.lid;
      if (lid < 0.08) return;
      const ex = w * e.x;
      const ey = h * e.y;
      const pad = e.pad ?? 1.12;
      const rx = w * e.rx * pad;
      const ry = h * e.ry * pad;
      const edge = ey - ry + 2 * ry * lid;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = e.skin;
      ctx.fillRect(ex - rx, ey - ry, rx * 2, edge - (ey - ry));
      ctx.restore();

      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.4, ry * 0.2);
      ctx.beginPath();
      if (closed) {
        // Vui thì nhắm cong lên (^), bình thường cong xuống
        const smile = f.lidLow > 0.35 || winking;
        ctx.moveTo(ex - rx * 0.85, ey);
        ctx.quadraticCurveTo(ex, ey + (smile ? -ry * 0.65 : ry * 0.4), ex + rx * 0.85, ey);
      } else {
        const half = rx * Math.sqrt(Math.max(0, 1 - ((edge - ey) / ry) ** 2));
        ctx.moveTo(ex - half, edge);
        ctx.lineTo(ex + half, edge);
      }
      ctx.stroke();
    });

    const m = meta.mouth;
    const mx = w * m.x;
    const my = h * m.y;
    const mw = Math.max(w * m.w, w * 0.045);
    const mh = Math.max(h * m.h, h * 0.06);
    const open = Math.max(this.mouthOpen, f.mouthOpen);
    const frown = f.mouthCurve < -0.3;
    if (open > 0.15 || frown) {
      // Che miệng cười vẽ sẵn bằng màu da, mép mờ dần
      const { r, g, b } = hexToRgb(m.skin);
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(w * m.w * 1.5, h * m.h * 1.5);
      const patch = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      patch.addColorStop(0, `rgba(${r},${g},${b},1)`);
      patch.addColorStop(0.72, `rgba(${r},${g},${b},1)`);
      patch.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fillStyle = patch;
      ctx.fill();
      ctx.restore();

      if (open > 0.15) {
        const rw = mw * (0.7 + 0.5 * open);
        const rh = mh * (0.4 + 0.9 * open);
        ctx.beginPath();
        ctx.ellipse(mx, my, rw, rh, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#3a1012";
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(mx, my + rh * 0.45, rw * 0.65, rh * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ff7a90";
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.ellipse(mx, my, rw, rh, 0, 0, Math.PI * 2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(1.2, rh * 0.18);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.9, my + mh * 0.35);
        ctx.quadraticCurveTo(mx, my - mh * 0.6, mx + mw * 0.9, my + mh * 0.35);
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(1.5, h * 0.035);
        ctx.stroke();
      }
    }

    const n = meta.eyes[0];
    const nex = w * n.x;
    const ney = h * n.y;
    const nrx = w * n.rx;
    const nry = h * n.ry;
    if (f.tear > 0.25) {
      const p = (this.faceClock * 0.55) % 1;
      const fade = p < 0.15 ? p / 0.15 : 1 - ((p - 0.15) / 0.85) * 0.7;
      paintDrop(ctx, nex + nrx * 0.15, ney + nry * 0.7 + p * nry * 1.6, Math.max(nry * 0.3, h * 0.04), f.tear * fade);
    }
    if (f.sweat > 0.25) {
      const p = (this.faceClock * 0.7) % 1;
      paintDrop(ctx, nex - nrx * 1.35, ney - nry * 1.9 + p * nry * 0.7, Math.max(nry * 0.32, h * 0.045), f.sweat * (1 - p * 0.6));
    }
  }

  paintSneeze(ctx, mouth, w, h) {
    const p = 1 - this.sneezeT / 0.7;
    const burst = Math.sin(Math.min(1, p / 0.45) * Math.PI);
    const mx = w * mouth.x;
    const my = h * mouth.y;
    for (let i = 0; i < 5; i++) {
      const ang = -0.7 + i * 0.32;
      const dist = (8 + i * 5) * (0.25 + burst);
      ctx.beginPath();
      ctx.arc(
        mx + Math.cos(ang) * dist,
        my + Math.sin(ang) * dist * 0.55,
        1.4 + burst * 2.1,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(232, 246, 255, ${0.4 + burst * 0.5})`;
      ctx.fill();
    }
  }

  /**
   * Thân cá có chiều sâu 3D mềm mại kiểu hoạt hình Disney / Insaniquarium:
   * - Radial gradient từ vùng sáng trán/lưng xuống bụng sáng ấm
   * - Hoa văn đặc trưng từng loài (clipped trong thân)
   * - Bóng rim tối nhẹ dưới bụng để tạo độ tròn
   * - Vệt sáng bóng (glossy specular highlight) cong mềm trên lưng
   * - Đường viền mảnh màu nâu đậm / xanh đậm thay vì đen gắt
   */
  paintBody(ctx, spec, w, h, pal) {
    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();

    const g = ctx.createRadialGradient(w * 0.14, -h * 0.24, w * 0.06, 0, h * 0.04, w * 0.72);
    g.addColorStop(0, pal.hi);
    g.addColorStop(0.42, pal.body);
    g.addColorStop(0.82, pal.midDeep);
    g.addColorStop(1, pal.belly);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();
    ctx.clip();

    // Hoa văn riêng từng loài
    spec.markings(ctx, w, h, pal);

    // Ánh sáng bụng dịu nhẹ
    const bellyGlow = ctx.createRadialGradient(w * 0.05, h * 0.42, w * 0.05, w * 0.02, h * 0.45, w * 0.5);
    bellyGlow.addColorStop(0, "rgba(255,255,245,0.34)");
    bellyGlow.addColorStop(1, "rgba(255,255,245,0)");
    ctx.fillStyle = bellyGlow;
    ctx.fillRect(-w * 0.6, 0, w * 1.2, h * 0.65);

    // Bóng tròn phía dưới & sau thân (ambient occlusion)
    const rimShade = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.55);
    rimShade.addColorStop(0, "rgba(255,255,255,0.14)");
    rimShade.addColorStop(0.55, "rgba(0,0,0,0)");
    rimShade.addColorStop(1, "rgba(15,28,45,0.18)");
    ctx.fillStyle = rimShade;
    ctx.fillRect(-w * 0.65, -h * 0.65, w * 1.3, h * 1.3);

    // Vệt bóng nước cong mềm trên trán/lưng (Disney gloss)
    ctx.save();
    ctx.translate(w * 0.1, -h * 0.28);
    ctx.rotate(-0.26);
    const gloss = ctx.createLinearGradient(0, -h * 0.12, 0, h * 0.12);
    gloss.addColorStop(0, "rgba(255,255,255,0.52)");
    gloss.addColorStop(1, "rgba(255,255,255,0.04)");
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.22, h * 0.095, 0, 0, Math.PI * 2);
    ctx.fillStyle = gloss;
    ctx.fill();
    ctx.restore();

    // Đốm sáng nhỏ phụ cạnh vệt bóng chính
    ctx.beginPath();
    ctx.ellipse(-w * 0.16, -h * 0.28, w * 0.045, h * 0.032, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fill();

    ctx.restore();

    // Viền thân mềm mại hơn (không quá dày)
    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();
    strokeOutline(ctx, pal.ink, Math.max(2, h * 0.055));
    ctx.stroke();
  }

  paintFace(ctx, spec, w, h, pal, farAlready) {
    const f = this.face;
    const look = this.look;
    const open = Math.max(this.mouthOpen, f.mouthOpen);
    if (!farAlready && !spec.far.hide) {
      this.paintEye(ctx, spec.far, w, h, pal, spec.eye, false, false);
    }
    this.paintEye(ctx, spec.near, w, h, pal, spec.eye, false, true);

    // Lông mày biểu cảm mềm mại
    const slant = faceSlant(f, look);
    for (const [eye, isNear] of [
      [spec.far, false],
      [spec.near, true],
    ]) {
      if (eye.hide || eye.nobrow) continue;
      const ex = w * eye.x;
      const ey = h * eye.y;
      const er = h * eye.ry * f.eyeScale;
      const lift = f.browLift + (isNear ? f.browNear : 0);
      const baseY = ey - er * (1.26 + 0.52 * lift);
      const backY = baseY - slant * er * 0.48;
      const frontY = baseY + slant * er * 0.48;
      const arch = Math.max(0.14, 0.48 * (1 + 0.35 * lift));
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.62, backY);
      ctx.quadraticCurveTo(ex, (backY + frontY) / 2 - er * arch, ex + er * 0.72, frontY);
      ctx.strokeStyle = pal.brow || pal.ink;
      ctx.lineWidth = Math.max(1.8, er * 0.16);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Má hồng dạng gradient tỏa mềm (blush)
    const blushA = Math.min(0.85, 0.44 * f.blush * look.blush);
    if (blushA > 0.02) {
      for (const b of spec.blush) {
        const bx = w * b.x;
        const by = h * b.y;
        const brx = w * b.rx;
        const bry = h * b.ry;
        const bg = ctx.createRadialGradient(bx, by, 1, bx, by, Math.max(brx, bry));
        bg.addColorStop(0, `rgba(255,115,150,${blushA})`);
        bg.addColorStop(1, "rgba(255,115,150,0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(bx, by, brx, bry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nước mắt và mồ hôi
    const n = spec.near;
    const nrx = w * n.rx * f.eyeScale;
    const nry = h * n.ry * f.eyeScale;
    const nex = w * n.x;
    const ney = h * n.y;
    if (f.tear > 0.25) {
      const p = (this.faceClock * 0.55) % 1;
      const fade = p < 0.15 ? p / 0.15 : 1 - ((p - 0.15) / 0.85) * 0.7;
      paintDrop(ctx, nex + nrx * 0.15, ney + nry * 0.7 + p * nry * 1.6, Math.max(nry * 0.3, h * 0.04), f.tear * fade);
    }
    if (f.sweat > 0.25) {
      const p = (this.faceClock * 0.7) % 1;
      paintDrop(ctx, nex - nrx * 1.35, ney - nry * 1.9 + p * nry * 0.7, Math.max(nry * 0.32, h * 0.045), f.sweat * (1 - p * 0.6));
    }

    // Miệng
    const mx = w * spec.mouth.x;
    const my = h * spec.mouth.y;
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(look.mouthSize, look.mouthSize);
    ctx.translate(-mx, -my);
    this.paintMouth(ctx, spec, w, h, pal, open);
    ctx.restore();
  }

  /**
   * Mắt hoạt hình Disney / Insaniquarium:
   * - Tròng trắng hơi ngả xanh/ấm tạo chiều sâu
   * - Mống mắt to tròn có gradient sâu và viền mí trên dày duyên dáng
   * - Đốm sáng kép + tia sao khi hào hứng
   */
  paintEye(ctx, eye, w, h, pal, kind, ignoreBlink, isNear = false) {
    const f = this.face;
    const ex = w * eye.x;
    const ey = h * eye.y;
    const rx = w * eye.rx * f.eyeScale;
    const ry = h * eye.ry * f.eyeScale;
    const winking = isNear && this.winkT > 0;
    const closed = (!ignoreBlink && this.blink > 0) || winking || f.lid > 0.93;

    if (closed) {
      const smile = f.lidLow > 0.35 || winking;
      ctx.beginPath();
      ctx.moveTo(ex - rx * 0.95, ey);
      const bow = smile ? -ry * 0.58 : ry * 0.38;
      ctx.quadraticCurveTo(ex, ey + bow, ex + rx * 0.95, ey);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(2.2, ry * 0.28);
      ctx.lineCap = "round";
      ctx.stroke();
      return;
    }

    const g = lidGeom(f, faceSlant(f, this.look), ex, ey, rx, ry);
    const twinkle = 0.85 + 0.15 * Math.sin(this.faceClock * 6);

    ctx.save();
    clipEye(ctx, ex, ey, rx, ry, g, true);

    // Tròng trắng có bóng nhẹ phía trên
    const sclera = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry);
    sclera.addColorStop(0, "#eef5ff");
    sclera.addColorStop(0.28, "#ffffff");
    sclera.addColorStop(1, "#fffef8");
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = sclera;
    ctx.fill();

    // Mống mắt to tròn kiểu Disney
    const iris = kind === "anime"
      ? { light: "#ffd29d", mid: "#8c4a27", dark: "#2b1208" }
      : pal.iris;
    const dil = 1 + (f.pupil - 1) * 0.12;
    const irRatio = kind === "bean" ? 0.68 : kind === "anime" ? 0.72 : 0.66;
    const irx = rx * irRatio * dil;
    const iry = ry * irRatio * dil;
    const ox = f.gazeX * Math.max(0, rx - irx) * 0.85;
    const oy = f.gazeY * Math.max(0, ry - iry) * 0.85;
    const cx = ex + ox;
    const cy = ey + oy;

    const ig = ctx.createRadialGradient(
      cx - irx * 0.18,
      cy + iry * 0.22,
      irx * 0.08,
      cx,
      cy,
      Math.max(irx, iry)
    );
    ig.addColorStop(0, iris.light);
    ig.addColorStop(0.48, iris.mid);
    ig.addColorStop(1, iris.dark);

    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.03, irx, iry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();

    // Đồng tử đen sâu
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.04, irx * 0.54 * f.pupil, iry * 0.54 * f.pupil, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#120c14";
    ctx.fill();

    // Đốm sáng kép (highlight) kiểu hoạt hình
    const gx = cx;
    const gy = cy;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(
      gx - irx * 0.34,
      gy - iry * 0.32,
      irx * 0.32 * (1 + 0.25 * f.sparkle),
      iry * 0.26 * (1 + 0.25 * f.sparkle),
      -0.35,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.beginPath();
    ctx.arc(gx + irx * 0.3, gy + iry * 0.28, Math.max(1.2, irx * 0.14), 0, Math.PI * 2);
    ctx.fill();

    if (f.sparkle > 0.25) {
      starPath(ctx, gx + irx * 0.34, gy - iry * 0.22, irx * 0.32 * f.sparkle * twinkle);
      ctx.fill();
    }

    ctx.restore();

    // Viền mắt mảnh mượt + mí trên dày nhẹ tạo thần thái đáng yêu
    ctx.save();
    clipEye(ctx, ex, ey, rx, ry, g, false);
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    strokeOutline(ctx, pal.ink, Math.max(1.5, ry * 0.11));
    ctx.stroke();

    // Mi trên dày nhẹ (eyelash arc)
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
    strokeOutline(ctx, pal.ink, Math.max(2.1, ry * 0.18));
    ctx.stroke();
    ctx.restore();

    strokeLids(ctx, pal, ex, ey, rx, ry, g);

    // Hàng mi nhỏ cho cá mún (blob) hoặc mắt gần anime
    if (kind === "anime") {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(1.5, ry * 0.1);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex + rx * 0.68, ey - ry * 0.35);
      ctx.quadraticCurveTo(ex + rx * 1.15, ey - ry * 0.62, ex + rx * 1.02, ey - ry * 0.08);
      ctx.stroke();
    }
  }

  paintMouth(ctx, spec, w, h, pal, open) {
    const f = this.face;
    const mx = w * spec.mouth.x;
    const my = h * spec.mouth.y;
    const c = f.mouthCurve;
    const mw = f.mouthW;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (open > 0.05) {
      const rw = w * (0.032 + 0.085 * open) * mw;
      const rh = h * (0.026 + 0.135 * open);
      ctx.beginPath();
      if (c > 0.5) {
        ctx.ellipse(mx, my - rh * 0.28, rw * 1.08, rh * 1.2, 0.1, 0, Math.PI);
        ctx.closePath();
      } else {
        ctx.ellipse(mx, my, rw, rh, 0.15, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#3b121b";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(mx, my + rh * 0.38, rw * 0.62, rh * 0.48, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7c94";
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      if (c > 0.5) {
        ctx.ellipse(mx, my - rh * 0.28, rw * 1.08, rh * 1.2, 0.1, 0, Math.PI);
        ctx.closePath();
      } else {
        ctx.ellipse(mx, my, rw, rh, 0.15, 0, Math.PI * 2);
      }
      strokeOutline(ctx, pal.ink, 1.9);
      ctx.stroke();
      return;
    }

    if (f.tongue > 0.05) {
      const t = f.tongue;
      ctx.beginPath();
      ctx.ellipse(mx + w * 0.015, my + h * 0.03 + h * 0.05 * t, w * 0.03, h * 0.02 + h * 0.05 * t, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff6b78";
      ctx.fill();
      strokeOutline(ctx, pal.ink, 1.5);
      ctx.stroke();
    }

    const lineW = Math.max(1.9, h * 0.04);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lineW;

    if (c > 0.6) {
      const s = mw * (0.9 + 0.25 * Math.min(1, (c - 0.6) / 0.5));
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(s, s);
      ctx.translate(-mx, -my);
      ctx.lineWidth = lineW / s;
      this.paintHappyMouth(ctx, spec.mouth.happy, mx, my, w, h, pal);
      ctx.restore();
      return;
    }

    const hw = w * 0.052 * mw;
    const y0 = my + Math.max(0, -c) * h * 0.045 - c * h * 0.016;
    ctx.beginPath();
    ctx.moveTo(mx - hw, y0);
    ctx.quadraticCurveTo(mx, y0 + c * h * 0.13, mx + hw, y0);
    ctx.stroke();
  }

  paintHappyMouth(ctx, style, mx, my, w, h, pal) {
    ctx.beginPath();
    if (style === "u") {
      ctx.arc(mx, my - h * 0.02, w * 0.052, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    } else if (style === "wide") {
      ctx.moveTo(mx + w * 0.075, my - h * 0.02);
      ctx.quadraticCurveTo(mx, my + h * 0.095, mx - w * 0.055, my + h * 0.01);
      ctx.stroke();
    } else if (style === "c") {
      ctx.arc(mx + w * 0.018, my, w * 0.038, 0.2 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
    } else if (style === "tri") {
      ctx.moveTo(mx - w * 0.02, my - h * 0.02);
      ctx.quadraticCurveTo(mx + w * 0.04, my, mx + w * 0.065, my + h * 0.02);
      ctx.quadraticCurveTo(mx + w * 0.02, my + h * 0.08, mx - w * 0.01, my + h * 0.055);
      ctx.closePath();
      ctx.fillStyle = "#3b121b";
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.ellipse(mx, my, w * 0.052, h * 0.065, -0.35, 0, Math.PI * 2);
      ctx.fillStyle = "#3b121b";
      ctx.fill();
      ctx.stroke();
    }
  }

  drawEmotes(ctx) {
    if (!FACE_EMOTES.enabled || this.departing) return;
    const r = this.reaction;
    if (r !== "sleepy" && r !== "surprised" && r !== "excited") return;
    const { bodyW, bodyH } = this.bodySize();
    const hx = this.x + this.facing * bodyW * 0.28;
    const hy = this.y - bodyH * 0.78;
    const t = this.faceClock;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (r === "sleepy") {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.4 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
        ctx.font = `bold ${Math.round(8 + p * 8)}px sans-serif`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(30,70,120,0.7)";
        const x = hx + this.facing * p * 16;
        const y = hy - p * 26;
        ctx.strokeText("Z", x, y);
        ctx.fillStyle = "#fff";
        ctx.fillText("Z", x, y);
      }
    } else if (r === "surprised") {
      const y = hy - 6 - Math.abs(Math.sin(t * 14)) * 3;
      ctx.font = "bold 17px sans-serif";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(120,40,10,0.75)";
      ctx.strokeText("!", hx, y);
      ctx.fillStyle = "#ffd23f";
      ctx.fillText("!", hx, y);
    } else {
      for (let i = 0; i < 2; i++) {
        const a = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.4);
        ctx.globalAlpha = a * Math.max(0.3, this.face.sparkle);
        ctx.fillStyle = "#fff6b0";
        ctx.strokeStyle = "rgba(200,140,20,0.6)";
        ctx.lineWidth = 1;
        starPath(ctx, hx + this.facing * (i ? 20 : -4), hy + (i ? -8 : -18), 3 + a * 3.5);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  snapFace(personalityId = null) {
    const p = personalityId ? PERSONALITIES[personalityId] : this.brain?.p;
    this.reaction = this.pickReaction();
    computeFaceTarget(this.faceT, {
      mood: this.state.mood,
      hunger: this.state.hunger,
      reaction: this.reaction,
      personality: p?.face,
      exag: SPECIES_EXAG[this.species.shape] ?? 1,
    });
    Object.assign(this.face, this.faceT);
  }
}

/* ==================== HELPER HÌNH HỌC MẮT & GIỌT NƯỚC ==================== */

function lidGeom(f, slant, ex, ey, rx, ry) {
  const s = Math.max(-1, Math.min(1, slant)) * 0.6;
  const covBack = Math.min(1, f.lid * (1 - s) + Math.max(0, -slant) * 0.12);
  const covFront = Math.min(1, f.lid * (1 + s) + Math.max(0, slant) * 0.22);
  const g = { cover: false, low: false };
  if (Math.max(covBack, covFront) > 0.07) {
    g.cover = true;
    g.yBack = ey - ry + 2 * ry * covBack;
    g.yFront = ey - ry + 2 * ry * covFront;
  }
  if (f.lidLow > 0.05) {
    g.low = true;
    g.R = rx * 1.3;
    g.cy = ey + ry - f.lidLow * ry * 1.5 + g.R;
  }
  return g;
}

function clipEye(ctx, ex, ey, rx, ry, g, inside) {
  if (inside) {
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
  }
  const x0 = ex - rx * 2.5;
  const y0 = ey - ry * 3;
  const bw = rx * 5;
  const bh = ry * 6;
  if (g.cover) {
    ctx.beginPath();
    ctx.rect(x0, y0, bw, bh);
    ctx.moveTo(ex - rx - 2, ey - ry - 4);
    ctx.lineTo(ex + rx + 2, ey - ry - 4);
    ctx.lineTo(ex + rx + 2, g.yFront);
    ctx.lineTo(ex - rx - 2, g.yBack);
    ctx.closePath();
    ctx.clip("evenodd");
  }
  if (g.low) {
    ctx.beginPath();
    ctx.rect(x0, y0, bw, bh);
    ctx.moveTo(ex + g.R, g.cy);
    ctx.arc(ex, g.cy, g.R, 0, Math.PI * 2);
    ctx.clip("evenodd");
  }
}

function strokeLids(ctx, pal, ex, ey, rx, ry, g) {
  if (!g.cover && !g.low) return;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(1.4, ry * 0.11);
  ctx.lineCap = "round";
  if (g.cover) {
    ctx.beginPath();
    ctx.moveTo(ex - rx - 2, g.yBack);
    ctx.lineTo(ex + rx + 2, g.yFront);
    ctx.stroke();
  }
  if (g.low) {
    ctx.beginPath();
    ctx.arc(ex, g.cy, g.R, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function faceSlant(f, look) {
  return Math.max(-1.3, Math.min(1.3, f.browSlant + look.browTilt * 0.45));
}

function paintDrop(ctx, x, y, r, alpha) {
  if (alpha <= 0.02 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.9);
  ctx.bezierCurveTo(x + r * 0.2, y - r * 1.0, x + r, y - r * 0.5, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * 0.5, x - r * 0.2, y - r * 1.0, x, y - r * 1.9);
  ctx.closePath();
  ctx.fillStyle = "#bfe8ff";
  ctx.fill();
  ctx.strokeStyle = "rgba(50,110,170,0.85)";
  ctx.lineWidth = Math.max(1, r * 0.3);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.1, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.35;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ==================== HELPER VẼ VÂY MỀM MẠI ==================== */

const MOUTH_LOCAL = {
  goldfish: { x: 0.4, y: 0.13 },
  clown: { x: 0.4, y: 0.13 },
  blob: { x: 0.41, y: 0.14 },
  betta: { x: 0.43, y: 0.03 },
  neon: { x: 0.44, y: 0.06 },
};

function styledSpec(spec, look) {
  const shift = (eye) =>
    eye.hide
      ? eye
      : {
          ...eye,
          x: eye.x + look.eyeX,
          y: eye.y + look.eyeY,
          rx: eye.rx * look.eyeSize,
          ry: eye.ry * look.eyeSize,
        };
  return {
    ...spec,
    near: shift(spec.near),
    far: shift(spec.far),
    mouth: {
      ...spec.mouth,
      x: spec.mouth.x + look.mouthX,
      y: spec.mouth.y + look.mouthY,
    },
  };
}

function scaleAbout(ctx, ax, ay, k) {
  ctx.translate(ax, ay);
  ctx.scale(k, k);
  ctx.translate(-ax, -ay);
}

function lobe(ctx, ax, ay, c1x, c1y, tipx, tipy, c2x, c2y) {
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(c1x, c1y, tipx, tipy);
  ctx.quadraticCurveTo(c2x, c2y, ax, ay);
}

function paintFin(ctx, pal, fill, width, path, alpha = 0.92) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.globalAlpha *= alpha; // nhân để không mất hiệu ứng mờ dần khi cá rời bể
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  path();
  strokeOutline(ctx, pal.ink, width * unitK);
  ctx.stroke();
}

function sheerFin(ctx, pal, width, path, alpha = 0.72) {
  paintFin(ctx, pal, pal.fin, width, path, alpha);
}

function makeFinGradient(ctx, x1, y1, x2, y2, c1, c2) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  return g;
}

function drawScales(ctx, w, h, color, alpha = 0.25, rows = 4, cols = 6) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1, h * 0.025);
  const r = Math.max(3, w * 0.055);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = -w * 0.26 + col * r * 1.15 + (row % 2) * (r * 0.55);
      const y = -h * 0.28 + row * r * 0.95;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.65, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function finRays(ctx, segments, color = "rgba(255,255,255,0.52)", width = 1.3) {
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}
/* ==================== TẠO HÌNH 5 LOÀI CÁ (thiết kế mới: Disney / Insaniquarium) ====================
 * Hình dạng lấy từ thiết kế `thietkeca.js` (tọa độ pixel trong "hệ thiết kế" của từng loài).
 * `inUnits` co giãn hệ thiết kế đó theo cỡ thân thực tế của game (w x h), nên cá vẫn
 * lớn / nhỏ / béo / gầy theo tuổi, đói và gen. Chỉ dùng khi ảnh PNG chưa tải xong; màu lấy từ `pal`;
 * mắt, miệng, má hồng do game vẽ (nét mặt, nháy mắt...), chỉ cần cho tọa độ.
 */

/** Hệ số bù độ dày nét khi đang vẽ trong hệ thiết kế (xem inUnits). */
let unitK = 1;
const lw = (n) => n * unitK;

/**
 * Chạy fn trong hệ tọa độ thiết kế (uw x uh là cỡ thân trong thiết kế).
 * `ox` là độ lệch tâm thân theo trục x trong thiết kế (betta).
 */
function inUnits(ctx, w, h, uw, uh, ox, fn) {
  const sx = w / uw;
  const sy = h / uh;
  const prev = unitK;
  unitK = 2 / (sx + sy);
  ctx.save();
  ctx.scale(sx, sy);
  if (ox) ctx.translate(-ox, 0);
  fn();
  ctx.restore();
  unitK = prev;
}

/** Tia vây cong: [x1, y1, cx, cy, x2, y2]. */
function unitRays(ctx, lines, color, alpha = 1, width = 1.2) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw(width);
  ctx.lineCap = "round";
  for (const [x1, y1, cx, cy, x2, y2] of lines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

const NO_EYE = { hide: true, nobrow: true, x: 0, y: 0, rx: 0, ry: 0 };

const SPECIES_ART = {
  /**
   * 1. CÁ VÀNG: thân tròn mũm mĩm, đuôi kép xòe mềm, vây lưng và vây bụng bo tròn.
   * Hệ thiết kế: thân 76 x 56.
   */
  goldfish: {
    eye: "cartoon",
    near: { x: 0.263, y: -0.071, rx: 0.112, ry: 0.152 },
    far: NO_EYE,
    blush: [{ x: 0.237, y: 0.179, rx: 0.105, ry: 0.09 }],
    mouth: { x: 0.4, y: 0.13, happy: "u" },
    body(ctx, w, h) {
      ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    },
    markings() {},
    backFins(ctx, w, h, und, flap, pal, look, phase = 0) {
      const wag = Math.sin(phase) * 6;
      inUnits(ctx, w, h, 76, 56, 0, () => {
        // Đuôi kép
        ctx.save();
        ctx.translate(-32, 0);
        scaleAbout(ctx, 0, 0, look.tailSize);
        ctx.rotate(wag * 0.03);
        const tg = makeFinGradient(ctx, 0, 0, -34, 0, pal.fin, pal.finTip);
        paintFin(ctx, pal, tg, 2, () => {
          ctx.moveTo(0, -2);
          ctx.bezierCurveTo(-16, -24 + wag * 0.4, -30, -28 + wag, -36, -16 + wag);
          ctx.bezierCurveTo(-30, -4 + wag * 0.5, -18, -2, 0, 2);
          ctx.closePath();
        });
        paintFin(ctx, pal, tg, 2, () => {
          ctx.moveTo(0, 2);
          ctx.bezierCurveTo(-18, 22 + wag * 0.4, -28, 30 + wag, -32, 18 + wag);
          ctx.bezierCurveTo(-24, 6 + wag * 0.5, -14, 2, 0, -2);
          ctx.closePath();
        });
        unitRays(
          ctx,
          [
            [-2, -2, -16, -14 + wag * 0.4, -31, -15 + wag],
            [-2, -1, -14, -8 + wag * 0.3, -27, -6 + wag * 0.6],
            [-2, 2, -14, 14 + wag * 0.4, -28, 17 + wag],
          ],
          pal.ink,
          0.35
        );
        ctx.restore();

        // Vây lưng
        ctx.save();
        scaleAbout(ctx, 0, -22, look.dorsalSize);
        paintFin(ctx, pal, pal.fin, 2, () => {
          ctx.moveTo(-18, -22);
          ctx.bezierCurveTo(-12, -40, 8, -44, 16, -24);
          ctx.closePath();
        });
        ctx.restore();

        // Vây bụng dưới
        ctx.save();
        scaleAbout(ctx, 0, 24, look.dorsalSize);
        paintFin(ctx, pal, pal.fin, 2, () => {
          ctx.moveTo(-6, 24);
          ctx.bezierCurveTo(-10, 42, 4, 42, 6, 22);
          ctx.closePath();
        });
        ctx.restore();
      });
    },
    pectoral(ctx, w, h, flap, pal, look, phase = 0) {
      inUnits(ctx, w, h, 76, 56, 0, () => {
        ctx.translate(4, 10);
        ctx.scale(look.pectoralSize, look.pectoralSize);
        ctx.rotate(Math.sin(phase + 1) * 0.22);
        paintFin(ctx, pal, pal.finTip, 1.6, () => {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-10, 14, -22, 16, -18, 4);
          ctx.bezierCurveTo(-12, -2, -4, -2, 0, 0);
        });
      });
    },
  },

  /**
   * 2. CÁ HỀ: thân oval, 3 sọc trắng viền đậm, đuôi quạt tròn.
   * Hệ thiết kế: thân 70 x 48.
   */
  clown: {
    eye: "cartoon",
    near: { x: 0.3, y: -0.083, rx: 0.111, ry: 0.1625 },
    far: NO_EYE,
    blush: [{ x: 0.271, y: 0.167, rx: 0.086, ry: 0.083 }],
    mouth: { x: 0.4, y: 0.13, happy: "wide" },
    body(ctx, w, h) {
      ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    },
    markings(ctx, w, h, pal) {
      inUnits(ctx, w, h, 70, 48, 0, () => {
        const stripe = (x, width, bend) => {
          ctx.beginPath();
          ctx.moveTo(x, -30);
          ctx.quadraticCurveTo(x + bend, 0, x, 30);
          ctx.lineTo(x + width, 30);
          ctx.quadraticCurveTo(x + width + bend, 0, x + width, -30);
          ctx.closePath();
          ctx.fillStyle = "#fffdf7";
          ctx.fill();
          ctx.lineWidth = lw(2.8);
          ctx.strokeStyle = pal.ink;
          ctx.lineJoin = "round";
          ctx.stroke();
        };
        stripe(10, 9, -6); // sọc đầu
        stripe(-11, 10, -4); // sọc giữa
        stripe(-29, 7, -3); // sọc đuôi
      });
    },
    backFins(ctx, w, h, und, flap, pal, look, phase = 0) {
      const wag = Math.sin(phase * 1.1) * 5;
      inUnits(ctx, w, h, 70, 48, 0, () => {
        // Đuôi tròn
        ctx.save();
        ctx.translate(-30, 0);
        scaleAbout(ctx, 0, 0, look.tailSize);
        ctx.rotate(wag * 0.03);
        paintFin(ctx, pal, pal.fin, 3.5, () => {
          ctx.moveTo(0, -6);
          ctx.bezierCurveTo(-14, -20 + wag, -26, -18 + wag, -26, wag);
          ctx.bezierCurveTo(-26, 18 + wag, -14, 20 + wag, 0, 6);
          ctx.closePath();
        });
        ctx.restore();

        // Vây lưng
        ctx.save();
        scaleAbout(ctx, 0, -20, look.dorsalSize);
        paintFin(ctx, pal, pal.fin, 3, () => {
          ctx.moveTo(-16, -20);
          ctx.bezierCurveTo(-10, -35, 10, -36, 16, -20);
          ctx.closePath();
        });
        ctx.restore();

        // Vây bụng dưới
        ctx.save();
        scaleAbout(ctx, 0, 22, look.dorsalSize);
        paintFin(ctx, pal, pal.fin, 3, () => {
          ctx.moveTo(-4, 22);
          ctx.bezierCurveTo(-8, 34, 6, 34, 8, 20);
          ctx.closePath();
        });
        ctx.restore();
      });
    },
    pectoral(ctx, w, h, flap, pal, look, phase = 0) {
      inUnits(ctx, w, h, 70, 48, 0, () => {
        ctx.translate(4, 10);
        ctx.scale(look.pectoralSize, look.pectoralSize);
        ctx.rotate(Math.sin(phase * 1.1 + 1) * 0.25);
        paintFin(ctx, pal, pal.fin, 2.4, () => {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-6, 14, -18, 14, -14, 2);
          ctx.closePath();
        });
      });
    },
  },

  /**
   * 3. CÁ MÚN (platy): thân bầu bĩnh, đốm đen ở gốc đuôi, đuôi tam giác bo tròn.
   * Hệ thiết kế: thân 64 x 44.
   */
  blob: {
    eye: "cartoon",
    near: { x: 0.281, y: -0.091, rx: 0.1125, ry: 0.164 },
    far: NO_EYE,
    blush: [{ x: 0.25, y: 0.159, rx: 0.094, ry: 0.09 }],
    mouth: { x: 0.41, y: 0.14, happy: "c" },
    body(ctx, w, h) {
      ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    },
    markings(ctx, w, h, pal) {
      inUnits(ctx, w, h, 64, 44, 0, () => {
        // Ba đốm đen đặc trưng gần gốc đuôi
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(-18, -1, 5.5, 0, Math.PI * 2);
        ctx.moveTo(-19, -6);
        ctx.arc(-22, -6, 3, 0, Math.PI * 2);
        ctx.moveTo(-19, 5);
        ctx.arc(-22, 5, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    backFins(ctx, w, h, und, flap, pal, look, phase = 0) {
      const wag = Math.sin(phase * 1.05) * 5;
      inUnits(ctx, w, h, 64, 44, 0, () => {
        // Đuôi tam giác bo tròn
        ctx.save();
        ctx.translate(-26, 0);
        scaleAbout(ctx, 0, 0, look.tailSize);
        ctx.rotate(wag * 0.035);
        paintFin(ctx, pal, pal.fin, 2, () => {
          ctx.moveTo(0, -5);
          ctx.quadraticCurveTo(-16, -16 + wag, -24, -12 + wag);
          ctx.quadraticCurveTo(-20, wag * 0.5, -24, 12 + wag);
          ctx.quadraticCurveTo(-16, 16 + wag, 0, 5);
          ctx.closePath();
        });
        ctx.restore();

        // Vây lưng
        ctx.save();
        scaleAbout(ctx, 0, -18, look.dorsalSize);
        paintFin(ctx, pal, pal.fin, 2, () => {
          ctx.moveTo(-12, -18);
          ctx.quadraticCurveTo(-4, -32, 8, -18);
          ctx.closePath();
        });
        ctx.restore();
      });
    },
    pectoral(ctx, w, h, flap, pal, look, phase = 0) {
      inUnits(ctx, w, h, 64, 44, 0, () => {
        ctx.translate(4, 8);
        ctx.scale(look.pectoralSize, look.pectoralSize);
        ctx.rotate(Math.sin(phase * 1.05 + 1) * 0.22);
        paintFin(ctx, pal, pal.finTip, 1.6, () => {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-6, 12, -16, 12, -12, 2);
          ctx.closePath();
        });
      });
    },
  },

  /**
   * 4. CÁ BETTA: thân thon, đuôi halfmoon xòe rộng lượn sóng, vây lưng và vây hậu môn thướt tha.
   * Hệ thiết kế: thân 54 x 29, tâm thân lệch +3 theo x.
   */
  betta: {
    eye: "cartoon",
    near: { x: 0.278, y: -0.103, rx: 0.115, ry: 0.214 },
    far: NO_EYE,
    blush: [{ x: 0.241, y: 0.207, rx: 0.093, ry: 0.12 }],
    mouth: { x: 0.43, y: 0.03, happy: "tri" },
    body(ctx, w, h) {
      inUnits(ctx, w, h, 54, 29, 3, () => {
        ctx.moveTo(30, 0);
        ctx.bezierCurveTo(18, -20, -16, -18, -24, 0);
        ctx.bezierCurveTo(-16, 18, 18, 20, 30, 0);
      });
    },
    markings(ctx, w, h, pal) {
      inUnits(ctx, w, h, 54, 29, 3, () => {
        // Bụng đổi sang màu nhấn (xanh trên, đỏ dưới ở bản thiết kế gốc)
        const g = ctx.createLinearGradient(0, -2, 0, 16);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(1, pal.stripe);
        ctx.save();
        ctx.globalAlpha *= 0.7;
        ctx.fillStyle = g;
        ctx.fillRect(-30, -2, 66, 20);
        ctx.restore();
      });
    },
    backFins(ctx, w, h, und, flap, pal, look, phase = 0) {
      const wave = Math.sin(phase * 0.8) * 8;
      const wave2 = Math.cos(phase * 0.8) * 6;
      inUnits(ctx, w, h, 54, 29, 3, () => {
        // Đuôi halfmoon
        ctx.save();
        ctx.translate(-22, 0);
        scaleAbout(ctx, 0, 0, look.tailSize);
        const tg = ctx.createLinearGradient(0, 0, -45, 0);
        tg.addColorStop(0, pal.fin);
        tg.addColorStop(0.35, pal.stripe);
        tg.addColorStop(1, pal.finTip);
        paintFin(ctx, pal, tg, 2, () => {
          ctx.moveTo(0, -4);
          ctx.bezierCurveTo(-18, -34 + wave * 0.6, -42, -30 + wave, -44, -6 + wave * 0.5);
          ctx.bezierCurveTo(-48, 12 + wave2, -38, 36 + wave, -16, 28 + wave2 * 0.5);
          ctx.lineTo(0, 6);
          ctx.closePath();
        });
        unitRays(
          ctx,
          [
            [0, -2, -20, -18 + wave * 0.5, -40, -16 + wave],
            [0, 0, -22, -4 + wave * 0.3, -43, -2 + wave * 0.6],
            [0, 2, -20, 12 + wave2 * 0.4, -40, 14 + wave2],
            [0, 4, -14, 22 + wave2 * 0.4, -28, 25 + wave],
          ],
          "#ffffff",
          0.3
        );
        ctx.restore();

        const fg = ctx.createLinearGradient(8, 0, -30, 0);
        fg.addColorStop(0, pal.fin);
        fg.addColorStop(0.45, pal.stripe);
        fg.addColorStop(1, pal.finTip);

        // Vây lưng thướt tha
        ctx.save();
        scaleAbout(ctx, 0, -14, look.dorsalSize);
        paintFin(ctx, pal, fg, 1.8, () => {
          ctx.moveTo(4, -15);
          ctx.bezierCurveTo(-6, -42 + wave2 * 0.5, -26, -44 + wave * 0.5, -28, -22);
          ctx.lineTo(-16, -12);
          ctx.closePath();
        });
        ctx.restore();

        // Vây hậu môn (dưới bụng) dài
        ctx.save();
        scaleAbout(ctx, 0, 12, look.dorsalSize);
        paintFin(ctx, pal, fg, 1.8, () => {
          ctx.moveTo(6, 14);
          ctx.bezierCurveTo(4, 38 - wave2 * 0.4, -16, 44 - wave * 0.5, -24, 26);
          ctx.lineTo(-16, 10);
          ctx.closePath();
        });
        ctx.restore();
      });
    },
    pectoral(ctx, w, h, flap, pal, look, phase = 0) {
      inUnits(ctx, w, h, 54, 29, 3, () => {
        ctx.translate(6, 6);
        ctx.scale(look.pectoralSize, look.pectoralSize);
        ctx.rotate(Math.sin(phase * 1.6) * 0.25);
        paintFin(ctx, pal, pal.stripe, 1.4, () => {
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-6, 10, -14, 10, -10, 0);
          ctx.closePath();
        });
      });
    },
  },

  /**
   * 5. CÁ NEON: thân thon, lưng xanh xám, bụng đỏ, dải xanh neon phát sáng, vây trong suốt.
   * Hệ thiết kế: thân 56 x 27.
   */
  neon: {
    eye: "cartoon",
    near: { x: 0.286, y: -0.074, rx: 0.093, ry: 0.193 },
    far: NO_EYE,
    blush: [],
    mouth: { x: 0.44, y: 0.06, happy: "u" },
    body(ctx, w, h) {
      ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    },
    markings(ctx, w, h, pal) {
      inUnits(ctx, w, h, 56, 27, 0, () => {
        // Lưng xanh xám
        ctx.fillStyle = pal.back;
        ctx.fillRect(-30, -16, 60, 11);

        // Dải đỏ rực nửa sau bụng
        ctx.fillStyle = pal.bellyRed;
        ctx.beginPath();
        ctx.ellipse(-10, 8, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dải xanh neon phát sáng (dấu hiệu nhận diện)
        const ng = ctx.createLinearGradient(22, -2, -20, -2);
        ng.addColorStop(0, "#00ffff");
        ng.addColorStop(0.5, "#00c3ff");
        ng.addColorStop(1, "#0088ff");
        ctx.save();
        ctx.strokeStyle = ng;
        ctx.lineWidth = lw(5);
        ctx.lineCap = "round";
        ctx.shadowColor = "#00f2ff";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(18, -3);
        ctx.quadraticCurveTo(0, -4, -18, -1);
        ctx.stroke();
        ctx.restore();
      });
    },
    backFins(ctx, w, h, und, flap, pal, look, phase = 0) {
      const wag = Math.sin(phase * 1.4) * 4.5;
      inUnits(ctx, w, h, 56, 27, 0, () => {
        // Đuôi trong suốt
        ctx.save();
        ctx.translate(-26, 0);
        scaleAbout(ctx, 0, 0, look.tailSize);
        ctx.rotate(wag * 0.04);
        sheerFin(
          ctx,
          pal,
          1.4,
          () => {
            ctx.moveTo(0, -3);
            ctx.lineTo(-18, -14 + wag);
            ctx.lineTo(-11, wag * 0.4);
            ctx.lineTo(-18, 14 + wag);
            ctx.lineTo(0, 3);
            ctx.closePath();
          },
          0.75
        );
        ctx.restore();

        // Vây lưng nhỏ
        ctx.save();
        scaleAbout(ctx, 0, -12, look.dorsalSize);
        sheerFin(
          ctx,
          pal,
          1.3,
          () => {
            ctx.moveTo(-4, -12);
            ctx.lineTo(-12, -23);
            ctx.lineTo(-14, -10);
            ctx.closePath();
          },
          0.8
        );
        ctx.restore();
      });
    },
    pectoral(ctx, w, h, flap, pal, look, phase = 0) {
      inUnits(ctx, w, h, 56, 27, 0, () => {
        ctx.translate(4, 6);
        ctx.scale(look.pectoralSize, look.pectoralSize);
        ctx.rotate(Math.sin(phase * 1.6) * 0.25);
        sheerFin(
          ctx,
          pal,
          1.2,
          () => {
            ctx.moveTo(0, 0);
            ctx.lineTo(-9, 8);
            ctx.lineTo(-10, 2);
            ctx.closePath();
          },
          0.7
        );
      });
    },
  },
};

/* ==================== BẢNG MÀU TƯƠI TẮN & MỀM MẠI ==================== */

function paletteFor(shape, user) {
  const src = user || "#ffd166";
  const accent = accentOf(src);
  const iris = irisOf(accent);
  const ink = inkOf(src);
  const shared = {
    body: src,
    hi: tune(src, { dh: -6, dl: 0.22, ds: -0.06 }),
    midDeep: tune(src, { dh: 8, dl: -0.06, ds: 0.06 }),
    belly: tune(src, { dh: -10, dl: 0.26, ds: -0.18 }),
    fin: tune(src, { dh: 12, dl: -0.04, ds: 0.1 }),
    finTip: tune(src, { dh: 18, dl: 0.22, ds: -0.12 }),
    ink,
    iris,
  };
  if (shape === "clown") {
    return {
      ...shared,
      finDeep: tune(src, { dh: 10, dl: 0.14, ds: -0.12 }),
    };
  }
  if (shape === "blob") {
    return {
      ...shared,
      back: markOf(src),
      finA: accent,
      finB: tune(accent, { dh: 20, dl: 0.18, ds: -0.08 }),
      brow: ink,
    };
  }
  if (shape === "betta") {
    return {
      ...shared,
      belly: markOf(src),
      bellyBand: tune(src, { dl: 0.18, ds: -0.16 }),
      stripe: accent,
      fin: tune(src, { dh: 20, dl: -0.04, ds: 0.14 }),
      finTip: tune(accent, { dl: 0.24, ds: 0.08 }),
    };
  }
  if (shape === "neon") {
    return {
      ...shared,
      fin: tune(src, { dl: 0.22, ds: -0.25 }),
      back: tune(src, { dh: -4, dl: -0.2, ds: 0.04 }),
      stripe: "#2ad8ff",
      stripeEdge: "#1560c8",
      bellyRed: "#ff334b",
      gill: "#ff3d4e",
    };
  }
  return {
    ...shared,
    stripe: accent,
    finDeep: tune(src, { dh: 8, dl: 0.08, ds: -0.06 }),
  };
}

export function drawFishPreview(
  canvas,
  speciesId,
  color,
  growth = 0.7,
  hunger = 80,
  mood = 80,
  look = null,
  sex = null,
  personality = null
) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#9ee8ff");
  bg.addColorStop(1, "#1f8fd0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(24 + i * (w / 6), 16 + (i % 3) * 18, 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  const fish = new Fish({
    species: speciesId,
    color,
    growth: Math.min(growth, 0.62),
    hunger,
    mood,
    look,
    sex,
  });
  ctx.save();
  ctx.translate(w * 0.56, h * 0.56);
  ctx.scale(0.82, 0.82);
  fish.x = 8;
  fish.y = 0;
  fish.facing = 1;
  fish.phase = performance.now() / 180;
  fish.bob = performance.now() / 400;
  fish.faceClock = performance.now() / 1000;
  fish.snapFace(personality);
  fish.draw(ctx);
  ctx.restore();
}

function strokeOutline(ctx, color, width = 2.4) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

function hslOf(hex) {
  let { r, g, b } = hexToRgb(hex);
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h / 6) * 360, s, l };
}

function hslCss(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(color * 255);
  };
  return `rgb(${f(0)},${f(8)},${f(4)})`;
}

function tune(hex, { dh = 0, ds = 0, dl = 0, s, l } = {}) {
  const c = hslOf(hex);
  return hslCss(
    c.h + dh,
    s != null ? s : c.s + ds,
    l != null ? l : c.l + dl
  );
}

function markOf(hex) {
  const c = hslOf(hex);
  const l = c.l > 0.55 ? Math.max(0.26, c.l - 0.26) : Math.min(0.8, c.l + 0.24);
  return hslCss(c.h + 8, Math.min(1, c.s + 0.06), l);
}

function accentOf(hex) {
  const c = hslOf(hex);
  const l = c.l > 0.6 ? 0.46 : 0.64;
  return hslCss(c.h + 150, Math.max(0.7, Math.min(0.92, c.s + 0.05)), l);
}

function inkOf(hex) {
  const c = hslOf(hex);
  return hslCss(c.h, Math.min(0.45, c.s), 0.18);
}

function irisOf(accent) {
  return {
    light: tune(accent, { dl: 0.28, ds: -0.24 }),
    mid: accent,
    dark: tune(accent, { dl: -0.24, ds: 0.06 }),
  };
}

function hexToRgb(hex) {
  if (typeof hex !== "string") return { r: 120, g: 170, b: 200 };
  if (hex.startsWith("rgb")) {
    const m = hex.match(/(\d+)/g);
    if (m && m.length >= 3) return { r: +m[0], g: +m[1], b: +m[2] };
  }
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  if (Number.isNaN(n)) return { r: 120, g: 170, b: 200 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
