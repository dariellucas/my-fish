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
  ctx.save();
  ctx.translate(w / 2, h * 0.88);
  ctx.scale(0.42, 0.42);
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

/** Tiny icon for shop/inventory list (optional canvas preview helper) */
export function decorationLabel(typeId) {
  const def = getDecoration(typeId);
  return def?.name || typeId;
}

export { DECORATIONS };
