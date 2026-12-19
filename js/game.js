import {
  HUNGER_DRAIN,
  MOOD_DRAIN,
  DIALOGUE,
  FEED_COST,
  FILTER_COST,
  FILTER_PAD_COST,
  WATER_DIRT_PER_SEC,
  WATER_CLEAN_PER_SEC,
  PAD_WEAR_PER_SEC,
  WATER_DIRTY_AT,
  WATER_MURKY_HINT_AT,
  DIRTY_WATER_MOOD_TARGET,
  DIRTY_WATER_MOOD_PULL,
  PLAY_NEGLECT,
  PLAY_MOOD_BOOST,
  HOVER_PLAY,
  MAX_PLACED_DECOR,
  MAX_FISH,
  COLORS,
  BREED_DELAY_SEC,
  BREED_RETURN_DELAY_SEC,
  BREED_COOLDOWN_SEC,
  BREED_HUNGER_MIN,
  BREED_CLEAN_MIN,
  BREED_HOME_MIN,
  BROOD_SIZE,
  BABY_START_SIZE,
  BABY_FREE_SIZE,
  BABY_GROW_PER_SEC,
  getEmotion,
  getDecoration,
  getSpecies,
  DECORATIONS,
  SEX,
  isSex,
  getGearItem,
  MAX_LOOSE_GEAR,
  GEAR_MOOD_BOOST,
} from "./config.js";
import { drawLooseGear, newGearUid } from "./gear.js";
import { Fish } from "./fish.js";
import { Brain } from "./brain.js";
import { isLook, lookFromId, makeLook, mixLook, sanitizeLook } from "./look.js";
import { Tank } from "./tank.js";
import { Ball } from "./ball.js";
import { SpeechBubbles } from "./speech.js";
import { FishAsk } from "./ask.js";
import { getAvailableJobs, allJobs } from "./jobs.js";
import {
  drawPlacedDecorations,
  hitTestDecor,
  clampDecorPoint,
  newDecorUid,
} from "./decorations.js";
import { saveState } from "./storage.js";
import { playSfx } from "./audio.js";

function randomSex() {
  return Math.random() < 0.5 ? SEX.male : SEX.female;
}

function formatWaitMins(mins) {
  const n = Math.max(1, Math.ceil(Number(mins) || 0));
  if (n >= 60) {
    const h = Math.floor(n / 60);
    const m = n % 60;
    if (m === 0) return `khoảng ${h} giờ`;
    return `khoảng ${h} giờ ${m} phút`;
  }
  return `khoảng ${n} phút`;
}

export class Game {
  constructor(canvas, state, onStateChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = state;
    this.onStateChange = onStateChange;
    // Save cũ chưa có gen ngoại hình: sinh cố định theo id để không đổi mặt mỗi lần tải lại
    if (!isLook(state.look)) {
      state.look = lookFromId(`main:${state.createdAt || state.name || ""}`);
    }
    if (Array.isArray(state.companions)) {
      for (const row of state.companions) {
        if (row && !isLook(row.look)) row.look = lookFromId(row.id);
      }
    }
    this.fish = new Fish(state);
    this.fish.placed = false;
    this.fish.scaleMul = 1;
    this.fish.dependent = false;
    this.fish.record = null;
    this.fish.brain = new Brain(this.fish, this.state);
    this.companions = [];
    /** Thế giới mà bộ não cá nhìn thấy (cập nhật mỗi frame). */
    this.world = {
      fishes: [],
      decor: [],
      say: (fish, lines) => this.brainSay(fish, lines),
    };
    this.fetcher = null;
    this.speaker = this.fish;
    this.breedAcc = 0;
    if (!this.state.pairWait || typeof this.state.pairWait !== "object" || Array.isArray(this.state.pairWait)) {
      this.state.pairWait = {};
    }
    /** Giây đã chờ đẻ theo loài. Cùng object với state để lưu cùng cá. */
    this.pairWait = this.state.pairWait;
    /** Đã hiện hint chờ đẻ của loài này trong lượt chờ hiện tại */
    this.nestSaid = {};
    this.breedCareSaid = false;
    this.breedHomeSaid = false;
    this.breedMateSaid = false;
    /** Cá đang bơi ra khỏi bể sau khi thả về biển. Không còn trong save. */
    this.leaving = [];
    this.tank = new Tank();
    this.ball = new Ball();
    this.speech = new SpeechBubbles();
    /** Cá thỉnh thoảng đứng im và hỏi một câu trong kho */
    this.ask = new FishAsk();
    this.playMode = false;
    this.fetchPhase = "idle"; // idle | aim | fly | seek | return | done
    this.foodParticles = [];
    this.eatSparks = [];
    this.feeding = false;
    this.chompCooldown = 0;
    this.hintTimer = 0;
    this.hintSticky = false;
    this.hintText = "";
    this.saveAcc = 0;
    this.running = false;
    this.lastTs = 0;
    this.bounds = { w: 0, h: 0, cx: 0, cy: 0 };
    this._raf = 0;
    this._onResize = () => this.resize();
    this.hungerSaid = false;
    this.sadSaid = false;
    this.dirtyWaterSaid = false;
    /** Giây tới lần hắt xì kế khi nước bẩn */
    this.sneezeIn = 6 + Math.random() * 8;
    this.padSpentSaid = false;
    this.murkyHintSaid = false;
    this.idleTimer = 8 + Math.random() * 10;
    this.prevEmotion = getEmotion(state.mood);
    if (!this.state.lastPlayAt) {
      this.state.lastPlayAt = Date.now();
    }
    /** Giây không chơi bóng trong phiên hiện tại (chỉ tăng khi app mở) */
    this.neglectSec = 0;
    /** Tạm dừng neglect khi modal Đi làm / Vẻ ngoài đang mở */
    this.uiPaused = false;
    /** Tip đẻ chờ hiện sau khi đóng modal */
    this.pendingBreedTip = false;
    /** Giây còn lại không chồng hint đẻ khác lên tip lần đầu */
    this.breedTipQuiet = 0;
    /** Chuột đang trên canvas → cá đuổi theo */
    this.hoverActive = false;
    this.hoverX = 0;
    this.hoverY = 0;
    this.hoverSaid = false;
    this.pointerOn = false;
    this.pointerX = 0;
    this.pointerY = 0;
    /** Chế độ sắp xếp trang trí */
    this.decorateMode = false;
    /** typeId đang chọn để đặt từ kho */
    this.placeTypeId = null;
    /** uid đồ đang chọn / kéo */
    this.selectedDecorUid = null;
    this.draggingDecor = false;
    this.decorDirty = false;
    /** Chế độ thả trang bị: chạm lên bể để thả món đang chọn */
    this.gearDropMode = false;
    /** gearId đang chọn để thả */
    this.dropGearId = null;
    /** uid món trong bể → vận tốc rơi (px/giây). Không lưu. */
    this.gearFall = new Map();
    if (!this.state.gear || typeof this.state.gear !== "object") this.state.gear = {};
    if (!this.state.gearInventory || typeof this.state.gearInventory !== "object") {
      this.state.gearInventory = {};
    }
    if (!Array.isArray(this.state.looseGear)) this.state.looseGear = [];
    if (!this.state.breedAt || typeof this.state.breedAt !== "object" || Array.isArray(this.state.breedAt)) {
      this.state.breedAt = {};
    }
    if (!Array.isArray(this.state.companions)) this.state.companions = [];
    for (const record of this.state.companions) this.spawnCompanion(record);
  }

  start() {
    this.running = true;
    this.resize();
    window.addEventListener("resize", this._onResize);
    this.lastTs = performance.now();
    const loop = (ts) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.draw(ts / 1000);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    window.removeEventListener("resize", this._onResize);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.bounds = {
      w: rect.width,
      h: rect.height,
      cx: rect.width / 2,
      cy: rect.height / 2,
    };
    this.placeUnpositionedFish();
  }

  setHint(text, seconds = 2.2) {
    this.hintText = text;
    this.hintSticky = !Number.isFinite(seconds);
    this.hintTimer = this.hintSticky ? 0 : seconds;
    const el = document.getElementById("hint");
    if (el) {
      el.textContent = text;
      el.classList.toggle("show", !!text);
      el.classList.toggle("above-sand", !!text && this.decorateMode);
    }
  }

  feed() {
    if (this.playMode) this.exitPlayMode();
    if (this.decorateMode) this.exitDecorateMode();
    if (this.feeding) return false;

    if ((this.state.coins ?? 0) < FEED_COST) {
      this.sayFrom(this.fish, DIALOGUE.noMoney, {
        style: "exclaim",
        category: "noMoney",
        categoryCooldown: 2.5,
        force: true,
      });
      this.setHint(`Cần ${FEED_COST} xu để cho ăn`, 2.2);
      this.onStateChange?.(this.state);
      playSfx("nope");
      return false;
    }

    this.state.coins -= FEED_COST;
    // Mỗi lượt cho ăn → no 100%
    this.state.hunger = 100;
    this.hungerSaid = false;
    this.feeding = true;
    this.persist(true);

    this.chompCooldown = 0;
    for (const fish of this.allFish()) {
      fish.wiggleBoost = 2;
      fish.react("surprised", 0.6);
    }

    // Rắc thức ăn phía trên — cả bể bơi tới đớp
    const n = Math.min(14, 7 + this.companions.length * 2);
    const spread = 100 + this.companions.length * 40;
    const dropX = this.fish.x + (Math.random() - 0.5) * 40;
    for (let i = 0; i < n; i++) {
      this.foodParticles.push({
        x: Math.max(16, Math.min((this.bounds.w || 320) - 16, dropX + (Math.random() - 0.5) * spread)),
        y: 24 + Math.random() * 36,
        vx: (Math.random() - 0.5) * 36,
        vy: 28 + Math.random() * 40,
        life: 12,
        r: 4.5 + Math.random() * 2.5,
        eaten: false,
      });
    }

    this.sayFrom(this.fish, DIALOGUE.chomp, {
      style: "exclaim",
      category: "chomp",
      categoryCooldown: 0.8,
      force: true,
    });
    playSfx("splash");
    return true;
  }

  /** Add coins after finishing a job */
  earnCoins(amount) {
    this.state.coins = Math.max(0, (this.state.coins ?? 0) + amount);
    this.persist(true);
    playSfx("coin");
  }

  /**
   * Trừ xu khi mua đồ. Trả về false nếu không đủ.
   * @param {number} amount
   */
  spendCoins(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if ((this.state.coins ?? 0) < n) {
      this.sayFrom(this.fish, DIALOGUE.noMoney, {
        style: "exclaim",
        category: "noMoney",
        categoryCooldown: 2.5,
        force: true,
      });
      this.setHint(`Cần ${n} xu`, 2.2);
      this.onStateChange?.(this.state);
      playSfx("nope");
      return false;
    }
    this.state.coins -= n;
    this.persist(true);
    return true;
  }

  /** Mua 1 món trang trí → cộng vào kho */
  buyDecoration(typeId) {
    const def = getDecoration(typeId);
    if (!def) return false;
    if (!this.spendCoins(def.price)) return false;
    const inv = { ...(this.state.inventory || {}) };
    inv[typeId] = (inv[typeId] || 0) + 1;
    this.state.inventory = inv;
    this.persist(true);
    this.setHint(`Đã mua ${def.name}!`, 2);
    playSfx("coin");
    return true;
  }

  /** Mua máy lọc một lần, gắn sẵn, kèm bông mới. */
  buyFilter() {
    if (this.state.hasFilter) {
      this.setHint("Đã có máy lọc rồi", 2);
      return false;
    }
    if (!this.spendCoins(FILTER_COST)) return false;
    this.state.hasFilter = true;
    this.state.padLife = 100;
    this.padSpentSaid = false;
    this.persist(true);
    this.setHint("Đã lắp máy lọc nước!", 2.2);
    this.sayFrom(this.fish, DIALOGUE.filterOn, {
      style: "exclaim",
      category: "filterOn",
      force: true,
    });
    playSfx("coin");
    return true;
  }

  /** Mua một bông lọc vào kho. Cần đã có máy. */
  buyFilterPad() {
    if (!this.state.hasFilter) {
      this.setHint("Hãy mua máy lọc trước", 2.2);
      playSfx("nope");
      return false;
    }
    if (!this.spendCoins(FILTER_PAD_COST)) return false;
    this.state.filterPads = Math.max(0, Math.floor(this.state.filterPads || 0)) + 1;
    this.persist(true);
    this.setHint("Đã mua miếng lọc!", 2);
    playSfx("coin");
    return true;
  }

  /** Lắp bông trong kho. Chỉ khi bông đang dùng chưa đầy. */
  replaceFilterPad() {
    if (!this.state.hasFilter) {
      this.setHint("Hãy mua máy lọc trước", 2.2);
      playSfx("nope");
      return false;
    }
    const pads = Math.max(0, Math.floor(this.state.filterPads || 0));
    if (pads <= 0) {
      this.setHint("Hết miếng lọc rồi", 2.2);
      playSfx("nope");
      return false;
    }
    if ((this.state.padLife ?? 0) >= 100) {
      this.setHint("Bông lọc vẫn còn mới", 2);
      return false;
    }
    this.state.filterPads = pads - 1;
    this.state.padLife = 100;
    this.padSpentSaid = false;
    this.persist(true);
    this.setHint("Đã thay miếng lọc!", 2.2);
    this.sayFrom(this.fish, DIALOGUE.padFresh, {
      style: "exclaim",
      category: "padFresh",
      force: true,
    });
    playSfx("splash");
    return true;
  }

  /**
   * Mua thêm một con vào bể. Cá mới dùng chung độ no và tâm trạng.
   * @param {{ name: string, species: string, color: string }} draft
   * @returns {object | false}
   */
  buyCompanion(draft) {
    const spec = getSpecies(draft?.species);
    if (!spec || !COLORS.includes(draft?.color)) return false;
    const roster = Array.isArray(this.state.companions) ? this.state.companions : [];
    if (1 + roster.length >= MAX_FISH) {
      this.sayFrom(this.fish, DIALOGUE.tankFull, {
        style: "exclaim",
        category: "tankFull",
        categoryCooldown: 2,
        force: true,
      });
      this.setHint("Bể đầy rồi — thả một con về biển để có chỗ", 2.6);
      playSfx("nope");
      return false;
    }
    const name = String(draft.name || "").replace(/\s+/g, " ").trim().slice(0, 16);
    if (!name) return false;
    if (!this.spendCoins(spec.price)) return false;

    const record = {
      id: newCompanionId(),
      name,
      species: spec.id,
      color: draft.color,
      sex: isSex(draft.sex) ? draft.sex : randomSex(),
      look: sanitizeLook(draft.look) || makeLook(),
    };
    this.state.companions = [...roster, record];
    const fish = this.spawnCompanion(record);
    fish.wiggleBoost = 4;
    this.state.mood = Math.min(100, (this.state.mood ?? 0) + 8);
    this.persist(true);
    this.sayFrom(this.fish, DIALOGUE.newFriend, {
      style: "exclaim",
      category: "newFriend",
      force: true,
    });
    playSfx("splash");
    if (!this.maybeShowBreedTip()) {
      this.setHint(`${name} vào bể rồi!`, 2.4);
    }
    return record;
  }

  /** Nhóm cá trưởng thành theo loài. */
  adultGroups() {
    const groups = new Map();
    for (const fish of this.allFish()) {
      if (!this.isAdult(fish)) continue;
      const id = fish.state.species;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(fish);
    }
    return groups;
  }

  /**
   * Một trống và một mái trong nhóm cá lớn cùng loài.
   * @returns {{ male: Fish, female: Fish } | null}
   */
  breedPairOf(parents) {
    const male = parents.find((fish) => fish.state.sex === SEX.male);
    const female = parents.find((fish) => fish.state.sex === SEX.female);
    return male && female ? { male, female } : null;
  }

  /** Có ít nhất một loài với một trống và một mái trưởng thành. */
  hasBreedPair() {
    for (const parents of this.adultGroups().values()) {
      if (this.breedPairOf(parents)) return true;
    }
    return false;
  }

  /** Có loài với ≥ 2 cá lớn nhưng cùng giới, chưa loài nào đủ cặp. */
  needsMate() {
    if (this.hasBreedPair()) return false;
    for (const parents of this.adultGroups().values()) {
      if (parents.length >= 2) return true;
    }
    return false;
  }

  breedCareOk() {
    return (
      (this.state.hunger ?? 0) > BREED_HUNGER_MIN &&
      (this.state.cleanliness ?? 100) > BREED_CLEAN_MIN
    );
  }

  /**
   * Tip một lần khi bể lần đầu có cặp cùng loài.
   * Giải thích cách có cá con trước khi các hint thiếu điều kiện xuất hiện.
   * Nếu đang mở modal (`uiPaused`) thì nhớ lại và hiện khi đóng.
   */
  maybeShowBreedTip() {
    if (this.state.breedTipSeen && !this.pendingBreedTip) return false;
    if (!this.hasBreedPair()) return false;
    if (!this.state.breedTipSeen) {
      this.state.breedTipSeen = true;
      this.persist(true);
    }
    if (this.uiPaused) {
      this.pendingBreedTip = true;
      return true;
    }
    this.pendingBreedTip = false;
    this.breedTipQuiet = 5.5;
    this.setHint(
      "Một trống và một mái cùng loài có thể có bé nếu no, nước sạch và có nhà trên cát",
      5.5
    );
    return true;
  }

  /** Hiện tip đẻ đã hoãn khi đóng modal. */
  flushBreedTip() {
    if (!this.pendingBreedTip) return false;
    return this.maybeShowBreedTip();
  }

  /**
   * Cho một cá mua thêm hoặc cá con bơi ra biển. Không cộng xu.
   * Cá tạo lúc đầu ở lại.
   * @param {string} id
   */
  releaseCompanion(id) {
    const roster = Array.isArray(this.state.companions) ? this.state.companions : [];
    const record = roster.find((row) => row.id === id);
    if (!record) return false;
    const fish = this.companions.find((item) => item.rosterId === id) || null;
    this.state.companions = roster.filter((row) => row.id !== id);
    this.companions = this.companions.filter((item) => item.rosterId !== id);
    if (fish) {
      if (this.fetcher === fish) this.fetcher = this.fish;
      fish.carrying = false;
      fish.departing = true;
      fish.leaveT = 0;
      fish.homePoint = null;
      fish.clearTarget("wander");
      this.leaving.push(fish);
    }
    for (const id of Object.values(record.gear || {})) this.addGearToInventory(id);
    if (fish?.gearUid) fish.gearUid = null;
    const speciesId = record.species;
    const adultsLeft = this.allFish().filter(
      (item) => this.isAdult(item) && item.state.species === speciesId
    );
    if (!this.breedPairOf(adultsLeft)) {
      this.pairWait[speciesId] = 0;
      this.nestSaid[speciesId] = false;
    }
    this.persist(true);
    this.setHint(`${record.name} bơi ra biển rồi!`, 2.6);
    this.sayFrom(this.fish, DIALOGUE.release, {
      category: "release",
      force: true,
    });
    playSfx("splash");
    return record;
  }

  inventoryCount(typeId) {
    return Math.max(0, Math.floor(this.state.inventory?.[typeId] || 0));
  }

  gearCount(id) {
    return Math.max(0, Math.floor(this.state.gearInventory?.[id] || 0));
  }

  addGearToInventory(id, n = 1) {
    if (!getGearItem(id)) return;
    const inv = { ...(this.state.gearInventory || {}) };
    inv[id] = (inv[id] || 0) + n;
    if (inv[id] <= 0) delete inv[id];
    this.state.gearInventory = inv;
  }

  /** Mua 1 món trang bị → cộng vào kho */
  buyGear(id) {
    const def = getGearItem(id);
    if (!def) return false;
    if (!this.spendCoins(def.price)) return false;
    this.addGearToInventory(id);
    this.persist(true);
    this.setHint(`Đã mua ${def.name}!`, 2);
    playSfx("coin");
    return true;
  }

  /** Bản ghi lưu của cá (state cho cá chính, record cho cá mua / cá con). */
  fishRecord(fish) {
    return fish.record || this.state;
  }

  /** Cá theo id: "main" là cá tạo lúc đầu, còn lại là id trong companions. */
  fishById(id) {
    if (id === "main") return this.fish;
    return this.companions.find((f) => f.rosterId === id) || null;
  }

  enterGearDropMode(gearId = null) {
    if (this.playMode) this.exitPlayMode();
    if (this.decorateMode) this.exitDecorateMode();
    this.clearHover();
    this.gearDropMode = true;
    this.setDropGear(gearId);
  }

  exitGearDropMode() {
    this.gearDropMode = false;
    this.dropGearId = null;
    this.setHint("");
  }

  setDropGear(id) {
    this.dropGearId = id && this.gearCount(id) > 0 ? id : null;
    this.setHint(
      this.dropGearId ? "Chạm lên bể để thả đồ" : "Chọn một món bên dưới",
      Infinity
    );
    return !!this.dropGearId;
  }

  /** Thả món đang chọn vào bể tại (x, y); món chìm dần xuống cát. */
  dropGearAt(x, y) {
    const id = this.dropGearId;
    if (!this.gearDropMode || !id || this.gearCount(id) <= 0) return false;
    if (this.state.looseGear.length >= MAX_LOOSE_GEAR) {
      this.setHint(`Đợi cá nhặt bớt đã (tối đa ${MAX_LOOSE_GEAR} món)`, 2.2);
      playSfx("nope");
      return false;
    }
    const { w, h } = this.bounds;
    if (w < 40 || h < 40) return false;
    this.addGearToInventory(id, -1);
    const item = {
      uid: newGearUid(),
      itemId: id,
      xNorm: Math.max(0.03, Math.min(0.97, x / w)),
      yNorm: Math.max(0.05, Math.min(this.gearFloorNorm(), y / h)),
    };
    this.state.looseGear = [...this.state.looseGear, item];
    this.gearFall.set(item.uid, 20);
    if (this.gearCount(id) <= 0) this.setDropGear(null);
    for (const fish of this.allFish()) {
      if (!fish.dependent) fish.react("curious", 1.2);
    }
    this.persist(true);
    playSfx("splash");
    return true;
  }

  /** Đáy cho món trang bị (theo phần chiều cao bể), để cá bơi sát đáy vẫn nhặt được. */
  gearFloorNorm() {
    const h = this.bounds.h || 1;
    return Math.max(0.5, (h - 54) / h);
  }

  gearResting(item) {
    return !this.gearFall.has(item.uid);
  }

  /**
   * Món trang bị chìm dần; cá rảnh gần nhất bơi tới nhặt.
   * Ưu tiên cá chưa đeo gì ở chỗ đó, nên đồ được chia đều cho cả bể.
   */
  updateGear(dt) {
    const list = this.state.looseGear;
    const { w, h } = this.bounds;
    if (!list.length || w < 40 || h < 40) {
      for (const fish of this.allFish()) this.dropGearTarget(fish);
      return;
    }

    const floor = this.gearFloorNorm();
    for (const item of list) {
      if (!this.gearFall.has(item.uid)) {
        if (item.yNorm < floor - 0.002) this.gearFall.set(item.uid, 0);
        else continue;
      }
      const vy = Math.min(70, this.gearFall.get(item.uid) + 40 * dt);
      item.yNorm += (vy * dt) / h;
      item.xNorm += (Math.sin(item.yNorm * 18) * 10 * dt) / w;
      item.xNorm = Math.max(0.03, Math.min(0.97, item.xNorm));
      if (item.yNorm >= floor) {
        item.yNorm = floor;
        this.gearFall.delete(item.uid);
      } else {
        this.gearFall.set(item.uid, vy);
      }
    }

    const fetching = this.playMode && (this.fetchPhase === "seek" || this.fetchPhase === "return");
    const fishes = this.allFish().filter(
      (f) =>
        !f.dependent &&
        !f.departing &&
        !f.askHold &&
        !(fetching && f === (this.fetcher || this.fish))
    );
    if (this.feeding) {
      for (const fish of fishes) this.dropGearTarget(fish);
      return;
    }

    const pairs = [];
    for (const fish of fishes) {
      const mouth = fish.mouthPos();
      const worn = fish.state.gear || {};
      for (const item of list) {
        const def = getGearItem(item.itemId);
        if (!def) continue;
        const x = item.xNorm * w;
        const y = item.yNorm * h;
        const d = Math.hypot(x - mouth.x, y - mouth.y);
        const has = worn[def.slot];
        // Đã đeo đúng món này rồi thì không nhặt lại; đã có món khác cùng chỗ thì xếp sau
        if (has === def.id) continue;
        pairs.push({ fish, item, x, y, d, score: d + (has ? 600 : 0) });
      }
    }
    pairs.sort((a, b) => a.score - b.score);
    const assigned = new Map();
    const taken = new Set();
    for (const pair of pairs) {
      if (assigned.has(pair.fish) || taken.has(pair.item)) continue;
      assigned.set(pair.fish, pair);
      taken.add(pair.item);
    }

    for (const fish of fishes) {
      const pair = assigned.get(fish);
      if (!pair) {
        this.dropGearTarget(fish);
        continue;
      }
      if (fish.gearUid !== pair.item.uid) fish.react("eager", 1.2);
      fish.gearUid = pair.item.uid;
      fish.setTarget(pair.x, pair.y, "seek");
      if (pair.d < 34) {
        this.equipGear(fish, pair.item);
        return;
      }
    }
  }

  /** Cá thôi đuổi món trang bị (chỉ khi chính nó đang đuổi, không đụng tới việc khác). */
  dropGearTarget(fish) {
    if (!fish.gearUid) return;
    fish.gearUid = null;
    if (fish.mode === "seek" && !this.feeding) fish.clearTarget("wander");
  }

  /** Cá nhặt món trong bể và đeo; món cũ cùng chỗ về kho. */
  equipGear(fish, item) {
    const def = getGearItem(item.itemId);
    this.state.looseGear = this.state.looseGear.filter((g) => g.uid !== item.uid);
    this.gearFall.delete(item.uid);
    fish.gearUid = null;
    fish.clearTarget("celebrate");
    if (!def) return;
    const rec = this.fishRecord(fish);
    const gear = { ...(rec.gear || {}) };
    const old = gear[def.slot];
    if (old) this.addGearToInventory(old);
    gear[def.slot] = def.id;
    rec.gear = gear;
    fish.react("excited", 2.5);
    fish.wiggleBoost = 4;
    fish.triggerChomp();
    this.state.mood = Math.min(100, this.state.mood + GEAR_MOOD_BOOST);
    const slotLines = DIALOGUE.gearSlot?.[def.slot] || [];
    const lines = old ? DIALOGUE.gearSwap : [...DIALOGUE.gearOn, ...slotLines];
    this.sayFrom(fish, lines, { style: "exclaim", category: "gear", force: true });
    const name = rec.name || "Cá";
    this.setHint(
      old ? `${name} đổi sang ${def.name}, món cũ về kho` : `${name} đeo ${def.name}!`,
      2.4
    );
    playSfx("bubble");
    this.persist(true);
    if (old) this.onGearChange?.();
  }

  /** Tháo một món của cá về kho. */
  unequipGear(fishId, slot) {
    const fish = this.fishById(fishId);
    if (!fish) return false;
    const rec = this.fishRecord(fish);
    const id = rec.gear?.[slot];
    if (!id) return false;
    const gear = { ...rec.gear };
    delete gear[slot];
    rec.gear = gear;
    this.addGearToInventory(id);
    fish.react("surprised", 0.8);
    this.persist(true);
    playSfx("tap");
    return true;
  }

  enterDecorateMode(placeTypeId = null) {
    if (this.playMode) this.exitPlayMode();
    if (this.gearDropMode) this.exitGearDropMode();
    this.clearHover();
    this.decorateMode = true;
    this.placeTypeId = placeTypeId;
    this.selectedDecorUid = null;
    this.draggingDecor = false;
    this.decorDirty = false;
    this.setHint(
      placeTypeId ? "Chạm lên cát để đặt" : "Chạm vào đồ trên cát",
      Infinity
    );
  }

  exitDecorateMode() {
    if (this.draggingDecor && this.decorDirty) this.persist(true);
    this.decorateMode = false;
    this.placeTypeId = null;
    this.selectedDecorUid = null;
    this.draggingDecor = false;
    this.decorDirty = false;
    this.setHint("");
  }

  setPlaceType(typeId) {
    if (!typeId || this.inventoryCount(typeId) <= 0) {
      this.placeTypeId = null;
      return false;
    }
    this.placeTypeId = typeId;
    this.selectedDecorUid = null;
    this.setHint("Chạm lên cát để đặt", Infinity);
    return true;
  }

  /** Nhặt đồ đang chọn về kho */
  pickUpSelectedDecor() {
    if (!this.selectedDecorUid) return false;
    return this.pickUpDecor(this.selectedDecorUid);
  }

  pickUpDecor(uid) {
    if (!Array.isArray(this.state.placedDecor)) return false;
    const idx = this.state.placedDecor.findIndex((d) => d.uid === uid);
    if (idx < 0) return false;
    const item = this.state.placedDecor[idx];
    this.state.placedDecor = this.state.placedDecor.filter((d) => d.uid !== uid);
    const inv = { ...(this.state.inventory || {}) };
    inv[item.typeId] = (inv[item.typeId] || 0) + 1;
    this.state.inventory = inv;
    if (this.selectedDecorUid === uid) this.selectedDecorUid = null;
    this.draggingDecor = false;
    this.persist(true);
    this.setHint("Đã nhặt về kho", 1.6);
    return true;
  }

  placeDecorAt(x, y) {
    const typeId = this.placeTypeId;
    if (!typeId || this.inventoryCount(typeId) <= 0) return false;
    if (!Array.isArray(this.state.placedDecor)) this.state.placedDecor = [];
    if (this.state.placedDecor.length >= MAX_PLACED_DECOR) {
      this.setHint(`Tối đa ${MAX_PLACED_DECOR} đồ trên bể`, 2.2);
      return false;
    }
    const p = clampDecorPoint(x, y, this.bounds.w, this.bounds.h);
    const inv = { ...(this.state.inventory || {}) };
    inv[typeId] = (inv[typeId] || 0) - 1;
    if (inv[typeId] <= 0) {
      delete inv[typeId];
      this.placeTypeId = null;
    }
    this.state.inventory = inv;
    const item = {
      uid: newDecorUid(),
      typeId,
      xNorm: p.xNorm,
      yNorm: p.yNorm,
    };
    this.state.placedDecor = [...this.state.placedDecor, item];
    this.selectedDecorUid = item.uid;
    this.persist(true);
    return true;
  }

  decorPointerDown(x, y) {
    if (!this.decorateMode) return false;
    const hit = hitTestDecor(
      this.state.placedDecor,
      x,
      y,
      this.bounds.w,
      this.bounds.h
    );
    if (hit) {
      this.selectedDecorUid = hit.uid;
      this.draggingDecor = true;
      this.decorDirty = false;
      this.placeTypeId = null;
      return true;
    }
    if (this.placeTypeId) {
      this.placeDecorAt(x, y);
      return true;
    }
    this.selectedDecorUid = null;
    return true;
  }

  decorPointerMove(x, y) {
    if (!this.decorateMode || !this.draggingDecor || !this.selectedDecorUid) {
      return;
    }
    const list = this.state.placedDecor;
    if (!Array.isArray(list)) return;
    const item = list.find((d) => d.uid === this.selectedDecorUid);
    if (!item) return;
    const p = clampDecorPoint(x, y, this.bounds.w, this.bounds.h);
    item.xNorm = p.xNorm;
    item.yNorm = p.yNorm;
    this.decorDirty = true;
  }

  decorPointerUp() {
    if (!this.decorateMode) return;
    if (this.draggingDecor && this.decorDirty) {
      this.persist(true);
    }
    this.draggingDecor = false;
    this.decorDirty = false;
  }

  enterPlayMode() {
    if (this.decorateMode) this.exitDecorateMode();
    if (this.gearDropMode) this.exitGearDropMode();
    this.playMode = true;
    this.fetchPhase = "aim";
    this.fetcher = null;
    this.ball.spawnAt(this.bounds.cx, this.bounds.h * 0.72);
    for (const fish of this.allFish()) {
      fish.clearTarget("wander");
      fish.carrying = false;
    }
    this.setHint("Kéo bóng rồi thả để ném", 3);
  }

  exitPlayMode() {
    this.playMode = false;
    this.fetchPhase = "idle";
    this.fetcher = null;
    this.ball.reset();
    for (const fish of this.allFish()) {
      fish.carrying = false;
      fish.clearTarget("wander");
    }
    this.setHint("");
  }

  pointerDown(x, y) {
    if (!this.playMode || this.fetchPhase !== "aim") return false;
    const hitR = 56;
    const dist = Math.hypot(x - this.ball.homeX, y - this.ball.homeY);
    if (dist > hitR) return false;
    this.ball.spawnAt(this.ball.homeX, this.ball.homeY);
    this.ball.held = true;
    this.ball.setAim(x, y);
    return true;
  }

  pointerMove(x, y) {
    if (!this.playMode || !this.ball.held) return;
    this.ball.setAim(x, y);
  }

  pointerUp() {
    if (!this.playMode || !this.ball.held) return;
    this.ball.release();
    this.fetchPhase = "fly";
    for (const fish of this.allFish()) fish.react("surprised", 0.45);
    this.setHint("Cá đang đuổi theo!", 1.5);
    playSfx("throw");
  }

  /** Chuột / ngón trên bể — cá chạy theo và tính là đang chơi */
  setHover(x, y, active = true) {
    this.hoverActive = active;
    if (!active) {
      this.hoverSaid = false;
      for (const fish of this.allFish()) {
        if (fish.dependent) continue;
        if (fish.mode === "follow") fish.clearTarget("wander");
      }
      return;
    }
    this.hoverX = x;
    this.hoverY = y;
    this.pointAt(x, y);
    this.noteCoach("pet");
  }

  pointAt(x, y) {
    this.pointerOn = true;
    this.pointerX = x;
    this.pointerY = y;
  }

  clearPointer() {
    this.pointerOn = false;
  }

  /** Ba câu lần đầu: vuốt cá → làm bài → mua đồ rẻ. */
  noteCoach(which) {
    const step = Number.isInteger(this.state.coachStep) ? this.state.coachStep : 3;
    const next = which === "pet" ? 1 : which === "work" ? 2 : which === "decor" ? 3 : step;
    if (step !== next - 1) return;
    this.state.coachStep = next;
    this.persist(true);
    this.refreshNextStep();
  }

  clearHover() {
    this.setHover(0, 0, false);
  }

  update(dt) {
    // needs only while open
    this.state.hunger = Math.max(0, this.state.hunger - HUNGER_DRAIN * dt);
    this.updateHoverPlay(dt);
    this.updateEmotion(dt);
    this.updateWater(dt);
    this.tickSneeze(dt);

    // slight growth loss when very hungry
    if (this.state.hunger < 20) {
      this.state.growth = Math.max(0.35, this.state.growth - 0.01 * dt);
    }

    this.tank.update(dt);
    const school = this.schoolCenter();
    this.tank.follow(school.x, school.y, this.bounds.w, this.bounds.h, dt);

    this.updateFood(dt);
    this.updateEating(dt);
    this.updateGear(dt);
    this.updateMoodSpeech(dt);
    this.updateAsk(dt);

    for (const s of this.eatSparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 40 * dt;
    }
    this.eatSparks = this.eatSparks.filter((s) => s.life > 0);

    this.ball.update(dt, this.bounds);
    this.updateFetch(dt);
    this.breedAcc += dt;
    if (this.breedAcc >= 1) {
      const step = this.breedAcc;
      this.breedAcc = 0;
      this.tryBreed(step);
    }
    this.growBabies(dt);
    this.guideBabies();
    this.refreshWorld();
    for (const fish of this.allFish()) fish.update(dt, this.bounds, this.world);
    this.updateLeaving(dt);
    this.separateFish();
    this.speech.update(dt);

    if (!this.hintSticky && this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) {
        const el = document.getElementById("hint");
        if (el) el.classList.remove("show");
      }
    }

    this.saveAcc += dt;
    if (this.saveAcc > 4) {
      this.saveAcc = 0;
      this.persist(false);
    }

    this.refreshNextStep();
    this.onStateChange?.(this.state);
  }

  /** Một câu trên bể: gợi ý lần đầu, rồi việc bé nên làm tiếp. */
  nextLine() {
    const step = Number.isInteger(this.state.coachStep) ? this.state.coachStep : 3;
    if (step <= 0) return "Vuốt cá trên bể để chơi cùng bạn";
    if (step === 1) return "Làm một bài để có thêm xu";
    if (step === 2) return "Mua món rẻ nhất trong Trang trí";

    const coins = Math.max(0, Math.floor(this.state.coins ?? 0));
    const hunger = Number(this.state.hunger) || 0;
    const clean = Number(this.state.cleanliness ?? 100);
    const hasFilter = !!this.state.hasFilter;
    const pad = Number(this.state.padLife) || 0;
    const stock = Math.max(0, Math.floor(this.state.filterPads || 0));
    const count = 1 + (Array.isArray(this.state.companions) ? this.state.companions.length : 0);

    if (hunger < 40 && coins >= FEED_COST) return `Bụng đói — cho ăn ${FEED_COST} xu`;
    if (hunger < 40) return "Bụng đói — làm một bài để có xu";
    if (!hasFilter && clean < 70) return "Nước đang đục — mua máy lọc";
    if (hasFilter && pad <= 0) return "Miếng lọc hết rồi — hãy thay";
    if (hasFilter && pad < 25 && stock < 1) return "Miếng lọc sắp hết — mua thêm";
    if (count >= MAX_FISH) return "Bể đầy — thả một bạn về biển";

    const breedLine = this.breedGuideLine();
    if (breedLine) return breedLine;

    const owned = this.state.inventory || {};
    const nextDecor = [...DECORATIONS]
      .filter((item) => !(owned[item.id] > 0))
      .sort((a, b) => a.price - b.price)[0];
    if (nextDecor && coins < nextDecor.price) {
      return `Còn ${nextDecor.price - coins} xu là mua được ${nextDecor.name.toLowerCase()}`;
    }
    if (nextDecor) return `Mua ${nextDecor.name.toLowerCase()} trong Trang trí — ${nextDecor.price} xu`;
    if (coins < FEED_COST) return "Làm một bài để có xu cho cá ăn";
    return "";
  }

  /**
   * Gợi ý tiếp theo khi đã có cặp bố mẹ cùng loài.
   * Ưu tiên thấp hơn đói / nước bẩn khẩn cấp.
   */
  breedGuideLine() {
    if (this.needsMate() && this.allFish().length < MAX_FISH) {
      return "Cần một trống và một mái cùng loài để có bé";
    }
    if (!this.hasBreedPair()) return "";
    if (this.allFish().length >= MAX_FISH) return "";
    if (!this.homeReady()) {
      const placed = Array.isArray(this.state.placedDecor) ? this.state.placedDecor.length : 0;
      const need = Math.max(0, BREED_HOME_MIN - placed);
      return need > 0
        ? `Đặt thêm ${need} món lên cát để bố mẹ có nhà`
        : "Đặt đồ lên cát để bố mẹ có nhà";
    }
    if ((this.state.hunger ?? 0) <= BREED_HUNGER_MIN) {
      return "Cho cá ăn no để bố mẹ có thể có bé";
    }
    if ((this.state.cleanliness ?? 100) <= BREED_CLEAN_MIN) {
      return "Lọc nước trong hơn để bố mẹ có thể có bé";
    }

    const now = Date.now();
    const breedAt = this.state.breedAt || {};
    let bestLeft = null;
    for (const [speciesId, parents] of this.adultGroups()) {
      if (!this.breedPairOf(parents)) continue;
      const last = Number(breedAt[speciesId]) || 0;
      if (last && now - last < BREED_COOLDOWN_SEC * 1000) continue;
      const delay = last ? BREED_RETURN_DELAY_SEC : BREED_DELAY_SEC;
      const waited = this.pairWait[speciesId] || 0;
      const left = Math.max(0, delay - waited);
      if (bestLeft == null || left < bestLeft) bestLeft = left;
    }
    if (bestLeft == null) return "";
    if (bestLeft <= 0) return "Bố mẹ sắp có bé rồi…";
    const mins = Math.max(1, Math.ceil(bestLeft / 60));
    return `Bố mẹ đang ở bên nhau… ${formatWaitMins(mins)} nữa`;
  }

  refreshNextStep() {
    const el = document.getElementById("next-step");
    if (!el) return;
    const text = this.nextLine();
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle("show", !!text);
  }

  /**
   * Nước đục khi máy không chạy. Máy đang lọc thì nước sạch lại và bông hao.
   * Chỉ tick khi game đang mở (cùng vòng update với độ no).
   */
  updateWater(dt) {
    const hasFilter = !!this.state.hasFilter;
    let pad = Number(this.state.padLife);
    if (!Number.isFinite(pad)) pad = 0;
    let clean = Number(this.state.cleanliness);
    if (!Number.isFinite(clean)) clean = 100;
    const running = hasFilter && pad > 0;

    if (running) {
      clean = Math.min(100, clean + WATER_CLEAN_PER_SEC * dt);
      pad = Math.max(0, pad - PAD_WEAR_PER_SEC * dt);
      if (pad <= 0) {
        pad = 0;
        this.padJustSpent = true;
      }
    } else {
      clean = Math.max(0, clean - WATER_DIRT_PER_SEC * dt);
    }

    if (hasFilter && pad <= 0) this.padJustSpent = true;

    this.state.cleanliness = clean;
    this.state.padLife = pad;

    if (this.padJustSpent && !this.padSpentSaid) {
      this.padSpentSaid = true;
      this.sayFrom(this.fish, DIALOGUE.padSpent, {
        style: "exclaim",
        category: "padSpent",
        categoryCooldown: 20,
        force: true,
      });
    }
    if (this.padJustSpent && !this.padSpentHinted && !this.hintSticky && !this.uiPaused) {
      this.padSpentHinted = true;
      this.setHint("Miếng lọc bẩn rồi — hãy thay miếng lọc", 3.2);
    }

    if (
      !this.murkyHintSaid &&
      !hasFilter &&
      clean < WATER_MURKY_HINT_AT &&
      !this.hintSticky &&
      !this.uiPaused
    ) {
      this.murkyHintSaid = true;
      this.setHint("Nước đang đục — hãy mua máy lọc", 3.2);
    }

    if (clean < WATER_DIRTY_AT) {
      if (!this.dirtyWaterSaid) {
        this.dirtyWaterSaid = true;
        this.sayFrom(this.fish, DIALOGUE.dirtyWater, {
          category: "dirtyWater",
          categoryCooldown: 20,
        });
      }
      if (this.state.mood > DIRTY_WATER_MOOD_TARGET) {
        this.state.mood = Math.max(
          DIRTY_WATER_MOOD_TARGET,
          this.state.mood - DIRTY_WATER_MOOD_PULL * dt
        );
      }
    } else if (clean > WATER_DIRTY_AT + 15) {
      this.dirtyWaterSaid = false;
    }

    if (pad > 8) {
      this.padSpentSaid = false;
      this.padSpentHinted = false;
      this.padJustSpent = false;
    }
  }

  /**
   * Nước bẩn: thỉnh thoảng một con hắt xì.
   * Nước càng bẩn thì khoảng cách giữa hai lần càng ngắn.
   */
  tickSneeze(dt) {
    const clean = Number(this.state.cleanliness);
    if (!Number.isFinite(clean) || clean >= WATER_DIRTY_AT) return;
    this.sneezeIn -= dt;
    if (this.sneezeIn > 0) return;
    this.sneezeIn = (clean < 15 ? 6 : 10) + Math.random() * (clean < 15 ? 7 : 12);

    const fishes = this.allFish().filter((fish) => fish.sneezeT <= 0 && fish.chompT <= 0);
    if (!fishes.length) return;
    const fish = fishes[Math.floor(Math.random() * fishes.length)];
    if (!fish.sneeze()) return;
    this.sayFrom(fish, DIALOGUE.sneeze, {
      style: "exclaim",
      category: "sneeze",
      categoryCooldown: 2.5,
      duration: 1.15,
      force: true,
    });
    playSfx("sneeze");
  }

  /**
   * Hover trên bể: cá đuổi theo con trỏ, tăng mood, reset neglect.
   */
  updateHoverPlay(dt) {
    const canFollow =
      this.hoverActive &&
      !this.playMode &&
      !this.decorateMode &&
      !this.gearDropMode &&
      !this.feeding &&
      !this.uiPaused;

    if (!canFollow) {
      for (const fish of this.allFish()) {
        if (fish.dependent) continue;
        if (fish.mode === "follow") fish.clearTarget("wander");
      }
      return;
    }

    const fishes = this.allFish().filter((fish) => !fish.dependent);
    fishes.forEach((fish, i) => {
      // Cá đang hỏi bài đứng im, không chạy theo con trỏ
      if (fish.askHold) return;
      let x = this.hoverX;
      let y = this.hoverY;
      if (i > 0) {
        const ang = ((i - 1) / Math.max(1, fishes.length - 1)) * Math.PI * 2;
        x += Math.cos(ang) * 48;
        y += Math.sin(ang) * 34;
      }
      // Cá nhát đứng xa con trỏ hơn một chút, cá bạo dạn lại gần
      const standoff = fish.brain?.p.hoverStandoff || 0;
      if (standoff) {
        const a = i * 2.4 + 0.8;
        x += Math.cos(a) * standoff;
        y += Math.sin(a) * standoff * 0.7;
      }
      fish.setTarget(x, y, "follow");
      fish.wiggleBoost = Math.max(fish.wiggleBoost, 1.2);
    });
    this.neglectSec = 0;
    this.state.lastPlayAt = Date.now();

    const before = this.state.mood;
    this.state.mood = Math.min(
      HOVER_PLAY.moodCap,
      this.state.mood + HOVER_PLAY.moodPerSec * dt
    );

    const emotion = getEmotion(this.state.mood);
    if (emotion !== this.prevEmotion) {
      if (emotion === "happy" && this.prevEmotion !== "happy") {
        this.sadSaid = false;
        this.sayFrom(this.fish, DIALOGUE.fetchDone, {
          category: "hoverPlay",
          categoryCooldown: 10,
        });
      }
      this.prevEmotion = emotion;
    } else if (!this.hoverSaid && this.state.mood - before > 0) {
      this.hoverSaid = true;
      this.sayFrom(this.fish, DIALOGUE.idle, {
        category: "hoverPlay",
        categoryCooldown: 8,
        duration: 1.4,
      });
    }
  }

  /**
   * Cảm xúc: vui → bình thường → buồn khi lâu không chơi.
   * Chỉ tính khi app đang mở; đang chơi bóng / hover / modal UI thì không tụt.
   * Timer phiên (neglectSec) — không trừ theo lastPlayAt khi reload tab.
   */
  updateEmotion(dt) {
    if (this.playMode || this.decorateMode || this.uiPaused || this.hoverActive) {
      return;
    }

    this.neglectSec += dt;

    if (this.neglectSec < PLAY_NEGLECT.toNormalSec) {
      // Mới chơi xong: mood giảm rất chậm
      this.state.mood = Math.max(0, this.state.mood - MOOD_DRAIN * 0.35 * dt);
    } else if (this.neglectSec < PLAY_NEGLECT.toSadSec) {
      // Kéo về bình thường
      this.state.mood = pullToward(
        this.state.mood,
        PLAY_NEGLECT.targetNormal,
        PLAY_NEGLECT.pullNormal * dt
      );
    } else {
      // Lâu không chơi → buồn
      this.state.mood = pullToward(
        this.state.mood,
        PLAY_NEGLECT.targetSad,
        PLAY_NEGLECT.pullSad * dt
      );
    }

    const emotion = getEmotion(this.state.mood);
    if (emotion !== this.prevEmotion) {
      if (this.prevEmotion === "happy" && emotion === "normal") {
        this.sayFrom(this.fish, DIALOGUE.becomeNormal, {
          category: "emotion",
          categoryCooldown: 12,
        });
      } else if (emotion === "sad" && this.prevEmotion !== "sad") {
        this.sayFrom(this.fish, DIALOGUE.becomeSad, {
          category: "emotion",
          categoryCooldown: 14,
          force: true,
        });
        this.sadSaid = true;
      } else if (emotion === "happy") {
        this.sadSaid = false;
      }
      this.prevEmotion = emotion;
    }
  }

  updateMoodSpeech(dt) {
    if (this.state.hunger < 25) {
      if (!this.hungerSaid) {
        this.hungerSaid = true;
        this.sayFrom(this.fish, DIALOGUE.hungry, {
          category: "hungry",
          categoryCooldown: 18,
        });
      }
    } else if (this.state.hunger > 40) {
      this.hungerSaid = false;
    }

    // Rare idle chatter when calm and not busy
    const emotion = getEmotion(this.state.mood);
    if (
      !this.feeding &&
      !this.playMode &&
      !this.hoverActive &&
      this.state.hunger > 35 &&
      (this.state.cleanliness ?? 100) >= WATER_DIRTY_AT &&
      emotion !== "sad"
    ) {
      this.idleTimer -= dt;
      if (this.idleTimer <= 0) {
        this.idleTimer = 14 + Math.random() * 16;
        this.sayFrom(this.fish, DIALOGUE.idle, {
          category: "idle",
          categoryCooldown: 12,
          duration: 1.5,
        });
      }
    } else {
      this.idleTimer = Math.max(this.idleTimer, 6);
    }
  }

  updateFood(dt) {
    const floor = this.bounds.h - 36;
    for (const p of this.foodParticles) {
      if (p.eaten) continue;
      p.life -= dt;
      p.vy += 55 * dt;
      p.vx *= Math.pow(0.96, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > floor) {
        p.y = floor;
        p.vy *= -0.25;
        p.vx *= 0.7;
        if (Math.abs(p.vy) < 12) p.vy = 0;
      }
      if (p.x < 12) {
        p.x = 12;
        p.vx *= -0.5;
      }
      if (p.x > this.bounds.w - 12) {
        p.x = this.bounds.w - 12;
        p.vx *= -0.5;
      }
    }
    this.foodParticles = this.foodParticles.filter((p) => !p.eaten && p.life > 0);
  }

  updateEating(dt) {
    if (!this.feeding) return;
    this.chompCooldown = Math.max(0, this.chompCooldown - dt);

    const alive = this.foodParticles.filter((p) => !p.eaten);
    if (alive.length === 0) {
      this.feeding = false;
      for (const fish of this.allFish()) {
        fish.clearTarget("celebrate");
        fish.wiggleBoost = 3.5;
        fish.react("excited", 3);
      }
      this.sayFrom(this.fish, DIALOGUE.fedDone, {
        style: "exclaim",
        category: "fedDone",
        force: true,
      });
      playSfx("happy");
      this.hungerSaid = false;
      this.persist(true);
      return;
    }

    const fishes = this.allFish().filter((fish) => !fish.dependent);
    const pairs = [];
    for (const fish of fishes) {
      const mouth = fish.mouthPos();
      for (const p of alive) {
        pairs.push({
          fish,
          p,
          d: Math.hypot(p.x - mouth.x, p.y - mouth.y),
        });
      }
    }
    pairs.sort((a, b) => a.d - b.d);
    const assignment = new Map();
    const taken = new Set();
    for (const pair of pairs) {
      if (assignment.has(pair.fish) || taken.has(pair.p)) continue;
      assignment.set(pair.fish, pair);
      taken.add(pair.p);
    }

    for (const fish of fishes) {
      const pair = assignment.get(fish);
      if (!pair) {
        if (fish.mode === "seek") fish.clearTarget("wander");
        continue;
      }
      fish.setTarget(pair.p.x, pair.p.y, "seek");
    }

    if (this.chompCooldown > 0) return;
    let bite = null;
    for (const pair of assignment.values()) {
      if (pair.d < 36 && (!bite || pair.d < bite.d)) bite = pair;
    }
    if (!bite) return;

    bite.p.eaten = true;
    bite.fish.triggerChomp();
    this.chompCooldown = 0.16;
    playSfx("chomp");
    this.spawnEatSparks(bite.p.x, bite.p.y);
    this.sayFrom(bite.fish, DIALOGUE.chomp, {
      style: "exclaim",
      category: "chomp",
      categoryCooldown: 0.55,
      duration: 1.1,
    });

    this.state.mood = Math.min(100, this.state.mood + 1.2);
    this.state.growth = Math.min(1.2, this.state.growth + 0.005);
    this.onStateChange?.(this.state);
  }

  spawnEatSparks(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const sp = 40 + Math.random() * 70;
      this.eatSparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.35 + Math.random() * 0.25,
        r: 1.5 + Math.random() * 2,
        color: i % 2 === 0 ? "#f0d9a0" : "#fff6d6",
      });
    }
  }

  updateFetch(dt) {
    if (!this.playMode) return;

    if (this.fetchPhase === "fly" && this.ball.settled) {
      this.fetchPhase = "seek";
      this.fetcher = this.nearestFish(this.ball.x, this.ball.y);
    }

    const hero = this.fetcher || this.fish;

    if (this.fetchPhase === "seek") {
      hero.setTarget(this.ball.x, this.ball.y, "seek");
      const dist = Math.hypot(hero.x - this.ball.x, hero.y - this.ball.y);
      if (dist < 36) {
        hero.carrying = true;
        this.ball.returning = true;
        this.ball.active = false;
        this.fetchPhase = "return";
        const homeX = this.bounds.cx;
        const homeY = this.bounds.h * 0.72;
        hero.setTarget(homeX, homeY, "return");
        hero.react("excited", 2);
        this.sayFrom(hero, DIALOGUE.pickBall, {
          style: "exclaim",
          category: "pickBall",
          force: true,
        });
        playSfx("bubble");
      }
    }

    if (this.fetchPhase === "return") {
      const homeX = this.bounds.cx;
      const homeY = this.bounds.h * 0.72;
      hero.setTarget(homeX, homeY, "return");
      const dist = Math.hypot(hero.x - homeX, hero.y - homeY);
      if (dist < 28) {
        this.completeFetch();
      }
    }
  }

  completeFetch() {
    const hero = this.fetcher || this.fish;
    hero.carrying = false;
    hero.clearTarget("celebrate");
    hero.wiggleBoost = 4;
    hero.react("excited", 3.5);
    this.fetcher = null;
    this.state.lastPlayAt = Date.now();
    this.neglectSec = 0;
    this.state.mood = Math.max(this.state.mood, PLAY_MOOD_BOOST);
    this.state.hunger = Math.max(0, this.state.hunger - 3);
    this.prevEmotion = getEmotion(this.state.mood);
    this.sayFrom(hero, DIALOGUE.fetchDone, {
      style: "exclaim",
      category: "fetchDone",
      force: true,
    });
    playSfx("happy");
    this.sadSaid = false;
    this.persist(true);

    // ready for another throw — UI hint only
    this.fetchPhase = "aim";
    this.ball.spawnAt(this.bounds.cx, this.bounds.h * 0.72);
    setTimeout(() => {
      if (this.playMode && this.fetchPhase === "aim") {
        this.setHint("Ném tiếp đi!", 2);
      }
    }, 600);
  }

  persist(notify) {
    saveState(this.state);
    if (notify) this.onStateChange?.(this.state);
  }

  draw(t) {
    const { ctx } = this;
    const { w, h } = this.bounds;
    ctx.clearRect(0, 0, w, h);
    const water = {
      cleanliness: this.state.cleanliness ?? 100,
      hasFilter: !!this.state.hasFilter,
      padLife: this.state.padLife ?? 0,
    };
    this.tank.draw(ctx, w, h, water);
    this.tank.drawFilter(ctx, w, h, water);

    drawPlacedDecorations(ctx, this.state.placedDecor, w, h, t, {
      selectedUid: this.decorateMode ? this.selectedDecorUid : null,
    });

    for (const p of this.foodParticles) {
      if (p.eaten) continue;
      const g = ctx.createRadialGradient(p.x - 1, p.y - 1, 1, p.x, p.y, p.r);
      g.addColorStop(0, "#e8c990");
      g.addColorStop(1, "#b8894a");
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    for (const s of this.eatSparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2.2);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    drawLooseGear(ctx, this.state.looseGear, w, h, t, (item) => this.gearResting(item));

    this.ball.draw(ctx);
    const school = [...this.allFish(), ...this.leaving].sort((a, b) => a.y - b.y);
    for (const fish of school) fish.draw(ctx, t);
    this.drawFishLabels(ctx);
    this.tank.drawMurk(ctx, w, h, water.cleanliness);
    for (const fish of school) fish.drawSneeze(ctx);
    for (const fish of school) fish.drawEmotes(ctx);
    const speaker = this.speaker || this.fish;
    this.speech.draw(ctx, speaker.x, speaker.y, speaker.facing, this.bounds);
    this.ask.draw(ctx, this.bounds, t);
  }

  allFish() {
    return [this.fish, ...this.companions];
  }

  schoolCenter() {
    const fishes = this.allFish();
    let x = 0;
    let y = 0;
    for (const fish of fishes) {
      x += fish.x;
      y += fish.y;
    }
    const n = fishes.length || 1;
    return { x: x / n, y: y / n };
  }

  nearestFish(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const fish of this.allFish()) {
      if (fish.dependent) continue;
      const d = Math.hypot(fish.x - x, fish.y - y);
      if (d < bestD) {
        bestD = d;
        best = fish;
      }
    }
    return best || this.fish;
  }

  /** Cập nhật dữ liệu cho bộ não: danh sách cá và vị trí đồ trang trí. */
  refreshWorld() {
    const { w, h } = this.bounds;
    const world = this.world;
    world.fishes = this.allFish();
    const placed = Array.isArray(this.state.placedDecor) ? this.state.placedDecor : [];
    world.decor = placed.map((d) => ({ x: d.xNorm * w, y: d.yNorm * h }));
  }

  /** Cá tự nói theo tính cách — chỉ khi bubble đang rảnh, không chen câu khác. */
  brainSay(fish, lines) {
    if (this.playMode || this.feeding || this.hoverActive || this.uiPaused) return;
    const sp = this.speech;
    if (sp.current || sp.queue.length || sp.categoryCooldown.has("brain")) return;
    this.sayFrom(fish, lines, { category: "brain", categoryCooldown: 14, duration: 1.6 });
  }

  /** Lên lịch / dọn việc cá đứng im hỏi bài. */
  updateAsk(dt) {
    const ask = this.ask;
    const busy =
      this.playMode ||
      this.decorateMode ||
      this.gearDropMode ||
      this.feeding ||
      this.uiPaused ||
      this.state.looseGear.length > 0;

    if (ask.active) {
      const fish = ask.active.fish;
      if (busy || fish.departing || !this.allFish().includes(fish)) {
        ask.cancel();
        return;
      }
      ask.update(dt);
      return;
    }

    if (busy) return;
    // Chỉ hỏi khi bể yên ắng: không có câu thoại nào đang hiện
    if (this.speech.current || this.speech.queue.length) return;

    ask.timer -= dt;
    if (ask.timer > 0) return;

    const candidates = this.allFish().filter((f) => !f.dependent && !f.departing);
    let pool = getAvailableJobs(this.state.completedJobs || []);
    if (!pool.length) pool = allJobs();
    if (!candidates.length || !pool.length) {
      ask.timer = 20;
      return;
    }
    const fish = candidates[Math.floor(Math.random() * candidates.length)];
    const job = pool[Math.floor(Math.random() * pool.length)];
    ask.start(fish, job);
    playSfx("bubble");
  }

  /** Bấm vào cá đang hỏi: trả về câu hỏi (và cho cá bơi lại), không thì null. */
  tryAnswerAsk(x, y) {
    const ask = this.ask;
    if (!ask.active || !ask.hit(x, y)) return null;
    const job = ask.active.job;
    ask.cancel();
    return job;
  }

  sayFrom(fish, lines, opts) {
    // Đang hỏi bài thì không chen câu thoại khác (trừ câu khẩn cấp)
    if (this.ask?.active && !opts?.force) return;
    this.speaker = fish || this.fish;
    this.speech.sayRandom(lines, opts);
  }

  spawnCompanion(record, at) {
    const fish = new Fish(companionView(this.state, record));
    fish.rosterId = record.id;
    fish.record = record;
    fish.brain = new Brain(fish, record);
    const size = record.size == null ? 1 : record.size;
    fish.scaleMul = size;
    fish.dependent = size < BABY_FREE_SIZE;
    fish.phase = Math.random() * Math.PI * 2;
    fish.bob = Math.random() * Math.PI * 2;
    fish.placed = false;
    const { w, h, cx, cy } = this.bounds;
    if (at && w > 0 && h > 0) {
      fish.x = at.x;
      fish.y = at.y;
      fish.placed = true;
    } else if (w > 0 && h > 0) {
      fish.x = cx + (Math.random() - 0.5) * Math.min(w * 0.5, 200);
      fish.y = cy + (Math.random() - 0.5) * Math.min(h * 0.36, 140);
      fish.placed = true;
    }
    this.companions.push(fish);
    return fish;
  }

  isAdult(fish) {
    const size = fish.record?.size;
    return size == null || size >= 1;
  }

  homeReady() {
    const placed = Array.isArray(this.state.placedDecor) ? this.state.placedDecor.length : 0;
    return placed >= BREED_HOME_MIN;
  }

  updateLeaving(dt) {
    if (!this.leaving.length) return;
    if (this.bounds.w < 40) {
      this.leaving = [];
      return;
    }
    const stay = [];
    for (const fish of this.leaving) {
      fish.departing = true;
      fish.leaveT = (fish.leaveT || 0) + dt;
      const y = Math.max(48, Math.min(this.bounds.h - 48, fish.y || this.bounds.cy));
      fish.setTarget(this.bounds.w + 140, y);
      fish.update(dt, this.bounds);
      const gone = fish.x > this.bounds.w + 24 || fish.leaveT > 4.5;
      if (!gone) stay.push(fish);
    }
    this.leaving = stay;
  }

  tryBreed(step) {
    const groups = this.adultGroups();

    for (const id of Object.keys(this.pairWait)) {
      if (!groups.has(id) || !this.breedPairOf(groups.get(id))) {
        this.pairWait[id] = 0;
        this.nestSaid[id] = false;
      }
    }

    const hasPair = [...groups.values()].some((parents) => this.breedPairOf(parents));
    if (!hasPair) {
      if (this.needsMate() && !this.breedMateSaid && this.allFish().length < MAX_FISH) {
        this.breedMateSaid = true;
        this.setHint("Cần một trống và một mái cùng loài để có bé", 3.4);
        const lone = [...groups.values()].find((parents) => parents.length >= 2)?.[0];
        this.sayFrom(lone || this.fish, DIALOGUE.needMate, {
          category: "needMate",
          categoryCooldown: 30,
        });
      }
      return;
    }
    this.breedMateSaid = false;
    if (this.allFish().length >= MAX_FISH) return;

    this.maybeShowBreedTip();
    if (this.breedTipQuiet > 0) {
      this.breedTipQuiet = Math.max(0, this.breedTipQuiet - step);
    }
    /** Đang hiện / chờ tip lần đầu → đừng chồng hint thiếu nhà / chờ đẻ. */
    const quiet = this.breedTipQuiet > 0 || this.pendingBreedTip;

    if (!this.homeReady()) {
      if (!quiet && !this.breedHomeSaid) {
        this.breedHomeSaid = true;
        this.setHint("Đặt thêm đồ lên cát để bố mẹ có nhà nhé", 3.2);
        const parent = [...groups.values()]
          .map((parents) => this.breedPairOf(parents))
          .find(Boolean)?.male;
        this.sayFrom(parent || this.fish, DIALOGUE.needHome, {
          category: "needHome",
          categoryCooldown: 20,
        });
      }
      return;
    }
    this.breedHomeSaid = false;

    if (!this.breedCareOk()) {
      if (!quiet && !this.breedCareSaid) {
        this.breedCareSaid = true;
        this.setHint("Bố mẹ cần no và nước trong hơn đã", 3.2);
      }
      return;
    }
    this.breedCareSaid = false;

    const now = Date.now();
    const breedAt = this.state.breedAt || {};
    for (const [speciesId, parents] of groups) {
      const pair = this.breedPairOf(parents);
      if (!pair) continue;
      if (this.allFish().length >= MAX_FISH) return;
      const last = Number(breedAt[speciesId]) || 0;
      if (last && now - last < BREED_COOLDOWN_SEC * 1000) continue;
      const delay = last ? BREED_RETURN_DELAY_SEC : BREED_DELAY_SEC;
      this.pairWait[speciesId] = (this.pairWait[speciesId] || 0) + step;
      if (this.pairWait[speciesId] < delay) {
        if (!quiet && !this.nestSaid[speciesId]) {
          this.nestSaid[speciesId] = true;
          const mins = Math.max(1, Math.ceil((delay - this.pairWait[speciesId]) / 60));
          this.setHint(`Bố mẹ đang ở bên nhau… ${formatWaitMins(mins)} nữa`, 3.2);
          this.sayFrom(pair.male, DIALOGUE.nesting, {
            category: "nesting",
            categoryCooldown: 30,
          });
        }
        continue;
      }
      this.spawnBrood(speciesId, [pair.male, pair.female]);
    }
  }

  /**
   * Checklist cho modal Mua cá: từng điều kiện đẻ và trạng thái.
   * @returns {{ ok: boolean, wait?: boolean, text: string }[]}
   */
  breedChecklist() {
    const groups = this.adultGroups();
    let pairOk = false;
    let pairName = "";
    for (const [speciesId, parents] of groups) {
      if (this.breedPairOf(parents)) {
        pairOk = true;
        pairName = getSpecies(speciesId)?.name || "cùng loài";
        break;
      }
    }
    const placed = Array.isArray(this.state.placedDecor) ? this.state.placedDecor.length : 0;
    const homeOk = placed >= BREED_HOME_MIN;
    const hungerOk = (this.state.hunger ?? 0) > BREED_HUNGER_MIN;
    const cleanOk = (this.state.cleanliness ?? 100) > BREED_CLEAN_MIN;
    const full = this.allFish().length >= MAX_FISH;
    const items = [
      {
        ok: pairOk,
        text: pairOk
          ? `Có một trống và một mái ${pairName} trưởng thành`
          : "Cần một trống và một mái trưởng thành cùng loài",
      },
      {
        ok: homeOk,
        text: homeOk
          ? `Đã có nhà trên cát (${placed} món)`
          : `Đặt ${BREED_HOME_MIN} món trang trí lên cát (${placed}/${BREED_HOME_MIN})`,
      },
      {
        ok: hungerOk,
        text: hungerOk ? "Cá đang no" : "Cho cá ăn no hơn",
      },
      {
        ok: cleanOk,
        text: cleanOk ? "Nước đủ trong" : "Lọc nước trong hơn",
      },
    ];

    if (full) {
      items.push({ ok: false, text: "Bể đầy — thả một bạn về biển để có chỗ" });
      return items;
    }

    if (pairOk && homeOk && hungerOk && cleanOk) {
      const now = Date.now();
      const breedAt = this.state.breedAt || {};
      let waiting = false;
      let cooling = false;
      let mins = 0;
      for (const [speciesId, parents] of groups) {
        if (!this.breedPairOf(parents)) continue;
        const last = Number(breedAt[speciesId]) || 0;
        if (last && now - last < BREED_COOLDOWN_SEC * 1000) {
          cooling = true;
          const leftMs = BREED_COOLDOWN_SEC * 1000 - (now - last);
          mins = Math.max(1, Math.ceil(leftMs / 60000));
          break;
        }
        const delay = last ? BREED_RETURN_DELAY_SEC : BREED_DELAY_SEC;
        const left = Math.max(0, delay - (this.pairWait[speciesId] || 0));
        waiting = true;
        mins = left <= 0 ? 0 : Math.max(1, Math.ceil(left / 60));
        break;
      }
      if (cooling) {
        items.push({
          ok: false,
          wait: true,
          text: `Bố mẹ đang nghỉ — ${formatWaitMins(mins)} nữa mới đẻ tiếp`,
        });
      } else if (waiting && mins > 0) {
        items.push({
          ok: false,
          wait: true,
          text: `Đang chờ… ${formatWaitMins(mins)} (giữ game mở)`,
        });
      } else if (waiting) {
        items.push({ ok: true, wait: true, text: "Sắp có cá con rồi…" });
      }
    }

    return items;
  }

  spawnBrood(speciesId, parents) {
    const room = MAX_FISH - this.allFish().length;
    const count = Math.min(BROOD_SIZE, room);
    if (count <= 0) return;

    // parents = [trống, mái]
    const a = parents[0];
    const b = parents[1] || parents[0];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const colors = parents.map((fish) => fish.record?.color || fish.state.color);
    const used = new Set([
      this.state.name,
      ...(this.state.companions || []).map((row) => row.name),
    ]);
    const born = [];
    for (let i = 0; i < count; i++) {
      let n = 1;
      let name = `Nhí ${n}`;
      while (used.has(name)) {
        n += 1;
        name = `Nhí ${n}`;
      }
      used.add(name);
      const record = {
        id: newCompanionId(),
        name,
        species: speciesId,
        color: colors[Math.floor(Math.random() * colors.length)] || colors[0],
        size: BABY_START_SIZE,
        sex: randomSex(),
        // Thừa hưởng nét của bố mẹ, thêm biến dị nhẹ
        look: mixLook(a.look, b.look),
      };
      // Cá con có thể thừa hưởng tính cách của bố mẹ
      const heir = parents[Math.floor(Math.random() * parents.length)]?.brain?.p.id;
      if (heir && Math.random() < 0.6) record.personality = heir;
      born.push(record);
      const fish = this.spawnCompanion(record, {
        x: cx + (Math.random() - 0.5) * 36,
        y: cy + (Math.random() - 0.5) * 24,
      });
      fish.wiggleBoost = 3;
    }

    this.state.companions = [...(this.state.companions || []), ...born];
    this.state.breedAt = { ...(this.state.breedAt || {}), [speciesId]: Date.now() };
    this.pairWait[speciesId] = 0;
    this.nestSaid[speciesId] = false;
    this.state.mood = Math.min(100, (this.state.mood ?? 0) + 6);
    this.persist(true);
    this.sayFrom(a, DIALOGUE.babies, {
      style: "exclaim",
      category: "babies",
      force: true,
    });
    this.setHint("Có cá con rồi!", 2.4);
    playSfx("splash");
  }

  growBabies(dt) {
    let freed = null;
    for (const fish of this.companions) {
      const record = fish.record;
      if (!record || record.size == null || record.size >= 1) continue;
      const wasDependent = fish.dependent;
      let next = record.size + BABY_GROW_PER_SEC * dt;
      if (next >= 1) next = 1;
      record.size = next;
      fish.scaleMul = next;
      fish.dependent = next < BABY_FREE_SIZE;
      if (wasDependent && !fish.dependent) freed = fish;
    }
    if (!freed) return;
    this.sayFrom(freed, DIALOGUE.babyFree, {
      style: "exclaim",
      category: "babyFree",
      force: true,
    });
    this.setHint("Cá con tự bơi rồi!", 2.2);
    this.persist(true);
  }

  guideBabies() {
    const babies = this.companions.filter((fish) => fish.dependent);
    if (!babies.length) return;
    const t = performance.now() / 1000;
    const groups = new Map();
    for (const baby of babies) {
      const id = baby.state.species;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(baby);
    }
    for (const [speciesId, group] of groups) {
      const parents = this.allFish().filter(
        (fish) => this.isAdult(fish) && fish.state.species === speciesId
      );
      if (!parents.length) continue;
      const a = parents[0];
      const b = parents[1] || parents[0];
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      group.forEach((baby, i) => {
        const ang = t * 1.3 + (i / group.length) * Math.PI * 2;
        const radius = 26 + (i % 2) * 12;
        baby.setTarget(
          cx + Math.cos(ang) * radius,
          cy + Math.sin(ang) * radius * 0.7,
          "follow"
        );
      });
    }
  }

  placeUnpositionedFish() {
    if (this.bounds.w <= 0 || this.bounds.h <= 0) return;
    const fishes = this.allFish().filter((fish) => !fish.placed);
    if (!fishes.length) return;
    const ring = Math.min(90, this.bounds.w * 0.18);
    fishes.forEach((fish, i) => {
      const alone = fishes.length === 1 && fish === this.fish;
      const ang = -Math.PI / 2 + (i / fishes.length) * Math.PI * 2;
      const radius = alone ? 0 : ring;
      fish.x = this.bounds.cx + Math.cos(ang) * radius;
      fish.y = this.bounds.cy + Math.sin(ang) * radius * 0.72;
      fish.placed = true;
    });
  }

  separateFish() {
    const fishes = this.allFish();
    if (fishes.length < 2 || this.bounds.w < 40) return;
    const minDist = Math.min(92, Math.max(58, this.bounds.w / 7));
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < fishes.length; i++) {
        for (let j = i + 1; j < fishes.length; j++) {
          const a = fishes[i];
          const b = fishes[j];
          if (a.dependent || b.dependent) continue;
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          if (dist >= minDist) continue;
          if (dist < 0.5) {
            dx = i - j || 1;
            dy = 0.4;
            dist = Math.hypot(dx, dy);
          }
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }
    const { w, h } = this.bounds;
    const floor = h - 72;
    for (const fish of fishes) {
      fish.x = Math.max(36, Math.min(w - 36, fish.x));
      fish.y = Math.max(36, Math.min(floor, fish.y));
    }
  }

  drawFishLabels(ctx) {
    const fishes = this.allFish().filter((fish) => fish.state?.name);
    if (fishes.length === 0) return;
    const showAll = fishes.length <= 4;
    let focus = null;
    if (!showAll && this.pointerOn) {
      let best = Infinity;
      for (const fish of fishes) {
        const dist = Math.hypot(fish.x - this.pointerX, fish.y - this.pointerY);
        if (dist < best) {
          best = dist;
          focus = fish;
        }
      }
      if (best > 80) focus = null;
    }
    if (!showAll && !focus) return;

    const { w, h } = this.bounds;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const fish of fishes) {
      if (!showAll && fish !== focus) continue;
      const icon = fish.brain?.p.icon;
      const name = icon ? `${fish.state.name} ${icon}` : fish.state.name;
      const mul = fish.scaleMul ?? 1;
      const y = Math.min(h - 18, fish.y + 16 + 26 * mul);
      const x = Math.max(28, Math.min(w - 28, fish.x));
      ctx.font = mul < BABY_FREE_SIZE
        ? "700 11px Nunito, sans-serif"
        : "700 13px Nunito, sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(8, 40, 60, 0.45)";
      ctx.fillStyle = "white";
      ctx.strokeText(name, x, y);
      ctx.fillText(name, x, y);
    }
    ctx.restore();
  }

  canvasPointFromEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    const src = e.touches?.[0] || e.changedTouches?.[0] || e;
    return {
      x: src.clientX - rect.left,
      y: src.clientY - rect.top,
    };
  }
}

function pullToward(value, target, step) {
  if (value > target) return Math.max(target, value - step);
  if (value < target) return Math.min(target, value + step);
  return value;
}

function newCompanionId() {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Cá mua thêm đọc đói / vui / lớn từ bể, ngoại hình từ hồ sơ riêng. */
function companionView(tank, record) {
  return {
    get name() {
      return record.name;
    },
    get species() {
      return record.species;
    },
    get color() {
      return record.color;
    },
    get look() {
      return record.look;
    },
    get sex() {
      return record.sex;
    },
    get gear() {
      return record.gear;
    },
    get hunger() {
      return tank.hunger;
    },
    get mood() {
      return tank.mood;
    },
    get growth() {
      return tank.growth;
    },
  };
}