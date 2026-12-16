import { DECORATIONS, getDecoration } from "./config.js";

/** Món vẽ tay đặt trên cát to hơn ảnh xem trước trong cửa hàng. */
const TANK_DECOR_SCALE = 1.7;

/** @type {Map<string, HTMLImageElement>} */
const spriteCache = new Map();
let spritesReady = false;

/** Tải trước ảnh trang trí PNG (nền trong suốt). */
export function preloadDecorationSprites() {
  const jobs = DECORATIONS.filter((d) => d.kind === "sprite" && d.src).map(
    (d) =>
      new Promise((resolve) => {
        if (spriteCache.has(d.src)) {
          resolve(spriteCache.get(d.src));
          return;
        }
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          spriteCache.set(d.src, img);
          resolve(img);
        };
        img.onerror = () => resolve(null);
        img.src = d.src;
      })
  );
  return Promise.all(jobs).then(() => {
    spritesReady = true;
    return spritesReady;
  });
}

export function decorationSpritesReady() {
  return spritesReady;
}

/**
 * Draw all placed decorations (floor layer, before fish).
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{ uid: string, typeId: string, xNorm: number, yNorm: number }>} items
 * @param {number} w
 * @param {number} h
 * @param {number} t
 * @param {{ selectedUid?: string | null, ghost?: { typeId: string, x: number, y: number } | null }} [opts]
 */
export function drawPlacedDecorations(ctx, items, w, h, t, opts = {}) {
  const list = Array.isArray(items) ? items : [];
  for (const item of list) {
    const def = getDecoration(item.typeId);
    if (!def) continue;
    const x = item.xNorm * w;
    const y = item.yNorm * h;
    const selected = opts.selectedUid && opts.selectedUid === item.uid;
    drawTankPiece(ctx, def, x, y, t, { selected, alpha: 1 });
  }

  if (opts.ghost?.typeId) {
    const def = getDecoration(opts.ghost.typeId);
    if (def) {
      drawTankPiece(ctx, def, opts.ghost.x, opts.ghost.y, t, {
        selected: true,
        alpha: 0.55,
      });
    }
  }
}

function drawTankPiece(ctx, def, x, y, t, opts) {
  if (def.kind === "sprite") {
    drawDecoration(ctx, def, x, y, t, opts);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(TANK_DECOR_SCALE, TANK_DECOR_SCALE);
  ctx.translate(-x, -y);
  drawDecoration(ctx, def, x, y, t, opts);
  ctx.restore();
}

function decorHitRadius(def, w) {
  const base = def.hitR || 30;
  const mul = def.kind === "sprite" ? 1 : TANK_DECOR_SCALE;
  return base * mul * (w < 400 ? 0.85 : 1);
}

/**
 * Hit-test topmost decoration under (x, y).
 * @returns {{ uid: string, typeId: string, xNorm: number, yNorm: number } | null}
 */
export function hitTestDecor(items, x, y, w, h) {
  if (!Array.isArray(items) || !items.length) return null;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    const def = getDecoration(item.typeId);
    if (!def) continue;
    const px = item.xNorm * w;
    const py = item.yNorm * h;
    if (Math.hypot(x - px, y - py) <= decorHitRadius(def, w)) return item;
  }
  return null;
}

/** Clamp placement to sand / lower tank band */
export function clampDecorPoint(x, y, w, h) {
  const xNorm = Math.max(0.04, Math.min(0.96, x / w));
  const yNorm = Math.max(0.58, Math.min(0.95, y / h));
  return { x: xNorm * w, y: yNorm * h, xNorm, yNorm };
}

export function newDecorUid() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Small shop/inventory preview. */
export function paintDecorationThumb(canvas, typeId) {
  const def = getDecoration(typeId);
  if (!canvas || !def) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#8fd0ea");
  g.addColorStop(1, "#2a86ae");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (def.kind === "sprite") {
    const img = def.src ? spriteCache.get(def.src) : null;
    if (img?.complete && img.naturalWidth) {
      const maxW = w * 0.86;
      const maxH = h * 0.82;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) / 2, h - dh - 2, dw, dh);
    } else if (def.src && !spriteCache.has(def.src)) {
      const img = new Image();
      img.onload = () => {
        spriteCache.set(def.src, img);
        paintDecorationThumb(canvas, typeId);
      };
      img.src = def.src;
    }
    return;
  }

  const thumb = def.thumbScale || 0.42;
  ctx.save();
  ctx.translate(w / 2, h * 0.9);
  ctx.scale(thumb, thumb);
  drawDecoration(ctx, def, 0, 0, 0.4, { selected: false });
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {typeof DECORATIONS[number]} def
 */
function drawDecoration(ctx, def, x, y, t, { selected = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (selected) {
    ctx.beginPath();
    ctx.arc(x, y - 4, (def.hitR || 30) * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 230, 120, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(x, y + 2, Math.min(def.hitR || 30, 34) * 0.62, 4.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(40, 36, 20, 0.18)";
  ctx.fill();

  switch (def.kind) {
    case "sprite":
      drawSpriteDecor(ctx, x, y, def);
      break;
    case "seaweed":
      drawSeaweedDecor(ctx, x, y, def, t);
      break;
    case "rock":
      drawRockDecor(ctx, x, y, def);
      break;
    case "coral":
      drawCoralDecor(ctx, x, y, def, t);
      break;
    case "chest":
      drawChestDecor(ctx, x, y, def);
      break;
    case "castle":
      drawCastleDecor(ctx, x, y, def);
      break;
    case "starfish":
      drawStarfishDecor(ctx, x, y, def);
      break;
    case "spiral":
      drawSpiralDecor(ctx, x, y, def);
      break;
    case "stripeShell":
      drawStripeShellDecor(ctx, x, y, def);
      break;
    case "clams":
      drawClamsDecor(ctx, x, y, def);
      break;
    case "tubes":
      drawTubesDecor(ctx, x, y, def);
      break;
    case "bloom":
      drawBloomDecor(ctx, x, y, def, t);
      break;
    case "anemone":
      drawAnemoneDecor(ctx, x, y, def, t);
      break;
    case "branch":
      drawBranchDecor(ctx, x, y, def, t);
      break;
    case "lettuce":
      drawLettuceDecor(ctx, x, y, def, t);
      break;
    case "arch":
      drawArchDecor(ctx, x, y, def);
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawSpriteDecor(ctx, x, y, def) {
  const img = def.src ? spriteCache.get(def.src) : null;
  if (!img?.complete || !img.naturalWidth) {
    if (def.src && !spriteCache.has(def.src)) {
      const pending = new Image();
      pending.onload = () => spriteCache.set(def.src, pending);
      pending.src = def.src;
      spriteCache.set(def.src, pending);
    }
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(x, y - 18, 12, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const targetH = def.drawH || 90;
  const scale = targetH / img.naturalHeight;
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x - dw / 2, y - dh, dw, dh);
}

function tone(hex, amt) {
  const raw = String(hex || "#888888").replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return hex;
  const mix = amt >= 0 ? 255 : 0;
  const p = Math.min(1, Math.abs(amt));
  const ch = (shift) => {
    const c = (n >> shift) & 255;
    return Math.round(c + (mix - c) * p);
  };
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function fillBlade(ctx, x0, y0, tipX, tipY, halfW, color, vein) {
  const mx = (x0 + tipX) / 2;
  const my = (y0 + tipY) / 2;
  ctx.beginPath();
  ctx.moveTo(x0 - halfW * 0.35, y0);
  ctx.quadraticCurveTo(mx - halfW, my, tipX, tipY);
  ctx.quadraticCurveTo(mx + halfW * 0.55, my + 4, x0 + halfW * 0.45, y0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(1, halfW * 0.16);
  ctx.beginPath();
  ctx.moveTo(x0, y0 - 2);
  ctx.quadraticCurveTo(mx, my, tipX, tipY + 2);
  ctx.stroke();
}

function drawSeaweedDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const base = def.color || "#1fa86a";
  const blades = [
    { dx: -18, h: 72, lean: -18, w: 10, c: tone(base, -0.28) },
    { dx: -6, h: 98, lean: -4, w: 13, c: base },
    { dx: 8, h: 86, lean: 14, w: 12, c: tone(base, 0.22) },
    { dx: 18, h: 64, lean: 22, w: 9, c: tone(base, -0.08) },
  ];
  const vein = tone(base, 0.55);
  for (const b of blades) {
    const sway = Math.sin(t * 1.2 + b.dx * 0.15) * 12 * s;
    fillBlade(
      ctx,
      x + b.dx * s,
      y,
      x + b.dx * s + b.lean * s + sway,
      y - b.h * s,
      b.w * s,
      b.c,
      vein
    );
  }
}

function drawRockDecor(ctx, x, y, def) {
  const rw = (def.rw || 42) * 1.05;
  const rh = (def.rh || 22) * 1.15;
  const c = def.color || "#c4a07a";
  ctx.fillStyle = tone(c, -0.38);
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 3, rw * 0.92, rh * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x - rw, y + 2);
  ctx.quadraticCurveTo(x - rw * 0.85, y - rh * 1.35, x - rw * 0.1, y - rh * 1.2);
  ctx.quadraticCurveTo(x + rw * 0.45, y - rh * 1.7, x + rw * 0.9, y - rh * 0.55);
  ctx.quadraticCurveTo(x + rw * 1.05, y + rh * 0.15, x + rw * 0.45, y + rh * 0.28);
  ctx.quadraticCurveTo(x, y + rh * 0.55, x - rw, y + 2);
  ctx.fill();
  ctx.fillStyle = tone(c, -0.48);
  ctx.beginPath();
  ctx.ellipse(x - rw * 0.22, y - rh * 0.55, rw * 0.2, rh * 0.32, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + rw * 0.32, y - rh * 0.22, rw * 0.14, rh * 0.24, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone(c, 0.42);
  ctx.beginPath();
  ctx.ellipse(x - rw * 0.38, y - rh * 0.95, rw * 0.2, rh * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone(c, 0.2);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(x - rw * 0.1 + i * rw * 0.16, y - rh * 0.15 + (i % 2) * 4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoralDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#ff5d8f";
  const sway = Math.sin(t * 1.1) * 4 * s;
  const arms = [
    { a: -0.7, h: 46, w: 8 },
    { a: -0.2, h: 62, w: 9 },
    { a: 0.35, h: 54, w: 8 },
    { a: 0.85, h: 40, w: 7 },
  ];
  ctx.lineCap = "round";
  for (const arm of arms) {
    const tipX = x + Math.sin(arm.a) * 22 * s + sway * (0.4 + Math.abs(arm.a));
    const tipY = y - arm.h * s;
    ctx.strokeStyle = tone(color, -0.15);
    ctx.lineWidth = arm.w * s;
    ctx.beginPath();
    ctx.moveTo(x + arm.a * 4 * s, y);
    ctx.quadraticCurveTo(x + Math.sin(arm.a) * 12 * s + sway * 0.3, y - arm.h * 0.5 * s, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = tone(color, 0.35);
    ctx.lineWidth = arm.w * 0.28 * s;
    ctx.beginPath();
    ctx.moveTo(x + arm.a * 4 * s, y - 4 * s);
    ctx.quadraticCurveTo(x + Math.sin(arm.a) * 10 * s, y - arm.h * 0.55 * s, tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = tone(color, 0.28);
    ctx.beginPath();
    ctx.arc(tipX, tipY, arm.w * 0.62 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tipX - 1.5 * s, tipY + 1.2 * s, arm.w * 0.28 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawChestDecor(ctx, x, y, def) {
  const s = (def.scale || 1) * 1.12;
  const w = 50 * s;
  const h = 32 * s;
  const left = x - w / 2;
  const top = y - h;

  ctx.fillStyle = "#6e3e1c";
  ctx.fillRect(left, top + h * 0.38, w, h * 0.62);
  ctx.fillStyle = "#a86b32";
  ctx.fillRect(left + 3 * s, top + h * 0.42, w * 0.55, h * 0.5);
  ctx.fillStyle = "#c48448";
  ctx.beginPath();
  ctx.moveTo(left, top + h * 0.42);
  ctx.quadraticCurveTo(x, top - 6 * s, left + w, top + h * 0.42);
  ctx.lineTo(left + w, top + h * 0.36);
  ctx.lineTo(left, top + h * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e8b56a";
  ctx.beginPath();
  ctx.moveTo(left + 6 * s, top + h * 0.4);
  ctx.quadraticCurveTo(x - 4 * s, top + 2 * s, x, top + h * 0.28);
  ctx.lineTo(x - 8 * s, top + h * 0.36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f2d15a";
  ctx.fillRect(x - 5 * s, top + h * 0.46, 10 * s, 12 * s);
  ctx.beginPath();
  ctx.arc(x, top + h * 0.62, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(left + 4 * s, top + h * 0.66, w - 8 * s, 3.2 * s);
  ctx.fillStyle = "#fff4b0";
  ctx.fillRect(x - 5 * s, top + h * 0.46, 3 * s, 12 * s);
}

function drawCastleDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const wall = "#e4c091";
  const shade = "#c49262";
  const dark = "#7a5234";
  const light = "#f6e0bf";
  const w = 84 * s;
  const h = 60 * s;
  const left = x - w / 2;

  const tower = (tx, th) => {
    ctx.fillStyle = shade;
    ctx.fillRect(tx, y - th, 20 * s, th);
    ctx.fillStyle = wall;
    ctx.fillRect(tx + 2.5 * s, y - th, 13 * s, th);
    ctx.fillStyle = light;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(tx + i * 6.5 * s, y - th - 7 * s, 4.2 * s, 8 * s);
    }
    ctx.fillStyle = "#7eb0c4";
    ctx.beginPath();
    ctx.arc(tx + 10 * s, y - th * 0.55, 3.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone("#7eb0c4", 0.35);
    ctx.beginPath();
    ctx.arc(tx + 9 * s, y - th * 0.58, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  tower(left, h * 0.78);
  tower(left + w - 20 * s, h * 0.78);

  ctx.fillStyle = shade;
  ctx.fillRect(x - 16 * s, y - h, 32 * s, h);
  ctx.fillStyle = wall;
  ctx.fillRect(x - 14 * s, y - h, 22 * s, h);
  ctx.fillStyle = light;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(x - 16 * s + i * 8 * s, y - h - 7 * s, 5 * s, 8 * s);
  }
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y);
  ctx.lineTo(x - 7 * s, y - 16 * s);
  ctx.quadraticCurveTo(x, y - 28 * s, x + 7 * s, y - 16 * s);
  ctx.lineTo(x + 7 * s, y);
  ctx.fill();
  ctx.fillStyle = "#9fd0e2";
  ctx.fillRect(x - 12 * s, y - h * 0.62, 6 * s, 8 * s);
  ctx.fillRect(x + 6 * s, y - h * 0.62, 6 * s, 8 * s);
}

function drawStarfishDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#ff7a28";
  const r = 24 * s;
  const inner = 9 * s;
  const cy = y - 8 * s;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : inner;
    const px = x + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = tone(color, -0.12);
  ctx.fill();
  ctx.fillStyle = tone(color, 0.28);
  ctx.beginPath();
  ctx.arc(x - 2 * s, cy - 2 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone(color, -0.4);
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(ang) * (6 + k * 4.2) * s,
        cy + Math.sin(ang) * (6 + k * 4.2) * 0.7 * s,
        1.35 * s,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
}

function drawSpiralDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#f2a24a";
  ctx.save();
  ctx.translate(x, y - 14 * s);
  ctx.rotate(-0.5);
  ctx.fillStyle = tone(color, -0.18);
  ctx.beginPath();
  ctx.moveTo(-16 * s, 10 * s);
  ctx.bezierCurveTo(-24 * s, -4 * s, -10 * s, -20 * s, 6 * s, -16 * s);
  ctx.bezierCurveTo(20 * s, -13 * s, 22 * s, 4 * s, 10 * s, 12 * s);
  ctx.quadraticCurveTo(-2 * s, 18 * s, -16 * s, 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tone(color, -0.45);
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(1 * s, -1 * s, 9 * s, 0.2, Math.PI * 1.7);
  ctx.stroke();
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.arc(3 * s, -3 * s, 5 * s, 0.3, Math.PI * 1.75);
  ctx.stroke();
  ctx.fillStyle = tone(color, 0.4);
  ctx.beginPath();
  ctx.arc(4.5 * s, -4.5 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(-7 * s, -5 * s, 4 * s, 2 * s, -0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStripeShellDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#f0b15a";
  const rw = 30 * s;
  const rh = 16 * s;
  const cy = y - rh * 0.8;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, cy, rw, rh, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = tone(color, 0.15);
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = tone(color, -0.4);
  ctx.lineWidth = 3 * s;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x + i * 8 * s, cy + 3 * s, 3.2 * s, rh * 1.2, 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = tone(color, 0.45);
  ctx.beginPath();
  ctx.ellipse(x - 10 * s, cy - 5 * s, 8 * s, 3.5 * s, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f3c2b0";
  ctx.beginPath();
  ctx.ellipse(x + rw * 0.55, cy + 1 * s, 5 * s, 7 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawClamsDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#5b7cff";
  const shells = [
    { dx: -14, dy: -6, rw: 13, rh: 10 },
    { dx: 13, dy: -5, rw: 14, rh: 11 },
    { dx: -1, dy: -18, rw: 12, rh: 10 },
  ];
  for (const c of shells) {
    const cx = x + c.dx * s;
    const cy = y + c.dy * s;
    ctx.fillStyle = tone(color, -0.25);
    ctx.beginPath();
    ctx.ellipse(cx + 1.5 * s, cy + 2 * s, c.rw * s, c.rh * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.rw * s, c.rh * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = tone(color, 0.4);
    ctx.lineWidth = 1.4 * s;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, c.rw * (0.3 + i * 0.18) * s, c.rh * (0.28 + i * 0.16) * s, -0.25, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(cx - 4 * s, cy - 3 * s, 3.2 * s, 1.8 * s, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTubesDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#2ec4b6";
  const tubes = [
    { dx: -14, h: 28, r: 7 },
    { dx: 12, h: 22, r: 6.2 },
    { dx: -1, h: 40, r: 8 },
    { dx: 4, h: 32, r: 5.4 },
  ];
  for (const tb of tubes) {
    const left = x + (tb.dx - tb.r) * s;
    const top = y - tb.h * s;
    const w = tb.r * 2 * s;
    ctx.fillStyle = tone(color, -0.22);
    ctx.beginPath();
    ctx.roundRect(left, top, w, tb.h * s, tb.r * 0.45 * s);
    ctx.fill();
    ctx.fillStyle = tone(color, 0.18);
    ctx.fillRect(left + 1.5 * s, top + 2 * s, w * 0.35, tb.h * s - 4 * s);
    ctx.fillStyle = tone(color, 0.45);
    ctx.beginPath();
    ctx.ellipse(x + tb.dx * s, top, tb.r * s, tb.r * 0.42 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone(color, -0.45);
    ctx.beginPath();
    ctx.ellipse(x + tb.dx * s, top, tb.r * 0.48 * s, tb.r * 0.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone(color, 0.55);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(left + w * 0.35, top + (8 + i * 8) * s, 1.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBloomDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#e85ad4";
  const sway = Math.sin(t * 1.2) * 3 * s;
  ctx.strokeStyle = tone(color, -0.25);
  ctx.lineWidth = 6 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.35, y - 16 * s, x + sway, y - 26 * s);
  ctx.stroke();

  const cx = x + sway;
  const cy = y - 34 * s;
  for (let i = 0; i < 7; i++) {
    const ang = -Math.PI / 2 + (i / 7) * Math.PI * 2;
    const wobble = Math.sin(t * 1.4 + i) * 0.1;
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.cos(ang + wobble) * 11 * s,
      cy + Math.sin(ang + wobble) * 8 * s,
      8 * s,
      13 * s,
      ang + wobble,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = i % 2 === 0 ? color : tone(color, 0.28);
    ctx.fill();
    ctx.strokeStyle = tone(color, 0.5);
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 10 * s, cy + Math.sin(ang) * 8 * s);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe38a";
  ctx.fill();
  ctx.fillStyle = "#fff7cf";
  ctx.beginPath();
  ctx.arc(cx - 1.5 * s, cy - 1.5 * s, 2 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawAnemoneDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#ff5a1f";
  const sway = Math.sin(t * 1.35) * 4 * s;
  ctx.fillStyle = tone(color, -0.2);
  ctx.beginPath();
  ctx.ellipse(x, y - 5 * s, 16 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone(color, 0.15);
  ctx.beginPath();
  ctx.ellipse(x - 4 * s, y - 7 * s, 7 * s, 3.5 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();

  const n = 9;
  for (let i = 0; i < n; i++) {
    const spread = (i / (n - 1) - 0.5) * 1.4;
    const h = (28 + (i % 3) * 10) * s;
    const baseX = x + spread * 8 * s;
    const tipX = x + Math.sin(spread) * 24 * s + sway * (0.35 + (i % 3) * 0.12);
    const tipY = y - 8 * s - h;
    const midX = x + spread * 16 * s + sway * 0.25;
    const midY = y - 8 * s - h * 0.55;
    const hw = (4.2 - (i % 2) * 0.7) * s;
    ctx.beginPath();
    ctx.moveTo(baseX - hw * 0.4, y - 6 * s);
    ctx.quadraticCurveTo(midX - hw, midY, tipX, tipY);
    ctx.quadraticCurveTo(midX + hw * 0.4, midY, baseX + hw * 0.55, y - 6 * s);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? color : tone(color, 0.32);
    ctx.fill();
    ctx.fillStyle = tone(color, 0.55);
    ctx.beginPath();
    ctx.arc(tipX, tipY, hw * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBranchDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#ff6a2a";
  const sway = Math.sin(t * 0.9) * 3 * s;
  const light = tone(color, 0.38);
  const deep = tone(color, -0.22);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = deep;
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.2, y - 28 * s, x + sway, y - 46 * s);
  ctx.stroke();
  ctx.strokeStyle = light;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x - 1.5 * s, y - 4 * s);
  ctx.quadraticCurveTo(x + sway * 0.15, y - 28 * s, x + sway - 1 * s, y - 44 * s);
  ctx.stroke();

  const branches = [
    { a: -1.2, len: 28 },
    { a: -0.7, len: 42 },
    { a: -0.15, len: 52 },
    { a: 0.4, len: 44 },
    { a: 0.95, len: 34 },
    { a: 1.3, len: 22 },
  ];
  const ox = x + sway;
  const oy = y - 42 * s;
  for (const b of branches) {
    const ex = ox + Math.sin(b.a) * b.len * s + sway * 0.3;
    const ey = oy - Math.cos(b.a * 0.35) * b.len * 0.7 * s;
    const cx = ox + Math.sin(b.a) * b.len * 0.45 * s;
    const cy = oy - b.len * 0.2 * s;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.2 * s;
    ctx.beginPath();
    ctx.moveTo(ox, oy + 4 * s);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(cx, cy - 1 * s, ex, ey);
    ctx.stroke();
    const forks = [b.a - 0.45, b.a + 0.42];
    for (const fa of forks) {
      const fx = ex + Math.sin(fa) * 11 * s;
      const fy = ey - 8 * s;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.quadraticCurveTo(ex + Math.sin(fa) * 5 * s, ey - 3 * s, fx, fy);
      ctx.stroke();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(fx, fy, 3.1 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(fx - 0.6 * s, fy + 0.6 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLettuceDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const base = def.color || "#3dcb6e";
  const sway = Math.sin(t * 1.15) * 3 * s;
  const leaves = [
    { a: -1.05, h: 40, w: 26, c: tone(base, -0.35) },
    { a: -0.5, h: 56, w: 30, c: tone(base, -0.12) },
    { a: 0.02, h: 68, w: 32, c: base },
    { a: 0.52, h: 52, w: 28, c: tone(base, 0.18) },
    { a: 1.05, h: 38, w: 24, c: tone(base, -0.22) },
  ];
  for (const lf of leaves) {
    const tipX = x + Math.sin(lf.a) * lf.h * 0.38 * s + sway * (0.5 + Math.abs(lf.a) * 0.2);
    const tipY = y - lf.h * s;
    const stemX = x + lf.a * 3 * s;
    ctx.beginPath();
    ctx.moveTo(stemX, y);
    ctx.quadraticCurveTo(
      x + Math.sin(lf.a - 0.9) * lf.w * s + sway * 0.2,
      y - lf.h * 0.55 * s,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      x + Math.sin(lf.a + 0.7) * lf.w * 0.7 * s,
      y - lf.h * 0.42 * s,
      stemX + 2 * s,
      y
    );
    ctx.closePath();
    ctx.fillStyle = lf.c;
    ctx.fill();
    ctx.strokeStyle = tone(base, 0.5);
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(stemX, y - 3 * s);
    ctx.quadraticCurveTo(x + Math.sin(lf.a) * 8 * s, y - lf.h * 0.5 * s, tipX, tipY + 2 * s);
    ctx.stroke();
  }
}

function drawArchDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#8d7460";
  const w = 78 * s;
  const h = 50 * s;
  const left = x - w / 2;
  const top = y - h;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.quadraticCurveTo(left + 4 * s, top + 8 * s, x, top);
  ctx.quadraticCurveTo(left + w - 4 * s, top + 8 * s, left + w, y);
  ctx.lineTo(left, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = tone(color, 0.28);
  ctx.beginPath();
  ctx.moveTo(left + 6 * s, y);
  ctx.quadraticCurveTo(left + 10 * s, top + 14 * s, x - 4 * s, top + 8 * s);
  ctx.lineTo(x - 10 * s, y);
  ctx.closePath();
  ctx.fill();

  const iw = 34 * s;
  const ih = 30 * s;
  ctx.fillStyle = tone(color, -0.42);
  ctx.beginPath();
  ctx.moveTo(x - iw / 2, y + 1);
  ctx.quadraticCurveTo(x - iw / 2, y - ih, x, y - ih - 4 * s);
  ctx.quadraticCurveTo(x + iw / 2, y - ih, x + iw / 2, y + 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = tone(color, 0.15);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(left + 12 * s + i * 13 * s, top + 22 * s + (i % 2) * 8 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Tiny icon for shop/inventory list (optional canvas preview helper) */
export function decorationLabel(typeId) {
  const def = getDecoration(typeId);
  return def?.name || typeId;
}

export { DECORATIONS };
