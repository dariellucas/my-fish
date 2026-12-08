/**
 * Fetch ball with drag-and-release throw.
 * Quãng bay phụ thuộc độ dài "cánh tay lực" (kéo càng dài → ném càng xa).
 */
export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.active = false;
    this.held = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.r = 14;
    this.returning = false;
    this.homeX = 0;
    this.homeY = 0;
    this.dragFromX = 0;
    this.dragFromY = 0;
    this.aimX = 0;
    this.aimY = 0;
    this.settled = false;
    /** Max pull length (cánh tay lực tối đa) in px */
    this.maxPull = 170;
    this.minPull = 14;
  }

  spawnAt(x, y) {
    this.active = true;
    // Không hold sẵn — chỉ hold khi pointerDown trúng bóng (tránh ném nhầm lúc vào chế độ chơi)
    this.held = false;
    this.settled = false;
    this.returning = false;
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.dragFromX = x;
    this.dragFromY = y;
    this.aimX = x;
    this.aimY = y;
    this.vx = 0;
    this.vy = 0;
  }

  /** Current pull vector length (clamped). */
  pullLength() {
    const dx = this.aimX - this.homeX;
    const dy = this.aimY - this.homeY;
    return Math.min(this.maxPull, Math.hypot(dx, dy));
  }

  /** 0..1 power from cánh tay lực */
  pullRatio() {
    return Math.min(1, this.pullLength() / this.maxPull);
  }

  setAim(x, y) {
    const dx = x - this.homeX;
    const dy = y - this.homeY;
    const len = Math.hypot(dx, dy);
    if (len <= this.maxPull || len < 0.001) {
      this.aimX = x;
      this.aimY = y;
      return;
    }
    // Giới hạn độ dài cánh tay lực
    const s = this.maxPull / len;
    this.aimX = this.homeX + dx * s;
    this.aimY = this.homeY + dy * s;
  }

  release() {
    if (!this.held) return;
    this.held = false;

    const dx = this.homeX - this.aimX;
    const dy = this.homeY - this.aimY;
    const pull = Math.min(this.maxPull, Math.hypot(dx, dy));

    this.x = this.homeX;
    this.y = this.homeY;

    if (pull < this.minPull) {
      // Kéo quá ngắn → bóng rơi tại chỗ
      this.vx = 0;
      this.vy = 40;
      return;
    }

    const ang = Math.atan2(dy, dx);
    // Lực tỉ lệ với độ dài kéo (càng dài càng mạnh/xa)
    // ~180 (ngắn) → ~980 (max)
    const t = pull / this.maxPull;
    const power = 160 + t * t * 820;

    this.vx = Math.cos(ang) * power;
    this.vy = Math.sin(ang) * power;
  }

  update(dt, bounds) {
    if (!this.active || this.held) return;

    if (this.returning) {
      return;
    }

    if (this.settled) return;

    this.vy += 380 * dt;
    // Ma sát nhẹ hơn một chút để khác biệt quãng bay rõ hơn
    this.vx *= Math.pow(0.91, dt * 60);
    this.vy *= Math.pow(0.93, dt * 60);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const m = this.r + 8;
    if (this.x < m) {
      this.x = m;
      this.vx *= -0.5;
    }
    if (this.x > bounds.w - m) {
      this.x = bounds.w - m;
      this.vx *= -0.5;
    }
    if (this.y < m) {
      this.y = m;
      this.vy *= -0.35;
    }
    if (this.y > bounds.h - m - 20) {
      this.y = bounds.h - m - 20;
      this.vy *= -0.3;
      this.vx *= 0.82;
    }

    if (Math.hypot(this.vx, this.vy) < 16 && this.y > bounds.h * 0.5) {
      this.vx = 0;
      this.vy = 0;
      this.settled = true;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    if (this.held) {
      const pull = this.pullLength();
      const ratio = this.pullRatio();

      // Cánh tay lực (dây kéo)
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + ratio * 0.45})`;
      ctx.lineWidth = 2 + ratio * 4;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(this.homeX, this.homeY);
      ctx.lineTo(this.aimX, this.aimY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Mũi tên hướng bay — dài theo lực
      const dx = this.homeX - this.aimX;
      const dy = this.homeY - this.aimY;
      const len = Math.hypot(dx, dy);
      if (len > this.minPull) {
        const arrowLen = 40 + ratio * 140;
        const ex = this.homeX + (dx / len) * arrowLen;
        const ey = this.homeY + (dy / len) * arrowLen;
        ctx.strokeStyle = `rgba(255, 183, 3,${0.45 + ratio * 0.5})`;
        ctx.lineWidth = 3 + ratio * 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(this.homeX, this.homeY);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }

      // Vòng lực quanh điểm neo
      ctx.beginPath();
      ctx.arc(this.homeX, this.homeY, 8 + ratio * 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,200,80,${0.25 + ratio * 0.55})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      this.drawBall(ctx, this.aimX, this.aimY);

      ctx.beginPath();
      ctx.arc(this.homeX, this.homeY, 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fill();
      return;
    }

    this.drawBall(ctx, this.x, this.y);
  }

  drawBall(ctx, x, y) {
    const g = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, this.r);
    g.addColorStop(0, "#ffe08a");
    g.addColorStop(0.6, "#ffb703");
    g.addColorStop(1, "#e09b00");
    ctx.beginPath();
    ctx.arc(x, y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 4, y - 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fill();
  }
}