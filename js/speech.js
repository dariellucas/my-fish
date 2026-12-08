/**
 * Manga-style speech bubbles anchored above the fish.
 */
export class SpeechBubbles {
  constructor() {
    this.queue = [];
    this.current = null;
    this.cooldown = 0;
    this.categoryCooldown = new Map();
  }

  /**
   * @param {string} text
   * @param {{ duration?: number, style?: 'normal'|'exclaim', category?: string, force?: boolean }} [opts]
   */
  say(text, opts = {}) {
    if (!text) return;
    const style = opts.style || "normal";
    const duration = opts.duration ?? (style === "exclaim" ? 2.0 : 1.8);
    const category = opts.category || "";

    if (!opts.force && category) {
      const left = this.categoryCooldown.get(category) || 0;
      if (left > 0) return;
    }

    // Replace soft chatter if a stronger line arrives
    if (this.current && opts.force) {
      this.queue.length = 0;
      this.current = null;
    }

    this.queue.push({ text, style, duration, age: 0, category });
    if (category) {
      this.categoryCooldown.set(category, opts.categoryCooldown ?? 4);
    }
  }

  /** Pick a random line and speak it. */
  sayRandom(lines, opts = {}) {
    if (!lines?.length) return;
    const text = lines[Math.floor(Math.random() * lines.length)];
    this.say(text, opts);
  }

  clear() {
    this.queue.length = 0;
    this.current = null;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    for (const [k, v] of this.categoryCooldown) {
      const next = v - dt;
      if (next <= 0) this.categoryCooldown.delete(k);
      else this.categoryCooldown.set(k, next);
    }

    if (!this.current && this.queue.length && this.cooldown <= 0) {
      this.current = this.queue.shift();
      this.current.age = 0;
    }

    if (!this.current) return;
    this.current.age += dt;
    if (this.current.age >= this.current.duration) {
      this.current = null;
      this.cooldown = 0.12;
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} fishX
   * @param {number} fishY
   * @param {number} facing 1 | -1
   * @param {{ w: number, h: number }} bounds
   */
  draw(ctx, fishX, fishY, facing, bounds) {
    if (!this.current) return;

    const { text, style, age, duration } = this.current;
    const popT = 0.18;
    let scale = 1;
    if (age < popT) {
      const p = age / popT;
      // 0 → 1.12 → 1
      scale = p < 0.7 ? (p / 0.7) * 1.12 : 1.12 - ((p - 0.7) / 0.3) * 0.12;
    }

    const fadeStart = duration - 0.28;
    let alpha = 1;
    if (age > fadeStart) {
      alpha = Math.max(0, 1 - (age - fadeStart) / 0.28);
    }

    // Position above fish, prefer opposite of facing so bubble leads the eye
    let bx = fishX - facing * 36;
    let by = fishY - 78;
    const pad = 56;
    bx = Math.max(pad, Math.min(bounds.w - pad, bx));
    by = Math.max(42, Math.min(bounds.h - 80, by));

    let shakeX = 0;
    let shakeY = 0;
    if (style === "exclaim" && age < 0.22) {
      shakeX = Math.sin(age * 90) * 2.5;
      shakeY = Math.cos(age * 70) * 1.5;
    }

    ctx.save();
    ctx.translate(bx + shakeX, by + shakeY);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    ctx.font = '800 18px "Nunito", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const metrics = ctx.measureText(text);
    const textW = Math.min(220, Math.max(48, metrics.width));
    const padX = 16;
    const padY = 12;
    const bw = textW + padX * 2;
    const bh = 34 + padY;

    const strokeW = style === "exclaim" ? 5 : 3.5;

    // Bubble body (rounded rect)
    roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 16);
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    ctx.strokeStyle = "#1a2b36";
    ctx.lineWidth = strokeW;
    ctx.stroke();

    // Tail pointing toward fish
    const tailSide = facing >= 0 ? 1 : -1;
    const tipX = facing * 28;
    const tipY = bh / 2 + 18;
    ctx.beginPath();
    ctx.moveTo(-6 * tailSide, bh / 2 - 2);
    ctx.lineTo(6 * tailSide, bh / 2 - 2);
    ctx.lineTo(tipX * 0.35, tipY);
    ctx.closePath();
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    ctx.strokeStyle = "#1a2b36";
    ctx.lineWidth = strokeW;
    ctx.stroke();
    // cover inner stroke where tail meets bubble
    ctx.beginPath();
    ctx.moveTo(-5 * tailSide, bh / 2 - 3);
    ctx.lineTo(5 * tailSide, bh / 2 - 3);
    ctx.strokeStyle = "#fffef8";
    ctx.lineWidth = strokeW + 1;
    ctx.stroke();

    // Exclaim speed lines
    if (style === "exclaim") {
      ctx.strokeStyle = "#1a2b36";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const ang = -0.9 + i * 0.35;
        const x0 = (bw / 2 + 4) * Math.cos(ang);
        const y0 = (bh / 2 + 2) * Math.sin(ang) - 4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + Math.cos(ang) * 10, y0 + Math.sin(ang) * 10);
        ctx.stroke();
      }
    }

    ctx.fillStyle = "#1a2b36";
    ctx.letterSpacing = "0.5px";
    ctx.fillText(text, 0, 1);

    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
