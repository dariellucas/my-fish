/**
 * Multi-layer parallax aquarium background.
 */
export class Tank {
  constructor() {
    this.t = 0;
    this.bubbles = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + Math.random() * 5,
      speed: 12 + Math.random() * 28,
      wobble: Math.random() * Math.PI * 2,
    }));
    this.camX = 0;
    this.camY = 0;
  }

  follow(fishX, fishY, w, h, dt) {
    const tx = (fishX / w - 0.5) * 40;
    const ty = (fishY / h - 0.5) * 24;
    this.camX += (tx - this.camX) * Math.min(1, dt * 2.2);
    this.camY += (ty - this.camY) * Math.min(1, dt * 2.2);
  }

  update(dt) {
    this.t += dt;
    for (const b of this.bubbles) {
      b.y -= (b.speed * dt) / 600;
      b.wobble += dt * 1.5;
      if (b.y < -0.05) {
        b.y = 1.05;
        b.x = Math.random();
      }
    }
  }

  draw(ctx, w, h) {
    const cx = this.camX;
    const cy = this.camY;

    // far water
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#7ec8e8");
    g.addColorStop(0.45, "#3aa0c8");
    g.addColorStop(1, "#1a6f96");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // light rays (far)
    ctx.save();
    ctx.translate(cx * 0.15, cy * 0.15);
    for (let i = 0; i < 5; i++) {
      const x = w * (0.1 + i * 0.18) + Math.sin(this.t * 0.3 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 40, 0);
      ctx.lineTo(x + 90, h);
      ctx.lineTo(x - 30, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,255,255,${0.04 + (i % 2) * 0.025})`;
      ctx.fill();
    }
    ctx.restore();

    // mid: distant plants
    ctx.save();
    ctx.translate(cx * 0.35, cy * 0.25);
    this.drawSeaweed(ctx, w * 0.12, h, 0.55, "#1f7a6a", this.t);
    this.drawSeaweed(ctx, w * 0.78, h, 0.7, "#246b58", this.t + 1);
    this.drawSeaweed(ctx, w * 0.92, h, 0.48, "#1a6b5c", this.t + 2.2);
    // soft rocks mid
    this.drawRock(ctx, w * 0.22, h * 0.88, 50, 28, "#4a7a88");
    this.drawRock(ctx, w * 0.7, h * 0.9, 70, 32, "#3f6f7e");
    ctx.restore();

    // near sand + plants
    ctx.save();
    ctx.translate(cx * 0.7, cy * 0.55);
    const sand = ctx.createLinearGradient(0, h * 0.78, 0, h);
    sand.addColorStop(0, "rgba(232, 208, 150, 0)");
    sand.addColorStop(0.2, "rgba(232, 208, 150, 0.55)");
    sand.addColorStop(1, "#d2b56a");
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(-40, h);
    for (let x = -40; x <= w + 40; x += 24) {
      const y = h * 0.82 + Math.sin(x * 0.02 + this.t * 0.4) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 40, h + 20);
    ctx.closePath();
    ctx.fill();

    this.drawSeaweed(ctx, w * 0.05, h, 0.95, "#1c8f72", this.t * 1.1);
    this.drawSeaweed(ctx, w * 0.35, h, 0.65, "#159e78", this.t * 0.9 + 0.5);
    this.drawSeaweed(ctx, w * 0.88, h, 0.85, "#0f8a6a", this.t * 1.05 + 1.4);

    this.drawRock(ctx, w * 0.48, h * 0.9, 90, 40, "#5c8794");
    this.drawRock(ctx, w * 0.55, h * 0.92, 40, 22, "#6b96a2");
    ctx.restore();

    // bubbles near
    ctx.save();
    ctx.translate(cx * 0.9, cy * 0.7);
    for (const b of this.bubbles) {
      const x = b.x * w + Math.sin(b.wobble) * 10;
      const y = b.y * h;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - b.r * 0.25, y - b.r * 0.25, b.r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fill();
    }
    ctx.restore();

    // glass vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, h * 0.2, w * 0.5, h * 0.5, h * 0.85);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(8,40,60,0.22)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // top water line shimmer
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = 10 + Math.sin(x * 0.04 + this.t * 2) * 2.5 + cy * 0.05;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawSeaweed(ctx, x, h, heightScale, color, t) {
    const baseY = h * 0.92;
    const height = h * 0.35 * heightScale;
    ctx.strokeStyle = color;
    ctx.lineWidth = 8 * heightScale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    const mid = x + Math.sin(t * 1.3) * 18 * heightScale;
    const top = x + Math.sin(t * 1.3 + 1) * 28 * heightScale;
    ctx.quadraticCurveTo(mid, baseY - height * 0.55, top, baseY - height);
    ctx.stroke();

    ctx.lineWidth = 5 * heightScale;
    ctx.beginPath();
    ctx.moveTo(x + 10, baseY);
    ctx.quadraticCurveTo(
      x + 10 + Math.sin(t * 1.5 + 0.5) * 14,
      baseY - height * 0.4,
      x + Math.sin(t * 1.5 + 1.2) * 20,
      baseY - height * 0.75
    );
    ctx.stroke();
  }

  drawRock(ctx, x, y, rw, rh, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - rw * 0.2, y - rh * 0.25, rw * 0.35, rh * 0.25, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
  }
}