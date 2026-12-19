import { GEAR_ITEMS, GEAR_SLOTS, getGearItem } from "./config.js";

/** @type {Map<string, HTMLImageElement>} */
const images = new Map();

function imageFor(def) {
  if (!def?.src) return null;
  let img = images.get(def.src);
  if (!img && typeof Image !== "undefined") {
    img = new Image();
    img.decoding = "async";
    img.src = def.src;
    images.set(def.src, img);
  }
  return img?.complete && img.naturalWidth ? img : null;
}

/** Tải trước ảnh trang bị (PNG nền trong suốt). */
export function preloadGearSprites() {
  const jobs = GEAR_ITEMS.map(
    (def) =>
      new Promise((resolve) => {
        imageFor(def);
        const img = images.get(def.src);
        if (!img || img.complete) {
          resolve(img);
          return;
        }
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
      })
  );
  return Promise.all(jobs);
}

/** Cạnh lớn nhất (px) của một món đang chìm / nằm trong bể. */
const LOOSE_SIZE = 46;

/**
 * Các món đang chìm hoặc nằm trên cát chờ cá nhặt.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{ uid: string, itemId: string, xNorm: number, yNorm: number }>} list
 */
export function drawLooseGear(ctx, list, w, h, t, resting) {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    const def = getGearItem(item.itemId);
    const img = imageFor(def);
    const x = item.xNorm * w;
    const y = item.yNorm * h;
    const seed = item.uid.charCodeAt(item.uid.length - 1) || 0;
    const still = resting?.(item);
    const tilt = still ? Math.sin(seed) * 0.12 : Math.sin(t * 2.2 + seed) * 0.28;
    ctx.save();
    if (still) {
      ctx.beginPath();
      ctx.ellipse(x, y + LOOSE_SIZE * 0.42, LOOSE_SIZE * 0.42, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(40, 36, 20, 0.18)";
      ctx.fill();
    }
    ctx.translate(x, y);
    ctx.rotate(tilt);
    // Vầng sáng nhẹ cho bé thấy món đồ trong nước
    const glow = 0.5 + Math.sin(t * 3 + seed) * 0.15;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, LOOSE_SIZE * 0.7);
    g.addColorStop(0, `rgba(255, 250, 210, ${0.32 * glow})`);
    g.addColorStop(1, "rgba(255, 250, 210, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, LOOSE_SIZE * 0.7, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      const s = LOOSE_SIZE / Math.max(img.naturalWidth, img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Vẽ trang bị cá đang đeo, trong hệ tọa độ của cá (đã lật theo hướng bơi, +x = phía mõm),
 * nên mọi món lật theo cá khi cá quay trái / phải.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Record<string, string> | undefined} gear { slot: gearId }
 * @param {{ head: {x:number,y:number}, body: {x:number,y:number}, belly: {x:number,y:number},
 *   mouth: {x:number,y:number}, eyes: Array<{x:number,y:number,rx:number,ry:number}> }} a
 *   điểm neo theo phần của bodyW / bodyH tính từ tâm thân
 * @param {number} W bodyW
 * @param {number} H bodyH
 * @param {{ t: number }} opts
 */
export function paintFishGear(ctx, gear, a, W, H, opts) {
  if (!gear) return;
  const wig = gear.wig ? sized(getGearItem(gear.wig), W) : null;
  for (const slot of GEAR_SLOTS) {
    const def = getGearItem(gear[slot.id]);
    if (!def || def.slot !== slot.id) continue;
    const img = imageFor(def);
    if (!img) continue;
    ctx.save();
    switch (slot.id) {
      case "shirt":
        // Cắt theo thân (elip) để áo ôm người cá thay vì nổi như miếng dán
        ctx.beginPath();
        ctx.ellipse(0, 0, W * 0.5, H * 0.5, 0, 0, Math.PI * 2);
        ctx.clip();
        // Ảnh áo có cổ ở bên trái; cá có mõm ở +x nên lật ngang để cổ áo hướng về phía đầu
        ctx.translate(a.body.x * W, a.body.y * H);
        ctx.scale(-1, 1);
        drawAt(ctx, img, def.w * W, 0, 0, 0.5, 0.5);
        break;
      case "wig":
        // Tóc phủ đỉnh đầu, lệch ra sau để không che mắt; lật ngang để mái hướng về phía mặt
        ctx.translate((a.head.x - 0.1) * W, a.head.y * H);
        ctx.scale(-1, 1);
        drawAt(ctx, img, def.w * W, 0, 0, 0.5, 0.74);
        break;
      case "hat": {
        const lift = wig ? wig.h * 0.42 : 0;
        // Ảnh mũ vẽ cho đầu nhìn sang trái (vành trước ở bên trái, nơ / lông chim ở bên phải) → lật ngang
        ctx.translate(a.head.x * W, a.head.y * H - lift);
        ctx.rotate(-0.12);
        ctx.scale(-1, 1);
        drawAt(ctx, img, def.w * W, 0, 0, 0.5, 0.82);
        break;
      }
      case "glasses":
        paintGlasses(ctx, img, def, a, W, H);
        break;
      case "gym": {
        const lift = Math.sin(opts.t * 4) * H * 0.05;
        drawAt(ctx, img, def.w * W, a.belly.x * W, a.belly.y * H + lift, 0.5, 0.35);
        break;
      }
      case "book": {
        const bw = def.w * W;
        ctx.translate(a.mouth.x * W + bw * 0.3, a.mouth.y * H);
        ctx.rotate(0.12);
        drawAt(ctx, img, bw, 0, 0, 0.5, 0.45);
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }
}

function sized(def, W) {
  const img = imageFor(def);
  if (!img) return null;
  const w = def.w * W;
  return { w, h: (w * img.naturalHeight) / img.naturalWidth };
}

/** Vẽ ảnh rộng `dw`, điểm (ax, ay) theo phần của ảnh nằm tại (x, y). */
function drawAt(ctx, img, dw, x, y, ax, ay) {
  const dh = (dw * img.naturalHeight) / img.naturalWidth;
  ctx.drawImage(img, x - dw * ax, y - dh * ay, dw, dh);
}

/**
 * Khớp tròng kính vào mắt cá.
 * Ảnh kính gốc vẽ cho khuôn mặt nhìn sang trái (tròng xa l0 bên trái, tròng gần l1 ở giữa, càng kính móc sang phải),
 * còn hệ tọa độ cá có mõm ở +x nên cần lật ngang: l1 đặt lên mắt gần (e0), l0 hướng tới mắt xa (e1), càng kính hướng về mang (-x).
 */
function paintGlasses(ctx, img, def, a, W, H) {
  const eyes = a.eyes || [];
  const e0 = eyes[0];
  if (!e0 || !def.lens?.length) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const eyeR = Math.max(e0.rx * W, e0.ry * H);
  const p0 = { x: e0.x * W, y: e0.y * H };
  const [l0] = def.lens;

  if (def.lens.length === 1) {
    const s = (eyeR * 1.35) / (def.lensR * iw);
    ctx.translate(p0.x, p0.y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -l0[0] * iw * s, -l0[1] * ih * s, iw * s, ih * s);
    return;
  }

  const l1 = def.lens[1];
  const e1 = eyes[1];
  const p1 = e1 ? { x: e1.x * W, y: e1.y * H } : { x: p0.x + eyeR * 2.2, y: p0.y - eyeR * 0.1 };
  const sep = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const imgDx = (l1[0] - l0[0]) * iw;
  const imgDy = (l0[1] - l1[1]) * ih;
  const imgSep = Math.hypot(imgDx, imgDy) || 1;
  // Tròng không nhỏ hơn mắt
  const s = Math.max(sep / imgSep, (eyeR * 1.15) / (def.lensR * iw));
  const eyeAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  const imgAng = Math.atan2(imgDy, imgDx);
  ctx.translate(p0.x, p0.y);
  ctx.rotate(eyeAng - imgAng);
  ctx.scale(-1, 1);
  ctx.drawImage(img, -l1[0] * iw * s, -l1[1] * ih * s, iw * s, ih * s);
}

/** Ảnh xem trước trong cửa hàng / kho. */
export function paintGearThumb(canvas, id) {
  const def = getGearItem(id);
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
  const img = imageFor(def);
  if (!img) {
    images.get(def.src)?.addEventListener("load", () => paintGearThumb(canvas, id), { once: true });
    return;
  }
  const s = Math.min((w * 0.84) / img.naturalWidth, (h * 0.84) / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export function newGearUid() {
  return `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
