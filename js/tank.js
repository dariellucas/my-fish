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
    this.specks = Array.from({ length: 22 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 2.4,
      speed: 4 + Math.random() * 10,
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
    for (const s of this.specks) {
      s.y -= (s.speed * dt) / 900;
      s.wobble += dt * 0.8;
      if (s.y < -0.05) {
        s.y = 1.05;
        s.x = Math.random();
      }
    }
  }

  draw(ctx, w, h, water = {}) {
    const cx = this.camX;
    const cy = this.camY;
    const cleanliness = clampPct(water.cleanliness ?? 100);
    const dirt = 1 - cleanliness / 100;

    // far water — sạch xanh, bẩn thì ngả rêu nâu
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, mixHex("#7ec8e8", "#a3a86e", dirt));
    g.addColorStop(0.45, mixHex("#3aa0c8", "#6d7a45", dirt));
    g.addColorStop(1, mixHex("#1a6f96", "#3e4a32", dirt));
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
      const ray = (0.04 + (i % 2) * 0.025) * (1 - dirt * 0.85);
      ctx.fillStyle = `rgba(255,255,255,${ray})`;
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

  /**
   * Lớp nước bẩn phủ lên toàn bộ bể, kể cả cá và cảnh.
   * @param {number} cleanliness
   */
  drawMurk(ctx, w, h, cleanliness) {
    const dirt = 1 - clampPct(cleanliness) / 100;
    if (dirt < 0.02) return;
    ctx.save();
    ctx.fillStyle = `rgba(118, 74, 32, ${dirt * 0.58})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(62, 42, 18, ${dirt * 0.2})`;
    ctx.fillRect(0, 0, w, h);
    if (dirt >= 0.08) {
      const alpha = Math.min(0.75, dirt * 0.7);
      for (const s of this.specks) {
        const x = s.x * w + Math.sin(s.wobble) * 8;
        const y = s.y * h;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 68, 28, ${alpha})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Máy lọc góc phải, nhỏ hơn một nửa so với trước, nằm sau cá và sau lớp nước bẩn.
   * @param {{ hasFilter?: boolean, padLife?: number }} water
   */
  drawFilter(ctx, w, h, water = {}) {
    const owned = !!water.hasFilter;
    if (!owned) return;
    const pad = clampPct(water.padLife ?? 0);
    const running = owned && pad > 0;
    const boxH = Math.round(Math.max(112, Math.min(168, h * 0.42)) * 0.45);
    const boxW = Math.round(boxH * 0.7);
    const x = w - boxW - 22;
    const y = 16;
    paintFilterUnit(ctx, x, y, boxW, boxH, pad, running, this.t, owned);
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

/**
 * Hình máy lọc cho cửa hàng. Chưa mua thì vẽ máy đang chạy để thấy rõ.
 * @param {HTMLCanvasElement | null} canvas
 * @param {{ hasFilter?: boolean, padLife?: number }} water
 */
export function paintFilterPreview(canvas, water = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const owned = !!water.hasFilter;
  const pad = owned ? clampPct(water.padLife ?? 0) : 100;
  const running = owned ? pad > 0 : true;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#8fd4ee");
  g.addColorStop(1, "#2a8cb4");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const boxH = h * 0.7;
  const boxW = boxH * 0.7;
  paintFilterUnit(
    ctx,
    w * 0.46 - boxW * 0.15,
    h * 0.14,
    boxW,
    boxH,
    pad,
    running,
    performance.now() / 1000,
    owned || running
  );
}

function clampPct(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 100;
  return Math.max(0, Math.min(100, v));
}

function mixHex(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  const pa = hexRgb(a);
  const pb = hexRgb(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function hexRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/**
 * @param {boolean} owned Chưa mua thì đèn xám. Đã mua mà hết bông thì đèn đỏ.
 */
function paintFilterUnit(ctx, x, y, boxW, boxH, pad, running, t, owned) {
  const wear = 1 - clampPct(pad) / 100;
  const k = Math.max(0.4, boxH / 150);
  const tubeW = Math.max(6 * k, boxW * 0.2);
  const tubeX = x + boxW * 0.24;
  const tubeTop = y + boxH * 0.72;
  const tubeLen = boxH * 0.46;
  const nozzleH = Math.max(5 * k, boxH * 0.11);
  const nozzleY = y + boxH * 0.4;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  roundRect(ctx, tubeX, tubeTop, tubeW, tubeLen, tubeW / 2);
  ctx.fillStyle = "#d7f3fb";
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = "#1a4d66";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tubeX + tubeW / 2, tubeTop + tubeLen, tubeW * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = "#7dcec4";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tubeX + tubeW / 2, tubeTop + tubeLen, tubeW * 0.34, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 2 * k;
  ctx.stroke();

  roundRect(ctx, x - boxW * 0.2, nozzleY, boxW * 0.28, nozzleH, nozzleH / 2);
  ctx.fillStyle = "#c5e7f6";
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = "#1a4d66";
  ctx.stroke();

  if (running) {
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.5 + i * 0.16) % 1;
      const bx = x - boxW * 0.16 + Math.sin(t * 2.1 + i) * 7 * k;
      const by = nozzleY - p * (boxH * 0.72);
      const r = (3.2 + (i % 3) * 1.8) * k;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.4 + (1 - p) * 0.45})`;
      ctx.fill();
      ctx.lineWidth = 1.6 * k;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.stroke();
    }
  }

  roundRect(ctx, x, y, boxW, boxH, 16 * k);
  ctx.fillStyle = "#f7fcff";
  ctx.fill();
  ctx.lineWidth = 5 * k;
  ctx.strokeStyle = "#1a4d66";
  ctx.stroke();

  const wx = x + boxW * 0.14;
  const wy = y + boxH * 0.24;
  const ww = boxW * 0.72;
  const wh = boxH * 0.58;
  roundRect(ctx, wx, wy, ww, wh, 10 * k);
  ctx.fillStyle = mixHex("#f8e7c2", "#5c3818", owned ? wear : 0);
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = "#1a4d66";
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2.4 * k;
  for (let i = 1; i <= 3; i++) {
    const ly = wy + (wh * i) / 4;
    ctx.beginPath();
    ctx.moveTo(wx + 6 * k, ly);
    ctx.lineTo(wx + ww - 6 * k, ly);
    ctx.stroke();
  }

  const capH = boxH * 0.16;
  const capY = y - capH * 0.55;
  roundRect(ctx, x + 6 * k, capY, boxW - 12 * k, capH, 7 * k);
  ctx.fillStyle = "#2f86b0";
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = "#1a4d66";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + boxW - boxW * 0.24, capY + capH / 2, Math.max(3.2 * k, boxW * 0.09), 0, Math.PI * 2);
  if (!owned) ctx.fillStyle = "#c5d0d6";
  else ctx.fillStyle = running ? "#3dcc7a" : "#e25b5b";
  ctx.fill();
  ctx.lineWidth = 2.5 * k;
  ctx.strokeStyle = "#14384c";
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}