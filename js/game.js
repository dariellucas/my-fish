import {
  HUNGER_DRAIN,
  MOOD_DRAIN,
  DIALOGUE,
  FEED_COST,
  PLAY_NEGLECT,
  PLAY_MOOD_BOOST,
  HOVER_PLAY,
  MAX_PLACED_DECOR,
  getEmotion,
  getDecoration,
} from "./config.js";
import { Fish } from "./fish.js";
import { Tank } from "./tank.js";
import { Ball } from "./ball.js";
import { SpeechBubbles } from "./speech.js";
import {
  drawPlacedDecorations,
  hitTestDecor,
  clampDecorPoint,
  newDecorUid,
} from "./decorations.js";
import { saveState } from "./storage.js";

export class Game {
  constructor(canvas, state, onStateChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = state;
    this.onStateChange = onStateChange;
    this.fish = new Fish(state);
    this.tank = new Tank();
    this.ball = new Ball();
    this.speech = new SpeechBubbles();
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
    this.idleTimer = 8 + Math.random() * 10;
    this.prevEmotion = getEmotion(state.mood);
    if (!this.state.lastPlayAt) {
      this.state.lastPlayAt = Date.now();
    }
    /** Giây không chơi bóng trong phiên hiện tại (chỉ tăng khi app mở) */
    this.neglectSec = 0;
    /** Tạm dừng neglect khi modal Đi làm / Vẻ ngoài đang mở */
    this.uiPaused = false;
    /** Chuột đang trên canvas → cá đuổi theo */
    this.hoverActive = false;
    this.hoverX = 0;
    this.hoverY = 0;
    this.hoverSaid = false;
    /** Chế độ sắp xếp trang trí */
    this.decorateMode = false;
    /** typeId đang chọn để đặt từ kho */
    this.placeTypeId = null;
    /** uid đồ đang chọn / kéo */
    this.selectedDecorUid = null;
    this.draggingDecor = false;
    this.decorDirty = false;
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
    if (!this.fish.x && !this.fish.y) {
      this.fish.x = this.bounds.cx;
      this.fish.y = this.bounds.cy;
    }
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
      this.speech.sayRandom(DIALOGUE.noMoney, {
        style: "exclaim",
        category: "noMoney",
        categoryCooldown: 2.5,
        force: true,
      });
      this.setHint(`Cần ${FEED_COST} xu để cho ăn`, 2.2);
      this.onStateChange?.(this.state);
      return false;
    }

    this.state.coins -= FEED_COST;
    // Mỗi lượt cho ăn → no 100%
    this.state.hunger = 100;
    this.hungerSaid = false;
    this.feeding = true;
    this.persist(true);

    this.chompCooldown = 0;
    this.fish.wiggleBoost = 2;

    // Rắc thức ăn phía trên — cá sẽ bơi tới đớp từng viên
    const n = 7;
    const dropX = this.fish.x + (Math.random() - 0.5) * 60;
    for (let i = 0; i < n; i++) {
      this.foodParticles.push({
        x: dropX + (Math.random() - 0.5) * 100,
        y: 24 + Math.random() * 36,
        vx: (Math.random() - 0.5) * 36,
        vy: 28 + Math.random() * 40,
        life: 12,
        r: 4.5 + Math.random() * 2.5,
        eaten: false,
      });
    }

    this.speech.sayRandom(DIALOGUE.chomp, {
      style: "exclaim",
      category: "chomp",
      categoryCooldown: 0.8,
      force: true,
    });
    return true;
  }

  /** Add coins after finishing a job */
  earnCoins(amount) {
    this.state.coins = Math.max(0, (this.state.coins ?? 0) + amount);
    this.persist(true);
  }

  /**
   * Trừ xu khi mua đồ. Trả về false nếu không đủ.
   * @param {number} amount
   */
  spendCoins(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if ((this.state.coins ?? 0) < n) {
      this.speech.sayRandom(DIALOGUE.noMoney, {
        style: "exclaim",
        category: "noMoney",
        categoryCooldown: 2.5,
        force: true,
      });
      this.setHint(`Cần ${n} xu`, 2.2);
      this.onStateChange?.(this.state);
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
    return true;
  }

  inventoryCount(typeId) {
    return Math.max(0, Math.floor(this.state.inventory?.[typeId] || 0));
  }

  enterDecorateMode(placeTypeId = null) {
    if (this.playMode) this.exitPlayMode();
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
    this.playMode = true;
    this.fetchPhase = "aim";
    this.ball.spawnAt(this.bounds.cx, this.bounds.h * 0.72);
    this.fish.clearTarget("wander");
    this.fish.carrying = false;
    this.setHint("Kéo bóng rồi thả để ném", 3);
  }

  exitPlayMode() {
    this.playMode = false;
    this.fetchPhase = "idle";
    this.ball.reset();
    this.fish.carrying = false;
    this.fish.clearTarget("wander");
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
    this.setHint("Cá đang đuổi theo!", 1.5);
  }

  /** Chuột / ngón trên bể — cá chạy theo và tính là đang chơi */
  setHover(x, y, active = true) {
    this.hoverActive = active;
    if (!active) {
      this.hoverSaid = false;
      if (this.fish.mode === "follow") this.fish.clearTarget("wander");
      return;
    }
    this.hoverX = x;
    this.hoverY = y;
  }

  clearHover() {
    this.setHover(0, 0, false);
  }

  update(dt) {
    // needs only while open
    this.state.hunger = Math.max(0, this.state.hunger - HUNGER_DRAIN * dt);
    this.updateHoverPlay(dt);
    this.updateEmotion(dt);

    // slight growth loss when very hungry
    if (this.state.hunger < 20) {
      this.state.growth = Math.max(0.35, this.state.growth - 0.01 * dt);
    }

    this.tank.update(dt);
    this.tank.follow(this.fish.x, this.fish.y, this.bounds.w, this.bounds.h, dt);

    this.updateFood(dt);
    this.updateEating(dt);
    this.updateMoodSpeech(dt);

    for (const s of this.eatSparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 40 * dt;
    }
    this.eatSparks = this.eatSparks.filter((s) => s.life > 0);

    this.ball.update(dt, this.bounds);
    this.updateFetch(dt);
    this.fish.update(dt, this.bounds);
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

    this.onStateChange?.(this.state);
  }

  /**
   * Hover trên bể: cá đuổi theo con trỏ, tăng mood, reset neglect.
   */
  updateHoverPlay(dt) {
    const canFollow =
      this.hoverActive &&
      !this.playMode &&
      !this.decorateMode &&
      !this.feeding &&
      !this.uiPaused;

    if (!canFollow) {
      if (this.fish.mode === "follow") this.fish.clearTarget("wander");
      return;
    }

    this.fish.setTarget(this.hoverX, this.hoverY, "follow");
    this.fish.wiggleBoost = Math.max(this.fish.wiggleBoost, 1.2);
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
        this.speech.sayRandom(DIALOGUE.fetchDone, {
          category: "hoverPlay",
          categoryCooldown: 10,
        });
      }
      this.prevEmotion = emotion;
    } else if (!this.hoverSaid && this.state.mood - before > 0) {
      this.hoverSaid = true;
      this.speech.sayRandom(DIALOGUE.idle, {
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
        this.speech.sayRandom(DIALOGUE.becomeNormal, {
          category: "emotion",
          categoryCooldown: 12,
        });
      } else if (emotion === "sad" && this.prevEmotion !== "sad") {
        this.speech.sayRandom(DIALOGUE.becomeSad, {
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
        this.speech.sayRandom(DIALOGUE.hungry, {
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
      emotion !== "sad"
    ) {
      this.idleTimer -= dt;
      if (this.idleTimer <= 0) {
        this.idleTimer = 14 + Math.random() * 16;
        this.speech.sayRandom(DIALOGUE.idle, {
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
      this.fish.clearTarget("celebrate");
      this.fish.wiggleBoost = 3.5;
      this.speech.sayRandom(DIALOGUE.fedDone, {
        style: "exclaim",
        category: "fedDone",
        force: true,
      });
      this.hungerSaid = false;
      this.persist(true);
      return;
    }

    // Bơi tới viên gần miệng nhất
    const mouth = this.fish.mouthPos();
    let nearest = alive[0];
    let best = Infinity;
    for (const p of alive) {
      const d = Math.hypot(p.x - mouth.x, p.y - mouth.y);
      if (d < best) {
        best = d;
        nearest = p;
      }
    }
    this.fish.setTarget(nearest.x, nearest.y, "seek");

    // Đớp khi đủ gần
    if (best < 34 && this.chompCooldown <= 0) {
      nearest.eaten = true;
      this.fish.triggerChomp();
      this.chompCooldown = 0.22;
      this.spawnEatSparks(nearest.x, nearest.y);
      this.speech.sayRandom(DIALOGUE.chomp, {
        style: "exclaim",
        category: "chomp",
        categoryCooldown: 0.55,
        duration: 1.1,
      });

      this.state.mood = Math.min(100, this.state.mood + 1.2);
      this.state.growth = Math.min(1.2, this.state.growth + 0.005);
      this.onStateChange?.(this.state);
    }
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
      this.fish.setTarget(this.ball.x, this.ball.y, "seek");
    }

    if (this.fetchPhase === "seek") {
      this.fish.setTarget(this.ball.x, this.ball.y, "seek");
      const dist = Math.hypot(this.fish.x - this.ball.x, this.fish.y - this.ball.y);
      if (dist < 36) {
        this.fish.carrying = true;
        this.ball.returning = true;
        this.ball.active = false;
        this.fetchPhase = "return";
        const homeX = this.bounds.cx;
        const homeY = this.bounds.h * 0.72;
        this.fish.setTarget(homeX, homeY, "return");
        this.speech.sayRandom(DIALOGUE.pickBall, {
          style: "exclaim",
          category: "pickBall",
          force: true,
        });
      }
    }

    if (this.fetchPhase === "return") {
      const homeX = this.bounds.cx;
      const homeY = this.bounds.h * 0.72;
      this.fish.setTarget(homeX, homeY, "return");
      const dist = Math.hypot(this.fish.x - homeX, this.fish.y - homeY);
      if (dist < 28) {
        this.completeFetch();
      }
    }
  }

  completeFetch() {
    this.fish.carrying = false;
    this.fish.clearTarget("celebrate");
    this.fish.wiggleBoost = 4;
    this.state.lastPlayAt = Date.now();
    this.neglectSec = 0;
    this.state.mood = Math.max(this.state.mood, PLAY_MOOD_BOOST);
    this.state.hunger = Math.max(0, this.state.hunger - 3);
    this.prevEmotion = getEmotion(this.state.mood);
    this.speech.sayRandom(DIALOGUE.fetchDone, {
      style: "exclaim",
      category: "fetchDone",
      force: true,
    });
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
    this.tank.draw(ctx, w, h);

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

    this.ball.draw(ctx);
    this.fish.draw(ctx, t);
    this.speech.draw(ctx, this.fish.x, this.fish.y, this.fish.facing, this.bounds);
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