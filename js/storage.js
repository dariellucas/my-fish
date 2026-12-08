import { STORAGE_KEY, DEFAULT_STATE, SPECIES, COLORS } from "./config.js";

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

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}