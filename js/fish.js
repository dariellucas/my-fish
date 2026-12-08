import { SPECIES, getEmotion } from "./config.js";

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
    /** Resting / nằm im khi đói */
    this.restT = 0;
    this.wanderTx = null;
    this.wanderTy = null;
    this.wanderRetarget = 0;
  }

  /** Shared body size for hit-tests / drawing. */
  bodySize() {
    const sp = this.species;
    const scale = 0.55 + this.plump * 0.55;
    const hungerH = 0.85 + (this.state.hunger / 100) * 0.3;
    const tall = sp.tall ?? 1;
    return {
      scale,
      bodyW: 78 * sp.body * scale,
      bodyH: 42 * tall * scale * hungerH,
      eyeMul: sp.eye ?? 1,
      finMul: sp.fin ?? 1,
      shape: sp.shape || "goldfish",
    };
  }

  /** World position near the mouth (for eating hit-tests). */
  mouthPos() {
    const { bodyW, bodyH } = this.bodySize();
    return {
      x: this.x + this.facing * bodyW * 0.45,
      y: this.y + bodyH * 0.1,
    };
  }

  /** Start a visible bite (há miệng rồi ngậm). */
  triggerChomp() {
    this.chompT = 0.42;
    this.wiggleBoost = Math.max(this.wiggleBoost, 3.5);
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

  update(dt, bounds) {
    const energy = this.energy;
    this.phase += dt * (3.2 + energy * 7 + this.wiggleBoost);
    this.wiggleBoost = Math.max(0, this.wiggleBoost - dt * 2);
    this.bob += dt * (0.7 + energy * 1.8);

    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 0.12;
      this.blinkT = 2.5 + Math.random() * 4;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt);
    if (this.chompT > 0) this.chompT = Math.max(0, this.chompT - dt);
    if (this.restT > 0) this.restT = Math.max(0, this.restT - dt);

    // No + vui: nhanh; đói: chậm
    const seekBoost =
      this.mode === "seek" || this.mode === "return" || this.mode === "follow"
        ? 1.45
        : 1;
    let maxSpeed = (28 + energy * 210) * seekBoost;
    if (this.isLively) maxSpeed *= 1.25;
    if (this.isSluggish) maxSpeed *= 0.45;

    if (this.targetX != null) {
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
      this.updateWander(dt, bounds, maxSpeed, energy);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Phạm vi bơi: vui/no → gần mép hơn; đói → thu hẹp quanh giữa
    const roam = this.isLively ? 0.08 : this.isSluggish ? 0.28 : 0.16;
    const padX = Math.max(40, bounds.w * roam);
    const padY = Math.max(40, bounds.h * roam);
    if (this.x < padX) {
      this.x = padX;
      this.vx = Math.abs(this.vx) * 0.75;
    }
    if (this.x > bounds.w - padX) {
      this.x = bounds.w - padX;
      this.vx = -Math.abs(this.vx) * 0.75;
    }
    if (this.y < padY) {
      this.y = padY;
      this.vy = Math.abs(this.vy) * 0.75;
    }
    if (this.y > bounds.h - padY) {
      this.y = bounds.h - padY;
      this.vy = -Math.abs(this.vy) * 0.75;
    }

    if (Math.abs(this.vx) > 6) this.facing = this.vx >= 0 ? 1 : -1;
  }

  updateWander(dt, bounds, maxSpeed, energy) {
    // Đói: đôi khi nằm im
    if (this.isSluggish && this.restT <= 0 && Math.random() < dt * 0.35) {
      this.restT = 1.8 + Math.random() * 3.2;
      this.wanderTx = null;
      this.wanderTy = null;
    }

    if (this.restT > 0) {
      this.vx *= Math.pow(0.08, dt);
      this.vy *= Math.pow(0.08, dt);
      // nhịp thở nhẹ
      this.vy += Math.sin(this.bob * 2) * 4 * dt;
      // kéo về vùng giữa bể
      this.vx += (bounds.cx - this.x) * 0.35 * dt;
      this.vy += (bounds.cy * 1.05 - this.y) * 0.35 * dt;
      return;
    }

    this.wanderRetarget -= dt;
    const needTarget =
      this.wanderTx == null ||
      this.wanderRetarget <= 0 ||
      Math.hypot(this.x - this.wanderTx, this.y - this.wanderTy) < 28;

    if (needTarget) {
      // Vui/no: điểm xa; đói: điểm gần giữa
      const spread = this.isLively
        ? 0.42
        : this.isSluggish
          ? 0.16
          : 0.28;
      this.wanderTx = bounds.cx + (Math.random() * 2 - 1) * bounds.w * spread;
      this.wanderTy = bounds.cy + (Math.random() * 2 - 1) * bounds.h * spread * 0.85;
      this.wanderRetarget = this.isLively
        ? 1.4 + Math.random() * 2.2
        : this.isSluggish
          ? 2.8 + Math.random() * 2.5
          : 2 + Math.random() * 2;
    }

    const dx = this.wanderTx - this.x;
    const dy = this.wanderTy - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const cruise = maxSpeed * (0.4 + energy * 0.6);
    const desiredVx = (dx / dist) * cruise;
    const desiredVy = (dy / dist) * cruise * 0.9;
    const steer = this.isLively ? 2.8 : this.isSluggish ? 1.4 : 2.1;
    this.vx += (desiredVx - this.vx) * Math.min(1, dt * steer);
    this.vy += (desiredVy - this.vy) * Math.min(1, dt * steer);

    // Đói: luôn bị kéo gần giữa; vui: ít bị kéo
    if (this.isSluggish) {
      this.vx += (bounds.cx - this.x) * 0.55 * dt;
      this.vy += (bounds.cy - this.y) * 0.55 * dt;
    } else if (!this.isLively) {
      this.vx += (bounds.cx - this.x) * 0.12 * dt;
      this.vy += (bounds.cy - this.y) * 0.12 * dt;
    }

    const speed = Math.hypot(this.vx, this.vy);
    const cap = maxSpeed * (this.isLively ? 0.95 : 0.35 + energy * 0.55);
    if (speed > cap) {
      this.vx = (this.vx / speed) * cap;
      this.vy = (this.vy / speed) * cap;
    }
  }

  draw(ctx, t) {
    const { bodyW, bodyH, eyeMul, finMul, shape } = this.bodySize();
    const und = Math.sin(this.phase) * (5 + this.energy * 6);
    const pitch = Math.atan2(this.vy, Math.abs(this.vx) + 20) * 0.45;
    const color = this.state.color;
    const belly = shade(color, 0.35);
    const dark = shade(color, -0.28);
    const mid = shade(color, -0.12);

    ctx.save();
    ctx.translate(this.x, this.y + Math.sin(this.bob) * (2 + this.energy * 3));
    ctx.scale(this.facing, 1);
    ctx.rotate(pitch);

    // soft shadow
    ctx.save();
    ctx.translate(0, bodyH * 0.55);
    ctx.scale(1, 0.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyW * 0.55, bodyH * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8,40,60,0.18)";
    ctx.fill();
    ctx.restore();

    const tailWave = Math.sin(this.phase * 1.2) * (10 + this.energy * 10) * finMul;
    const dWave = Math.sin(this.phase * 0.9 + 1) * 4;

    this.drawTail(ctx, shape, bodyW, bodyH, und, tailWave, dark, color);
    this.drawDorsal(ctx, shape, bodyW, bodyH, dWave, mid, color);
    this.drawPelvic(ctx, shape, bodyW, bodyH, und, color);
    this.drawBody(ctx, shape, bodyW, bodyH, und, color, belly);
    this.drawMarkings(ctx, shape, bodyW, bodyH, color);

    // head shine
    ctx.beginPath();
    ctx.ellipse(bodyW * 0.22, -bodyH * 0.12, bodyW * 0.12, bodyH * 0.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fill();

    // eye
    const eyeX = bodyW * (shape === "neon" ? 0.36 : shape === "blob" ? 0.24 : 0.28);
    const eyeY = -bodyH * (shape === "blob" ? 0.05 : 0.08);
    const eyeR = Math.max(4, bodyH * 0.22 * eyeMul);
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = "rgba(20,40,50,0.15)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (this.blink > 0) {
      ctx.beginPath();
      ctx.moveTo(eyeX - eyeR, eyeY);
      ctx.quadraticCurveTo(eyeX, eyeY + eyeR * 0.2, eyeX + eyeR, eyeY);
      ctx.strokeStyle = "#234";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      const pupil = eyeR * 0.55;
      const lookX = Math.max(-1.5, Math.min(1.5, this.vx * 0.01 * this.facing));
      ctx.beginPath();
      ctx.arc(eyeX + lookX, eyeY + 0.5, pupil, 0, Math.PI * 2);
      ctx.fillStyle = "#1a2b36";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + lookX - pupil * 0.25, eyeY - pupil * 0.25, pupil * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }

    this.drawMouth(ctx, bodyW, bodyH);

    if (this.carrying) {
      ctx.beginPath();
      ctx.arc(bodyW * 0.48, bodyH * 0.05, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#ffb703";
      ctx.fill();
      ctx.strokeStyle = "#e09f00";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  drawTail(ctx, shape, bodyW, bodyH, und, tailWave, dark, color) {
    ctx.fillStyle = dark;
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;

    if (shape === "goldfish") {
      // Đuôi xòe quạt đôi
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.35, -bodyH * 0.1);
      ctx.quadraticCurveTo(-bodyW * 0.7, -bodyH * 1.15 + tailWave, -bodyW * 1.15, -bodyH * 0.35 + tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.75, -bodyH * 0.05, -bodyW * 0.35, 0);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.35, bodyH * 0.1);
      ctx.quadraticCurveTo(-bodyW * 0.7, bodyH * 1.15 - tailWave, -bodyW * 1.15, bodyH * 0.35 - tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.75, bodyH * 0.05, -bodyW * 0.35, 0);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (shape === "betta") {
      // Đuôi voile dài
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.3, 0);
      ctx.quadraticCurveTo(-bodyW * 0.55 + und * 0.3, -bodyH * 1.4 + tailWave, -bodyW * 1.35, -bodyH * 0.55 + tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.95, -bodyH * 0.1, -bodyW * 1.4, bodyH * 0.15 - tailWave * 0.4);
      ctx.quadraticCurveTo(-bodyW * 0.9, bodyH * 0.55, -bodyW * 1.25, bodyH * 0.95 - tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.55 + und * 0.3, bodyH * 0.85, -bodyW * 0.3, 0);
      ctx.fillStyle = shade(color, -0.18);
      ctx.fill();
      ctx.stroke();
      // gân vây
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5;
      for (const t of [0.25, 0.5, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(-bodyW * 0.32, 0);
        ctx.quadraticCurveTo(
          -bodyW * (0.7 + t * 0.2),
          (-0.6 + t) * bodyH + tailWave * 0.3,
          -bodyW * (1.15 + t * 0.15),
          (-0.4 + t * 1.1) * bodyH
        );
        ctx.stroke();
      }
      return;
    }

    if (shape === "neon") {
      // Đuôi nhỏ, nhọn
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.42, 0);
      ctx.lineTo(-bodyW * 0.85, -bodyH * 0.45 + tailWave * 0.5);
      ctx.lineTo(-bodyW * 0.72, 0);
      ctx.lineTo(-bodyW * 0.85, bodyH * 0.45 - tailWave * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (shape === "blob") {
      // Đuôi tí hon
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.38, 0);
      ctx.quadraticCurveTo(-bodyW * 0.55, -bodyH * 0.45 + tailWave * 0.3, -bodyW * 0.72, -bodyH * 0.08 + tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.58, 0, -bodyW * 0.72, bodyH * 0.08 - tailWave);
      ctx.quadraticCurveTo(-bodyW * 0.55, bodyH * 0.45 - tailWave * 0.3, -bodyW * 0.38, 0);
      ctx.fill();
      ctx.stroke();
      return;
    }

    // clown — đuôi tròn vừa
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.4, 0);
    ctx.quadraticCurveTo(-bodyW * 0.55 + und * 0.2, -bodyH * 0.9 + tailWave * 0.15, -bodyW * 0.95, -bodyH * 0.2 + tailWave);
    ctx.quadraticCurveTo(-bodyW * 0.72, 0, -bodyW * 0.95, bodyH * 0.2 - tailWave);
    ctx.quadraticCurveTo(-bodyW * 0.55 + und * 0.2, bodyH * 0.9 - tailWave * 0.15, -bodyW * 0.4, 0);
    ctx.fill();
    ctx.stroke();
  }

  drawDorsal(ctx, shape, bodyW, bodyH, dWave, mid, color) {
    ctx.fillStyle = mid;

    if (shape === "betta") {
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.2, -bodyH * 0.25);
      ctx.quadraticCurveTo(bodyW * 0.05, -bodyH * 1.55 + dWave, bodyW * 0.4, -bodyH * 0.2);
      ctx.quadraticCurveTo(bodyW * 0.1, -bodyH * 0.55, -bodyW * 0.2, -bodyH * 0.25);
      ctx.fillStyle = shade(color, -0.08);
      ctx.fill();
      return;
    }

    if (shape === "neon") {
      ctx.beginPath();
      ctx.moveTo(0, -bodyH * 0.25);
      ctx.quadraticCurveTo(bodyW * 0.12, -bodyH * 0.7 + dWave, bodyW * 0.22, -bodyH * 0.18);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (shape === "goldfish") {
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.05, -bodyH * 0.35);
      ctx.quadraticCurveTo(bodyW * 0.08, -bodyH * 1.05 + dWave, bodyW * 0.28, -bodyH * 0.3);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (shape === "blob") {
      // vây lưng bé xíu
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.02, -bodyH * 0.4);
      ctx.quadraticCurveTo(bodyW * 0.08, -bodyH * 0.7 + dWave, bodyW * 0.18, -bodyH * 0.35);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // clown pointed dorsal
    ctx.beginPath();
    ctx.moveTo(-bodyW * 0.08, -bodyH * 0.3);
    ctx.lineTo(bodyW * 0.08, -bodyH * 1.05 + dWave);
    ctx.lineTo(bodyW * 0.22, -bodyH * 0.25);
    ctx.closePath();
    ctx.fill();
  }

  drawPelvic(ctx, shape, bodyW, bodyH, und, color) {
    ctx.fillStyle = shade(color, 0.1);
    if (shape === "betta") {
      ctx.beginPath();
      ctx.moveTo(bodyW * 0.05, bodyH * 0.2);
      ctx.quadraticCurveTo(-bodyW * 0.05, bodyH * 1.15 + und * 0.4, -bodyW * 0.35, bodyH * 0.55);
      ctx.quadraticCurveTo(0, bodyH * 0.45, bodyW * 0.05, bodyH * 0.2);
      ctx.fill();
      return;
    }
    if (shape === "neon" || shape === "blob") {
      ctx.beginPath();
      ctx.moveTo(bodyW * 0.05, bodyH * 0.2);
      ctx.quadraticCurveTo(0, bodyH * 0.45 + und * 0.2, -bodyW * 0.08, bodyH * 0.22);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(bodyW * 0.05, bodyH * 0.25);
    ctx.quadraticCurveTo(0, bodyH * 0.75 + und * 0.3, -bodyW * 0.1, bodyH * 0.35);
    ctx.fill();
  }

  drawBody(ctx, shape, bodyW, bodyH, und, color, belly) {
    const grad = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
    grad.addColorStop(0, shade(color, 0.15));
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, belly);
    ctx.fillStyle = grad;

    ctx.beginPath();
    if (shape === "neon") {
      // thon dài
      ctx.ellipse(und * 0.1, 0, bodyW * 0.48, bodyH * 0.48, 0, 0, Math.PI * 2);
    } else if (shape === "blob") {
      // gần tròn
      ctx.ellipse(und * 0.08, 0, bodyW * 0.5, bodyH * 0.55, 0, 0, Math.PI * 2);
    } else if (shape === "goldfish") {
      ctx.ellipse(und * 0.12, 0, bodyW * 0.46, bodyH * 0.55, 0, 0, Math.PI * 2);
    } else if (shape === "betta") {
      ctx.ellipse(und * 0.12, 0, bodyW * 0.42, bodyH * 0.48, 0, 0, Math.PI * 2);
    } else {
      // clown
      ctx.ellipse(und * 0.12, 0, bodyW * 0.48, bodyH * 0.5, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // belly highlight
    ctx.beginPath();
    ctx.ellipse(bodyW * 0.05, bodyH * 0.12, bodyW * 0.26, bodyH * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();
  }

  drawMarkings(ctx, shape, bodyW, bodyH, color) {
    if (shape === "clown") {
      // sọc trắng + viền tối kiểu cá hề
      const bands = [-0.18, 0.08, 0.32];
      for (const ox of bands) {
        ctx.beginPath();
        ctx.moveTo(bodyW * ox, -bodyH * 0.42);
        ctx.quadraticCurveTo(bodyW * (ox + 0.02), 0, bodyW * ox, bodyH * 0.42);
        ctx.strokeStyle = "rgba(30,40,50,0.55)";
        ctx.lineWidth = Math.max(7, bodyW * 0.1);
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bodyW * ox, -bodyH * 0.38);
        ctx.quadraticCurveTo(bodyW * (ox + 0.02), 0, bodyW * ox, bodyH * 0.38);
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.lineWidth = Math.max(4, bodyW * 0.06);
        ctx.stroke();
      }
      return;
    }

    if (shape === "neon") {
      // sọc neon xanh + hồng
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.35, -bodyH * 0.08);
      ctx.quadraticCurveTo(0, -bodyH * 0.22, bodyW * 0.38, -bodyH * 0.02);
      ctx.strokeStyle = "rgba(80,255,230,0.95)";
      ctx.lineWidth = Math.max(3, bodyH * 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-bodyW * 0.32, bodyH * 0.06);
      ctx.quadraticCurveTo(0, bodyH * 0.02, bodyW * 0.36, bodyH * 0.1);
      ctx.strokeStyle = "rgba(255,90,180,0.85)";
      ctx.lineWidth = Math.max(2, bodyH * 0.18);
      ctx.stroke();
      return;
    }

    if (shape === "blob") {
      // má phồng + đốm
      ctx.beginPath();
      ctx.ellipse(bodyW * 0.2, bodyH * 0.18, bodyW * 0.16, bodyH * 0.16, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,140,160,0.65)";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-bodyW * 0.05, -bodyH * 0.1, bodyW * 0.06, bodyH * 0.05, 0, 0, Math.PI * 2);
      ctx.ellipse(bodyW * 0.08, bodyH * 0.02, bodyW * 0.045, bodyH * 0.04, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(color, -0.22);
      ctx.fill();
      return;
    }

    if (shape === "goldfish") {
      // vảy gợi ý
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.beginPath();
          ctx.arc(
            -bodyW * 0.12 + i * bodyW * 0.14,
            -bodyH * 0.12 + j * bodyH * 0.22,
            bodyW * 0.05,
            0.2 * Math.PI,
            1.1 * Math.PI
          );
          ctx.stroke();
        }
      }
      return;
    }

    if (shape === "betta") {
      // ánh metallic nhẹ trên thân
      ctx.beginPath();
      ctx.ellipse(bodyW * 0.05, -bodyH * 0.08, bodyW * 0.18, bodyH * 0.12, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
    }
  }

  drawMouth(ctx, bodyW, bodyH) {
    const mx = bodyW * 0.42;
    const my = bodyH * 0.12;
    const open = this.mouthOpen;

    // Chomp: miệng há to rồi ngậm — rõ khi đớp đồ ăn
    if (open > 0.05) {
      const rw = 6 + open * 10;
      const rh = 4 + open * 12;
      ctx.beginPath();
      ctx.ellipse(mx + 3, my + 2, rw, rh, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#2a1018";
      ctx.fill();
      // lưỡi / trong miệng
      ctx.beginPath();
      ctx.ellipse(mx + 3, my + 2 + rh * 0.2, rw * 0.55, rh * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,110,130,0.7)";
      ctx.fill();
      ctx.strokeStyle = "#1a2b36";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(mx + 3, my + 2, rw, rh, 0, 0, Math.PI * 2);
      ctx.stroke();
      // hàm trên/ dưới gợi ý đớp
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx + 3, my + 2 - rh * 0.15, rw * 0.85, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      return;
    }

    ctx.strokeStyle = "#2a4050";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    const expr = this.expression;

    ctx.beginPath();
    if (expr === "happy") {
      ctx.arc(mx, my - 2, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (expr === "sad" || expr === "hungry") {
      ctx.arc(mx, my + 8, 7, 1.15 * Math.PI, 1.85 * Math.PI);
    } else {
      ctx.moveTo(mx - 5, my + 2);
      ctx.quadraticCurveTo(mx, my + 5, mx + 5, my + 2);
    }
    ctx.stroke();

    if (expr === "hungry") {
      ctx.beginPath();
      ctx.arc(mx + 1, my + 1, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,120,120,0.45)";
      ctx.fill();
    }
  }
}

export function drawFishPreview(canvas, speciesId, color, growth = 0.7, hunger = 80, mood = 80) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#8fdfff");
  bg.addColorStop(1, "#2f8fb8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // bubbles
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(30 + i * 32, 20 + (i % 3) * 40, 3 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  const fish = new Fish({
    species: speciesId,
    color,
    growth,
    hunger,
    mood,
  });
  fish.x = w * 0.55;
  fish.y = h * 0.52;
  fish.facing = 1;
  fish.phase = performance.now() / 180;
  fish.bob = performance.now() / 400;
  fish.draw(ctx, performance.now() / 1000);
}

function shade(hex, amt) {
  const { r, g, b } = hexToRgb(hex);
  const t = (c) => Math.max(0, Math.min(255, Math.round(c + 255 * amt)));
  return `rgb(${t(r)},${t(g)},${t(b)})`;
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}