import { ASK_FISH } from "./config.js";

const rand = ([a, b]) => a + Math.random() * (b - a);

const FONT = '800 17px "Nunito", system-ui, sans-serif';
const FOOT_FONT = '800 14px "Nunito", system-ui, sans-serif';
const MAX_TEXT_W = 230;
const LINE_H = 22;

/**
 * Thỉnh thoảng một chú cá đứng im và hỏi một câu trong kho câu hỏi.
 * Bấm vào cá hoặc bong bóng thì mở câu đó để trả lời (cùng xu như "Đi làm").
 * File này chỉ giữ trạng thái, vẽ bong bóng và hit-test. Điều kiện bắt đầu nằm ở game.js.
 */
export class FishAsk {
  constructor() {
    /** @type {{ fish: object, job: object, age: number } | null} */
    this.active = null;
    /** Giây tới lần hỏi kế */
    this.timer = rand(ASK_FISH.firstDelay);
    /** Vùng bong bóng ở lần vẽ gần nhất (để bấm trúng) */
    this.rect = null;
  }

  start(fish, job) {
    this.active = { fish, job, age: 0 };
    this.rect = null;
    fish.clearTarget("wander");
    fish.askHold = true;
  }

  /** Hết giờ, bị gián đoạn hoặc đã được bấm: cá bơi lại, hẹn lần sau. */
  cancel() {
    if (!this.active) return;
    const fish = this.active.fish;
    fish.askHold = false;
    fish.wanderRetarget = 0;
    this.active = null;
    this.rect = null;
    this.timer = rand(ASK_FISH.interval);
  }

  update(dt) {
    if (!this.active) return;
    this.active.age += dt;
    if (this.active.age >= ASK_FISH.ttl) this.cancel();
  }

  /** Bấm trúng cá đang hỏi hoặc bong bóng của nó? */
  hit(x, y) {
    if (!this.active) return false;
    const fish = this.active.fish;
    const { bodyW, bodyH } = fish.bodySize();
    const r = Math.max(bodyW, bodyH) * 0.6 + 18;
    if (Math.hypot(x - fish.x, y - fish.y) <= r) return true;
    const b = this.rect;
    if (!b) return false;
    return x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ w: number, h: number }} bounds
   * @param {number} t giây
   */
  draw(ctx, bounds, t) {
    if (!this.active) return;
    const { fish, job, age } = this.active;
    const left = ASK_FISH.ttl - age;

    const popT = 0.22;
    let scale = 1;
    if (age < popT) {
      const p = age / popT;
      scale = p < 0.7 ? (p / 0.7) * 1.1 : 1.1 - ((p - 0.7) / 0.3) * 0.1;
    }
    const alpha = left < 0.4 ? Math.max(0, left / 0.4) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = FONT;
    ctx.textBaseline = "middle";

    const lines = wrapText(ctx, String(job.prompt || ""), MAX_TEXT_W);
    const foot = `Chạm để trả lời · +${job.reward} xu`;
    ctx.font = FOOT_FONT;
    const footW = ctx.measureText(foot).width;
    ctx.font = FONT;
    const textW = Math.max(footW, ...lines.map((l) => ctx.measureText(l).width));

    const padX = 18;
    const padY = 12;
    const bw = Math.min(bounds.w - 16, textW + padX * 2);
    const bh = lines.length * LINE_H + 24 + padY * 2;

    const { bodyH } = fish.bodySize();
    const gap = 26;
    let top = fish.y - bodyH * 0.5 - gap - bh;
    let below = false;
    if (top < 8) {
      top = fish.y + bodyH * 0.5 + gap;
      below = true;
    }
    top = Math.max(8, Math.min(bounds.h - bh - 8, top));
    const bob = Math.sin(t * 2.4) * 2;
    let cx = Math.max(bw / 2 + 8, Math.min(bounds.w - bw / 2 - 8, fish.x));
    const x0 = cx - bw / 2;
    const y0 = top + bob;
    this.rect = { x: x0, y: y0, w: bw, h: bh };

    // Vòng sáng quanh cá, báo hiệu bấm được
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const { bodyW } = fish.bodySize();
    ctx.beginPath();
    ctx.ellipse(fish.x, fish.y, bodyW * 0.62 + 6 + pulse * 5, bodyH * 0.75 + 6 + pulse * 5, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(26, 166, 196, ${0.35 + pulse * 0.35})`;
    ctx.stroke();

    // Thân bong bóng (phóng to từ giữa)
    ctx.translate(cx, y0 + bh / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -(y0 + bh / 2));

    const stroke = 3.5;
    roundRect(ctx, x0, y0, bw, bh, 18);
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    ctx.strokeStyle = "#1a2b36";
    ctx.lineWidth = stroke;
    ctx.stroke();

    // Đuôi chỉ về phía cá
    const tipX = Math.max(x0 + 22, Math.min(x0 + bw - 22, fish.x));
    const baseY = below ? y0 : y0 + bh;
    const tipY = below ? y0 - 18 : y0 + bh + 18;
    ctx.beginPath();
    ctx.moveTo(tipX - 8, baseY);
    ctx.lineTo(tipX + 8, baseY);
    ctx.lineTo(tipX + (fish.x - tipX) * 0.25, tipY);
    ctx.closePath();
    ctx.fillStyle = "#fffef8";
    ctx.fill();
    ctx.strokeStyle = "#1a2b36";
    ctx.lineWidth = stroke;
    ctx.stroke();
    // che nét viền chỗ đuôi chạm bong bóng
    ctx.beginPath();
    ctx.moveTo(tipX - 6.5, baseY + (below ? 0.5 : -0.5));
    ctx.lineTo(tipX + 6.5, baseY + (below ? 0.5 : -0.5));
    ctx.strokeStyle = "#fffef8";
    ctx.lineWidth = stroke + 1;
    ctx.stroke();

    // Chữ câu hỏi
    ctx.textAlign = "center";
    ctx.font = FONT;
    ctx.fillStyle = "#1a2b36";
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, y0 + padY + LINE_H / 2 + i * LINE_H);
    });
    // Dòng nhắc bấm
    ctx.font = FOOT_FONT;
    ctx.fillStyle = "#1599b3";
    ctx.fillText(foot, cx, y0 + bh - padY - 8);

    ctx.restore();
  }
}

function wrapText(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(next).width > maxW) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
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
