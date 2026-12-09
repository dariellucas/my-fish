import { DECORATIONS, getDecoration } from "./config.js";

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
    drawDecoration(ctx, def, x, y, t, { selected, alpha: 1 });
  }

  if (opts.ghost?.typeId) {
    const def = getDecoration(opts.ghost.typeId);
    if (def) {
      drawDecoration(ctx, def, opts.ghost.x, opts.ghost.y, t, {
        selected: true,
        alpha: 0.55,
      });
    }
  }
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
    const r = (def.hitR || 30) * (w < 400 ? 0.85 : 1);
    if (Math.hypot(x - px, y - py) <= r) return item;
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

  switch (def.kind) {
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

function drawSeaweedDecor(ctx, x, y, def, t) {
  const scale = def.scale || 1;
  const height = 70 * scale;
  ctx.strokeStyle = def.color || "#1c8f72";
  ctx.lineWidth = 7 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  const mid = x + Math.sin(t * 1.3) * 14 * scale;
  const top = x + Math.sin(t * 1.3 + 1) * 22 * scale;
  ctx.quadraticCurveTo(mid, y - height * 0.55, top, y - height);
  ctx.stroke();

  ctx.lineWidth = 4.5 * scale;
  ctx.beginPath();
  ctx.moveTo(x + 8, y);
  ctx.quadraticCurveTo(
    x + 8 + Math.sin(t * 1.5 + 0.5) * 10,
    y - height * 0.4,
    x + Math.sin(t * 1.5 + 1.2) * 16,
    y - height * 0.72
  );
  ctx.stroke();
}

function drawRockDecor(ctx, x, y, def) {
  const rw = def.rw || 42;
  const rh = def.rh || 22;
  ctx.beginPath();
  ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
  ctx.fillStyle = def.color || "#5c8794";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - rw * 0.2, y - rh * 0.25, rw * 0.35, rh * 0.25, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
}

function drawCoralDecor(ctx, x, y, def, t) {
  const scale = def.scale || 1;
  const color = def.color || "#e87a9a";
  const sway = Math.sin(t * 1.1) * 3;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = 6 * scale;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 6, y);
    ctx.quadraticCurveTo(
      x + i * 14 + sway,
      y - 28 * scale,
      x + i * 18 + sway * 0.6,
      y - (42 + Math.abs(i) * 8) * scale
    );
    ctx.stroke();
  }
  ctx.fillStyle = color;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(
      x + i * 18 + sway * 0.6,
      y - (42 + Math.abs(i) * 8) * scale,
      5 * scale,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function drawChestDecor(ctx, x, y, def) {
  const s = (def.scale || 1) * 1.05;
  const w = 44 * s;
  const h = 28 * s;
  const left = x - w / 2;
  const top = y - h;

  ctx.fillStyle = "#8b5a2b";
  ctx.fillRect(left, top + h * 0.35, w, h * 0.65);
  ctx.fillStyle = "#a66b35";
  ctx.beginPath();
  ctx.moveTo(left, top + h * 0.4);
  ctx.quadraticCurveTo(x, top - 4, left + w, top + h * 0.4);
  ctx.lineTo(left + w, top + h * 0.35);
  ctx.lineTo(left, top + h * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#e8c547";
  ctx.fillRect(x - 4 * s, top + h * 0.42, 8 * s, 12 * s);
  ctx.fillRect(left + 4, top + h * 0.62, w - 8, 3 * s);
}

function drawCastleDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const baseW = 70 * s;
  const baseH = 48 * s;
  const left = x - baseW / 2;
  const top = y - baseH;

  ctx.fillStyle = "#c9b8a0";
  ctx.fillRect(left + 8 * s, top + 16 * s, baseW - 16 * s, baseH - 16 * s);

  // towers
  ctx.fillStyle = "#b8a690";
  ctx.fillRect(left, top + 8 * s, 18 * s, baseH - 8 * s);
  ctx.fillRect(left + baseW - 18 * s, top + 8 * s, 18 * s, baseH - 8 * s);
  ctx.fillRect(x - 10 * s, top, 20 * s, baseH);

  // battlements
  ctx.fillStyle = "#a89880";
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(left + i * 6 * s, top + 4 * s, 4 * s, 8 * s);
    ctx.fillRect(left + baseW - 18 * s + i * 6 * s, top + 4 * s, 4 * s, 8 * s);
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x - 10 * s + i * 7 * s, top - 4 * s, 5 * s, 8 * s);
  }

  // door + windows
  ctx.fillStyle = "#3a5060";
  ctx.fillRect(x - 7 * s, y - 22 * s, 14 * s, 22 * s);
  ctx.fillRect(left + 4 * s, top + 22 * s, 8 * s, 10 * s);
  ctx.fillRect(left + baseW - 12 * s, top + 22 * s, 8 * s, 10 * s);
}

function drawStarfishDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#f08a3c";
  const r = 20 * s;
  const inner = 8 * s;
  const cy = y - 6 * s;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : inner;
    const px = x + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad * 0.62;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = "#ffb06a";
  ctx.beginPath();
  ctx.arc(x, cy, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(180, 70, 20, 0.35)";
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.ellipse(
      x + Math.cos(ang) * 11 * s,
      cy + Math.sin(ang) * 7 * s,
      1.6 * s,
      1.1 * s,
      ang,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function drawSpiralDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  ctx.save();
  ctx.translate(x, y - 11 * s);
  ctx.rotate(-0.55);
  ctx.fillStyle = def.color || "#e6b34a";
  ctx.beginPath();
  ctx.moveTo(-14 * s, 8 * s);
  ctx.bezierCurveTo(-20 * s, -2 * s, -8 * s, -16 * s, 4 * s, -14 * s);
  ctx.bezierCurveTo(16 * s, -12 * s, 18 * s, 2 * s, 8 * s, 9 * s);
  ctx.quadraticCurveTo(-2 * s, 14 * s, -14 * s, 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#a86e1c";
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(1 * s, -1 * s, 7.5 * s, 0.15, Math.PI * 1.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(3 * s, -3 * s, 3.6 * s, 0.2, Math.PI * 1.7);
  ctx.stroke();
  ctx.fillStyle = "#f6d78a";
  ctx.beginPath();
  ctx.arc(4 * s, -4 * s, 2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(-6 * s, -4 * s, 3 * s, 1.6 * s, -0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStripeShellDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const rw = 26 * s;
  const rh = 13 * s;
  const cy = y - rh * 0.85;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, cy, rw, rh, 0, 0, Math.PI * 2);
  ctx.fillStyle = def.color || "#e2c36a";
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = "#c48a3a";
  ctx.lineWidth = 2.4 * s;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x + i * 7 * s, cy + 2 * s, 3.5 * s, rh * 1.15, 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.ellipse(x - 8 * s, cy - 4 * s, 7 * s, 3 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawClamsDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#4a6ec4";
  const shells = [
    { dx: -12, dy: -5, rw: 11, rh: 8 },
    { dx: 11, dy: -4, rw: 12, rh: 9 },
    { dx: -1, dy: -15, rw: 10, rh: 8 },
  ];
  for (const c of shells) {
    const cx = x + c.dx * s;
    const cy = y + c.dy * s;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.rw * s, c.rh * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1 * s, c.rw * 0.62 * s, c.rh * 0.4 * s, -0.3, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.beginPath();
    ctx.ellipse(cx - 3 * s, cy - 2 * s, 3 * s, 1.6 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTubesDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#f08a3a";
  const tubes = [
    { dx: -11, h: 20, r: 5.5 },
    { dx: 8, h: 16, r: 5 },
    { dx: -2, h: 30, r: 6.5 },
    { dx: 2, h: 24, r: 4.6 },
  ];
  for (const tb of tubes) {
    const left = x + (tb.dx - tb.r) * s;
    const top = y - tb.h * s;
    const w = tb.r * 2 * s;
    ctx.fillStyle = color;
    ctx.fillRect(left, top, w, tb.h * s - 1);
    ctx.beginPath();
    ctx.ellipse(x + tb.dx * s, y - 1 * s, tb.r * s, tb.r * 0.32 * s, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "#ffc48a";
    ctx.beginPath();
    ctx.ellipse(x + tb.dx * s, top, tb.r * s, tb.r * 0.38 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d06820";
    ctx.beginPath();
    ctx.ellipse(x + tb.dx * s, top, tb.r * 0.5 * s, tb.r * 0.18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBloomDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#e090d0";
  const sway = Math.sin(t * 1.2) * 2.2 * s;
  ctx.strokeStyle = "#c060a0";
  ctx.lineWidth = 5 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.4, y - 12 * s, x + sway, y - 20 * s);
  ctx.stroke();

  const cx = x + sway;
  const cy = y - 26 * s;
  for (let i = 0; i < 6; i++) {
    const ang = -Math.PI / 2 + (i / 6) * Math.PI * 2;
    const wobble = Math.sin(t * 1.4 + i) * 0.08;
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.cos(ang + wobble) * 9 * s,
      cy + Math.sin(ang + wobble) * 7 * s,
      7.5 * s,
      11 * s,
      ang + wobble,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = i % 2 === 0 ? color : "#f4b6e4";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = "#fff0c8";
  ctx.fill();
}

function drawAnemoneDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#ff6a2a";
  const sway = Math.sin(t * 1.35) * 3 * s;
  ctx.fillStyle = "#e85a22";
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * s, 14 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const n = 9;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const spread = (i / (n - 1) - 0.5) * 1.35;
    const h = (26 + (i % 3) * 9) * s;
    const baseX = x + spread * 7 * s;
    const tipX = x + Math.sin(spread) * 20 * s + sway * (0.35 + (i % 3) * 0.15);
    const tipY = y - 6 * s - h;
    ctx.strokeStyle = i % 2 === 0 ? color : "#ffb03a";
    ctx.lineWidth = (3.4 - (i % 2) * 0.7) * s;
    ctx.beginPath();
    ctx.moveTo(baseX, y - 6 * s);
    ctx.quadraticCurveTo(
      x + spread * 16 * s + sway * 0.25,
      y - 6 * s - h * 0.55,
      tipX,
      tipY
    );
    ctx.stroke();
  }
}

function drawBranchDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const color = def.color || "#ff7a32";
  const sway = Math.sin(t * 0.9) * 2.4 * s;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.25, y - 26 * s, x + sway, y - 44 * s);
  ctx.stroke();

  const branches = [
    { a: -1.15, len: 24 },
    { a: -0.7, len: 38 },
    { a: -0.2, len: 46 },
    { a: 0.35, len: 40 },
    { a: 0.9, len: 30 },
  ];
  const ox = x + sway;
  const oy = y - 40 * s;
  for (const b of branches) {
    const ex = ox + Math.sin(b.a) * b.len * s + sway * 0.35;
    const ey = oy - Math.cos(b.a * 0.4) * b.len * 0.72 * s;
    ctx.lineWidth = 3.1 * s;
    ctx.beginPath();
    ctx.moveTo(ox, oy + 4 * s);
    ctx.quadraticCurveTo(
      ox + Math.sin(b.a) * b.len * 0.45 * s,
      oy - b.len * 0.22 * s,
      ex,
      ey
    );
    ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.sin(b.a - 0.45) * 9 * s, ey - 7 * s);
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.sin(b.a + 0.5) * 8 * s, ey - 6 * s);
    ctx.stroke();
  }
}

function drawLettuceDecor(ctx, x, y, def, t) {
  const s = def.scale || 1;
  const sway = Math.sin(t * 1.15) * 2.2 * s;
  const leaves = [
    { a: -1.05, h: 30, c: "#1f8a58" },
    { a: -0.45, h: 44, c: "#2fa56c" },
    { a: 0.1, h: 50, c: def.color || "#3cb87a" },
    { a: 0.65, h: 40, c: "#24915f" },
    { a: 1.15, h: 26, c: "#187a4c" },
  ];
  for (const lf of leaves) {
    const tipX = x + Math.sin(lf.a) * lf.h * 0.42 * s + sway;
    const tipY = y - lf.h * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.sin(lf.a - 0.8) * 16 * s,
      y - lf.h * 0.55 * s,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      x + Math.sin(lf.a + 0.55) * 10 * s,
      y - lf.h * 0.4 * s,
      x + lf.a * 2 * s,
      y
    );
    ctx.closePath();
    ctx.fillStyle = lf.c;
    ctx.fill();
  }
}

function drawArchDecor(ctx, x, y, def) {
  const s = def.scale || 1;
  const color = def.color || "#6a7d92";
  const w = 76 * s;
  const h = 46 * s;
  const left = x - w / 2;
  const top = y - h;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(left + 2 * s, top + 18 * s);
  ctx.quadraticCurveTo(x, top - 4 * s, left + w - 2 * s, top + 18 * s);
  ctx.lineTo(left + w, y);
  ctx.lineTo(left + w - 16 * s, y);
  ctx.lineTo(left + w - 18 * s, top + 28 * s);
  ctx.quadraticCurveTo(x, top + 16 * s, left + 18 * s, top + 28 * s);
  ctx.lineTo(left + 16 * s, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(x - 12 * s, top + 16 * s, 12 * s, 6 * s, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(40, 50, 60, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x + 14 * s, y - 10 * s, 10 * s, 6 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/** Tiny icon for shop/inventory list (optional canvas preview helper) */
export function decorationLabel(typeId) {
  const def = getDecoration(typeId);
  return def?.name || typeId;
}

export { DECORATIONS };
