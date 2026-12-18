import { SPECIES, getEmotion, SEX, SEX_TRAITS, MALE_SATURATION_BOOST, FACE_EMOTES } from "./config.js";
import { NEUTRAL_LOOK } from "./look.js";
import { PERSONALITIES } from "./brain.js";
import {
  REACTION_ORDER,
  SPECIES_EXAG,
  computeFaceTarget,
  easeFace,
  makeFace,
} from "./face.js";

/**
 * Procedural cartoon fish with smooth swim undulation.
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
    // Đang có phản ứng mạnh thì bỏ qua lần này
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

    // Hướng nhìn: về phía mục tiêu (mồi, bóng, con trỏ), không thì theo hướng bơi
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
    // Cache theo (look gốc, giới) để không tạo object mỗi frame
    if (this._sexLookBase !== base || this._sexLookSex !== this.state.sex) {
      const out = { ...base };
      for (const [key, mul] of Object.entries(traits)) out[key] = base[key] * mul;
      this._sexLook = out;
      this._sexLookBase = base;
      this._sexLookSex = this.state.sex;
    }
    return this._sexLook;
  }

  /** Cá trưởng thành mới lộ dấu hiệu trống / mái. */
  get isGrown() {
    return (this.scaleMul ?? 1) >= 1;
  }

  /** Màu thân hiển thị: cá trống trưởng thành rực hơn một chút. */
  get displayColor() {
    const color = this.state.color || "#ffd166";
    if (this.isGrown && this.state.sex === SEX.male) {
      return tune(color, { ds: MALE_SATURATION_BOOST });
    }
    return color;
  }

  /** Shared body size for hit-tests / drawing. */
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

  /** World position near the mouth (for eating hit-tests). */
  mouthPos() {
    const { bodyW, bodyH, shape } = this.bodySize();
    const m = MOUTH_LOCAL[shape] || MOUTH_LOCAL.goldfish;
    const look = this.look;
    return {
      x: this.x + this.facing * bodyW * (m.x + look.mouthX),
      y: this.y + bodyH * (m.y + look.mouthY),
    };
  }

  /** Start a visible bite (há miệng rồi ngậm). */
  triggerChomp() {
    this.chompT = 0.42;
    this.wiggleBoost = Math.max(this.wiggleBoost, 3.5);
    this.react("eating", 0.9);
  }

  get mouthOpen() {
    if (this.chompT <= 0) return 0;
    // open quickly, hold a beat, then close
    const p = 1 - this.chompT / 0.42;
    if (p < 0.28) return p / 0.28;
    if (p < 0.58) return 1;
    return Math.max(0, 1 - (p - 0.58) / 0.42);
  }

  get species() {
    return SPECIES.find((s) => s.id === this.state.species) || SPECIES[0];
  }

  get energy() {
    // 0..1 — no + vui = năng động; đói kéo xuống mạnh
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
    // skinny when hungry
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

  /** Hắt xì: nhắm mắt, há miệng, giật lùi. */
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
      // Buồn ngủ nháy chậm; thỉnh thoảng nháy đôi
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

    // No + vui: nhanh; đói: chậm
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
      // Đứng im hỏi bài: phanh gần như hẳn, chỉ nhấp nhô nhẹ
      this.restT = 0;
      this.vx *= Math.pow(0.02, dt);
      this.vy *= Math.pow(0.02, dt);
      this.vy += Math.sin(this.bob * 2) * 4 * dt;
    } else if (this.targetX != null) {
      // Busy (ăn / bóng): vẫn bơi theo mục tiêu, nhưng đói thì chậm hơn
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

    // Phạm vi bơi: vui/no → gần mép hơn; đói → thu hẹp quanh giữa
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

  /** Lực bầy đàn: tách nhau, bám đàn, cùng hướng (xem brain.js). */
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
    // Đói: đôi khi nằm im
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
    const und = Math.sin(this.phase) * (3 + this.energy * 4);
    const pitch = Math.atan2(this.vy, Math.abs(this.vx) + 20) * 0.35;
    const sneeze = this.sneezeT > 0 ? Math.sin((1 - this.sneezeT / 0.7) * Math.PI) : 0;
    const pal = paletteFor(shape, this.displayColor);
    const flap = Math.sin(this.phase * 1.15) * (0.18 + this.energy * 0.22);

    ctx.save();
    if (this.departing) {
      ctx.globalAlpha *= Math.max(0, 1 - (this.leaveT || 0) / 2.6);
    }
    ctx.translate(
      this.x - sneeze * this.facing * 8,
      this.y + Math.sin(this.bob) * (2 + this.energy * 2.4)
    );
    ctx.scale(this.facing, 1);
    ctx.rotate(pitch + sneeze * 0.4);

    ctx.save();
    ctx.translate(0, bodyH * 0.72);
    ctx.scale(1, 0.22);
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyW * 0.62, bodyH * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8,40,60,0.2)";
    ctx.fill();
    ctx.restore();

    const look = this.look;
    const spec = styledSpec(SPECIES_ART[shape] || SPECIES_ART.goldfish, look);
    const blinking = this.blink > 0;
    const protrude = !!spec.far.out && (!blinking || spec.far.peek);
    if (protrude) {
      this.paintEye(ctx, spec.far, bodyW, bodyH, pal, spec.eye, false);
    }
    spec.backFins(ctx, bodyW, bodyH, und, flap, pal, look);
    this.paintBody(ctx, spec, bodyW, bodyH, pal);
    this.paintFace(ctx, spec, bodyW, bodyH, pal, protrude);
    spec.pectoral(ctx, bodyW, bodyH, flap, pal, look);

    if (this.carrying) {
      const m = MOUTH_LOCAL[shape] || MOUTH_LOCAL.goldfish;
      ctx.beginPath();
      ctx.arc(
        bodyW * (m.x + look.mouthX),
        bodyH * (m.y + look.mouthY),
        Math.max(6, bodyH * 0.12),
        0,
        Math.PI * 2
      );
      ctx.fillStyle = "#ffb703";
      ctx.fill();
      strokeOutline(ctx, pal.ink, 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Bọt hắt xì vẽ trên lớp nước đục, cho vẫn nhìn thấy khi bể mờ. */
  drawSneeze(ctx) {
    if (this.sneezeT <= 0.28) return;
    const { bodyW, bodyH, shape } = this.bodySize();
    const sneeze = Math.sin((1 - this.sneezeT / 0.7) * Math.PI);
    const pitch = Math.atan2(this.vy, Math.abs(this.vx) + 20) * 0.35;
    const spec = styledSpec(SPECIES_ART[shape] || SPECIES_ART.goldfish, this.look);
    ctx.save();
    ctx.translate(
      this.x - sneeze * this.facing * 8,
      this.y + Math.sin(this.bob) * (2 + this.energy * 2.4)
    );
    ctx.scale(this.facing, 1);
    ctx.rotate(pitch + sneeze * 0.4);
    this.paintSneeze(ctx, spec, bodyW, bodyH);
    ctx.restore();
  }

  /** Cụm bọt bắn ra phía mõm lúc hắt xì. */
  paintSneeze(ctx, spec, w, h) {
    const p = 1 - this.sneezeT / 0.7;
    const burst = Math.sin(Math.min(1, p / 0.45) * Math.PI);
    const mx = w * spec.mouth.x;
    const my = h * spec.mouth.y;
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
      ctx.fillStyle = `rgba(232, 246, 255, ${0.35 + burst * 0.5})`;
      ctx.fill();
    }
  }

  paintBody(ctx, spec, w, h, pal) {
    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.6);
    g.addColorStop(0, pal.hi);
    g.addColorStop(0.45, pal.body);
    g.addColorStop(1, pal.belly);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();
    ctx.clip();
    spec.markings(ctx, w, h, pal);
    ctx.beginPath();
    ctx.ellipse(w * 0.12, -h * 0.28, w * 0.22, h * 0.14, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    spec.body(ctx, w, h);
    ctx.closePath();
    strokeOutline(ctx, pal.ink, 3.2);
    ctx.stroke();
  }

  paintFace(ctx, spec, w, h, pal, farAlready) {
    const f = this.face;
    const look = this.look;
    const open = Math.max(this.mouthOpen, f.mouthOpen);
    if (!farAlready && !spec.far.hide) this.paintEye(ctx, spec.far, w, h, pal, spec.eye, false, false);
    this.paintEye(ctx, spec.near, w, h, pal, spec.eye, false, true);

    // Lông mày: nâng / nghiêng / nhướn một bên theo nét mặt, cộng gen browTilt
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
      const baseY = ey - er * (1.22 + 0.55 * lift);
      const backY = baseY - slant * er * 0.5;
      const frontY = baseY + slant * er * 0.5;
      const arch = Math.max(0.12, 0.45 * (1 + 0.4 * lift));
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.7, backY);
      ctx.quadraticCurveTo(ex, (backY + frontY) / 2 - er * arch, ex + er * 0.8, frontY);
      ctx.strokeStyle = pal.brow || pal.ink;
      ctx.lineWidth = Math.max(2.2, er * 0.2);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    const blushA = Math.min(0.9, 0.4 * f.blush * look.blush);
    if (blushA > 0.02) {
      ctx.fillStyle = `rgba(255,130,160,${blushA})`;
      for (const b of spec.blush) {
        ctx.beginPath();
        ctx.ellipse(w * b.x, h * b.y, w * b.rx, h * b.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nước mắt và mồ hôi chảy từ mắt gần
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

    // Cỡ miệng: co giãn quanh tâm miệng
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
   * Mắt: mống mắt + đồng tử nhìn theo gaze. Mí trên (cắt xiên theo mày) và mí dưới
   * (nâng thành vòm = mắt cười) cắt thẳng lòng mắt nên da lộ ra tự nhiên, không đè màu.
   * `isNear` chỉ mắt gần (là mắt bị nháy một bên).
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
      ctx.moveTo(ex - rx, ey);
      const bow = smile ? -ry * 0.55 : ry * 0.35;
      ctx.quadraticCurveTo(ex, ey + bow, ex + rx, ey);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(2.6, ry * 0.42);
      ctx.lineCap = "round";
      ctx.stroke();
      return;
    }

    const g = lidGeom(f, faceSlant(f, this.look), ex, ey, rx, ry);
    const twinkle = 0.85 + 0.15 * Math.sin(this.faceClock * 6);

    ctx.save();
    clipEye(ctx, ex, ey, rx, ry, g, true);

    if (kind === "bean") {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#1c2430";
      ctx.fill();
      // Mắt hạt đậu không có tròng trắng: ánh sáng trượt theo hướng nhìn
      const ox = f.gazeX * rx * 0.3;
      const oy = f.gazeY * ry * 0.25;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex - rx * 0.25 + ox, ey - ry * 0.28 + oy, rx * 0.28 * (1 + 0.3 * f.sparkle), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + rx * 0.22 + ox, ey - ry * 0.05 + oy, rx * 0.14, 0, Math.PI * 2);
      ctx.fill();
      if (f.sparkle > 0.25) {
        starPath(ctx, ex + rx * 0.3 + ox * 0.5, ey + ry * 0.38, rx * 0.26 * f.sparkle * twinkle);
        ctx.fill();
      }
      ctx.restore();
      strokeLids(ctx, pal, ex, ey, rx, ry, g);
      return;
    }

    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fffef8";
    ctx.fill();

    const iris = kind === "anime" ? { light: "#e2b07a", mid: "#6b3a1e", dark: "#241208" } : pal.iris;
    const dil = 1 + (f.pupil - 1) * 0.12;
    const irx = rx * (kind === "anime" ? 0.72 : 0.62) * dil;
    const iry = ry * (kind === "anime" ? 0.72 : 0.62) * dil;
    const ox = f.gazeX * Math.max(0, rx - irx) * 0.85;
    const oy = f.gazeY * Math.max(0, ry - iry) * 0.85;
    const cx = ex + ox;
    const cy = ey + oy;
    const ig = ctx.createRadialGradient(cx - irx * 0.2, cy - iry * 0.2, irx * 0.1, cx, cy, irx);
    ig.addColorStop(0, iris.light);
    ig.addColorStop(0.5, iris.mid);
    ig.addColorStop(1, iris.dark);
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.04, irx, iry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.08, irx * 0.48 * f.pupil, iry * 0.5 * f.pupil, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#140e12";
    ctx.fill();

    // Ánh sáng: lớn và có sao khi long lanh (vui, rưng rưng)
    const gx = ex + ox * 0.6;
    const gy = ey + oy * 0.6;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(gx - irx * 0.35, gy - iry * 0.28, irx * 0.28 * (1 + 0.4 * f.sparkle), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + irx * 0.28, gy + iry * 0.22, irx * 0.12, 0, Math.PI * 2);
    ctx.fill();
    if (f.sparkle > 0.25) {
      starPath(ctx, gx + irx * 0.32, gy + iry * 0.3, irx * 0.34 * f.sparkle * twinkle);
      ctx.fill();
    }
    ctx.restore();

    // Viền mắt chỉ ở phần còn lộ ra
    ctx.save();
    clipEye(ctx, ex, ey, rx, ry, g, false);
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    strokeOutline(ctx, pal.ink, Math.max(1.8, ry * 0.14));
    ctx.stroke();
    ctx.restore();
    strokeLids(ctx, pal, ex, ey, rx, ry, g);

    if (kind === "anime") {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(1.5, ry * 0.1);
      ctx.beginPath();
      ctx.moveTo(ex + rx * 0.7, ey - ry * 0.2);
      ctx.quadraticCurveTo(ex + rx * 1.25, ey - ry * 0.55, ex + rx * 1.05, ey + ry * 0.15);
      ctx.stroke();
    }
  }

  /**
   * Miệng theo độ cong (mếu ↔ cười) và độ há. Cười to dùng kiểu miệng riêng của loài.
   */
  paintMouth(ctx, spec, w, h, pal, open) {
    const f = this.face;
    const mx = w * spec.mouth.x;
    const my = h * spec.mouth.y;
    const c = f.mouthCurve;
    const mw = f.mouthW;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (open > 0.05) {
      const rw = w * (0.03 + 0.09 * open) * mw;
      const rh = h * (0.025 + 0.145 * open);
      ctx.beginPath();
      if (c > 0.5) {
        // Há miệng cười (:D)
        ctx.ellipse(mx, my - rh * 0.3, rw * 1.1, rh * 1.25, 0.12, 0, Math.PI);
        ctx.closePath();
      } else {
        ctx.ellipse(mx, my, rw, rh, 0.2, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#2a1014";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(mx, my + rh * 0.35, rw * 0.6, rh * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7a90";
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      if (c > 0.5) {
        ctx.ellipse(mx, my - rh * 0.3, rw * 1.1, rh * 1.25, 0.12, 0, Math.PI);
        ctx.closePath();
      } else {
        ctx.ellipse(mx, my, rw, rh, 0.2, 0, Math.PI * 2);
      }
      strokeOutline(ctx, pal.ink, 2.2);
      ctx.stroke();
      return;
    }

    if (f.tongue > 0.05) {
      const t = f.tongue;
      ctx.beginPath();
      ctx.ellipse(mx + w * 0.015, my + h * 0.03 + h * 0.05 * t, w * 0.03, h * 0.02 + h * 0.05 * t, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff6b78";
      ctx.fill();
      strokeOutline(ctx, pal.ink, 1.6);
      ctx.stroke();
    }

    const lineW = Math.max(2.2, h * 0.045);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = lineW;

    if (c > 0.6) {
      // Cười tươi: kiểu miệng riêng từng loài, to dần theo độ cười
      const s = mw * (0.9 + 0.3 * Math.min(1, (c - 0.6) / 0.5));
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(s, s);
      ctx.translate(-mx, -my);
      ctx.lineWidth = lineW / s;
      this.paintHappyMouth(ctx, spec.mouth.happy, mx, my, w, h, pal);
      ctx.restore();
      return;
    }

    const hw = w * 0.055 * mw;
    const y0 = my + Math.max(0, -c) * h * 0.05 - c * h * 0.018;
    ctx.beginPath();
    ctx.moveTo(mx - hw, y0);
    ctx.quadraticCurveTo(mx, y0 + c * h * 0.14, mx + hw, y0);
    ctx.stroke();
  }

  paintHappyMouth(ctx, style, mx, my, w, h, pal) {
    ctx.beginPath();
    if (style === "u") {
      ctx.arc(mx, my - h * 0.02, w * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (style === "wide") {
      ctx.moveTo(mx + w * 0.08, my - h * 0.02);
      ctx.quadraticCurveTo(mx, my + h * 0.1, mx - w * 0.06, my + h * 0.01);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx - w * 0.06, my + h * 0.01);
      ctx.quadraticCurveTo(mx - w * 0.09, my + h * 0.05, mx - w * 0.05, my + h * 0.06);
      ctx.stroke();
    } else if (style === "c") {
      ctx.arc(mx + w * 0.02, my, w * 0.04, 0.2 * Math.PI, 0.95 * Math.PI);
      ctx.stroke();
    } else if (style === "tri") {
      ctx.moveTo(mx - w * 0.02, my - h * 0.02);
      ctx.lineTo(mx + w * 0.07, my + h * 0.02);
      ctx.lineTo(mx - w * 0.01, my + h * 0.07);
      ctx.closePath();
      ctx.fillStyle = "#2a1818";
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.ellipse(mx, my, w * 0.055, h * 0.07, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = "#2a181c";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(mx + w * 0.01, my + h * 0.02, w * 0.03, h * 0.03, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff6b78";
      ctx.fill();
    }
  }

  /**
   * Biểu tượng cảm xúc nhỏ cạnh đầu (Z khi buồn ngủ, ! khi giật mình, lấp lánh
   * khi hào hứng). Vẽ trong toạ độ bể, không lật theo hướng cá.
   */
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

  /** Đặt nét mặt ngay (không chuyển mượt), dùng cho preview tĩnh. */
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

/**
 * Hình học mí: mí trên là đa giác cắt xiên (đầu mõm hạ = dữ, nhướn = buồn / lo),
 * mí dưới là hình tròn nâng lên (mắt cười).
 */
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

/** Giới hạn vùng vẽ: lòng mắt (nếu inside) trừ phần mí trên và mí dưới che. */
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

/** Nét mi: đường mép mí trên và mép mí dưới, trong lòng mắt. */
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

/** Độ nghiêng mày tổng: nét mặt + gen browTilt (dương = dữ). */
function faceSlant(f, look) {
  return Math.max(-1.3, Math.min(1.3, f.browSlant + look.browTilt * 0.45));
}

/** Giọt nước (nước mắt / mồ hôi) có đuôi nhọn ở trên. */
function paintDrop(ctx, x, y, r, alpha) {
  if (alpha <= 0.02 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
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

/** Sao bốn cánh (đường dẫn, chưa fill). */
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

const MOUTH_LOCAL = {
  goldfish: { x: 0.2, y: 0.16 },
  clown: { x: 0.38, y: 0.1 },
  blob: { x: 0.3, y: 0.14 },
  betta: { x: 0.4, y: 0.08 },
  neon: { x: 0.46, y: 0.08 },
};

/**
 * Áp gen mắt / miệng lên bản vẽ của loài (không sửa SPECIES_ART gốc).
 * Mắt dịch theo eyeX/eyeY và nhân eyeSize; miệng dịch theo mouthX/mouthY.
 */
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

/** Co giãn đều quanh một điểm gốc vây, để vây to/nhỏ mà vẫn dính thân. */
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

function paintFin(ctx, pal, fill, width, path) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  strokeOutline(ctx, pal.ink, width);
  ctx.stroke();
}

function sheerFin(ctx, pal, width, path) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = pal.fin;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  path();
  strokeOutline(ctx, pal.ink, width);
  ctx.stroke();
}

function finRays(ctx, segments) {
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1.35;
  ctx.lineCap = "round";
  ctx.stroke();
}

const SPECIES_ART = {
  goldfish: {
    eye: "bean",
    near: { x: 0.08, y: 0.02, rx: 0.075, ry: 0.13 },
    far: { x: 0.24, y: -0.04, rx: 0.06, ry: 0.11 },
    blush: [
      { x: 0.02, y: 0.2, rx: 0.07, ry: 0.06 },
      { x: 0.22, y: 0.16, rx: 0.055, ry: 0.05 },
    ],
    mouth: { x: 0.2, y: 0.16, happy: "u" },
    body(ctx, w, h) {
      ctx.moveTo(w * 0.46, h * 0.02);
      ctx.bezierCurveTo(w * 0.5, -h * 0.28, w * 0.16, -h * 0.56, -w * 0.06, -h * 0.48);
      ctx.bezierCurveTo(-w * 0.4, -h * 0.38, -w * 0.5, -h * 0.05, -w * 0.44, h * 0.08);
      ctx.bezierCurveTo(-w * 0.46, h * 0.32, -w * 0.22, h * 0.52, w * 0.06, h * 0.5);
      ctx.bezierCurveTo(w * 0.32, h * 0.48, w * 0.5, h * 0.26, w * 0.46, h * 0.02);
    },
    markings(ctx, w, h, pal) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = pal.stripe;
      ctx.beginPath();
      ctx.ellipse(-w * 0.02, h * 0.16, w * 0.28, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = pal.stripe;
      ctx.lineWidth = Math.max(7, w * 0.09);
      ctx.lineCap = "round";
      for (const x of [-0.34, -0.2, -0.06]) {
        ctx.beginPath();
        ctx.moveTo(w * x, -h * 0.42);
        ctx.quadraticCurveTo(w * (x + 0.04), 0, w * x, h * 0.42);
        ctx.stroke();
      }
    },
    backFins(ctx, w, h, und, flap, pal, look) {
      const tw = flap * h * 0.35;
      ctx.save();
      scaleAbout(ctx, -w * 0.28, 0, look.tailSize);
      paintFin(ctx, pal, pal.fin, 2.8, () => {
        lobe(ctx, -w * 0.28, -h * 0.05, -w * 0.55, -h * 0.85 + tw, -w * 0.95, -h * 0.28 + tw, -w * 0.55, -h * 0.02);
      });
      paintFin(ctx, pal, pal.fin, 2.8, () => {
        lobe(ctx, -w * 0.28, h * 0.05, -w * 0.55, h * 0.85 - tw, -w * 0.95, h * 0.28 - tw, -w * 0.55, h * 0.02);
      });
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, w * 0.05, -h * 0.36, look.dorsalSize);
      for (const ox of [-0.02, 0.12]) {
        paintFin(ctx, pal, pal.finDeep, 2.4, () => {
          lobe(ctx, w * ox, -h * 0.36, w * (ox + 0.08), -h * 0.85, w * (ox + 0.2), -h * 0.32, w * (ox + 0.06), -h * 0.4);
        });
      }
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, 0, h * 0.28, look.dorsalSize);
      paintFin(ctx, pal, pal.fin, 2.2, () => {
        lobe(ctx, -w * 0.02, h * 0.28, -w * 0.02, h * 0.62, -w * 0.16, h * 0.42, w * 0.02, h * 0.3);
      });
      ctx.restore();
    },
    pectoral(ctx, w, h, flap, pal, look) {
      ctx.save();
      ctx.translate(w * 0.02, h * 0.18);
      ctx.scale(look.pectoralSize, look.pectoralSize);
      ctx.rotate(-0.5 + flap);
      paintFin(ctx, pal, pal.fin, 2.2, () => {
        lobe(ctx, 0, 0, w * 0.02, h * 0.28, -w * 0.16, h * 0.16, -w * 0.02, h * 0.04);
      });
      ctx.restore();
    },
  },
  clown: {
    eye: "cartoon",
    far: { x: 0.22, y: -0.36, rx: 0.05, ry: 0.096, out: true, peek: true, nobrow: true },
    near: { x: 0.3, y: -0.04, rx: 0.068, ry: 0.125 },
    blush: [{ x: 0.24, y: 0.16, rx: 0.048, ry: 0.036 }],
    mouth: { x: 0.38, y: 0.1, happy: "wide" },
    body(ctx, w, h) {
      // Mõm tròn → lưng cao → cuống đuôi thon → bụng → cằm
      ctx.moveTo(w * 0.34, -h * 0.2);
      ctx.bezierCurveTo(w * 0.14, -h * 0.5, -w * 0.16, -h * 0.54, -w * 0.36, -h * 0.34);
      ctx.bezierCurveTo(-w * 0.5, -h * 0.2, -w * 0.54, -h * 0.02, -w * 0.5, h * 0.1);
      ctx.bezierCurveTo(-w * 0.4, h * 0.26, -w * 0.1, h * 0.46, w * 0.18, h * 0.38);
      ctx.bezierCurveTo(w * 0.38, h * 0.3, w * 0.48, h * 0.14, w * 0.46, -h * 0.02);
      ctx.bezierCurveTo(w * 0.44, -h * 0.12, w * 0.4, -h * 0.16, w * 0.34, -h * 0.2);
    },
    markings(ctx, w, h, pal) {
      ctx.lineCap = "round";
      // Ba sọc cá hề: sau mắt, giữa thân, gốc đuôi
      for (const x of [0.02, -0.14, -0.36]) {
        ctx.beginPath();
        ctx.moveTo(w * x, -h * 0.56);
        ctx.quadraticCurveTo(w * (x + 0.045), 0, w * (x - 0.02), h * 0.52);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = Math.max(9, w * 0.105);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w * x, -h * 0.54);
        ctx.quadraticCurveTo(w * (x + 0.035), 0, w * (x - 0.015), h * 0.48);
        ctx.strokeStyle = "#fffaf2";
        ctx.lineWidth = Math.max(4.5, w * 0.052);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(w * 0.14, -h * 0.18);
      ctx.quadraticCurveTo(w * 0.08, h * 0.02, w * 0.12, h * 0.2);
      ctx.strokeStyle = "rgba(20,40,50,0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();
    },
    backFins(ctx, w, h, und, flap, pal, look) {
      const tw = flap * h * 0.28;
      ctx.save();
      scaleAbout(ctx, -w * 0.4, 0, look.tailSize);
      paintFin(ctx, pal, pal.fin, 2.6, () => {
        ctx.moveTo(-w * 0.4, -h * 0.1);
        ctx.quadraticCurveTo(-w * 0.78, -h * 0.58 + tw, -w * 1.02, -h * 0.2 + tw * 0.35);
        ctx.quadraticCurveTo(-w * 1.12, h * 0.02, -w * 1.02, h * 0.24 - tw * 0.35);
        ctx.quadraticCurveTo(-w * 0.78, h * 0.58 - tw, -w * 0.4, h * 0.14);
        ctx.quadraticCurveTo(-w * 0.5, h * 0.02, -w * 0.4, -h * 0.1);
      });
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.02);
      ctx.lineTo(-w * 0.96, -h * 0.12 + tw * 0.2);
      ctx.moveTo(-w * 0.5, h * 0.02);
      ctx.lineTo(-w * 1.0, h * 0.02);
      ctx.moveTo(-w * 0.5, h * 0.06);
      ctx.lineTo(-w * 0.96, h * 0.16 - tw * 0.2);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, -w * 0.25, -h * 0.4, look.dorsalSize);
      paintFin(ctx, pal, pal.fin, 2.4, () => {
        ctx.moveTo(-w * 0.08, -h * 0.44);
        ctx.quadraticCurveTo(-w * 0.14, -h * 0.86, -w * 0.3, -h * 0.7);
        ctx.quadraticCurveTo(-w * 0.44, -h * 0.5, -w * 0.46, -h * 0.18);
        ctx.quadraticCurveTo(-w * 0.22, -h * 0.46, -w * 0.08, -h * 0.44);
      });
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, -w * 0.2, h * 0.3, look.dorsalSize);
      paintFin(ctx, pal, pal.fin, 2.3, () => {
        ctx.moveTo(-w * 0.06, h * 0.32);
        ctx.quadraticCurveTo(-w * 0.2, h * 0.66, -w * 0.38, h * 0.28);
        ctx.quadraticCurveTo(-w * 0.22, h * 0.2, -w * 0.06, h * 0.32);
      });
      ctx.restore();
    },
    pectoral(ctx, w, h, flap, pal, look) {
      ctx.save();
      ctx.translate(w * 0.1, h * 0.1);
      ctx.scale(look.pectoralSize, look.pectoralSize);
      ctx.rotate(-0.45 + flap);
      paintFin(ctx, pal, pal.fin, 2.2, () => {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-w * 0.02, h * 0.24, -w * 0.2, h * 0.14);
        ctx.quadraticCurveTo(-w * 0.08, h * 0.02, 0, 0);
      });
      ctx.restore();
    },
  },
  blob: {
    eye: "anime",
    near: { x: 0.12, y: -0.02, rx: 0.13, ry: 0.2 },
    far: { x: 0.32, y: -0.08, rx: 0.09, ry: 0.15 },
    blush: [
      { x: 0.02, y: 0.16, rx: 0.05, ry: 0.04 },
      { x: 0.22, y: 0.14, rx: 0.04, ry: 0.032 },
    ],
    mouth: { x: 0.3, y: 0.14, happy: "c" },
    body(ctx, w, h) {
      ctx.ellipse(0, 0, w * 0.48, h * 0.5, 0, 0, Math.PI * 2);
    },
    markings(ctx, w, h, pal) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.05);
      ctx.quadraticCurveTo(-w * 0.1, -h * 0.62, w * 0.2, -h * 0.42);
      ctx.quadraticCurveTo(w * 0.05, -h * 0.05, -w * 0.2, h * 0.08);
      ctx.quadraticCurveTo(-w * 0.45, h * 0.02, -w * 0.5, -h * 0.05);
      ctx.fillStyle = pal.back;
      ctx.fill();
      ctx.strokeStyle = "rgba(190,230,255,0.55)";
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.beginPath();
          ctx.arc(-w * 0.28 + c * w * 0.12, -h * 0.22 + r * h * 0.1, w * 0.045, 0.15 * Math.PI, Math.PI);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#fff";
      for (const [x, y] of [[0.18, -0.28], [0.28, -0.22], [0.22, -0.34]]) {
        ctx.beginPath();
        ctx.arc(w * x, h * y, w * 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    backFins(ctx, w, h, und, flap, pal, look) {
      const tw = flap * h * 0.3;
      const g = ctx.createLinearGradient(-w * 0.4, 0, -w * 1.1, 0);
      g.addColorStop(0, pal.finA);
      g.addColorStop(1, pal.finB);
      ctx.save();
      scaleAbout(ctx, -w * 0.32, 0, look.tailSize);
      paintFin(ctx, pal, g, 2.8, () => {
        ctx.moveTo(-w * 0.32, 0);
        ctx.quadraticCurveTo(-w * 0.7, -h * 0.7 + tw, -w * 1.05, -h * 0.08 + tw);
        ctx.quadraticCurveTo(-w * 0.75, 0, -w * 1.05, h * 0.08 - tw);
        ctx.quadraticCurveTo(-w * 0.7, h * 0.7 - tw, -w * 0.32, 0);
      });
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, w * 0.1, -h * 0.4, look.dorsalSize);
      paintFin(ctx, pal, pal.finA, 2.6, () => {
        lobe(ctx, -w * 0.05, -h * 0.4, w * 0.12, -h * 0.95, w * 0.38, -h * 0.34, w * 0.08, -h * 0.46);
      });
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, -w * 0.07, h * 0.33, look.dorsalSize);
      paintFin(ctx, pal, pal.finB, 2.3, () => {
        lobe(ctx, -w * 0.08, h * 0.32, -w * 0.05, h * 0.62, -w * 0.22, h * 0.4, -w * 0.06, h * 0.34);
      });
      ctx.restore();
    },
    pectoral(ctx, w, h, flap, pal, look) {
      ctx.save();
      ctx.translate(w * 0.04, h * 0.2);
      ctx.scale(look.pectoralSize, look.pectoralSize);
      ctx.rotate(-0.6 + flap);
      paintFin(ctx, pal, pal.finB, 2.3, () => {
        lobe(ctx, 0, 0, w * 0.04, h * 0.26, -w * 0.14, h * 0.12, 0, h * 0.04);
      });
      ctx.restore();
    },
  },
  betta: {
    eye: "cartoon",
    far: { x: 0.42, y: -0.16, rx: 0.07, ry: 0.13, out: true },
    near: { x: 0.22, y: -0.04, rx: 0.085, ry: 0.15 },
    blush: [{ x: 0.16, y: 0.14, rx: 0.045, ry: 0.035 }],
    mouth: { x: 0.4, y: 0.08, happy: "tri" },
    body(ctx, w, h) {
      ctx.moveTo(w * 0.5, 0);
      ctx.bezierCurveTo(w * 0.42, -h * 0.32, w * 0.05, -h * 0.42, -w * 0.22, -h * 0.28);
      ctx.bezierCurveTo(-w * 0.48, -h * 0.12, -w * 0.5, h * 0.14, -w * 0.24, h * 0.26);
      ctx.bezierCurveTo(0, h * 0.38, w * 0.28, h * 0.28, w * 0.5, 0);
    },
    markings(ctx, w, h, pal) {
      ctx.fillStyle = pal.belly;
      ctx.fillRect(-w * 0.55, -h * 0.5, w * 0.48, h);
      ctx.fillStyle = pal.bellyBand;
      ctx.fillRect(-w * 0.5, h * 0.02, w * 0.85, h * 0.55);
      ctx.strokeStyle = pal.stripe;
      ctx.lineWidth = Math.max(4, w * 0.045);
      ctx.lineCap = "round";
      for (const x of [-0.22, -0.08, 0.06]) {
        ctx.beginPath();
        ctx.moveTo(w * x, -h * 0.34);
        ctx.quadraticCurveTo(w * (x + 0.03), 0, w * x, h * 0.12);
        ctx.stroke();
      }
    },
    backFins(ctx, w, h, und, flap, pal, look) {
      const tw = flap * h * 0.45;
      ctx.save();
      scaleAbout(ctx, -w * 0.28, 0, look.tailSize);
      paintFin(ctx, pal, pal.fin, 2.6, () => {
        ctx.moveTo(-w * 0.28, 0);
        ctx.lineTo(-w * 0.85, -h * 0.42 + tw);
        ctx.lineTo(-w * 0.62, 0);
        ctx.lineTo(-w * 0.88, h * 0.4 - tw);
        ctx.closePath();
      });
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, w * 0.05, -h * 0.3, look.dorsalSize);
      ctx.beginPath();
      ctx.moveTo(-w * 0.12, -h * 0.3);
      ctx.lineTo(w * 0.02, -h * 0.78);
      ctx.lineTo(w * 0.08, -h * 0.55);
      ctx.lineTo(w * 0.16, -h * 0.7);
      ctx.lineTo(w * 0.22, -h * 0.28);
      ctx.closePath();
      ctx.fillStyle = pal.fin;
      ctx.fill();
      strokeOutline(ctx, pal.ink, 2.4);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, -w * 0.05, h * 0.18, look.dorsalSize);
      paintFin(ctx, pal, pal.fin, 2.3, () => {
        lobe(ctx, -w * 0.05, h * 0.18, -w * 0.2, h * 0.55, -w * 0.28, h * 0.22, -w * 0.04, h * 0.16);
      });
      ctx.restore();
    },
    pectoral(ctx, w, h, flap, pal, look) {
      ctx.save();
      ctx.translate(w * 0.02, h * 0.12);
      ctx.scale(look.pectoralSize, look.pectoralSize);
      ctx.rotate(0.7 + flap);
      paintFin(ctx, pal, pal.fin, 2.3, () => {
        lobe(ctx, 0, 0, w * 0.2, h * 0.05, w * 0.12, h * 0.28, 0, h * 0.08);
      });
      ctx.restore();
    },
  },
  neon: {
    eye: "cartoon",
    near: { x: 0.3, y: -0.04, rx: 0.068, ry: 0.15 },
    far: { hide: true, nobrow: true, x: 0, y: 0, rx: 0, ry: 0 },
    blush: [{ x: 0.22, y: 0.14, rx: 0.04, ry: 0.03 }],
    mouth: { x: 0.46, y: 0.08, happy: "u" },
    body(ctx, w, h) {
      ctx.moveTo(w * 0.55, h * 0.04);
      ctx.bezierCurveTo(w * 0.46, -h * 0.1, w * 0.26, -h * 0.32, w * 0.04, -h * 0.34);
      ctx.bezierCurveTo(-w * 0.18, -h * 0.36, -w * 0.4, -h * 0.18, -w * 0.5, -h * 0.04);
      ctx.bezierCurveTo(-w * 0.52, h * 0.02, -w * 0.42, h * 0.12, -w * 0.24, h * 0.16);
      ctx.bezierCurveTo(-w * 0.02, h * 0.26, w * 0.22, h * 0.24, w * 0.4, h * 0.14);
      ctx.bezierCurveTo(w * 0.5, h * 0.08, w * 0.57, h * 0.05, w * 0.55, h * 0.04);
    },
    markings(ctx, w, h, pal) {
      ctx.beginPath();
      ctx.moveTo(w * 0.02, -h * 0.02);
      ctx.lineTo(-w * 0.5, -h * 0.02);
      ctx.lineTo(-w * 0.5, h * 0.08);
      ctx.bezierCurveTo(-w * 0.32, h * 0.22, -w * 0.08, h * 0.3, w * 0.1, h * 0.14);
      ctx.closePath();
      ctx.fillStyle = pal.bellyRed;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.22, -h * 0.1);
      ctx.lineTo(-w * 0.5, -h * 0.06);
      ctx.lineTo(-w * 0.5, h * 0.05);
      ctx.lineTo(w * 0.2, h * 0.04);
      ctx.closePath();
      ctx.fillStyle = pal.stripeEdge;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.2, -h * 0.055);
      ctx.lineTo(-w * 0.5, -h * 0.02);
      ctx.lineTo(-w * 0.5, h * 0.018);
      ctx.lineTo(w * 0.18, h * 0.01);
      ctx.closePath();
      ctx.fillStyle = pal.stripe;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.18, -h * 0.038);
      ctx.lineTo(-w * 0.46, -h * 0.012);
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = Math.max(1.4, h * 0.028);
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * 0.22, -h * 0.12);
      ctx.quadraticCurveTo(w * 0.12, h * 0.0, w * 0.2, h * 0.12);
      ctx.strokeStyle = pal.gill;
      ctx.lineWidth = Math.max(2.6, w * 0.03);
      ctx.stroke();
    },
    backFins(ctx, w, h, und, flap, pal, look) {
      const tw = flap * h * 0.28;
      ctx.save();
      scaleAbout(ctx, -w * 0.42, 0, look.tailSize);
      sheerFin(ctx, pal, 2.4, () => {
        ctx.moveTo(-w * 0.42, -h * 0.05);
        ctx.quadraticCurveTo(-w * 0.72, -h * 0.5 + tw, -w * 1.02, -h * 0.38 + tw * 0.35);
        ctx.quadraticCurveTo(-w * 0.82, -h * 0.08, -w * 0.7, h * 0.01);
        ctx.quadraticCurveTo(-w * 0.82, h * 0.1, -w * 1.02, h * 0.36 - tw * 0.35);
        ctx.quadraticCurveTo(-w * 0.72, h * 0.48 - tw, -w * 0.42, h * 0.08);
        ctx.quadraticCurveTo(-w * 0.5, h * 0.01, -w * 0.42, -h * 0.05);
      });
      finRays(ctx, [
        [-w * 0.46, 0, -w * 0.96, -h * 0.28],
        [-w * 0.46, 0, -w * 0.98, -h * 0.1],
        [-w * 0.46, h * 0.02, -w * 0.96, h * 0.1],
        [-w * 0.46, h * 0.02, -w * 0.96, h * 0.26],
      ]);
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, -w * 0.02, -h * 0.3, look.dorsalSize);
      sheerFin(ctx, pal, 2.3, () => {
        ctx.moveTo(w * 0.02, -h * 0.3);
        ctx.lineTo(-w * 0.06, -h * 0.9);
        ctx.quadraticCurveTo(-w * 0.22, -h * 0.48, -w * 0.34, -h * 0.12);
        ctx.quadraticCurveTo(-w * 0.14, -h * 0.32, w * 0.02, -h * 0.3);
      });
      finRays(ctx, [
        [-w * 0.02, -h * 0.28, -w * 0.08, -h * 0.78],
        [-w * 0.08, -h * 0.24, -w * 0.16, -h * 0.58],
        [-w * 0.14, -h * 0.2, -w * 0.24, -h * 0.36],
      ]);
      ctx.restore();
      ctx.save();
      scaleAbout(ctx, w * 0.02, h * 0.16, look.dorsalSize);
      sheerFin(ctx, pal, 2.2, () => {
        ctx.moveTo(w * 0.02, h * 0.16);
        ctx.quadraticCurveTo(-w * 0.14, h * 0.58, -w * 0.4, h * 0.18);
        ctx.quadraticCurveTo(-w * 0.18, h * 0.1, w * 0.02, h * 0.16);
      });
      finRays(ctx, [
        [-w * 0.02, h * 0.16, -w * 0.16, h * 0.42],
        [-w * 0.08, h * 0.16, -w * 0.26, h * 0.32],
      ]);
      sheerFin(ctx, pal, 2, () => {
        ctx.moveTo(w * 0.08, h * 0.16);
        ctx.quadraticCurveTo(w * 0.02, h * 0.42, -w * 0.1, h * 0.26);
        ctx.quadraticCurveTo(-w * 0.02, h * 0.14, w * 0.08, h * 0.16);
      });
      ctx.restore();
    },
    pectoral(ctx, w, h, flap, pal, look) {
      ctx.save();
      ctx.translate(w * 0.04, h * 0.1);
      ctx.scale(look.pectoralSize, look.pectoralSize);
      ctx.rotate(-0.7 + flap);
      sheerFin(ctx, pal, 2.1, () => {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-w * 0.04, h * 0.2, -w * 0.18, h * 0.12);
        ctx.quadraticCurveTo(-w * 0.08, h * 0.02, 0, 0);
      });
      finRays(ctx, [
        [0, h * 0.02, -w * 0.14, h * 0.08],
        [0, h * 0.02, -w * 0.12, h * 0.12],
      ]);
      ctx.restore();
    },
  },
};

function paletteFor(shape, user) {
  const src = user || "#ffd166";
  const accent = accentOf(src);
  const iris = irisOf(accent);
  const ink = inkOf(src);
  const shared = {
    body: src,
    hi: tune(src, { dl: 0.2, ds: -0.1 }),
    belly: tune(src, { dh: 8, dl: 0.08, ds: -0.04 }),
    fin: tune(src, { dh: 16, dl: -0.08, ds: 0.08 }),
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
      finB: tune(accent, { dh: 18, dl: 0.16, ds: -0.08 }),
      brow: ink,
    };
  }
  if (shape === "betta") {
    return {
      ...shared,
      belly: markOf(src),
      bellyBand: tune(src, { dl: 0.18, ds: -0.16 }),
      stripe: accent,
      fin: tune(src, { dh: 22, dl: -0.06, ds: 0.1 }),
    };
  }
  if (shape === "neon") {
    return {
      ...shared,
      fin: tune(src, { dl: 0.18, ds: -0.28 }),
      stripe: "#2ad8ff",
      stripeEdge: "#1560c8",
      bellyRed: "#ff2a3a",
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

function strokeOutline(ctx, color, width = 3) {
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

/** Shift the chosen color. dh in degrees; dl/ds are added; s/l replace when set. */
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
  return hslCss(c.h, Math.min(0.5, c.s), 0.16);
}

function irisOf(accent) {
  return {
    light: tune(accent, { dl: 0.28, ds: -0.28 }),
    mid: accent,
    dark: tune(accent, { dl: -0.24, ds: 0.04 }),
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
