/**
 * Multi-layer parallax aquarium background.
 * Uses a bright child-friendly tank image when available.
 */
const TANK_BG_SRC = "assets/tank-bg.jpg";
let tankBgImage = null;
let tankBgFailed = false;
let tankBgLoading = false;

function ensureTankBg() {
  if (tankBgImage || tankBgFailed) return tankBgImage;
  if (tankBgLoading) return null;
  tankBgLoading = true;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    try {
      tankBgImage = composeTankBg(img);
    } catch {
      tankBgImage = img;
    }
    tankBgLoading = false;
  };
  img.onerror = () => {
    tankBgFailed = true;
    tankBgLoading = false;
  };
  img.src = TANK_BG_SRC;
  return null;
}

/** Độ mờ hậu cảnh (càng lớn càng mờ) và độ sáng thêm cho phần nước */
const BG_BLUR_DIVISOR = 14;
const BG_BRIGHT_ALPHA = 0.26;

/**
 * Ghép nền: nước phía sau làm mờ + sáng hơn, phần cát dưới đáy giữ nguyên ảnh gốc.
 * Đường mép cát được dò theo màu (cát ấm: R > B), nên không phụ thuộc kích thước ảnh.
 */
function composeTankBg(img) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

  const sharp = document.createElement("canvas");
  sharp.width = iw;
  sharp.height = ih;
  const sctx = sharp.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, iw, ih);

  // Dò mép trên của cát theo từng cột
  const data = sctx.getImageData(0, 0, iw, ih).data;
  const top = new Float32Array(iw);
  const startY = Math.floor(ih * 0.55);
  for (let x = 0; x < iw; x++) {
    let found = ih * 0.78;
    for (let y = startY; y < ih - 3; y++) {
      let run = 0;
      for (let k = 0; k < 3; k++) {
        const i = ((y + k) * iw + x) * 4;
        if (data[i] - data[i + 2] > 28) run++;
      }
      if (run === 3) {
        found = y;
        break;
      }
    }
    top[x] = found;
  }
  // làm mượt đường mép
  const smooth = new Float32Array(iw);
  const r = Math.max(3, Math.round(iw * 0.006));
  for (let x = 0; x < iw; x++) {
    let sum = 0;
    let n = 0;
    for (let k = -r; k <= r; k++) {
      const xx = Math.min(iw - 1, Math.max(0, x + k));
      sum += top[xx];
      n++;
    }
    smooth[x] = sum / n;
  }

  const sandPath = (c, lift = 0) => {
    c.beginPath();
    c.moveTo(0, ih);
    for (let x = 0; x < iw; x++) c.lineTo(x, smooth[x] - lift);
    c.lineTo(iw, ih);
    c.closePath();
  };

  // Màu nước ngay trên mép cát để lấp chỗ cát khi làm mờ (tránh viền cam)
  let ar = 0;
  let ag = 0;
  let ab = 0;
  let an = 0;
  for (let x = 0; x < iw; x += 8) {
    const y = Math.max(0, Math.floor(smooth[x] - 14));
    const i = (y * iw + x) * 4;
    ar += data[i];
    ag += data[i + 1];
    ab += data[i + 2];
    an++;
  }
  const waterFill = `rgb(${Math.round(ar / an)}, ${Math.round(ag / an)}, ${Math.round(ab / an)})`;

  // Nguồn làm mờ: ảnh gốc, cát được thay bằng màu nước
  const src = document.createElement("canvas");
  src.width = iw;
  src.height = ih;
  const srcCtx = src.getContext("2d");
  srcCtx.drawImage(sharp, 0, 0);
  srcCtx.fillStyle = waterFill;
  sandPath(srcCtx, 2);
  srcCtx.fill();

  // Mờ bằng cách thu nhỏ rồi phóng to (chạy trên mọi trình duyệt), 2 lượt cho mượt
  const blurred = document.createElement("canvas");
  blurred.width = iw;
  blurred.height = ih;
  const bctx = blurred.getContext("2d");
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = "high";
  let cur = src;
  for (const div of [BG_BLUR_DIVISOR, BG_BLUR_DIVISOR * 1.6]) {
    const sw = Math.max(8, Math.round(iw / div));
    const sh = Math.max(8, Math.round(ih / div));
    const small = document.createElement("canvas");
    small.width = sw;
    small.height = sh;
    const smallCtx = small.getContext("2d");
    smallCtx.imageSmoothingEnabled = true;
    smallCtx.imageSmoothingQuality = "high";
    smallCtx.drawImage(cur, 0, 0, sw, sh);
    bctx.clearRect(0, 0, iw, ih);
    bctx.drawImage(small, 0, 0, iw, ih);
    cur = blurred;
  }

  // Làm sáng: phủ trắng-cyan nhẹ, sáng hơn ở phía trên
  const glow = bctx.createLinearGradient(0, 0, 0, ih);
  glow.addColorStop(0, `rgba(235, 252, 255, ${BG_BRIGHT_ALPHA + 0.1})`);
  glow.addColorStop(1, `rgba(190, 240, 255, ${BG_BRIGHT_ALPHA})`);
  bctx.fillStyle = glow;
  bctx.fillRect(0, 0, iw, ih);

  // Cắt bỏ phần cát khỏi lớp mờ
  bctx.globalCompositeOperation = "destination-out";
  bctx.fillStyle = "#000";
  sandPath(bctx, 0);
  bctx.fill();
  bctx.globalCompositeOperation = "source-over";

  // Ảnh cuối: cát gốc ở dưới, nước mờ sáng phủ lên
  const out = document.createElement("canvas");
  out.width = iw;
  out.height = ih;
  const octx = out.getContext("2d");
  octx.drawImage(sharp, 0, 0);
  octx.drawImage(blurred, 0, 0);
  return out;
}

ensureTankBg();

export class Tank {
  constructor() {
    this.t = 0;
    this.bubbles = Array.from({ length: 22 }, () => ({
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
    const bg = ensureTankBg();

    if (bg && (bg.naturalWidth || bg.width) > 0) {
      drawCoverImage(ctx, bg, w, h, cx * 0.22, cy * 0.18);
      // Giữ màu tươi khi sạch; khi bẩn phủ nhẹ tông rêu
      if (dirt > 0.02) {
        ctx.fillStyle = `rgba(118, 96, 42, ${dirt * 0.35})`;
        ctx.fillRect(0, 0, w, h);
      }
      // Tia sáng mềm động phía trên ảnh
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx * 0.12, cy * 0.1);
      for (let i = 0; i < 4; i++) {
        const x = w * (0.14 + i * 0.2) + Math.sin(this.t * 0.35 + i) * 12;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 36, 0);
        ctx.lineTo(x + 80, h * 0.85);
        ctx.lineTo(x - 24, h * 0.85);
        ctx.closePath();
        const ray = (0.05 + (i % 2) * 0.03) * (1 - dirt * 0.9);
        ctx.fillStyle = `rgba(255,255,255,${ray})`;
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Fallback procedural — xanh cyan rực, cát vàng tươi
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, mixHex("#9EE8FF", "#b8b86a", dirt));
      g.addColorStop(0.4, mixHex("#3EC8F0", "#7a8648", dirt));
      g.addColorStop(1, mixHex("#1878C8", "#3e4a32", dirt));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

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
        const ray = (0.07 + (i % 2) * 0.04) * (1 - dirt * 0.85);
        ctx.fillStyle = `rgba(255,255,255,${ray})`;
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(cx * 0.7, cy * 0.55);
      const sand = ctx.createLinearGradient(0, h * 0.74, 0, h);
      sand.addColorStop(0, "rgba(255, 220, 120, 0)");
      sand.addColorStop(0.18, "rgba(255, 214, 110, 0.7)");
      sand.addColorStop(1, "#E8B84A");
      ctx.fillStyle = sand;
      ctx.beginPath();
      ctx.moveTo(-40, h);
      for (let x = -40; x <= w + 40; x += 24) {
        const y = h * 0.8 + Math.sin(x * 0.02 + this.t * 0.4) * 6;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + 40, h + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Bubbles near (ảnh đã có bọt tĩnh — thêm lớp động nhẹ)
    ctx.save();
    ctx.translate(cx * 0.9, cy * 0.7);
    for (const b of this.bubbles) {
      const x = b.x * w + Math.sin(b.wobble) * 10;
      const y = b.y * h;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.34)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - b.r * 0.25, y - b.r * 0.25, b.r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fill();
    }
    ctx.restore();

    // Vignette nhẹ hơn để giữ màu tươi
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.42, h * 0.25, w * 0.5, h * 0.5, h * 0.92);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(8,40,60,0.12)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Top water shimmer
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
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
  g.addColorStop(0, "#9ee8ff");
  g.addColorStop(1, "#1f8fd0");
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

/**
 * Cover-fit image with slight parallax offset (keeps sand/water full-bleed).
 */
function drawCoverImage(ctx, img, w, h, ox = 0, oy = 0) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih) * 1.06;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (w - dw) / 2 + ox;
  const dy = (h - dh) / 2 + oy;
  ctx.drawImage(img, dx, dy, dw, dh);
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