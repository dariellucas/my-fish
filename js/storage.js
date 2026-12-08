import {
  STORAGE_KEY,
  DEFAULT_STATE,
  SPECIES,
  COLORS,
  DECORATIONS,
  MAX_PLACED_DECOR,
} from "./config.js";

const DECOR_IDS = new Set(DECORATIONS.map((d) => d.id));

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.name) return null;
    const speciesOk = SPECIES.some((s) => s.id === data.species);
    const colorOk = COLORS.includes(data.color);
    return {
      ...DEFAULT_STATE,
      ...data,
      species: speciesOk ? data.species : DEFAULT_STATE.species,
      color: colorOk ? data.color : DEFAULT_STATE.color,
      hunger: clamp(data.hunger ?? DEFAULT_STATE.hunger, 0, 100),
      mood: clamp(data.mood ?? DEFAULT_STATE.mood, 0, 100),
      growth: clamp(data.growth ?? DEFAULT_STATE.growth, 0.35, 1.2),
      coins: Math.max(0, Math.floor(data.coins ?? DEFAULT_STATE.coins)),
      completedJobs: Array.isArray(data.completedJobs) ? data.completedJobs : [],
      inventory: sanitizeInventory(data.inventory),
      placedDecor: sanitizePlacedDecor(data.placedDecor),
      lastPlayAt: Number(data.lastPlayAt) || 0,
    };
  } catch {
    return null;
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}

function sanitizeInventory(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, count] of Object.entries(raw)) {
    if (!DECOR_IDS.has(id)) continue;
    const n = Math.floor(Number(count));
    if (n > 0) out[id] = n;
  }
  return out;
}

function sanitizePlacedDecor(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    if (!DECOR_IDS.has(item.typeId)) continue;
    const uid = String(item.uid || "");
    if (!uid) continue;
    out.push({
      uid,
      typeId: item.typeId,
      xNorm: clamp(Number(item.xNorm) || 0.5, 0.04, 0.96),
      yNorm: clamp(Number(item.yNorm) || 0.88, 0.55, 0.96),
    });
    if (out.length >= MAX_PLACED_DECOR) break;
  }
  return out;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}
