// Zero-dependency daily LLM token pricing & USD->BRL FX fetcher with 24h local disk cache.
// Privacy guarantee: sends ZERO local telemetry, project names, or tokens over the network.
// Only performs anonymous public GET requests to OpenRouter (/api/v1/models) and Frankfurter/ER-API.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_CACHE_PATH = path.join(os.tmpdir(), "ai-use-enhancer-hub-rates-v1.json");
export const FALLBACK_USD_TO_BRL = 5.7637;
export const FALLBACK_DATE = "2026-12-08";

// Verified baseline pricing (USD per 1M tokens) paired with canonical OpenRouter model IDs.
// When online, live daily prices overwrite these entries automatically.
export const BASELINE_MODELS = {
  "Gemini 4 Neon": { providerId: "google/gemini-4-neon", in1M: 3.0, cache1M: 0.15, out1M: 15.0, tier: "Frontier" },
  "Gemini 4 Hydrogen": { providerId: "google/gemini-4-hydrogen", in1M: 1.5, cache1M: 0.075, out1M: 7.5, tier: "Fast" },
  "Gemini 4 Carbon": { providerId: "google/gemini-4-carbon", in1M: 4.0, cache1M: 0.2, out1M: 20.0, tier: "Frontier" },
  "Gemini 4 Argon": { providerId: "google/gemini-4-argon", in1M: 4.0, cache1M: 0.2, out1M: 20.0, tier: "Frontier" },
  "Gemini Pro": { providerId: "google/gemini-2.5-pro", in1M: 1.25, cache1M: 0.3125, out1M: 10.0, tier: "Frontier" },
  "Gemini Flash": { providerId: "google/gemini-3.5-flash", in1M: 1.5, cache1M: 0.15, out1M: 9.0, tier: "Fast" },
  "Gemini Flash Lite": { providerId: "google/gemini-3.5-flash-lite", in1M: 0.3, cache1M: 0.03, out1M: 2.5, tier: "Fast" },
  "Claude Opus": { providerId: "anthropic/claude-opus-5.5", in1M: 4.0, cache1M: 0.2, out1M: 20.0, tier: "Frontier" },
  "Claude Sonnet": { providerId: "anthropic/claude-sonnet-5.5", in1M: 2.0, cache1M: 0.1, out1M: 10.0, tier: "Balanced" },
  "Claude Haiku": { providerId: "anthropic/claude-haiku-5.5", in1M: 0.1, cache1M: 0.01, out1M: 0.5, tier: "Fast" },
  "GPT-5": { providerId: "openai/gpt-5.6-sol", in1M: 5.5, cache1M: 0.55, out1M: 33.0, tier: "Frontier" },
  "GPT-4.1": { providerId: "openai/gpt-4.1", in1M: 2.0, cache1M: 0.5, out1M: 8.0, tier: "Balanced" },
};

export const TIER_FALLBACK_RATES = {
  Frontier: { in1M: 3.5, cache1M: 0.175, out1M: 17.5, tier: "Frontier" },
  Balanced: { in1M: 2.0, cache1M: 0.1, out1M: 10.0, tier: "Balanced" },
  Fast: { in1M: 0.8, cache1M: 0.05, out1M: 4.5, tier: "Fast" },
};

function round4(n) {
  return Math.round(Number(n) * 10_000) / 10_000;
}

export function buildOfflineRates() {
  const models = {};
  for (const [label, spec] of Object.entries(BASELINE_MODELS)) {
    models[label] = { ...spec, matchType: "baseline" };
  }
  return {
    date: FALLBACK_DATE,
    fetchedAt: new Date().toISOString(),
    isLive: false,
    fxDate: FALLBACK_DATE,
    usdToBrl: FALLBACK_USD_TO_BRL,
    fxSource: "Built-in verified snapshot",
    priceSource: "Built-in verified snapshot",
    models,
  };
}

async function fetchJson(url, timeoutMs = 5500) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "AI_Use_Enhancer_Hub/1.0" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchUsdBrl() {
  try {
    const d = await fetchJson("https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL");
    const rate = Number(d?.rates?.BRL);
    if (Number.isFinite(rate) && rate > 1 && rate < 30) {
      return { usdToBrl: round4(rate), fxDate: d.date || new Date().toISOString().slice(0, 10), fxSource: "Frankfurter (ECB)", live: true };
    }
  } catch { /* try fallback provider */ }

  try {
    const d = await fetchJson("https://open.er-api.com/v6/latest/USD");
    const rate = Number(d?.rates?.BRL);
    if (Number.isFinite(rate) && rate > 1 && rate < 30) {
      return { usdToBrl: round4(rate), fxDate: new Date().toISOString().slice(0, 10), fxSource: "Open ER-API", live: true };
    }
  } catch { /* fall back to baseline */ }

  return { usdToBrl: FALLBACK_USD_TO_BRL, fxDate: FALLBACK_DATE, fxSource: "Offline fallback", live: false };
}

async function fetchOpenRouterPrices() {
  const models = {};
  for (const [label, spec] of Object.entries(BASELINE_MODELS)) {
    models[label] = { ...spec, matchType: "baseline" };
  }

  try {
    const d = await fetchJson("https://openrouter.ai/api/v1/models", 6500);
    const byId = new Map();
    for (const m of d?.data || []) {
      if (m?.id && m?.pricing) byId.set(m.id.toLowerCase(), m.pricing);
    }

    let matchedCount = 0;
    for (const [label, spec] of Object.entries(BASELINE_MODELS)) {
      const p = byId.get(spec.providerId.toLowerCase());
      if (!p) continue;
      const in1M = Number(p.prompt) * 1e6;
      const out1M = Number(p.completion) * 1e6;
      const rawCache = Number(p.input_cache_read) * 1e6;
      if (Number.isFinite(in1M) && in1M > 0 && Number.isFinite(out1M) && out1M > 0) {
        models[label] = {
          ...spec,
          in1M: round4(in1M),
          cache1M: Number.isFinite(rawCache) && rawCache > 0 ? round4(rawCache) : round4(in1M * 0.1),
          out1M: round4(out1M),
          matchType: "live-exact",
        };
        matchedCount++;
      }
    }

    if (matchedCount > 0) {
      return { models, priceSource: `OpenRouter Live (${matchedCount} models)`, live: true };
    }
  } catch { /* fall back cleanly */ }

  return { models, priceSource: "Offline fallback", live: false };
}

function readDiskCache(cachePath, todayUtc) {
  try {
    if (!fs.existsSync(cachePath)) return null;
    const raw = JSON.parse(fs.readFileSync(cachePath, "utf8"));
    if (raw && raw.date === todayUtc && raw.usdToBrl > 1 && raw.models) {
      return raw;
    }
  } catch { /* ignore corrupt cache */ }
  return null;
}

export async function getDailyMarketRates({ force = false, offline = false, cachePath = DEFAULT_CACHE_PATH } = {}) {
  if (offline) return buildOfflineRates();

  const todayUtc = new Date().toISOString().slice(0, 10);
  if (!force) {
    const cached = readDiskCache(cachePath, todayUtc);
    if (cached) return { ...cached, cached: true };
  }

  const [fx, px] = await Promise.all([fetchUsdBrl(), fetchOpenRouterPrices()]);
  const payload = {
    date: todayUtc,
    fetchedAt: new Date().toISOString(),
    isLive: fx.live || px.live,
    fxDate: fx.fxDate,
    usdToBrl: fx.usdToBrl,
    fxSource: fx.fxSource,
    priceSource: px.priceSource,
    models: px.models,
  };

  if (payload.isLive) {
    try {
      fs.writeFileSync(cachePath, JSON.stringify(payload, null, 2), "utf8");
    } catch { /* non-fatal */ }
  }
  return payload;
}

export function resolveModelRate(modelLabel, tier, modelsMap) {
  const map = modelsMap || BASELINE_MODELS;
  if (modelLabel && map[modelLabel]) {
    return { ...map[modelLabel], resolvedFrom: modelLabel };
  }
  const low = String(modelLabel || "").toLowerCase();
  for (const [key, spec] of Object.entries(map)) {
    if (low && (low.includes(key.toLowerCase()) || key.toLowerCase().includes(low))) {
      return { ...spec, matchType: "family", resolvedFrom: key };
    }
  }
  if (low.includes("opus")) return { ...(map["Claude Opus"] || BASELINE_MODELS["Claude Opus"]), matchType: "family", resolvedFrom: "Claude Opus" };
  if (low.includes("sonnet")) return { ...(map["Claude Sonnet"] || BASELINE_MODELS["Claude Sonnet"]), matchType: "family", resolvedFrom: "Claude Sonnet" };
  if (low.includes("haiku")) return { ...(map["Claude Haiku"] || BASELINE_MODELS["Claude Haiku"]), matchType: "family", resolvedFrom: "Claude Haiku" };
  if (low.includes("neon")) return { ...(map["Gemini 4 Neon"] || BASELINE_MODELS["Gemini 4 Neon"]), matchType: "family", resolvedFrom: "Gemini 4 Neon" };
  if (low.includes("hydrogen")) return { ...(map["Gemini 4 Hydrogen"] || BASELINE_MODELS["Gemini 4 Hydrogen"]), matchType: "family", resolvedFrom: "Gemini 4 Hydrogen" };
  if (low.includes("carbon")) return { ...(map["Gemini 4 Carbon"] || BASELINE_MODELS["Gemini 4 Carbon"]), matchType: "family", resolvedFrom: "Gemini 4 Carbon" };
  if (low.includes("flash-lite") || low.includes("flash lite")) return { ...(map["Gemini Flash Lite"] || BASELINE_MODELS["Gemini Flash Lite"]), matchType: "family", resolvedFrom: "Gemini Flash Lite" };
  if (low.includes("flash")) return { ...(map["Gemini Flash"] || BASELINE_MODELS["Gemini Flash"]), matchType: "family", resolvedFrom: "Gemini Flash" };
  if (low.includes("pro")) return { ...(map["Gemini Pro"] || BASELINE_MODELS["Gemini Pro"]), matchType: "family", resolvedFrom: "Gemini Pro" };
  if (low.includes("gpt-5")) return { ...(map["GPT-5"] || BASELINE_MODELS["GPT-5"]), matchType: "family", resolvedFrom: "GPT-5" };
  if (low.includes("gpt-4")) return { ...(map["GPT-4.1"] || BASELINE_MODELS["GPT-4.1"]), matchType: "family", resolvedFrom: "GPT-4.1" };

  const fallback = TIER_FALLBACK_RATES[tier] || TIER_FALLBACK_RATES.Balanced;
  return { ...fallback, matchType: "tier-fallback", resolvedFrom: `${tier || "Balanced"} Tier` };
}
