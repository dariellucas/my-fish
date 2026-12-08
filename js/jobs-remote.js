/**
 * Load jobs from Google Apps Script Web App.
 * Falls back to local JOBS + optional localStorage cache.
 */
import { JOBS as LOCAL_JOBS } from "./jobs.js";

export const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyLrk13zPUbTpTdhO3Ath1zBypRfH_zHdMNSKYah2ONSGIwWHvoc9IMUKtQMv8QKU_b0g/exec";

const CACHE_KEY = "my-fish-jobs-cache-v1";
const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 6; // 6h

let remoteJobs = null;
let loadState = "idle"; // idle | loading | ready | error
let lastError = null;

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.jobs?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(jobs, updatedAt) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        updatedAt: updatedAt || null,
        jobs,
      })
    );
  } catch {
    /* quota / private mode */
  }
}

function normalizeRemoteJob(j) {
  if (!j || !j.id) return null;
  const mode = j.mode === "type" ? "type" : "choice";
  const job = {
    id: String(j.id),
    type: String(j.type || "quiz"),
    reward: Number(j.reward) || 15,
    title: String(j.title || j.id),
    story: String(j.story || ""),
    prompt: String(j.prompt || ""),
    mode,
    answer: String(j.answer || ""),
  };
  if (Array.isArray(j.choices) && j.choices.length) {
    job.choices = j.choices.map(String);
  }
  if (Array.isArray(j.answers) && j.answers.length) {
    job.answers = j.answers.map(String);
  } else if (job.answer) {
    job.answers = [job.answer];
  }
  return job;
}

/** Active pool: remote if loaded, else cache, else local. */
export function getJobPool() {
  if (remoteJobs?.length) return remoteJobs;
  const cache = readCache();
  if (cache?.jobs?.length) return cache.jobs;
  return LOCAL_JOBS;
}

export function getJobsLoadInfo() {
  return { state: loadState, error: lastError, source: remoteJobs?.length ? "remote" : readCache()?.jobs?.length ? "cache" : "local" };
}

/**
 * Fetch remote jobs once. Safe to call multiple times.
 * @returns {Promise<{ok:boolean, jobs:object[], source:string}>}
 */
export async function ensureJobsLoaded() {
  if (remoteJobs?.length) {
    return { ok: true, jobs: remoteJobs, source: "remote" };
  }

  const cache = readCache();
  if (cache?.jobs?.length && Date.now() - (cache.savedAt || 0) < CACHE_MAX_AGE_MS) {
    remoteJobs = cache.jobs;
    loadState = "ready";
    // Refresh in background
    refreshFromNetwork().catch(() => {});
    return { ok: true, jobs: remoteJobs, source: "cache" };
  }

  loadState = "loading";
  try {
    const result = await refreshFromNetwork();
    return result;
  } catch (err) {
    lastError = String(err?.message || err);
    loadState = "error";
    if (cache?.jobs?.length) {
      remoteJobs = cache.jobs;
      return { ok: true, jobs: remoteJobs, source: "cache" };
    }
    return { ok: false, jobs: LOCAL_JOBS, source: "local" };
  }
}

async function refreshFromNetwork() {
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "GET",
    mode: "cors",
    credentials: "omit",
    cache: "no-store",
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  if (!data?.ok || !Array.isArray(data.jobs)) {
    throw new Error(data?.error || "Invalid jobs payload");
  }
  const jobs = data.jobs.map(normalizeRemoteJob).filter(Boolean);
  if (!jobs.length) throw new Error("Empty jobs list");
  remoteJobs = jobs;
  writeCache(jobs, data.updatedAt);
  loadState = "ready";
  lastError = null;
  return { ok: true, jobs, source: "remote" };
}
