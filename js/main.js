import { SPECIES, COLORS, DEFAULT_STATE } from "./config.js";
import { loadState, saveState, clearState } from "./storage.js";
import { Game } from "./game.js";
import {
  getAvailableJobs,
  allJobs,
  checkJobAnswer,
  TYPE_LABELS,
  setJobPool,
} from "./jobs.js";
import { ensureJobsLoaded, getJobPool } from "./jobs-remote.js";
import {
  buildSpeciesPicks,
  buildColorPicks,
  refreshMeters,
  syncFeedLabel,
  showScreen,
  startPreviewLoop,
} from "./ui.js";

const draft = {
  name: "",
  species: SPECIES[0].id,
  color: COLORS[0],
};

let game = null;
let stopPreview = null;
let stopSkinPreview = null;
let activeJob = null;
let selectedChoice = null;
let playWired = false;
let setupWired = false;

function metersFromGame(state) {
  refreshMeters(state, { feeding: !!game?.feeding });
}

function setUiPaused(paused) {
  if (game) game.uiPaused = !!paused;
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
        createdAt: Date.now(),
        lastPlayAt: Date.now(),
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

function startPlay(state) {
  showScreen("play");
  document.getElementById("fish-name-label").textContent = state.name;
  syncFeedLabel();
  refreshMeters(state, { feeding: false });

  const canvas = document.getElementById("game-canvas");
  if (game) game.stop();
  game = new Game(canvas, state, (s) => metersFromGame(s));
  game.fish.x = 0;
  game.fish.y = 0;
  game.start();
  requestAnimationFrame(() => {
    game.fish.x = game.bounds.cx * 0.55;
    game.fish.y = game.bounds.cy;
  });

  wirePlayControls(state);
}

function wirePlayControls(state) {
  const btnFeed = document.getElementById("btn-feed");
  const btnPlay = document.getElementById("btn-play-ball");
  const btnWork = document.getElementById("btn-work");
  const btnCustom = document.getElementById("btn-customize");
  const btnClose = document.getElementById("btn-close-customize");
  const btnNewFish = document.getElementById("btn-new-fish");

  btnFeed.onclick = () => {
    if (!game || btnFeed.disabled) return;
    game.feed();
    metersFromGame(game.state);
  };
  btnPlay.onclick = () => {
    if (!game) return;
    if (game.playMode) {
      game.exitPlayMode();
      btnPlay.classList.remove("active");
      btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">🎾</span> Chơi bóng`;
    } else {
      closeWorkModal();
      game.enterPlayMode();
      btnPlay.classList.add("active");
      btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">✕</span> Dừng chơi`;
    }
  };

  btnWork.onclick = () => {
    if (game?.playMode) {
      game.exitPlayMode();
      btnPlay.classList.remove("active");
      btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">🎾</span> Chơi bóng`;
    }
    openWorkBoard(state);
  };

  btnCustom.onclick = () => openCustomize(state);
  btnClose.onclick = () => closeCustomize();
  btnNewFish.onclick = () => confirmNewFish();

  if (!playWired) {
    playWired = true;
    const canvas = document.getElementById("game-canvas");
    const onDown = (e) => {
      if (!game) return;
      const p = game.canvasPointFromEvent(e);
      if (game.playMode) {
        e.preventDefault();
        game.pointerDown(p.x, p.y);
        return;
      }
      // Touch / kéo trên bể: cá chạy theo như hover
      game.setHover(p.x, p.y, true);
    };
    const onCanvasMove = (e) => {
      if (!game) return;
      const p = game.canvasPointFromEvent(e);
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
      if (!game?.playMode || !game.ball.held) return;
      e.preventDefault();
      const p = game.canvasPointFromEvent(e);
      game.pointerMove(p.x, p.y);
    };
    const onUp = (e) => {
      if (!game) return;
      if (game.playMode) {
        e.preventDefault();
        game.pointerUp();
        return;
      }
      // Chuột vẫn trên canvas thì giữ hover; touch thả → dừng follow
      if (e.pointerType === "touch" || e.type === "touchend") {
        game.clearHover();
      }
    };
    const onLeave = () => game?.clearHover();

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

function confirmNewFish() {
  const ok = window.confirm(
    "Tạo cá mới? Cá hiện tại và xu / job đã làm sẽ bị xóa."
  );
  if (!ok) return;

  clearState();
  closeCustomize();
  closeWorkModal();
  if (game) {
    game.stop();
    game = null;
  }

  draft.name = "";
  draft.species = SPECIES[0].id;
  draft.color = COLORS[0];

  const btnPlay = document.getElementById("btn-play-ball");
  if (btnPlay) {
    btnPlay.classList.remove("active");
    btnPlay.innerHTML = `<span class="action-emoji" aria-hidden="true">🎾</span> Chơi bóng`;
  }

  initSetup();
}

function openWorkBoard(state) {
  document.getElementById("work-modal").classList.remove("hidden");
  setUiPaused(true);
  showWorkBoard(state);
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
    btn.textContent = "Nhận việc";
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
      return;
    }
    userInput = selectedChoice;
  } else {
    userInput = document.getElementById("job-type-input").value;
    if (!userInput.trim()) {
      feedback.textContent = "Gõ đáp án rồi gửi nhé!";
      feedback.className = "job-feedback bad";
      return;
    }
  }

  if (!checkJobAnswer(job, userInput)) {
    feedback.textContent = "Chưa đúng — thử lại nào!";
    feedback.className = "job-feedback bad";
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
  syncFeedLabel();
  try {
    await ensureJobsLoaded();
    setJobPool(getJobPool());
  } catch {
    /* local JOBS already active */
  }
  const existing = loadState();
  if (existing) {
    // Migrate older saves without coins
    if (typeof existing.coins !== "number") existing.coins = DEFAULT_STATE.coins;
    if (!Array.isArray(existing.completedJobs)) existing.completedJobs = [];
    startPlay(existing);
  } else {
    initSetup();
  }
}

boot();
