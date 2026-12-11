/**
 * Nhạc nền và tiếng động tạo bằng Web Audio — không file ngoài.
 * Nhạc chỉ bắt đầu sau lần chạm đầu tiên (chính sách trình duyệt).
 */

const MUTE_KEY = "my-fish-audio-v1";

let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let muted = localStorage.getItem(MUTE_KEY) === "off";
let started = false;
let timer = 0;
let nextStep = 0;
let step = 0;

const EIGHTH = 60 / 78 / 2;
/** Pentatonic C, quãng tám cao. null = nghỉ. */
const MELODY = [
  0, null, 4, null, 7, null, 4, 2,
  null, 0, null, null, 4, null, 7, null,
  9, null, 7, 4, null, 2, 4, null,
  0, null, null, null, 2, null, 4, null,
];

export function isMuted() {
  return muted;
}

export function unlockAudio() {
  if (muted) return;
  ensureGraph();
  if (ctx.state === "suspended") ctx.resume();
  if (!started) startMusic();
}

export function toggleMuted() {
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? "off" : "on");
  ensureGraph();
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(muted ? 0 : 1, now, 0.03);
  if (!muted) {
    if (ctx.state === "suspended") ctx.resume();
    if (!started) startMusic();
    playSfx("bubble");
  }
  paintSoundButtons();
}

export function playSfx(name) {
  if (muted) return;
  ensureGraph();
  if (ctx.state === "suspended") ctx.resume();
  const t = ctx.currentTime;
  if (name === "tap") {
    blip(740, t, 0.05, 0.04);
  } else if (name === "splash") {
    noise(t, 0.22, 0.16, 700);
    blip(420, t, 0.12, 0.06);
  } else if (name === "throw") {
    noise(t, 0.14, 0.1, 1200);
    blip(640, t, 0.1, 0.05);
  } else if (name === "chomp") {
    blip(480, t, 0.07, 0.1);
    blip(280, t + 0.05, 0.09, 0.08);
  } else if (name === "bubble") {
    blip(520 + Math.random() * 380, t, 0.14, 0.045);
  } else if (name === "coin") {
    blip(880, t, 0.12, 0.09);
    blip(1175, t + 0.08, 0.18, 0.09);
  } else if (name === "happy") {
    [523, 659, 784, 1046].forEach((f, i) => blip(f, t + i * 0.08, 0.16, 0.07));
  } else if (name === "sneeze") {
    blip(680, t, 0.04, 0.045);
    noise(t + 0.04, 0.09, 0.06, 1600);
    blip(240, t + 0.06, 0.1, 0.06);
  } else if (name === "nope") {
    blip(196, t, 0.12, 0.07, "triangle");
    blip(164, t + 0.09, 0.16, 0.06, "triangle");
  }
}

export function bindSoundButtons() {
  paintSoundButtons();
  for (const btn of document.querySelectorAll("[data-sound-toggle]")) {
    btn.addEventListener("pointerdown", (e) => e.stopPropagation());
    btn.addEventListener("click", () => toggleMuted());
  }
}

function paintSoundButtons() {
  const on = !muted;
  for (const btn of document.querySelectorAll("[data-sound-toggle]")) {
    btn.textContent = on ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Tắt tiếng" : "Bật tiếng");
  }
}

function ensureGraph() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.07;
  musicGain.connect(master);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = 0.55;
  sfxGain.connect(master);
}

function startMusic() {
  started = true;
  const now = ctx.currentTime + 0.05;
  pad(130.81, 0.04);
  pad(196, 0.022);
  pad(329.63, 0.012);
  nextStep = now;
  step = 0;
  schedule();
}

function schedule() {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (nextStep < now) nextStep = now + 0.02;
  const horizon = now + 0.45;
  while (nextStep < horizon) {
    const semi = MELODY[step % MELODY.length];
    if (semi != null) {
      const freq = 523.25 * 2 ** (semi / 12);
      note(freq, nextStep, EIGHTH * 1.7, 0.09);
    }
    if (step % 18 === 0) {
      const when = nextStep;
      blipAt(musicGain, 700 + Math.random() * 500, when, 0.16, 0.03);
    }
    nextStep += EIGHTH;
    step += 1;
  }
  timer = window.setTimeout(schedule, 140);
}

function pad(freq, level) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  filter.type = "lowpass";
  filter.frequency.value = 520;
  g.gain.value = level;
  osc.connect(filter);
  filter.connect(g);
  g.connect(musicGain);
  osc.start();
}

function note(freq, when, dur, level) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(level, when + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  g.connect(musicGain);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function blip(freq, when, dur, level, type = "sine") {
  blipAt(sfxGain, freq, when, dur, level, type);
}

function blipAt(dest, freq, when, dur, level, type = "sine") {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), when + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function noise(when, dur, level, freq) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(freq, when);
  filter.Q.value = 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(sfxGain);
  src.start(when);
  src.stop(when + dur);
}

document.addEventListener("pointerdown", () => unlockAudio());
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) {
    window.clearTimeout(timer);
    ctx.suspend();
  } else if (!muted && started) {
    ctx.resume();
    schedule();
  }
});
