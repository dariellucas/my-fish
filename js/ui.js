import {
  SPECIES,
  COLORS,
  getEmotion,
  EMOTION_LABELS,
  FEED_COST,
  WATER_DIRTY_AT,
  WATER_MURKY_HINT_AT,
  SEX,
  SEX_LABELS,
  SEX_SYMBOLS,
} from "./config.js";
import { drawFishPreview } from "./fish.js";

export function buildSpeciesPicks(container, selectedId, onPick) {
  container.innerHTML = "";
  for (const s of SPECIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (s.id === selectedId ? " active" : "");
    btn.textContent = s.name;
    btn.addEventListener("click", () => onPick(s.id));
    container.appendChild(btn);
  }
}

/** Chip chọn Trống / Mái. */
export function buildSexPicks(container, selected, onPick) {
  container.innerHTML = "";
  for (const sex of [SEX.male, SEX.female]) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip sex-chip sex-${sex}` + (sex === selected ? " active" : "");
    btn.textContent = `${SEX_SYMBOLS[sex]} ${SEX_LABELS[sex]}`;
    btn.setAttribute("aria-pressed", sex === selected ? "true" : "false");
    btn.addEventListener("click", () => onPick(sex));
    container.appendChild(btn);
  }
}

export function buildColorPicks(container, selected, onPick) {
  container.innerHTML = "";
  for (const c of COLORS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-swatch" + (c === selected ? " active" : "");
    btn.style.background = c;
    btn.setAttribute("aria-label", c);
    btn.addEventListener("click", () => onPick(c));
    container.appendChild(btn);
  }
}

/** Đồng bộ nhãn nút Cho ăn từ FEED_COST */
export function syncFeedLabel() {
  const label = document.getElementById("feed-label");
  if (label) label.textContent = `Cho ăn · ${FEED_COST} xu`;
}

/**
 * Disable Cho ăn khi thiếu xu hoặc đang đớp.
 * @param {object} state
 * @param {{ feeding?: boolean }} [opts]
 */
export function refreshFeedButton(state, opts = {}) {
  const btn = document.getElementById("btn-feed");
  if (!btn) return;
  const feeding = !!opts.feeding;
  const broke = (state.coins ?? 0) < FEED_COST;
  const disabled = feeding || broke;
  btn.disabled = disabled;
  btn.classList.toggle("disabled", disabled);
  btn.setAttribute("aria-disabled", disabled ? "true" : "false");
  if (feeding) btn.title = "Đang cho ăn…";
  else if (broke) btn.title = `Cần ${FEED_COST} xu để cho ăn`;
  else btn.title = "";
}

/** Thanh nước: xanh khi sạch, ngả đục khi bẩn. */
export function paintWaterBar(el, cleanliness) {
  if (!el) return;
  const c = Math.max(0, Math.min(100, Number(cleanliness ?? 100) || 0));
  el.style.width = `${Math.round(c)}%`;
  el.classList.toggle("murky", c < WATER_MURKY_HINT_AT && c >= WATER_DIRTY_AT);
  el.classList.toggle("dirty", c < WATER_DIRTY_AT);
}

export function refreshMeters(state, opts = {}) {
  const hunger = document.getElementById("hunger-bar");
  const mood = document.getElementById("mood-bar");
  const coins = document.getElementById("coins-label");
  const emotionEl = document.getElementById("emotion-label");
  if (hunger) hunger.style.width = `${Math.round(state.hunger)}%`;
  if (mood) mood.style.width = `${Math.round(state.mood)}%`;
  paintWaterBar(document.getElementById("water-bar"), state.cleanliness);
  if (coins) coins.textContent = `${Math.max(0, Math.floor(state.coins ?? 0))} xu`;
  if (emotionEl) {
    const emotion = getEmotion(state.mood);
    emotionEl.textContent = EMOTION_LABELS[emotion] || emotion;
    emotionEl.classList.remove("happy", "normal", "sad");
    emotionEl.classList.add(emotion);
  }
  refreshFeedButton(state, opts);
}

export function showScreen(id) {
  document.getElementById("setup").classList.toggle("hidden", id !== "setup");
  document.getElementById("play").classList.toggle("hidden", id !== "play");
}

/**
 * Animate fish preview on a canvas.
 * @param {HTMLCanvasElement|string} canvasOrId
 * @param {() => { species: string, color: string, growth?: number, hunger?: number, mood?: number }} getDraft
 */
export function startPreviewLoop(canvasOrId, getDraft) {
  const canvas =
    typeof canvasOrId === "string"
      ? document.getElementById(canvasOrId)
      : canvasOrId;
  if (!canvas || typeof getDraft !== "function") {
    // Backward-compatible: startPreviewLoop(getDraft) used setup canvas
    if (typeof canvasOrId === "function") {
      return startPreviewLoop("preview-canvas", canvasOrId);
    }
    return () => {};
  }

  let raf = 0;
  const tick = () => {
    const d = getDraft();
    drawFishPreview(
      canvas,
      d.species,
      d.color,
      d.growth ?? 0.75,
      d.hunger ?? 85,
      d.mood ?? 80,
      d.look ?? null,
      d.sex ?? null,
      d.personality ?? null
    );
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(raf);
}