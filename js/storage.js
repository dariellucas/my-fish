import {
  STORAGE_KEY,
  DEFAULT_STATE,
  SPECIES,
  COLORS,
  DECORATIONS,
  MAX_PLACED_DECOR,
  MAX_FISH,
  GEAR_ITEMS,
  MAX_LOOSE_GEAR,
  BABY_START_SIZE,
  BREED_DELAY_SEC,
  SEX,
  isSex,
} from "./config.js";
import { isPersonality } from "./brain.js";
import { sanitizeLook } from "./look.js";

const DECOR_IDS = new Set(DECORATIONS.map((d) => d.id));
const GEAR_BY_ID = new Map(GEAR_ITEMS.map((g) => [g.id, g]));

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.name) return null;
    const speciesOk = SPECIES.some((s) => s.id === data.species);
    const colorOk = COLORS.includes(data.color);
    const species = speciesOk ? data.species : DEFAULT_STATE.species;
    const companions = sanitizeCompanions(data.companions);
    const sex = migrateSex(data.sex, species, companions);
    return {
      ...DEFAULT_STATE,
      ...data,
      species,
      sex,
      color: colorOk ? data.color : DEFAULT_STATE.color,
      hunger: clamp(data.hunger ?? DEFAULT_STATE.hunger, 0, 100),
      mood: clamp(data.mood ?? DEFAULT_STATE.mood, 0, 100),
      growth: clamp(data.growth ?? DEFAULT_STATE.growth, 0.35, 1.2),
      coins: Math.max(0, Math.floor(data.coins ?? DEFAULT_STATE.coins)),
      cleanliness: clamp(data.cleanliness ?? DEFAULT_STATE.cleanliness, 0, 100),
      hasFilter: data.hasFilter === true,
      padLife: clamp(data.padLife ?? DEFAULT_STATE.padLife, 0, 100),
      filterPads: Math.max(0, Math.floor(Number(data.filterPads) || 0)),
      completedJobs: Array.isArray(data.completedJobs) ? data.completedJobs : [],
      inventory: sanitizeInventory(data.inventory),
      placedDecor: sanitizePlacedDecor(data.placedDecor),
      gear: sanitizeGear(data.gear),
      gearInventory: sanitizeGearInventory(data.gearInventory),
      looseGear: sanitizeLooseGear(data.looseGear),
      companions,
      breedAt: sanitizeBreedAt(data.breedAt),
      pairWait: sanitizePairWait(data.pairWait),
      coachStep: Number.isInteger(data.coachStep)
        ? clamp(data.coachStep, 0, 3)
        : 3,
      breedTipSeen: typeof data.breedTipSeen === "boolean" ? data.breedTipSeen : true,
      lastPlayAt: Number(data.lastPlayAt) || 0,
      personality: isPersonality(data.personality) ? data.personality : undefined,
      look: sanitizeLook(data.look) || null,
      friendId:
        typeof data.friendId === "string" && data.friendId ? data.friendId.slice(0, 40) : undefined,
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

function sanitizeCompanions(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "");
    if (!id || seen.has(id)) continue;
    const name = String(item.name || "").replace(/\s+/g, " ").trim().slice(0, 16);
    if (!name) continue;
    const speciesOk = SPECIES.some((s) => s.id === item.species);
    const colorOk = COLORS.includes(item.color);
    seen.add(id);
    const row = {
      id,
      name,
      species: speciesOk ? item.species : DEFAULT_STATE.species,
      color: colorOk ? item.color : COLORS[0],
    };
    if (isPersonality(item.personality)) row.personality = item.personality;
    if (isSex(item.sex)) row.sex = item.sex;
    const gear = sanitizeGear(item.gear);
    if (Object.keys(gear).length) row.gear = gear;
    const look = sanitizeLook(item.look);
    if (look) row.look = look;
    if (typeof item.friendId === "string" && item.friendId) {
      row.friendId = item.friendId.slice(0, 40);
    }
    if (item.size != null && item.size !== "") {
      const size = clamp(Number(item.size), BABY_START_SIZE, 1);
      if (Number.isFinite(size) && size < 1) row.size = size;
    }
    out.push(row);
    if (out.length >= MAX_FISH - 1) break;
  }
  return out;
}

/**
 * Save cũ chưa có giới tính: mỗi cá chưa có giới nhận giới ngược với con
 * gần nhất cùng loài (cá chính trước, rồi các cá mua), nên cá cũ vẫn đẻ được.
 * Chỉnh trực tiếp `companions`. Trả về giới tính của cá chính.
 */
function migrateSex(mainSex, mainSpecies, companions) {
  const last = new Map();
  const assign = (species, current) => {
    if (isSex(current)) {
      last.set(species, current);
      return current;
    }
    const sex = last.get(species) === SEX.female ? SEX.male : SEX.female;
    last.set(species, sex);
    return sex;
  };
  const main = assign(mainSpecies, mainSex);
  for (const row of companions) row.sex = assign(row.species, row.sex);
  return main;
}

function sanitizePairWait(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, sec] of Object.entries(raw)) {
    if (!SPECIES.some((s) => s.id === id)) continue;
    const n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) continue;
    out[id] = Math.min(n, BREED_DELAY_SEC);
  }
  return out;
}

function sanitizeBreedAt(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, ts] of Object.entries(raw)) {
    if (!SPECIES.some((s) => s.id === id)) continue;
    const n = Number(ts);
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

/** { slot: gearId }, chỉ giữ món có thật và đúng chỗ đeo. */
export function sanitizeGear(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [slot, id] of Object.entries(raw)) {
    const def = GEAR_BY_ID.get(id);
    if (def && def.slot === slot) out[slot] = id;
  }
  return out;
}

function sanitizeGearInventory(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, count] of Object.entries(raw)) {
    if (!GEAR_BY_ID.has(id)) continue;
    const n = Math.floor(Number(count));
    if (n > 0) out[id] = n;
  }
  return out;
}

function sanitizeLooseGear(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    if (!GEAR_BY_ID.has(item.itemId)) continue;
    const uid = String(item.uid || "");
    if (!uid) continue;
    out.push({
      uid,
      itemId: item.itemId,
      xNorm: clamp(Number(item.xNorm) || 0.5, 0.03, 0.97),
      yNorm: clamp(Number(item.yNorm) || 0.5, 0.05, 0.95),
    });
    if (out.length >= MAX_LOOSE_GEAR) break;
  }
  return out;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}
