import {
  SPECIES,
  COLORS,
  DEFAULT_STATE,
  DECORATIONS,
  getDecoration,
  MAX_FISH,
  getSpecies,
  fishPrice,
  FILTER_COST,
  FILTER_PAD_COST,
  WATER_DIRTY_AT,
  WATER_MURKY_HINT_AT,
  BREED_HOME_MIN,
  BREED_HUNGER_MIN,
  BREED_CLEAN_MIN,
  pickResetChallenge,
  SEX,
  SEX_LABELS,
  SEX_SYMBOLS,
  GEAR_ITEMS,
  GEAR_SLOTS,
  GEAR_SHOP_ORDER,
  getGearItem,
  getGearSlot,
} from "./config.js";
import { paintGearThumb, preloadGearSprites } from "./gear.js";
import { loadState, saveState, clearState } from "./storage.js";
import { makeLook } from "./look.js";
import { Game } from "./game.js";
import {
  getAvailableJobs,
  allJobs,
  checkJobAnswer,
  normalizeAnswer,
  TYPE_LABELS,
  setJobPool,
  shuffleJobs,
} from "./jobs.js";
import { ensureJobsLoaded, getJobPool } from "./jobs-remote.js";
import { paintDecorationThumb, preloadDecorationSprites } from "./decorations.js";
import { paintFilterPreview } from "./tank.js";
import { bindSoundButtons, playSfx } from "./audio.js";
import {
  buildSpeciesPicks,
  buildColorPicks,
  buildSexPicks,
  refreshMeters,
  syncFeedLabel,
  showScreen,
  startPreviewLoop,
  paintWaterBar,
} from "./ui.js";

const draft = {
  name: "",
  species: SPECIES[0].id,
  color: COLORS[0],
  sex: SEX.female,
  look: makeLook(),
};

const shopDraft = {
  species: SPECIES[1]?.id || SPECIES[0].id,
  color: COLORS[2] || COLORS[0],
  sex: SEX.male,
  look: makeLook(),
};
let releaseArmedId = null;

let game = null;
let stopPreview = null;
let stopSkinPreview = null;
let stopFishShopPreview = null;
let activeJob = null;
let selectedChoice = null;
let playWired = false;
let setupWired = false;
let resetChallenge = null;
let resetWired = false;

function metersFromGame(state) {
  refreshMeters(state, { feeding: !!game?.feeding });
  syncIdentity(state);
  const filterModal = document.getElementById("filter-modal");
  if (filterModal && !filterModal.classList.contains("hidden")) renderFilterShop(state);
  const fishShop = document.getElementById("fish-shop-modal");
  if (fishShop && !fishShop.classList.contains("hidden")) renderBreedGuide(state);
}

function setUiPaused(paused) {
  if (!game) return;
  game.uiPaused = !!paused;
  if (!paused) game.flushBreedTip?.();
}

function initSetup() {
  showScreen("setup");
  const nameInput = document.getElementById("name-input");
  nameInput.value = draft.name;
  nameInput.placeholder = "Ví dụ: Bống";

  const redrawPicks = () => {
    buildSpeciesPicks(document.getElementById("species-picks"), draft.species, (id) => {
      draft.species = id;
      redrawPicks();
    });
    buildSexPicks(document.getElementById("sex-picks"), draft.sex, (sex) => {
      draft.sex = sex;
      redrawPicks();
    });
    buildColorPicks(document.getElementById("color-picks"), draft.color, (c) => {
      draft.color = c;
      redrawPicks();
    });
  };
  redrawPicks();

  if (stopPreview) stopPreview();
  stopPreview = startPreviewLoop(() => draft);

  if (!setupWired) {
    setupWired = true;
    nameInput.addEventListener("input", () => {
      draft.name = nameInput.value.trim();
    });

    document.getElementById("btn-reroll-look").addEventListener("click", () => {
      draft.look = makeLook();
      playSfx("bubble");
    });

    document.getElementById("btn-create").addEventListener("click", () => {
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.focus();
        nameInput.placeholder = "Nhập tên cá nhé!";
        return;
      }
      const state = {
        ...DEFAULT_STATE,
        name,
        species: draft.species,
        color: draft.color,
        sex: draft.sex,
        look: draft.look,
        inventory: {},
        placedDecor: [],
        gear: {},
        gearInventory: {},
        looseGear: [],
        companions: [],
        breedAt: {},
        pairWait: {},
        createdAt: Date.now(),
        lastPlayAt: Date.now(),
        coachStep: 0,
      };
      saveState(state);
      if (stopPreview) {
        stopPreview();
        stopPreview = null;
      }
      startPlay(state);
    });
  }
}

function fishCount(state) {
  return 1 + (Array.isArray(state?.companions) ? state.companions.length : 0);
}

function syncIdentity(state) {
  const el = document.getElementById("fish-name-label");
  if (!el || !state) return;
  const count = fishCount(state);
  const key = `${state.name || ""}|${count}`;
  if (el.dataset.countKey === key) return;
  el.dataset.countKey = key;
  const name = document.createElement("span");
  name.className = "fish-name-text";
  name.textContent = state.name || "";
  el.replaceChildren(name);
  if (count > 1) {
    const extra = document.createElement("span");
    extra.className = "fish-count";
    extra.textContent = `${count} cá`;
    el.append(extra);
  }
}

function startPlay(state) {
  showScreen("play");
  syncIdentity(state);
  syncFeedLabel();
  refreshMeters(state, { feeding: false });

  const canvas = document.getElementById("game-canvas");
  if (game) game.stop();
  game = new Game(canvas, state, (s) => metersFromGame(s));
  game.onGearChange = () => {
    if (game?.gearDropMode) refreshGearToolbar(game.state);
  };
  game.fish.x = 0;
  game.fish.y = 0;
  game.start();
  requestAnimationFrame(() => {
    game.fish.x = game.bounds.cx * 0.55;
    game.fish.y = game.bounds.cy;
  });

  wirePlayControls(state);
}

function setMoreOpen(open) {
  const nav = document.querySelector(".actions");
  const btn = document.getElementById("btn-more");
  const label = document.getElementById("more-label");
  nav?.classList.toggle("more-open", !!open);
  if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  if (label) label.textContent = open ? "Đóng" : "Thêm";
}

function resetPlayBallButton() {
  const btnPlay = document.getElementById("btn-play-ball");
  if (!btnPlay) return;
  btnPlay.classList.remove("active");
  btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">🎾</span> Chơi bóng`;
}

function wirePlayControls(state) {
  const btnFeed = document.getElementById("btn-feed");
  const btnPlay = document.getElementById("btn-play-ball");
  const btnWork = document.getElementById("btn-work");
  const btnDecor = document.getElementById("btn-decorate");
  const btnCustom = document.getElementById("btn-customize");
  const btnBuy = document.getElementById("btn-buy-fish");
  const btnClose = document.getElementById("btn-close-customize");
  const btnNewFish = document.getElementById("btn-new-fish");

  btnFeed.onclick = () => {
    if (!game || btnFeed.disabled) return;
    setMoreOpen(false);
    exitArrangeMode();
    game.feed();
    metersFromGame(game.state);
  };
  const btnMore = document.getElementById("btn-more");
  if (btnMore) btnMore.onclick = () => setMoreOpen(!document.querySelector(".actions")?.classList.contains("more-open"));
  btnPlay.onclick = () => {
    if (!game) return;
    setMoreOpen(false);
    if (game.playMode) {
      game.exitPlayMode();
      resetPlayBallButton();
    } else {
      closeWorkModal();
      closeDecorModal();
      closeGearModal();
      closeFishShop();
      closeFilterShop();
      exitArrangeMode();
      game.enterPlayMode();
      btnPlay.classList.add("active");
      btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">✕</span> Dừng chơi`;
    }
  };

  btnWork.onclick = () => {
    setMoreOpen(false);
    if (game?.playMode) {
      game.exitPlayMode();
      resetPlayBallButton();
    }
    exitArrangeMode();
    closeDecorModal();
    closeGearModal();
    closeFishShop();
    closeFilterShop();
    openWorkBoard(state);
  };

  btnDecor.onclick = () => {
    setMoreOpen(false);
    if (game?.playMode) {
      game.exitPlayMode();
      resetPlayBallButton();
    }
    exitArrangeMode();
    closeCustomize();
    closeWorkModal();
    closeGearModal();
    closeFishShop();
    closeFilterShop();
    openDecorModal(state);
  };

  document.getElementById("btn-gear").onclick = () => {
    if (!game) return;
    setMoreOpen(false);
    if (game.playMode) {
      game.exitPlayMode();
      resetPlayBallButton();
    }
    exitArrangeMode();
    closeCustomize();
    closeWorkModal();
    closeDecorModal();
    closeFishShop();
    closeFilterShop();
    openGearModal(game.state);
  };

  btnCustom.onclick = () => {
    setMoreOpen(false);
    exitArrangeMode();
    closeDecorModal();
    closeGearModal();
    closeFishShop();
    closeFilterShop();
    openCustomize(state);
  };
  btnBuy.onclick = () => {
    if (!game) return;
    setMoreOpen(false);
    openFishShop(game.state);
  };
  const btnFilter = document.getElementById("btn-filter");
  btnFilter.onclick = () => {
    if (!game) return;
    setMoreOpen(false);
    openFilterShop(game.state);
  };
  btnClose.onclick = () => closeCustomize();
  btnNewFish.onclick = () => openResetChallenge();
  wireResetModal();

  if (!playWired) {
    playWired = true;
    const canvas = document.getElementById("game-canvas");
    const onDown = (e) => {
      if (!game) return;
      const p = game.canvasPointFromEvent(e);
      game.pointAt(p.x, p.y);
      if (game.decorateMode) {
        e.preventDefault();
        game.decorPointerDown(p.x, p.y);
        refreshDecorToolbar(game.state);
        metersFromGame(game.state);
        return;
      }
      if (game.gearDropMode) {
        if (e.cancelable) e.preventDefault();
        // pointerdown và touchstart cùng bắn cho một lần chạm
        const now = performance.now();
        if (now - lastGearDropAt < 350) return;
        lastGearDropAt = now;
        game.dropGearAt(p.x, p.y);
        refreshGearToolbar(game.state);
        return;
      }
      if (game.playMode) {
        e.preventDefault();
        game.pointerDown(p.x, p.y);
        return;
      }
      // Cá đang đứng im hỏi bài: bấm vào cá / bong bóng để trả lời
      const askedJob = game.tryAnswerAsk(p.x, p.y);
      if (askedJob) {
        if (e.cancelable) e.preventDefault();
        lastAskOpenAt = performance.now();
        openAskedJob(game.state, askedJob);
        return;
      }
      // pointerdown và touchstart cùng bắn: bỏ lần thứ hai sau khi vừa mở câu hỏi
      if (performance.now() - lastAskOpenAt < 600) return;
      // Touch / kéo trên bể: cá chạy theo như hover
      game.setHover(p.x, p.y, true);
    };
    const onCanvasMove = (e) => {
      if (!game) return;
      const p = game.canvasPointFromEvent(e);
      game.pointAt(p.x, p.y);
      if (game.decorateMode) {
        if (game.draggingDecor) {
          e.preventDefault();
          game.decorPointerMove(p.x, p.y);
        }
        return;
      }
      if (game.gearDropMode) return;
      if (game.playMode) {
        if (game.ball.held) {
          e.preventDefault();
          game.pointerMove(p.x, p.y);
        }
        return;
      }
      game.setHover(p.x, p.y, true);
    };
    const onWindowMove = (e) => {
      if (!game) return;
      if (game.decorateMode && game.draggingDecor) {
        e.preventDefault();
        const p = game.canvasPointFromEvent(e);
        game.decorPointerMove(p.x, p.y);
        return;
      }
      if (!game.playMode || !game.ball.held) return;
      e.preventDefault();
      const p = game.canvasPointFromEvent(e);
      game.pointerMove(p.x, p.y);
    };
    const gestureOnCanvas = (e) => {
      const node = e.target instanceof Element ? e.target : e.target?.parentElement;
      return !!node && (node === canvas || canvas.contains(node));
    };
    const onUp = (e) => {
      if (!game) return;
      const onCanvas = gestureOnCanvas(e);
      if (game.decorateMode) {
        // Đang thả trên nút (Xong / Nhặt lại): đừng preventDefault kẻo mobile nuốt click
        if (!onCanvas && !game.draggingDecor) return;
        if (e.cancelable) e.preventDefault();
        game.decorPointerUp();
        refreshDecorToolbar(game.state);
        return;
      }
      if (game.gearDropMode) {
        // Đừng nuốt click của nút trên toolbar (mobile)
        if (onCanvas && e.cancelable) e.preventDefault();
        return;
      }
      if (game.playMode) {
        // touchend.preventDefault() hủy sự kiện click. Trên mobile, chạm "Dừng chơi"
        // nổi lên window và bị nuốt — desktop không có touchend nên vẫn bấm được.
        if (!onCanvas && !game.ball.held) return;
        if (e.cancelable) e.preventDefault();
        game.pointerUp();
        return;
      }
      // Chuột vẫn trên canvas thì giữ hover; touch thả → dừng follow
      if (e.pointerType === "touch" || e.type === "touchend") {
        game.clearHover();
      }
    };
    const onLeave = () => {
      game?.clearPointer();
      if (game?.decorateMode || game?.gearDropMode) return;
      game?.clearHover();
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onCanvasMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerenter", onCanvasMove);
    window.addEventListener("pointermove", onWindowMove);
    window.addEventListener("pointerup", onUp);
    canvas.addEventListener("touchstart", onDown, { passive: false });
    canvas.addEventListener("touchmove", onCanvasMove, { passive: false });
    window.addEventListener("touchmove", onWindowMove, { passive: false });
    window.addEventListener("touchend", onUp, { passive: false });

    document.getElementById("btn-close-work").onclick = () => closeWorkModal();
    document.getElementById("btn-back-board").onclick = () => {
      if (game) showWorkBoard(game.state);
    };
    document.getElementById("btn-submit-job").onclick = () => {
      if (game) submitJobAnswer(game.state);
    };
    document.getElementById("job-type-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && game) submitJobAnswer(game.state);
    });

    document.getElementById("btn-close-decor").onclick = () => closeDecorModal();
    document.getElementById("decor-tab-shop").onclick = () => showDecorShop(game?.state);
    document.getElementById("decor-tab-arrange").onclick = () =>
      showDecorArrange(game?.state);
    document.getElementById("btn-enter-arrange").onclick = () => {
      if (!game) return;
      const typeId = game.placeTypeId;
      closeDecorModal();
      enterArrangeMode(game.state, typeId);
    };
    document.getElementById("btn-done-decorate").onclick = () => exitArrangeMode();
    document.getElementById("btn-pickup-decor").onclick = () => {
      if (!game) return;
      if (game.pickUpSelectedDecor()) {
        refreshDecorToolbar(game.state);
        metersFromGame(game.state);
      } else {
        game.setHint("Chạm vào đồ trên cát", Infinity);
        refreshDecorToolbar(game.state);
      }
    };
    document.getElementById("btn-decor-earn").onclick = () => {
      if (!game) return;
      closeDecorModal();
      openWorkBoard(game.state);
    };
    document.getElementById("btn-close-gear").onclick = () => closeGearModal();
    document.getElementById("gear-tab-shop").onclick = () => showGearTab("shop");
    document.getElementById("gear-tab-inv").onclick = () => showGearTab("inv");
    document.getElementById("gear-tab-worn").onclick = () => showGearTab("worn");
    document.getElementById("btn-gear-earn").onclick = () => {
      if (!game) return;
      closeGearModal();
      openWorkBoard(game.state);
    };
    document.getElementById("btn-done-gear").onclick = () => exitArrangeMode();
    document.getElementById("btn-close-fish-shop").onclick = () => closeFishShop();
    document.getElementById("btn-fish-shop-earn").onclick = () => {
      if (!game) return;
      closeFishShop();
      openWorkBoard(game.state);
    };
    document.getElementById("btn-buy-fish-confirm").onclick = () => confirmBuyFish();
    document.getElementById("btn-shop-reroll-look").onclick = () => {
      shopDraft.look = makeLook();
      playSfx("bubble");
    };
    document.getElementById("btn-close-filter").onclick = () => closeFilterShop();
    document.getElementById("btn-filter-earn").onclick = () => {
      if (!game) return;
      closeFilterShop();
      openWorkBoard(game.state);
    };
    document.getElementById("btn-buy-filter").onclick = () => {
      if (!game) return;
      game.buyFilter();
      metersFromGame(game.state);
    };
    document.getElementById("btn-buy-pad").onclick = () => {
      if (!game) return;
      game.buyFilterPad();
      metersFromGame(game.state);
    };
    document.getElementById("btn-replace-pad").onclick = () => {
      if (!game) return;
      game.replaceFilterPad();
      metersFromGame(game.state);
    };
    document.getElementById("fish-shop-name").addEventListener("keydown", (e) => {
      if (e.key === "Enter") confirmBuyFish();
    });
  }
}

function closeCustomize() {
  document.getElementById("customize-modal").classList.add("hidden");
  setUiPaused(false);
  if (stopSkinPreview) {
    stopSkinPreview();
    stopSkinPreview = null;
  }
}

function openCustomize(state) {
  const modal = document.getElementById("customize-modal");
  modal.classList.remove("hidden");
  setUiPaused(true);

  if (stopSkinPreview) stopSkinPreview();
  stopSkinPreview = startPreviewLoop("skin-preview-canvas", () => ({
    species: state.species,
    color: state.color,
    look: state.look,
    sex: state.sex,
    personality: state.personality,
    growth: state.growth ?? 0.75,
    hunger: Math.max(55, state.hunger ?? 80),
    mood: Math.max(55, state.mood ?? 80),
  }));

  const render = () => {
    buildSpeciesPicks(document.getElementById("modal-species"), state.species, (id) => {
      state.species = id;
      if (game) game.fish.state = state;
      saveState(state);
      render();
    });
    buildColorPicks(document.getElementById("modal-colors"), state.color, (c) => {
      state.color = c;
      if (game) game.fish.state = state;
      saveState(state);
      render();
    });
  };
  render();
}

function wireResetModal() {
  if (resetWired) return;
  resetWired = true;
  document.getElementById("btn-close-reset").onclick = () => closeResetChallenge();
  document.getElementById("btn-submit-reset").onclick = () => submitResetChallenge();
  document.getElementById("reset-answer").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitResetChallenge();
  });
}

function openResetChallenge() {
  closeCustomize();
  closeWorkModal();
  closeDecorModal();
  closeGearModal();
  closeFishShop();
  closeFilterShop();
  exitArrangeMode();
  resetChallenge = pickResetChallenge();
  const modal = document.getElementById("reset-modal");
  modal.classList.remove("hidden");
  setUiPaused(true);
  document.getElementById("reset-prompt").textContent = resetChallenge.prompt;
  const input = document.getElementById("reset-answer");
  input.value = "";
  const feedback = document.getElementById("reset-feedback");
  feedback.textContent = "";
  feedback.className = "job-feedback";
  input.focus();
}

function closeResetChallenge() {
  document.getElementById("reset-modal").classList.add("hidden");
  setUiPaused(false);
  resetChallenge = null;
}

function submitResetChallenge() {
  if (!resetChallenge) return;
  const input = document.getElementById("reset-answer");
  const feedback = document.getElementById("reset-feedback");
  const answer = input.value;
  if (!String(answer || "").trim()) {
    feedback.textContent = "Gõ đáp án rồi gửi nhé!";
    feedback.className = "job-feedback bad";
    playSfx("nope");
    input.focus();
    return;
  }
  const accepted = (resetChallenge.answers || []).map(normalizeAnswer);
  if (!accepted.includes(normalizeAnswer(answer))) {
    feedback.textContent = "Chưa đúng — thử câu khác nào!";
    feedback.className = "job-feedback bad";
    playSfx("nope");
    resetChallenge = pickResetChallenge();
    document.getElementById("reset-prompt").textContent = resetChallenge.prompt;
    input.value = "";
    input.focus();
    return;
  }
  performHardReset();
}

function performHardReset() {
  clearState();
  closeResetChallenge();
  closeCustomize();
  closeWorkModal();
  closeDecorModal();
  closeGearModal();
  closeFishShop();
  closeFilterShop();
  exitArrangeMode();
  if (game) {
    game.stop();
    game = null;
  }

  draft.name = "";
  draft.species = SPECIES[0].id;
  draft.color = COLORS[0];
  draft.sex = SEX.female;
  draft.look = makeLook();

  resetPlayBallButton();
  playSfx("happy");
  initSetup();
}

function openDecorModal(state) {
  document.getElementById("decor-modal").classList.remove("hidden");
  setUiPaused(true);
  game?.noteCoach("decor");
  showDecorShop(state);
}

function closeDecorModal() {
  document.getElementById("decor-modal").classList.add("hidden");
  if (!game?.decorateMode) setUiPaused(false);
}

function setDecorTab(which) {
  const shopTab = document.getElementById("decor-tab-shop");
  const arrangeTab = document.getElementById("decor-tab-arrange");
  const shopView = document.getElementById("decor-shop-view");
  const arrangeView = document.getElementById("decor-arrange-view");
  const shop = which === "shop";
  shopTab.classList.toggle("active", shop);
  arrangeTab.classList.toggle("active", !shop);
  shopTab.setAttribute("aria-selected", shop ? "true" : "false");
  arrangeTab.setAttribute("aria-selected", shop ? "false" : "true");
  shopView.classList.toggle("hidden", !shop);
  arrangeView.classList.toggle("hidden", shop);
}

function showDecorShop(state) {
  if (!state) return;
  setDecorTab("shop");
  renderDecorShop(state);
}

function showDecorArrange(state, highlightId = null) {
  if (!state) return;
  setDecorTab("arrange");
  renderDecorInventory(state, highlightId);
}

function decorCoinsLine(state) {
  const el = document.getElementById("decor-coins-line");
  if (el) el.textContent = `Bạn có ${Math.max(0, Math.floor(state.coins ?? 0))} xu`;
}

function appendDecorThumb(parent, typeId) {
  const canvas = document.createElement("canvas");
  canvas.className = "decor-thumb";
  canvas.width = 64;
  canvas.height = 48;
  canvas.setAttribute("aria-hidden", "true");
  parent.appendChild(canvas);
  paintDecorationThumb(canvas, typeId);
}

function renderDecorShop(state) {
  decorCoinsLine(state);
  const list = document.getElementById("decor-shop-list");
  list.innerHTML = "";
  const coins = state.coins ?? 0;

  for (const def of DECORATIONS) {
    const owned = Math.max(0, Math.floor(state.inventory?.[def.id] || 0));
    const broke = coins < def.price;
    const item = document.createElement("article");
    item.className = "job-item decor-row";
    appendDecorThumb(item, def.id);

    const main = document.createElement("div");
    main.className = "job-item-main";
    const title = document.createElement("h3");
    title.className = "job-item-title";
    title.textContent = def.name;
    const meta = document.createElement("p");
    meta.className = "job-item-meta";
    meta.textContent = `${def.price} xu`;
    main.append(title, meta);
    if (owned > 0) {
      const ownedEl = document.createElement("p");
      ownedEl.className = "decor-item-owned";
      ownedEl.textContent = `Trong kho: ${owned}`;
      main.append(ownedEl);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = broke ? "Thiếu xu" : "Mua";
    btn.disabled = broke;
    btn.title = broke ? `Cần ${def.price} xu` : `Mua ${def.name}`;
    btn.addEventListener("click", () => {
      if (!game || btn.disabled) return;
      if (game.buyDecoration(def.id)) {
        metersFromGame(game.state);
        showDecorArrange(game.state, def.id);
      }
    });

    item.append(main, btn);
    list.appendChild(item);
  }
}

function renderDecorInventory(state, highlightId = null) {
  const list = document.getElementById("decor-inventory-list");
  const blurb = document.getElementById("decor-arrange-blurb");
  list.innerHTML = "";
  const inventory = state.inventory || {};
  const entries = DECORATIONS.filter((d) => (inventory[d.id] || 0) > 0);
  const placed = Array.isArray(state.placedDecor) ? state.placedDecor.length : 0;

  if (blurb) {
    const homeNeed = Math.max(0, BREED_HOME_MIN - placed);
    if (entries.length === 0 && placed > 0) {
      blurb.textContent =
        homeNeed > 0
          ? `Đồ đang trên cát (${placed}/${BREED_HOME_MIN} cho nhà bố mẹ). Mua thêm rồi đặt nhé.`
          : "Đồ đang nằm trên cát. Vào bể để kéo hoặc nhặt.";
    } else if (entries.length === 0) {
      blurb.textContent = `Chưa có đồ. Mua ở Cửa hàng — cần ${BREED_HOME_MIN} món trên cát để bố mẹ có nhà.`;
    } else if (homeNeed > 0) {
      blurb.textContent = `Chọn món rồi đặt lên cát. Còn thiếu ${homeNeed} món để bố mẹ có nhà.`;
    } else {
      blurb.textContent = "Chọn món rồi đặt lên cát. Nhà bố mẹ đã đủ rồi.";
    }
  }

  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "work-sub";
    empty.textContent =
      placed > 0
        ? "Kho đang trống. Đồ của bạn đang ở trên cát."
        : "Kho trống. Mua đồ ở Cửa hàng trước nhé.";
    list.appendChild(empty);
    return;
  }

  for (const def of entries) {
    const count = inventory[def.id] || 0;
    const item = document.createElement("article");
    item.className =
      "job-item decor-row" + (highlightId === def.id ? " decor-just-bought" : "");
    appendDecorThumb(item, def.id);

    const main = document.createElement("div");
    main.className = "job-item-main";
    const title = document.createElement("h3");
    title.className = "job-item-title";
    title.textContent = def.name;
    const meta = document.createElement("p");
    meta.className = "job-item-meta";
    meta.textContent = `Còn ${count} trong kho`;
    main.append(title, meta);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = "Chọn đặt";
    btn.addEventListener("click", () => {
      if (!game) return;
      game.setPlaceType(def.id);
      closeDecorModal();
      enterArrangeMode(game.state, def.id);
    });

    item.append(main, btn);
    list.appendChild(item);
    if (highlightId === def.id) {
      item.scrollIntoView({ block: "nearest" });
    }
  }
}

function syncTankSize() {
  if (!game) return;
  game.resize();
  requestAnimationFrame(() => game?.resize());
}

function enterArrangeMode(state, placeTypeId = null) {
  if (!game) return;
  document.getElementById("gear-toolbar").classList.add("hidden");
  document.getElementById("decor-toolbar").classList.remove("hidden");
  document.querySelector("#play .actions")?.classList.add("hidden");
  game.enterDecorateMode(placeTypeId);
  refreshDecorToolbar(state);
  syncTankSize();
}

/** Thoát mọi chế độ chỉnh trên bể (sắp đặt trang trí, thả trang bị). */
function exitArrangeMode() {
  const bar = document.getElementById("decor-toolbar");
  if (bar) bar.classList.add("hidden");
  document.getElementById("gear-toolbar")?.classList.add("hidden");
  document.querySelector("#play .actions")?.classList.remove("hidden");
  if (game?.decorateMode) game.exitDecorateMode();
  if (game?.gearDropMode) game.exitGearDropMode();
  syncTankSize();
}

/* ==================== TRANG BỊ ==================== */

let gearTab = "shop";
let gearHighlight = null;

function openGearModal(state, tab = "shop") {
  if (!state) return;
  document.getElementById("gear-modal").classList.remove("hidden");
  setUiPaused(true);
  showGearTab(tab);
}

function closeGearModal() {
  document.getElementById("gear-modal")?.classList.add("hidden");
  if (!game?.decorateMode) setUiPaused(false);
}

function showGearTab(which, highlightId = null) {
  if (!game) return;
  gearTab = which;
  gearHighlight = highlightId;
  for (const id of ["shop", "inv", "worn"]) {
    const tab = document.getElementById(`gear-tab-${id}`);
    const on = id === which;
    tab.classList.toggle("active", on);
    tab.setAttribute("aria-selected", on ? "true" : "false");
  }
  renderGearModal(game.state);
}

function renderGearModal(state) {
  const coinsEl = document.getElementById("gear-coins-line");
  const blurb = document.getElementById("gear-blurb");
  const earn = document.getElementById("btn-gear-earn");
  const list = document.getElementById("gear-list");
  coinsEl.textContent = `Bạn có ${Math.max(0, Math.floor(state.coins ?? 0))} xu`;
  const shop = gearTab === "shop";
  coinsEl.classList.toggle("hidden", !shop);
  earn.classList.toggle("hidden", !shop);
  list.innerHTML = "";
  if (gearTab === "shop") {
    blurb.textContent = "Mua đồ rồi thả vào bể — cá sẽ bơi tới nhặt và tự đeo.";
    renderGearShop(state, list);
  } else if (gearTab === "inv") {
    blurb.textContent = "Chọn món để thả vào bể. Mỗi cá đeo được một món mỗi loại.";
    renderGearInventory(state, list);
  } else {
    blurb.textContent = "Chạm vào món để tháo về kho.";
    renderGearWorn(state, list);
  }
}

function appendGearThumb(parent, id) {
  const canvas = document.createElement("canvas");
  canvas.className = "decor-thumb";
  canvas.width = 64;
  canvas.height = 48;
  canvas.setAttribute("aria-hidden", "true");
  parent.appendChild(canvas);
  paintGearThumb(canvas, id);
}

function gearRow(def, metaText, btnText, onClick, opts = {}) {
  const item = document.createElement("article");
  item.className = "job-item decor-row" + (opts.highlight ? " decor-just-bought" : "");
  appendGearThumb(item, def.id);
  const main = document.createElement("div");
  main.className = "job-item-main";
  const title = document.createElement("h3");
  title.className = "job-item-title";
  title.textContent = def.name;
  const meta = document.createElement("p");
  meta.className = "job-item-meta";
  meta.textContent = metaText;
  main.append(title, meta);
  if (opts.extra) {
    const extra = document.createElement("p");
    extra.className = "decor-item-owned";
    extra.textContent = opts.extra;
    main.append(extra);
  }
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn";
  btn.textContent = btnText;
  btn.disabled = !!opts.disabled;
  btn.addEventListener("click", () => {
    if (!game || btn.disabled) return;
    onClick();
  });
  item.append(main, btn);
  return item;
}

function gearGroupTitle(slotId) {
  const h = document.createElement("h3");
  h.className = "gear-group-title";
  h.textContent = getGearSlot(slotId)?.name || slotId;
  return h;
}

function renderGearShop(state, list) {
  const coins = state.coins ?? 0;
  for (const slotId of GEAR_SHOP_ORDER) {
    list.appendChild(gearGroupTitle(slotId));
    for (const def of GEAR_ITEMS.filter((g) => g.slot === slotId)) {
      const owned = Math.max(0, Math.floor(state.gearInventory?.[def.id] || 0));
      const broke = coins < def.price;
      list.appendChild(
        gearRow(
          def,
          `${def.price} xu`,
          broke ? "Thiếu xu" : "Mua",
          () => {
            if (game.buyGear(def.id)) {
              metersFromGame(game.state);
              showGearTab("inv", def.id);
            }
          },
          { disabled: broke, extra: owned > 0 ? `Trong kho: ${owned}` : "" }
        )
      );
    }
  }
}

function renderGearInventory(state, list) {
  const inv = state.gearInventory || {};
  const entries = GEAR_ITEMS.filter((g) => (inv[g.id] || 0) > 0);
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "work-sub";
    empty.textContent = "Kho trống. Mua đồ ở Cửa hàng trước nhé.";
    list.appendChild(empty);
    return;
  }
  let focus = null;
  for (const slotId of GEAR_SHOP_ORDER) {
    const group = entries.filter((g) => g.slot === slotId);
    if (!group.length) continue;
    list.appendChild(gearGroupTitle(slotId));
    for (const def of group) {
      const row = gearRow(
        def,
        `Còn ${inv[def.id]} trong kho`,
        "Thả vào bể",
        () => {
          closeGearModal();
          enterGearDrop(game.state, def.id);
        },
        { highlight: gearHighlight === def.id }
      );
      if (gearHighlight === def.id) focus = row;
      list.appendChild(row);
    }
  }
  focus?.scrollIntoView({ block: "nearest" });
}

function renderGearWorn(state, list) {
  let any = false;
  for (const fish of game.allFish()) {
    const rec = fish.record || state;
    const worn = GEAR_SLOTS.map((s) => getGearItem(rec.gear?.[s.id])).filter(Boolean);
    if (!worn.length) continue;
    any = true;
    const card = document.createElement("article");
    card.className = "job-item gear-worn-row";
    const name = document.createElement("h3");
    name.className = "job-item-title";
    name.textContent = rec.name || "Cá";
    const chips = document.createElement("div");
    chips.className = "gear-worn-chips";
    for (const def of worn) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "decor-chip";
      chip.textContent = `${def.name} ✕`;
      chip.title = `Tháo ${def.name} về kho`;
      chip.addEventListener("click", () => {
        if (!game) return;
        if (game.unequipGear(fish.record ? fish.rosterId : "main", def.slot)) {
          renderGearModal(game.state);
        }
      });
      chips.appendChild(chip);
    }
    card.append(name, chips);
    list.appendChild(card);
  }
  if (!any) {
    const empty = document.createElement("p");
    empty.className = "work-sub";
    empty.textContent = "Chưa cá nào đeo đồ. Thả đồ vào bể để cá nhặt nhé.";
    list.appendChild(empty);
  }
}

function enterGearDrop(state, gearId = null) {
  if (!game) return;
  document.getElementById("decor-toolbar").classList.add("hidden");
  document.getElementById("gear-toolbar").classList.remove("hidden");
  document.querySelector("#play .actions")?.classList.add("hidden");
  game.enterGearDropMode(gearId);
  refreshGearToolbar(state);
  syncTankSize();
}

function refreshGearToolbar(state) {
  const chips = document.getElementById("gear-drop-chips");
  const status = document.getElementById("gear-status");
  if (!chips || !game) return;
  chips.innerHTML = "";
  const inv = state.gearInventory || {};
  const activeId = game.dropGearId;
  for (const def of GEAR_ITEMS) {
    const count = Math.max(0, Math.floor(inv[def.id] || 0));
    if (count <= 0) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "decor-chip" + (activeId === def.id ? " active" : "");
    btn.textContent = `${def.name} ×${count}`;
    btn.addEventListener("click", () => {
      game.setDropGear(def.id);
      refreshGearToolbar(game.state);
    });
    chips.appendChild(btn);
  }
  let text = "Chọn một món bên dưới";
  if (activeId) text = `Chạm lên bể để thả ${getGearItem(activeId)?.name || "đồ"}`;
  else if (!chips.childElementCount) {
    text = "Hết đồ trong kho — cá đang đi nhặt!";
    const hint = document.createElement("span");
    hint.className = "work-sub";
    hint.textContent = "Mua thêm ở Trang bị";
    chips.appendChild(hint);
  }
  if (status) status.textContent = text;
  if (game.gearDropMode) game.setHint(text, Infinity);
}

function refreshDecorToolbar(state) {
  const chips = document.getElementById("decor-place-chips");
  const status = document.getElementById("decor-status");
  if (!chips || !game) return;
  chips.innerHTML = "";
  const inventory = state.inventory || {};
  const activeId = game.placeTypeId;

  for (const def of DECORATIONS) {
    const count = Math.max(0, Math.floor(inventory[def.id] || 0));
    if (count <= 0) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "decor-chip" + (activeId === def.id ? " active" : "");
    btn.textContent = `${def.name} ×${count}`;
    btn.addEventListener("click", () => {
      game.setPlaceType(def.id);
      refreshDecorToolbar(game.state);
    });
    chips.appendChild(btn);
  }

  const selected = (state.placedDecor || []).find((d) => d.uid === game.selectedDecorUid);
  const selectedName = selected ? getDecoration(selected.typeId)?.name : "";
  let statusText = "Chạm vào đồ trên cát";
  if (selectedName) statusText = `Đang chọn: ${selectedName}`;
  else if (activeId) {
    const placing = getDecoration(activeId)?.name;
    statusText = placing ? `Chạm lên cát để đặt ${placing}` : "Chạm lên cát để đặt";
  } else if (!chips.childElementCount) {
    statusText = "Chạm vào đồ trên cát";
  }

  if (status) status.textContent = statusText;
  if (game.decorateMode) game.setHint(statusText, Infinity);

  if (!chips.childElementCount) {
    const hint = document.createElement("span");
    hint.className = "work-sub";
    hint.textContent = selectedName ? "Kéo để dời chỗ" : "Kéo đồ trên cát";
    chips.appendChild(hint);
  }

  const pickup = document.getElementById("btn-pickup-decor");
  if (pickup) pickup.disabled = !game.selectedDecorUid;
}

function openFishShop(state) {
  if (!state) return;
  if (game?.playMode) {
    game.exitPlayMode();
    resetPlayBallButton();
  }
  exitArrangeMode();
  closeCustomize();
  closeDecorModal();
  closeGearModal();
  closeWorkModal();
  closeFilterShop();
  document.getElementById("fish-shop-modal").classList.remove("hidden");
  setUiPaused(true);
  releaseArmedId = null;

  const input = document.getElementById("fish-shop-name");
  input.value = "";
  input.placeholder = "Ví dụ: Nemo";
  if (stopFishShopPreview) stopFishShopPreview();
  stopFishShopPreview = startPreviewLoop("fish-shop-preview", () => ({
    species: shopDraft.species,
    color: shopDraft.color,
    sex: shopDraft.sex,
    look: shopDraft.look,
    growth: Math.min(0.85, state.growth ?? 0.7),
    hunger: 88,
    mood: 82,
  }));
  renderFishShop(state);
  revealFishShopColors();
}

function revealFishShopColors() {
  const colors = document.getElementById("fish-shop-colors");
  const body = document.querySelector(".fish-shop-body");
  if (!colors || !body) return;
  requestAnimationFrame(() => {
    const colorsBox = colors.getBoundingClientRect();
    const bodyBox = body.getBoundingClientRect();
    const extra = colorsBox.bottom - (bodyBox.bottom - 10);
    if (extra > 0) body.scrollTop += extra;
  });
}

function closeFishShop() {
  releaseArmedId = null;
  document.getElementById("fish-shop-modal")?.classList.add("hidden");
  if (stopFishShopPreview) {
    stopFishShopPreview();
    stopFishShopPreview = null;
  }
  if (!game?.decorateMode) setUiPaused(false);
}

function waterWord(cleanliness) {
  const c = Number(cleanliness ?? 100);
  if (c >= WATER_MURKY_HINT_AT) return "Nước sạch";
  if (c >= WATER_DIRTY_AT) return "Nước hơi đục";
  return "Nước bẩn";
}

function openFilterShop(state) {
  if (!state) return;
  if (game?.playMode) {
    game.exitPlayMode();
    resetPlayBallButton();
  }
  exitArrangeMode();
  closeCustomize();
  closeDecorModal();
  closeGearModal();
  closeWorkModal();
  closeFishShop();
  document.getElementById("filter-modal").classList.remove("hidden");
  setUiPaused(true);
  renderFilterShop(state);
}

function closeFilterShop() {
  document.getElementById("filter-modal")?.classList.add("hidden");
  if (!game?.decorateMode) setUiPaused(false);
}

function renderFilterShop(state) {
  if (!state) return;
  const coins = Math.max(0, Math.floor(state.coins ?? 0));
  const clean = Math.max(0, Math.min(100, Number(state.cleanliness ?? 100) || 0));
  const hasFilter = !!state.hasFilter;
  const pad = Math.max(0, Math.min(100, Number(state.padLife) || 0));
  const stock = Math.max(0, Math.floor(state.filterPads || 0));

  const coinsEl = document.getElementById("filter-coins");
  if (coinsEl) coinsEl.textContent = `Bạn có ${coins} xu`;
  const label = document.getElementById("filter-clean-label");
  if (label) label.textContent = waterWord(clean);
  paintWaterBar(document.getElementById("filter-clean-bar"), clean);
  paintFilterPreview(document.getElementById("filter-preview"), {
    hasFilter,
    padLife: pad,
  });

  const status = document.getElementById("filter-status");
  if (status) {
    if (!hasFilter) status.textContent = "Chưa có máy lọc. Nước sẽ đục dần.";
    else if (pad <= 0) status.textContent = "Miếng lọc bẩn — máy ngừng lọc.";
    else status.textContent = `Đang lọc · miếng lọc còn ${pad >= 100 ? 100 : Math.floor(pad)}%`;
  }
  const stockEl = document.getElementById("filter-stock");
  if (stockEl) stockEl.textContent = `Kho: ${stock} miếng lọc`;

  const buyMachine = document.getElementById("btn-buy-filter");
  if (buyMachine) {
    if (hasFilter) {
      buyMachine.disabled = true;
      buyMachine.textContent = "Đã có máy lọc";
      buyMachine.title = "";
    } else {
      const broke = coins < FILTER_COST;
      buyMachine.disabled = broke;
      buyMachine.textContent = broke ? `Cần ${FILTER_COST} xu` : `Mua máy · ${FILTER_COST} xu`;
      buyMachine.title = broke ? `Cần ${FILTER_COST} xu` : "";
    }
  }

  const buyPad = document.getElementById("btn-buy-pad");
  if (buyPad) {
    const broke = coins < FILTER_PAD_COST;
    buyPad.disabled = !hasFilter || broke;
    buyPad.textContent = `Mua miếng lọc · ${FILTER_PAD_COST} xu`;
    if (!hasFilter) buyPad.title = "Cần mua máy lọc trước";
    else if (broke) buyPad.title = `Cần ${FILTER_PAD_COST} xu`;
    else buyPad.title = "";
  }

  const replace = document.getElementById("btn-replace-pad");
  const padFull = pad >= 100;
  if (replace) {
    replace.disabled = !hasFilter || stock < 1 || padFull;
    replace.textContent = stock > 0 ? `Thay miếng lọc · còn ${stock}` : "Thay miếng lọc";
    if (!hasFilter) replace.title = "Cần mua máy lọc trước";
    else if (stock < 1) replace.title = "Hết miếng lọc trong kho";
    else if (padFull) replace.title = "Miếng lọc vẫn còn mới";
    else replace.title = "";
  }

  const why = document.getElementById("filter-why");
  if (why) {
    if (!hasFilter && coins < FILTER_COST) {
      why.textContent = `Cần thêm ${FILTER_COST - coins} xu để mua máy lọc.`;
    } else if (!hasFilter) {
      why.textContent = "Mua máy lọc để nước khỏi đục.";
    } else if (coins < FILTER_PAD_COST && stock < 1 && pad < 100) {
      why.textContent = `Cần thêm ${FILTER_PAD_COST - coins} xu để mua miếng lọc.`;
    } else if (stock < 1 && pad < 100) {
      why.textContent = "Hết miếng lọc trong kho — mua thêm rồi thay.";
    } else if (padFull) {
      why.textContent = "Miếng lọc vẫn sạch, chưa cần thay.";
    } else {
      why.textContent = "Bấm Thay miếng lọc khi muốn máy chạy tiếp.";
    }
  }
}

function renderFishShop(state) {
  if (!state) return;
  const coins = Math.max(0, Math.floor(state.coins ?? 0));
  const count = fishCount(state);
  const full = count >= MAX_FISH;
  const price = fishPrice(shopDraft.species);
  const spec = getSpecies(shopDraft.species);
  const coinsEl = document.getElementById("fish-shop-coins");
  if (coinsEl) coinsEl.textContent = `Bạn có ${coins} xu`;
  const blurb = document.getElementById("fish-shop-blurb");
  if (blurb) {
    blurb.textContent = full
      ? `Bể đã đầy (${count}/${MAX_FISH} cá). Thả một con về biển ở danh sách bên dưới nếu muốn mua cá mới.`
      : `Đang nuôi ${count}/${MAX_FISH} cá. Mua để chọn loài/màu — cá con có thể sinh trong bể.`;
  }
  renderBreedGuide(state);
  const priceEl = document.getElementById("fish-shop-price");
  if (priceEl) priceEl.textContent = `${spec?.name || "Cá"} · ${price} xu`;

  const btn = document.getElementById("btn-buy-fish-confirm");
  const broke = coins < price;
  btn.disabled = full || broke;
  if (full) btn.textContent = "Bể đã đầy";
  else if (broke) btn.textContent = "Thiếu xu";
  else btn.textContent = `Mua · ${price} xu`;

  const speciesBox = document.getElementById("fish-shop-species");
  speciesBox.innerHTML = "";
  for (const s of SPECIES) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip" + (s.id === shopDraft.species ? " active" : "");
    chip.textContent = `${s.name} · ${s.price}`;
    chip.addEventListener("click", () => {
      shopDraft.species = s.id;
      renderFishShop(game?.state || state);
    });
    speciesBox.appendChild(chip);
  }

  buildSexPicks(document.getElementById("fish-shop-sex"), shopDraft.sex, (sex) => {
    shopDraft.sex = sex;
    renderFishShop(game?.state || state);
  });
  buildColorPicks(document.getElementById("fish-shop-colors"), shopDraft.color, (c) => {
    shopDraft.color = c;
    renderFishShop(game?.state || state);
  });
  renderFishRoster(state);
}

function renderBreedGuide(state) {
  const list = document.getElementById("breed-checklist");
  if (!list) return;
  list.innerHTML = "";
  const items = game?.breedChecklist?.() || breedChecklistFromState(state);
  for (const item of items) {
    const li = document.createElement("li");
    li.className = "breed-check" + (item.ok ? " ok" : item.wait ? " wait" : "");
    li.textContent = item.text;
    list.appendChild(li);
  }
}

/** Checklist khi chưa có Game instance (hiếm). */
function breedChecklistFromState(state) {
  const rows = [
    { species: state.species, sex: state.sex, size: 1 },
    ...(state.companions || []),
  ];
  const adults = new Map();
  for (const row of rows) {
    const size = row.size == null ? 1 : Number(row.size);
    if (!(size >= 1)) continue;
    const seen = adults.get(row.species) || new Set();
    seen.add(row.sex);
    adults.set(row.species, seen);
  }
  let pairOk = false;
  let pairName = "";
  for (const [id, sexes] of adults) {
    if (sexes.has(SEX.male) && sexes.has(SEX.female)) {
      pairOk = true;
      pairName = getSpecies(id)?.name || "cùng loài";
      break;
    }
  }
  const placed = Array.isArray(state.placedDecor) ? state.placedDecor.length : 0;
  const homeOk = placed >= BREED_HOME_MIN;
  const hungerOk = (state.hunger ?? 0) > BREED_HUNGER_MIN;
  const cleanOk = (state.cleanliness ?? 100) > BREED_CLEAN_MIN;
  return [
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
    { ok: hungerOk, text: hungerOk ? "Cá đang no" : "Cho cá ăn no hơn" },
    { ok: cleanOk, text: cleanOk ? "Nước đủ trong" : "Lọc nước trong hơn" },
  ];
}

function rosterMeta(row, spec) {
  const sexTag = SEX_SYMBOLS[row.sex] ? ` ${SEX_SYMBOLS[row.sex]} ${SEX_LABELS[row.sex]}` : "";
  const kind = `${spec?.name || "Cá"}${sexTag}`;
  if (row.primary) return `${kind} · bạn đầu tiên`;
  if (typeof row.size === "number" && row.size < 1) {
    return `${kind} · đang lớn ${Math.round(row.size * 100)}%`;
  }
  return kind;
}

function renderFishRoster(state) {
  const list = document.getElementById("fish-roster");
  list.innerHTML = "";
  const rows = [
    {
      name: state.name,
      species: state.species,
      color: state.color,
      sex: state.sex,
      primary: true,
    },
    ...(state.companions || []),
  ];
  for (const row of rows) {
    const spec = getSpecies(row.species);
    const item = document.createElement("article");
    item.className = "job-item fish-roster-row";
    const dot = document.createElement("span");
    dot.className = "fish-color-dot";
    dot.style.background = spec?.tint || row.color;
    dot.setAttribute("aria-hidden", "true");
    const main = document.createElement("div");
    main.className = "job-item-main";
    const meta = document.createElement("p");
    meta.className = "job-item-meta";
    meta.textContent = rosterMeta(row, spec);
    const rename = document.createElement("div");
    rename.className = "fish-rename-row";
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 16;
    input.value = row.name || "";
    input.setAttribute("aria-label", `Tên ${row.name || "cá"}`);
    input.autocomplete = "off";
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn ghost dark fish-rename-save";
    saveBtn.textContent = "Lưu";
    const save = () => renameFish(state, row, input);
    saveBtn.onclick = save;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        save();
      }
    });
    rename.append(input, saveBtn);
    main.append(rename, meta);
    if (!row.primary && row.id) {
      const releaseBtn = document.createElement("button");
      releaseBtn.type = "button";
      const armed = releaseArmedId === row.id;
      releaseBtn.className = "btn ghost dark fish-release" + (armed ? " armed" : "");
      releaseBtn.textContent = armed ? "Bơi đi nhé?" : "Thả về biển";
      releaseBtn.title = "Bơi đi, không nhận xu";
      releaseBtn.setAttribute(
        "aria-label",
        armed ? `Cho ${row.name || "cá"} bơi đi` : `Thả ${row.name || "cá"} về biển`
      );
      releaseBtn.onclick = () => {
        if (releaseArmedId !== row.id) {
          releaseArmedId = row.id;
          renderFishRoster(state);
          return;
        }
        releaseArmedId = null;
        if (!game?.releaseCompanion(row.id)) return;
        syncIdentity(game.state);
        metersFromGame(game.state);
        renderFishShop(game.state);
      };
      main.append(releaseBtn);
    }
    item.append(dot, main);
    list.appendChild(item);
  }
}

function renameFish(state, row, input) {
  const name = String(input.value || "").replace(/\s+/g, " ").trim().slice(0, 16);
  if (!name) {
    input.focus();
    input.value = row.name || "";
    return;
  }
  if (row.primary) {
    state.name = name;
  } else {
    const target = (state.companions || []).find((c) => c.id === row.id);
    if (!target) return;
    target.name = name;
  }
  saveState(state);
  syncIdentity(state);
  renderFishRoster(state);
  playSfx("bubble");
}

function confirmBuyFish() {
  if (!game) return;
  const input = document.getElementById("fish-shop-name");
  const name = input.value.trim();
  if (!name) {
    input.focus();
    input.placeholder = "Nhập tên cá mới nhé!";
    return;
  }
  const bought = game.buyCompanion({
    name,
    species: shopDraft.species,
    color: shopDraft.color,
    sex: shopDraft.sex,
    look: shopDraft.look,
  });
  if (!bought) {
    renderFishShop(game.state);
    return;
  }
  shopDraft.look = makeLook();
  input.value = "";
  syncIdentity(game.state);
  metersFromGame(game.state);
  closeFishShop();
}

function openWorkBoard(state) {
  document.getElementById("work-modal").classList.remove("hidden");
  setUiPaused(true);
  game?.noteCoach("work");
  showWorkBoard(state);
}

let lastAskOpenAt = 0;
let lastGearDropAt = 0;

/** Cá hỏi bài: mở thẳng câu đó, trả lời đúng cũng nhận xu như "Đi làm". */
function openAskedJob(state, job) {
  document.getElementById("work-modal").classList.remove("hidden");
  setUiPaused(true);
  game?.noteCoach("work");
  openJobPlay(state, job);
}

function closeWorkModal() {
  document.getElementById("work-modal").classList.add("hidden");
  setUiPaused(false);
  activeJob = null;
  selectedChoice = null;
}

async function showWorkBoard(state) {
  document.getElementById("work-board-view").classList.remove("hidden");
  document.getElementById("work-play-view").classList.add("hidden");
  activeJob = null;
  selectedChoice = null;
  try {
    await ensureJobsLoaded();
    setJobPool(getJobPool());
  } catch {
    /* keep current pool */
  }
  renderJobList(state);
}

function renderJobList(state) {
  const list = document.getElementById("job-list");
  list.innerHTML = "";

  let available = getAvailableJobs(state.completedJobs || []);
  if (available.length === 0) {
    state.completedJobs = [];
    saveState(state);
    available = allJobs();
  }
  available = shuffleJobs(available);

  for (const job of available) {
    const item = document.createElement("article");
    item.className = "job-item";

    const main = document.createElement("div");
    main.className = "job-item-main";
    const title = document.createElement("h3");
    title.className = "job-item-title";
    title.textContent = job.title;
    const meta = document.createElement("p");
    meta.className = "job-item-meta";
    meta.textContent = `${TYPE_LABELS[job.type] || job.type} · +${job.reward} xu`;
    main.append(title, meta);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = "Làm";
    btn.addEventListener("click", () => openJobPlay(state, job));

    item.append(main, btn);
    list.appendChild(item);
  }
}

function openJobPlay(state, job) {
  activeJob = job;
  selectedChoice = null;
  document.getElementById("work-board-view").classList.add("hidden");
  document.getElementById("work-play-view").classList.remove("hidden");

  document.getElementById("job-story").textContent = job.story;
  document.getElementById("job-play-title").textContent = job.title;
  document.getElementById("job-prompt").textContent = job.prompt;
  const feedback = document.getElementById("job-feedback");
  feedback.textContent = "";
  feedback.className = "job-feedback";

  const choicesEl = document.getElementById("job-choices");
  const typeWrap = document.getElementById("job-type-wrap");
  const typeInput = document.getElementById("job-type-input");
  choicesEl.innerHTML = "";

  if (job.mode === "choice") {
    typeWrap.classList.add("hidden");
    choicesEl.classList.remove("hidden");
    for (const c of job.choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "job-choice";
      btn.textContent = c;
      btn.addEventListener("click", () => {
        selectedChoice = c;
        for (const el of choicesEl.querySelectorAll(".job-choice")) {
          el.classList.toggle("selected", el.textContent === c);
        }
        feedback.textContent = "";
        feedback.className = "job-feedback";
      });
      choicesEl.appendChild(btn);
    }
  } else {
    choicesEl.classList.add("hidden");
    typeWrap.classList.remove("hidden");
    typeInput.value = "";
    typeInput.focus();
  }
}

function submitJobAnswer(state) {
  if (!activeJob || !game) return;
  const job = activeJob;
  const feedback = document.getElementById("job-feedback");

  let userInput = "";
  if (job.mode === "choice") {
    if (!selectedChoice) {
      feedback.textContent = "Chọn một đáp án nhé!";
      feedback.className = "job-feedback bad";
      playSfx("nope");
      return;
    }
    userInput = selectedChoice;
  } else {
    userInput = document.getElementById("job-type-input").value;
    if (!userInput.trim()) {
      feedback.textContent = "Gõ đáp án rồi gửi nhé!";
      feedback.className = "job-feedback bad";
      playSfx("nope");
      return;
    }
  }

  if (!checkJobAnswer(job, userInput)) {
    feedback.textContent = "Chưa đúng — thử lại nào!";
    feedback.className = "job-feedback bad";
    playSfx("nope");
    return;
  }

  if (!Array.isArray(state.completedJobs)) state.completedJobs = [];
  if (!state.completedJobs.includes(job.id)) {
    state.completedJobs.push(job.id);
  }

  game.earnCoins(job.reward);
  saveState(state);
  metersFromGame(state);

  feedback.textContent = `Đúng rồi! +${job.reward} xu`;
  feedback.className = "job-feedback ok";

  const submitBtn = document.getElementById("btn-submit-job");
  submitBtn.disabled = true;
  setTimeout(() => {
    submitBtn.disabled = false;
    closeWorkModal();
    game.setHint(`+${job.reward} xu!`, 2);
  }, 900);
}

async function boot() {
  bindSoundButtons();
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || btn.hasAttribute("data-sound-toggle")) return;
    playSfx("tap");
  });
  syncFeedLabel();
  try {
    await Promise.all([preloadDecorationSprites(), preloadGearSprites()]);
  } catch {
    /* ảnh trang trí / trang bị tải sau khi mở cửa hàng */
  }
  try {
    await ensureJobsLoaded();
    setJobPool(getJobPool());
  } catch {
    /* local JOBS already active */
  }
  const existing = loadState();
  if (existing) {
    // Migrate older saves without coins / decor
    if (typeof existing.coins !== "number") existing.coins = DEFAULT_STATE.coins;
    if (!Array.isArray(existing.completedJobs)) existing.completedJobs = [];
    if (!existing.inventory || typeof existing.inventory !== "object") {
      existing.inventory = {};
    }
    if (!Array.isArray(existing.placedDecor)) existing.placedDecor = [];
    if (!Array.isArray(existing.looseGear)) existing.looseGear = [];
    if (!Array.isArray(existing.companions)) existing.companions = [];
    if (!existing.breedAt || typeof existing.breedAt !== "object") existing.breedAt = {};
    startPlay(existing);
  } else {
    initSetup();
  }
}

boot();
