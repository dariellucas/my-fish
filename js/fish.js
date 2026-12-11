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
    /** Seconds left in a sneeze (dirty water) */
    this.sneezeT = 0;
    /** Resting / nằm im khi đói */
    this.restT = 0;
    this.wanderTx = null;
    this.wanderTy = null;
    this.wanderRetarget = 0;
    /** 1 = lớn bằng bố mẹ; cá con nhỏ hơn */
    this.scaleMul = 1;
  }

  /** Shared body size for hit-tests / drawing. */
  bodySize() {
    const sp = this.species;
    const mul = this.scaleMul ?? 1;
    const scale = (0.55 + this.plump * 0.55) * mul;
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
    const { bodyW, bodyH, shape } = this.bodySize();
    const m = MOUTH_LOCAL[shape] || MOUTH_LOCAL.goldfish;
    return {
      x: this.x + this.facing * bodyW * m.x,
      y: this.y + bodyH * m.y,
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
    if (this.sneezeT > 0) {
      this.sneezeT = Math.max(0, this.sneezeT - dt);
      this.blink = Math.max(this.blink, 0.08);
    }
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
      this.vy += Math.sin(this.bob * 2) * 4 * dt;
      return;
    }

    this.wanderRetarget -= dt;
    const needTarget =
      this.wanderTx == null ||
      this.wanderRetarget <= 0 ||
      Math.hypot(this.x - this.wanderTx, this.y - this.wanderTy) < 28;

    if (needTarget) {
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

    const dx = this.wanderTx - this.x;
    const dy = this.wanderTy - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const cruise = maxSpeed * (0.4 + energy * 0.6);
    const desiredVx = (dx / dist) * cruise;
    const desiredVy = (dy / dist) * cruise * 0.9;
    const steer = this.isLively ? 2.8 : this.isSluggish ? 1.4 : 2.1;
    this.vx += (desiredVx - this.vx) * Math.min(1, dt * steer);
    this.vy += (desiredVy - this.vy) * Math.min(1, dt * steer);

    const speed = Math.hypot(this.vx, this.vy);
    const cap = maxSpeed * (this.isLively ? 0.95 : 0.35 + energy * 0.55);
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
    const pal = paletteFor(shape, this.state.color || "#ffd166");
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

    const spec = SPECIES_ART[shape] || SPECIES_ART.goldfish;
    const blinking = this.blink > 0;
    const protrude = !!spec.far.out && (!blinking || spec.far.peek);
    if (protrude) {
      this.paintEye(ctx, spec.far, bodyW, bodyH, pal, spec.eye, false);
    }
    spec.backFins(ctx, bodyW, bodyH, und, flap, pal);
    this.paintBody(ctx, spec, bodyW, bodyH, pal);
    this.paintFace(ctx, spec, bodyW, bodyH, pal, protrude);
    spec.pectoral(ctx, bodyW, bodyH, flap, pal);

    if (this.carrying) {
      const m = MOUTH_LOCAL[shape] || MOUTH_LOCAL.goldfish;
      ctx.beginPath();
      ctx.arc(bodyW * m.x, bodyH * m.y, Math.max(6, bodyH * 0.12), 0, Math.PI * 2);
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
    const spec = SPECIES_ART[shape] || SPECIES_ART.goldfish;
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
    const expr = this.expression;
    const blink = this.blink > 0;
    const open = this.mouthOpen;
    if (!farAlready && !spec.far.hide) this.paintEye(ctx, spec.far, w, h, pal, spec.eye, false);
    this.paintEye(ctx, spec.near, w, h, pal, spec.eye, false);

    const droop = expr === "sad" || expr === "hungry";
    const lift = expr === "happy" ? -1 : droop ? 1 : 0;
    for (const eye of [spec.far, spec.near]) {
      if (eye.hide || eye.nobrow) continue;
      const ex = w * eye.x;
      const ey = h * eye.y;
      const er = h * eye.ry;
      ctx.beginPath();
      ctx.moveTo(ex - er * 0.7, ey - er * (1.15 - lift * 0.15));
      ctx.quadraticCurveTo(
        ex,
        ey - er * (1.55 - lift * 0.45),
        ex + er * 0.75,
        ey - er * (1.05 + lift * 0.2)
      );
      ctx.strokeStyle = pal.brow || pal.ink;
      ctx.lineWidth = Math.max(1.6, er * 0.16);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    const blushA = expr === "happy" ? 0.55 : droop ? 0.22 : 0.4;
    ctx.fillStyle = `rgba(255,130,160,${blushA})`;
    for (const b of spec.blush) {
      ctx.beginPath();
      ctx.ellipse(w * b.x, h * b.y, w * b.rx, h * b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (expr === "happy") {
      const n = spec.near;
      ctx.beginPath();
      ctx.ellipse(w * n.x, h * n.y + h * n.ry * 0.72, w * n.rx * 0.7, h * n.ry * 0.22, 0, 0, Math.PI);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    this.paintMouth(ctx, spec, w, h, pal, expr, open, blink);
  }

  paintEye(ctx, eye, w, h, pal, kind, ignoreBlink) {
    const ex = w * eye.x;
    const ey = h * eye.y;
    const rx = w * eye.rx;
    const ry = h * eye.ry;
    const blink = !ignoreBlink && this.blink > 0;
    const droop = this.expression === "sad" || this.expression === "hungry";
    const happy = this.expression === "happy";

    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - rx, ey);
      const bow = happy ? -ry * 0.55 : ry * 0.35;
      ctx.quadraticCurveTo(ex, ey + bow, ex + rx, ey);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(2.6, ry * 0.42);
      ctx.lineCap = "round";
      ctx.stroke();
      return;
    }

    if (kind === "bean") {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#1c2430";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex - rx * 0.25, ey - ry * 0.28, rx * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + rx * 0.22, ey - ry * 0.05, rx * 0.14, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    strokeOutline(ctx, pal.ink, Math.max(1.8, ry * 0.14));
    ctx.stroke();

    const iris = kind === "anime" ? { light: "#e2b07a", mid: "#6b3a1e", dark: "#241208" } : pal.iris;
    const irx = rx * (kind === "anime" ? 0.72 : 0.62);
    const iry = ry * (kind === "anime" ? 0.72 : 0.62);
    const ig = ctx.createRadialGradient(ex - irx * 0.2, ey - iry * 0.2, irx * 0.1, ex, ey, irx);
    ig.addColorStop(0, iris.light);
    ig.addColorStop(0.5, iris.mid);
    ig.addColorStop(1, iris.dark);
    ctx.beginPath();
    ctx.ellipse(ex, ey + ry * 0.04, irx, iry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ex, ey + ry * 0.08, irx * 0.48, iry * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#140e12";
    ctx.fill();
    const glint = droop ? 0.55 : 1;
    ctx.globalAlpha = glint;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(ex - irx * 0.35, ey - iry * 0.28, irx * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + irx * 0.28, ey + iry * 0.22, irx * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (droop) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pal.body;
      ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 0.42);
      ctx.restore();
    }

    if (kind === "anime") {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(1.5, ry * 0.1);
      ctx.beginPath();
      ctx.moveTo(ex + rx * 0.7, ey - ry * 0.2);
      ctx.quadraticCurveTo(ex + rx * 1.25, ey - ry * 0.55, ex + rx * 1.05, ey + ry * 0.15);
      ctx.stroke();
    }
  }

  paintMouth(ctx, spec, w, h, pal, expr, open) {
    const mx = w * spec.mouth.x;
    const my = h * spec.mouth.y;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (open > 0.05) {
      const rw = w * 0.06 + open * w * 0.06;
      const rh = h * 0.05 + open * h * 0.12;
      ctx.beginPath();
      ctx.ellipse(mx, my, rw, rh, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = "#2a1014";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(mx, my + rh * 0.25, rw * 0.55, rh * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7a90";
      ctx.fill();
      strokeOutline(ctx, pal.ink, 2.2);
      ctx.beginPath();
      ctx.ellipse(mx, my, rw, rh, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = Math.max(2.2, h * 0.045);
    const style = spec.mouth.happy;
    ctx.beginPath();
    if (expr === "sad") {
      ctx.arc(mx, my + h * 0.1, w * 0.08, 1.05 * Math.PI, 1.95 * Math.PI);
      ctx.stroke();
      return;
    }
    if (expr === "hungry") {
      ctx.ellipse(mx, my, w * 0.045, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#3a1820";
      ctx.fill();
      ctx.stroke();
      return;
    }
    if (expr !== "happy") {
      ctx.moveTo(mx - w * 0.05, my);
      ctx.quadraticCurveTo(mx, my + h * 0.04, mx + w * 0.05, my);
      ctx.stroke();
      return;
    }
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
}

const MOUTH_LOCAL = {
  goldfish: { x: 0.2, y: 0.16 },
  clown: { x: 0.38, y: 0.1 },
  blob: { x: 0.3, y: 0.14 },
  betta: { x: 0.4, y: 0.08 },
  neon: { x: 0.46, y: 0.08 },
};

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
    backFins(ctx, w, h, und, flap, pal) {
      const tw = flap * h * 0.35;
      paintFin(ctx, pal, pal.fin, 2.8, () => {
        lobe(ctx, -w * 0.28, -h * 0.05, -w * 0.55, -h * 0.85 + tw, -w * 0.95, -h * 0.28 + tw, -w * 0.55, -h * 0.02);
      });
      paintFin(ctx, pal, pal.fin, 2.8, () => {
        lobe(ctx, -w * 0.28, h * 0.05, -w * 0.55, h * 0.85 - tw, -w * 0.95, h * 0.28 - tw, -w * 0.55, h * 0.02);
      });
      for (const ox of [-0.02, 0.12]) {
        paintFin(ctx, pal, pal.finDeep, 2.4, () => {
          lobe(ctx, w * ox, -h * 0.36, w * (ox + 0.08), -h * 0.85, w * (ox + 0.2), -h * 0.32, w * (ox + 0.06), -h * 0.4);
        });
      }
      paintFin(ctx, pal, pal.fin, 2.2, () => {
        lobe(ctx, -w * 0.02, h * 0.28, -w * 0.02, h * 0.62, -w * 0.16, h * 0.42, w * 0.02, h * 0.3);
      });
    },
    pectoral(ctx, w, h, flap, pal) {
      ctx.save();
      ctx.translate(w * 0.02, h * 0.18);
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
    backFins(ctx, w, h, und, flap, pal) {
      const tw = flap * h * 0.28;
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
      paintFin(ctx, pal, pal.fin, 2.4, () => {
        ctx.moveTo(-w * 0.08, -h * 0.44);
        ctx.quadraticCurveTo(-w * 0.14, -h * 0.86, -w * 0.3, -h * 0.7);
        ctx.quadraticCurveTo(-w * 0.44, -h * 0.5, -w * 0.46, -h * 0.18);
        ctx.quadraticCurveTo(-w * 0.22, -h * 0.46, -w * 0.08, -h * 0.44);
      });
      paintFin(ctx, pal, pal.fin, 2.3, () => {
        ctx.moveTo(-w * 0.06, h * 0.32);
        ctx.quadraticCurveTo(-w * 0.2, h * 0.66, -w * 0.38, h * 0.28);
        ctx.quadraticCurveTo(-w * 0.22, h * 0.2, -w * 0.06, h * 0.32);
      });
    },
    pectoral(ctx, w, h, flap, pal) {
      ctx.save();
      ctx.translate(w * 0.1, h * 0.1);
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
    backFins(ctx, w, h, und, flap, pal) {
      const tw = flap * h * 0.3;
      const g = ctx.createLinearGradient(-w * 0.4, 0, -w * 1.1, 0);
      g.addColorStop(0, pal.finA);
      g.addColorStop(1, pal.finB);
      paintFin(ctx, pal, g, 2.8, () => {
        ctx.moveTo(-w * 0.32, 0);
        ctx.quadraticCurveTo(-w * 0.7, -h * 0.7 + tw, -w * 1.05, -h * 0.08 + tw);
        ctx.quadraticCurveTo(-w * 0.75, 0, -w * 1.05, h * 0.08 - tw);
        ctx.quadraticCurveTo(-w * 0.7, h * 0.7 - tw, -w * 0.32, 0);
      });
      paintFin(ctx, pal, pal.finA, 2.6, () => {
        lobe(ctx, -w * 0.05, -h * 0.4, w * 0.12, -h * 0.95, w * 0.38, -h * 0.34, w * 0.08, -h * 0.46);
      });
      paintFin(ctx, pal, pal.finB, 2.3, () => {
        lobe(ctx, -w * 0.08, h * 0.32, -w * 0.05, h * 0.62, -w * 0.22, h * 0.4, -w * 0.06, h * 0.34);
      });
    },
    pectoral(ctx, w, h, flap, pal) {
      ctx.save();
      ctx.translate(w * 0.04, h * 0.2);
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
    backFins(ctx, w, h, und, flap, pal) {
      const tw = flap * h * 0.45;
      paintFin(ctx, pal, pal.fin, 2.6, () => {
        ctx.moveTo(-w * 0.28, 0);
        ctx.lineTo(-w * 0.85, -h * 0.42 + tw);
        ctx.lineTo(-w * 0.62, 0);
        ctx.lineTo(-w * 0.88, h * 0.4 - tw);
        ctx.closePath();
      });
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
      paintFin(ctx, pal, pal.fin, 2.3, () => {
        lobe(ctx, -w * 0.05, h * 0.18, -w * 0.2, h * 0.55, -w * 0.28, h * 0.22, -w * 0.04, h * 0.16);
      });
    },
    pectoral(ctx, w, h, flap, pal) {
      ctx.save();
      ctx.translate(w * 0.02, h * 0.12);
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
    backFins(ctx, w, h, und, flap, pal) {
      const tw = flap * h * 0.28;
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
    },
    pectoral(ctx, w, h, flap, pal) {
      ctx.save();
      ctx.translate(w * 0.04, h * 0.1);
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
  });
  ctx.save();
  ctx.translate(w * 0.56, h * 0.56);
  ctx.scale(0.82, 0.82);
  fish.x = 8;
  fish.y = 0;
  fish.facing = 1;
  fish.phase = performance.now() / 180;
  fish.bob = performance.now() / 400;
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
