import {
  SERIES_COLORS,
  createTooltipController,
  escapeHtml,
  fmtBytes,
  fmtNum,
  renderDonutChart,
  renderGlossaryMap,
  renderHorizontalBars,
  renderMemoryFunnel,
  renderMemoryGraph,
  renderTimeSeriesChart,
  renderTrendChart,
} from "./charts.js";
import { GLOSSARY_CATEGORIES, GLOSSARY_TERMS, INFO_TO_GLOSSARY } from "./glossary-data.js";
import { getTip, t } from "./i18n.js";

const STORAGE_LANG = "ai-hub-lang";
const STORAGE_CURRENCY = "ai-hub-currency";
const STORAGE_OVERRIDES = "ai-hub-rate-overrides-v1";
const SLASH_SKILL_TOKENS = 75;

const TIER_FALLBACK_RATES = {
  Frontier: { in1M: 3.5, cache1M: 0.175, out1M: 17.5 },
  Balanced: { in1M: 2.0, cache1M: 0.1, out1M: 10.0 },
  Fast: { in1M: 0.8, cache1M: 0.05, out1M: 4.5 },
};

const state = {
  snapshot: null,
  view: "overview",
  lang: "en",
  currency: "BRL", // "BRL" | "USD"
  period: "all", // "1" | "7" | "30" | "all"
  metric: "total", // "total" | "active" | "steps"
  harness: "all", // "all" | "antigravity" | "claude"
  selectedProject: null,
  selectedModel: null,
  selectedTier: null,
  selectedDay: null,
  sessionSearch: "",
  wikiTier: "all",
  wikiSearch: "",
  glossaryCat: "all",
  glossarySearch: "",
  highlightedTerm: null,
  perfTrend: "score", // "score" | "cache" | "offload" | "intensity"
  overrides: { usdToBrl: null, models: {} },
};

const tooltip = createTooltipController(document.getElementById("tooltip"));

const VIEW_TITLE_KEYS = {
  overview: "view_overview",
  costs: "view_costs",
  performance: "view_performance",
  memory: "view_memory",
  environment: "view_environment",
  disk: "view_disk",
  glossary: "view_glossary",
};

function loadOverrides() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_OVERRIDES) || "null");
    if (raw && typeof raw === "object") {
      state.overrides = { usdToBrl: raw.usdToBrl || null, models: raw.models || {} };
    }
  } catch { /* ignore */ }
}

function saveOverrides() {
  try {
    localStorage.setItem(STORAGE_OVERRIDES, JSON.stringify(state.overrides));
  } catch { /* ignore */ }
}

function infoBtn(infoKey) {
  const tip = getTip(state.lang, infoKey);
  const label = tip ? tip.title : "More info";
  return `<button type="button" class="info-btn" data-info="${escapeHtml(infoKey)}" aria-label="${escapeHtml(label)}" aria-expanded="false">i</button>`;
}

function kpiTile(labelKey, valueHtml, subHtml, infoKey, subClass = "") {
  return `
    <div class="kpi-tile">
      <div class="kpi-head">
        <span class="kpi-label">${escapeHtml(t(state.lang, labelKey))}</span>
        ${infoBtn(infoKey)}
      </div>
      <span class="kpi-val">${valueHtml}</span>
      <span class="kpi-sub ${subClass}">${subHtml}</span>
    </div>
  `;
}

// --- Currency Formatting ---
function getFxRate() {
  const custom = Number(state.overrides.usdToBrl);
  if (Number.isFinite(custom) && custom > 0.1) return custom;
  return Number(state.snapshot?.pricing?.usdToBrl) || 5.7637;
}

function fmtMoney(usd, currency = state.currency) {
  const isBrl = currency === "BRL";
  const val = isBrl ? usd * getFxRate() : usd;
  const abs = Math.abs(val);
  const digits = abs >= 100 ? 0 : abs >= 1 ? 2 : 3;
  const formatted = val.toLocaleString(state.lang === "pt" ? "pt-BR" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return isBrl ? `R$ ${formatted}` : `$${formatted}`;
}

function fmtCompactMoney(usd, currency = state.currency) {
  const isBrl = currency === "BRL";
  const val = isBrl ? usd * getFxRate() : usd;
  const sym = isBrl ? "R$" : "$";
  if (val >= 1000) return `${sym}${(val / 1000).toFixed(1)}k`;
  if (val >= 10) return `${sym}${val.toFixed(0)}`;
  return `${sym}${val.toFixed(2)}`;
}

// --- Language Engine (EN / PT-BR) ---
function initLanguage(isDemo = false) {
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get("lang");
  const urlCur = params.get("currency")?.toUpperCase();
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_LANG); } catch { /* ignore */ }
  if (urlLang === "pt" || urlLang === "en") state.lang = urlLang;
  else if (saved === "pt" || saved === "en") state.lang = saved;
  else if (isDemo) state.lang = "en";
  else state.lang = /^pt/i.test(navigator.language || "") ? "pt" : "en";

  try {
    const savedCur = localStorage.getItem(STORAGE_CURRENCY);
    if (urlCur === "BRL" || urlCur === "USD") state.currency = urlCur;
    else if (savedCur === "BRL" || savedCur === "USD") state.currency = savedCur;
    else state.currency = state.lang === "pt" ? "BRL" : "USD";
  } catch { /* ignore */ }

  applyLanguage();
}

function applyLanguage() {
  document.documentElement.lang = state.lang === "pt" ? "pt-BR" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(state.lang, el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(state.lang, el.dataset.i18nPlaceholder);
  });
  document.getElementById("view-title").textContent = t(state.lang, VIEW_TITLE_KEYS[state.view] || "view_overview");
  document.querySelectorAll("#lang-group button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
  });
  document.querySelectorAll("#currency-group button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.currency === state.currency));
  });
}

// --- Theme Toggle (modern-web-guidance: meta color-scheme + localStorage) ---
function initTheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = document.getElementById("btn-theme");
  const getEffective = () => {
    const cur = meta.content;
    if (cur === "dark" || cur === "light") return cur;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  };

  btn.addEventListener("click", () => {
    const next = getEffective() === "dark" ? "light" : "dark";
    meta.content = next;
    try { localStorage.setItem("ai-hub-color-scheme", next); } catch { /* ignore */ }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "ai-hub-color-scheme" && e.newValue) meta.content = e.newValue;
  });
}

// --- Native Dialog Light-Dismiss Fallback (modern-web-guidance) ---
function initDialogFallbacks() {
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => { pressedOutside = isOutside(e, dialog); });
      dialog.addEventListener("pointerup", (e) => { if (pressedOutside && isOutside(e, dialog)) dialog.close(); });
    }
  }
}

// --- Accessible Didactic (i) Toggletip Popover (WCAG 1.4.13 hoverable + Escape + click/focus) ---
function initInfoToggletips() {
  const pop = document.getElementById("info-popover");
  const hasPopover = typeof pop.showPopover === "function";
  let activeTrigger = null;
  let hideTimer = null;

  const isOpen = () => (hasPopover ? pop.matches(":popover-open") : !pop.hidden);

  const hideNow = () => {
    clearTimeout(hideTimer);
    if (hasPopover) {
      try { if (pop.matches(":popover-open")) pop.hidePopover(); } catch { /* ignore */ }
    } else {
      pop.hidden = true;
    }
    if (activeTrigger) {
      activeTrigger.setAttribute("aria-expanded", "false");
      activeTrigger = null;
    }
  };

  const scheduleHide = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideNow, 210);
  };

  const positionPopover = (trigger) => {
    const r = trigger.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const gap = 8;
    let top = r.bottom + gap;
    if (top + pr.height > window.innerHeight - 10) {
      top = Math.max(10, r.top - pr.height - gap);
    }
    let left = r.left + r.width / 2 - pr.width / 2;
    left = Math.max(10, Math.min(window.innerWidth - pr.width - 10, left));
    pop.style.top = `${Math.round(top)}px`;
    pop.style.left = `${Math.round(left)}px`;
  };

  const showFor = (trigger) => {
    clearTimeout(hideTimer);
    const tip = getTip(state.lang, trigger.dataset.info);
    if (!tip) return;
    if (activeTrigger && activeTrigger !== trigger) {
      activeTrigger.setAttribute("aria-expanded", "false");
    }
    activeTrigger = trigger;
    const glossId = INFO_TO_GLOSSARY[trigger.dataset.info];
    pop.innerHTML = `
      <div class="info-popover-title">${escapeHtml(tip.title)}</div>
      <p class="info-popover-body">${escapeHtml(tip.body)}</p>
      ${tip.note ? `<p class="info-popover-note">${escapeHtml(tip.note)}</p>` : ""}
      ${glossId ? `<button type="button" class="info-popover-link" data-jump-term="${escapeHtml(glossId)}">${escapeHtml(t(state.lang, "gloss_open_link"))}</button>` : ""}
    `;
    const jumpBtn = pop.querySelector("[data-jump-term]");
    if (jumpBtn) {
      jumpBtn.addEventListener("click", () => {
        hideNow();
        jumpToGlossaryTerm(jumpBtn.dataset.jumpTerm);
      });
    }
    if (hasPopover) {
      try { if (!pop.matches(":popover-open")) pop.showPopover(); } catch { /* ignore */ }
    } else {
      pop.hidden = false;
    }
    trigger.setAttribute("aria-expanded", "true");
    positionPopover(trigger);
  };

  // Keep aria-expanded synced on light dismiss / Escape (capturing because toggle does not bubble)
  document.addEventListener(
    "toggle",
    (e) => {
      if (e.target === pop && e.newState === "closed" && activeTrigger) {
        activeTrigger.setAttribute("aria-expanded", "false");
        activeTrigger = null;
      }
    },
    true
  );

  // Delegated hover, focus, and click across static & dynamically rendered (i) buttons
  document.addEventListener("pointerover", (e) => {
    const btn = e.target.closest(".info-btn");
    if (btn) showFor(btn);
  });
  document.addEventListener("pointerout", (e) => {
    const btn = e.target.closest(".info-btn");
    if (btn && !btn.contains(e.relatedTarget)) scheduleHide();
  });
  document.addEventListener("focusin", (e) => {
    const btn = e.target.closest(".info-btn");
    if (btn) showFor(btn);
  });
  document.addEventListener("focusout", (e) => {
    const btn = e.target.closest(".info-btn");
    if (btn) scheduleHide();
  });
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".info-btn");
    if (!btn) return;
    e.stopPropagation();
    if (activeTrigger === btn && isOpen()) hideNow();
    else showFor(btn);
  });

  // Hoverable popover bridge (WCAG 1.4.13)
  pop.addEventListener("pointerenter", () => clearTimeout(hideTimer));
  pop.addEventListener("pointerleave", () => scheduleHide());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) hideNow();
  });
  window.addEventListener("scroll", () => { if (isOpen() && activeTrigger) positionPopover(activeTrigger); }, true);
  window.addEventListener("resize", () => { if (isOpen() && activeTrigger) positionPopover(activeTrigger); });
}

// --- Pricing Resolution & Optimization Savings Engine ---
function getRateForModel(modelLabel, tier) {
  const custom = state.overrides.models?.[modelLabel];
  if (custom && Number.isFinite(custom.in1M) && Number.isFinite(custom.cache1M) && Number.isFinite(custom.out1M)) {
    return { ...custom, matchType: "custom", resolvedFrom: modelLabel };
  }
  const serverModels = state.snapshot?.pricing?.models || {};
  if (serverModels[modelLabel]) {
    return { ...serverModels[modelLabel], resolvedFrom: modelLabel };
  }
  const low = String(modelLabel || "").toLowerCase();
  for (const [key, spec] of Object.entries(serverModels)) {
    if (low && (low.includes(key.toLowerCase()) || key.toLowerCase().includes(low))) {
      return { ...spec, matchType: "family", resolvedFrom: key };
    }
  }
  if (low.includes("opus")) return { ...(serverModels["Claude Opus"] || TIER_FALLBACK_RATES.Frontier), matchType: "family", resolvedFrom: "Claude Opus" };
  if (low.includes("sonnet")) return { ...(serverModels["Claude Sonnet"] || TIER_FALLBACK_RATES.Balanced), matchType: "family", resolvedFrom: "Claude Sonnet" };
  if (low.includes("haiku")) return { ...(serverModels["Claude Haiku"] || TIER_FALLBACK_RATES.Fast), matchType: "family", resolvedFrom: "Claude Haiku" };
  if (low.includes("neon")) return { ...(serverModels["Gemini 4 Neon"] || TIER_FALLBACK_RATES.Frontier), matchType: "family", resolvedFrom: "Gemini 4 Neon" };
  if (low.includes("hydrogen")) return { ...(serverModels["Gemini 4 Hydrogen"] || TIER_FALLBACK_RATES.Fast), matchType: "family", resolvedFrom: "Gemini 4 Hydrogen" };
  if (low.includes("carbon")) return { ...(serverModels["Gemini 4 Carbon"] || TIER_FALLBACK_RATES.Frontier), matchType: "family", resolvedFrom: "Gemini 4 Carbon" };
  if (low.includes("flash-lite") || low.includes("flash lite")) return { ...(serverModels["Gemini Flash Lite"] || TIER_FALLBACK_RATES.Fast), matchType: "family", resolvedFrom: "Gemini Flash Lite" };
  if (low.includes("flash")) return { ...(serverModels["Gemini Flash"] || TIER_FALLBACK_RATES.Fast), matchType: "family", resolvedFrom: "Gemini Flash" };
  if (low.includes("pro")) return { ...(serverModels["Gemini Pro"] || TIER_FALLBACK_RATES.Frontier), matchType: "family", resolvedFrom: "Gemini Pro" };

  const fb = TIER_FALLBACK_RATES[tier] || TIER_FALLBACK_RATES.Balanced;
  return { ...fb, matchType: "tier-fallback", resolvedFrom: `${tier || "Balanced"} Tier` };
}

function frontierReferenceFor(harness) {
  return harness === "claude" ? getRateForModel("Claude Opus", "Frontier") : getRateForModel("Gemini 4 Neon", "Frontier");
}

function recordCost(r) {
  const rate = getRateForModel(r.model, r.tier);
  const inUsd = (r.inputTokens / 1e6) * rate.in1M;
  const cacheUsd = (r.cacheReadTokens / 1e6) * rate.cache1M;
  const outUsd = (r.outputTokens / 1e6) * rate.out1M;
  const totalUsd = inUsd + cacheUsd + outUsd;

  // 1. Prompt cache savings (vs. paying full input price for every cached read)
  const cacheSavedUsd = Math.max(0, (r.cacheReadTokens / 1e6) * (rate.in1M - rate.cache1M));
  const cacheDiscountRatio = rate.in1M > 0 ? Math.max(0, 1 - rate.cache1M / rate.in1M) : 0;
  const cacheSavedTok = r.cacheReadTokens * cacheDiscountRatio;

  // 2. Fast/Balanced tier routing savings (vs. running the same turn on the harness's Frontier model)
  let tierSavedUsd = 0;
  let tierSavedTok = 0;
  if (r.tier !== "Frontier") {
    const fRate = frontierReferenceFor(r.harness);
    const frontierUsd =
      (r.inputTokens / 1e6) * fRate.in1M +
      (r.cacheReadTokens / 1e6) * fRate.cache1M +
      (r.outputTokens / 1e6) * fRate.out1M;
    tierSavedUsd = Math.max(0, frontierUsd - totalUsd);
    tierSavedTok = fRate.in1M > 0 ? (tierSavedUsd / fRate.in1M) * 1e6 : 0;
  }

  return { rate, inUsd, cacheUsd, outUsd, totalUsd, cacheSavedUsd, cacheSavedTok, tierSavedUsd, tierSavedTok };
}

function computeCostsAndSavings(recs) {
  let inUsd = 0, cacheUsd = 0, outUsd = 0, totalUsd = 0;
  let cacheSavedUsd = 0, cacheSavedTok = 0;
  let tierSavedUsd = 0, tierSavedTok = 0;
  let sumSteps = 0, offloadedSteps = 0;
  let weightedInRateNum = 0, weightedInRateDen = 0;

  for (const r of recs) {
    const c = recordCost(r);
    inUsd += c.inUsd;
    cacheUsd += c.cacheUsd;
    outUsd += c.outUsd;
    totalUsd += c.totalUsd;
    cacheSavedUsd += c.cacheSavedUsd;
    cacheSavedTok += c.cacheSavedTok;
    tierSavedUsd += c.tierSavedUsd;
    tierSavedTok += c.tierSavedTok;
    sumSteps += r.steps;
    if (r.tier !== "Frontier") offloadedSteps += r.steps;
    weightedInRateNum += c.rate.in1M * r.steps;
    weightedInRateDen += r.steps;
  }

  // 3. Slash-only 0-tok skills savings (disable-model-invocation: true skills NOT injected into every call)
  const slashOnlyCount = (state.snapshot?.environment?.plugins || []).reduce((s, p) => s + (p.slashOnly || 0), 0);
  const slashSavedTok = slashOnlyCount * SLASH_SKILL_TOKENS * sumSteps;
  const avgInRate = weightedInRateDen > 0 ? weightedInRateNum / weightedInRateDen : 2.5;
  const slashSavedUsd = (slashSavedTok / 1e6) * avgInRate;

  // 4. Local Code Graph (explore / impact / callers / dead-code) measured avoided full-file reads
  const cg = state.snapshot?.environment?.codeGraph || { installed: false, events: [] };
  const cutoff = getCutoffMs();
  const cgEvents = (cg.events || []).filter((e) => {
    if (cutoff && Date.parse(e.day + "T23:59:59Z") < cutoff) return false;
    if (state.project && e.project !== state.project) return false;
    return true;
  });
  const cgQueryEvents = cgEvents.filter((e) => e.cmd !== "index" && e.cmd !== "sync");
  const cgQueries = cgQueryEvents.length;
  const cgAvoidedTok = cgQueryEvents.reduce((s, e) => s + (e.avoidedTokens || 0), 0);
  const cgSavedUsd = (cgAvoidedTok / 1e6) * avgInRate;
  const cgRepos = new Set(cgEvents.map((e) => e.project)).size;

  // 5. ai-memory ingest noise dropped
  const droppedNoise = state.snapshot?.aiMemory?.ingest?.droppedByPolicy || 0;
  const totalSavedUsd = cacheSavedUsd + tierSavedUsd + slashSavedUsd + cgSavedUsd;
  const totalSavedTok = cacheSavedTok + slashSavedTok + cgAvoidedTok;
  const baselineUsd = totalUsd + totalSavedUsd;
  const netSavingsPct = baselineUsd > 0 ? (totalSavedUsd / baselineUsd) * 100 : 0;

  return {
    inUsd,
    cacheUsd,
    outUsd,
    totalUsd,
    cacheSavedUsd,
    cacheSavedTok,
    tierSavedUsd,
    tierSavedTok,
    slashOnlyCount,
    slashSavedTok,
    slashSavedUsd,
    cgInstalled: Boolean(cg.installed),
    cgQueries,
    cgAvoidedTok,
    cgSavedUsd,
    cgRepos,
    droppedNoise,
    totalSavedUsd,
    totalSavedTok,
    baselineUsd,
    netSavingsPct,
    sumSteps,
    offloadedSteps,
  };
}

// --- Cross-Filtering Engine ---
function metricValue(r) {
  if (state.metric === "active") return r.inputTokens + r.outputTokens;
  if (state.metric === "steps") return r.steps;
  return r.inputTokens + r.cacheReadTokens + r.outputTokens;
}

function getCutoffMs() {
  if (state.period === "all") return 0;
  return Date.now() - Number(state.period) * 86_400_000;
}

function filterRecords({ ignoreDay = false, ignoreModel = false, ignoreProject = false, ignoreTier = false } = {}) {
  const recs = state.snapshot?.records || [];
  const cutoff = getCutoffMs();
  return recs.filter((r) => {
    if (cutoff > 0 && Date.parse(r.timestamp || `${r.day}T23:59:59Z`) < cutoff) return false;
    if (state.harness !== "all" && r.harness !== state.harness) return false;
    if (!ignoreProject && state.selectedProject && r.project !== state.selectedProject) return false;
    if (!ignoreModel && state.selectedModel && r.model !== state.selectedModel) return false;
    if (!ignoreTier && state.selectedTier && r.tier !== state.selectedTier) return false;
    if (!ignoreDay && state.selectedDay && r.day !== state.selectedDay) return false;
    return true;
  });
}

function filterSessions() {
  const sessions = state.snapshot?.sessions || [];
  const cutoff = getCutoffMs();
  const q = state.sessionSearch.trim().toLowerCase();
  const matchingRecSids = new Set(filterRecords().map((r) => r.sessionId));
  const hasGranularFilter = Boolean(state.selectedModel || state.selectedTier || state.selectedDay);

  return sessions.filter((s) => {
    if (cutoff > 0 && Date.parse(s.lastAt || `${s.day}T23:59:59Z`) < cutoff) return false;
    if (state.harness !== "all" && s.harness !== state.harness) return false;
    if (state.selectedProject && s.project !== state.selectedProject) return false;
    if (hasGranularFilter && !matchingRecSids.has(s.sessionId)) return false;
    if (q) {
      const hay = `${s.project} ${s.primaryModel} ${s.sessionId} ${s.kind} ${s.memoryStatus}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderFilterStrip() {
  const strip = document.getElementById("filter-strip");
  const chips = document.getElementById("filter-chips");
  const active = [];
  if (state.selectedProject) active.push({ label: `${t(state.lang, "th_project")}: ${state.selectedProject}`, clear: () => { state.selectedProject = null; } });
  if (state.selectedModel) active.push({ label: `${t(state.lang, "th_rate_model")}: ${state.selectedModel}`, clear: () => { state.selectedModel = null; } });
  if (state.selectedTier) active.push({ label: `Tier: ${state.selectedTier}`, clear: () => { state.selectedTier = null; } });
  if (state.selectedDay) active.push({ label: `${t(state.lang, "th_date")}: ${state.selectedDay}`, clear: () => { state.selectedDay = null; } });

  if (!active.length) {
    strip.hidden = true;
    chips.innerHTML = "";
    return;
  }

  strip.hidden = false;
  chips.innerHTML = "";
  for (const item of active) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.innerHTML = `<span>${escapeHtml(item.label)}</span><span aria-hidden="true">×</span>`;
    btn.addEventListener("click", () => {
      item.clear();
      renderAll();
    });
    chips.appendChild(btn);
  }
}

function setBanner(msg, kind = "ok") {
  const el = document.getElementById("action-banner");
  if (!msg) {
    el.hidden = true;
    return;
  }
  el.className = `action-banner ${kind}`;
  el.textContent = msg;
  el.hidden = false;
}

// --- VIEW 1: OVERVIEW & TOKENS ---
function renderOverview() {
  const recs = filterRecords();
  let sumIn = 0, sumCache = 0, sumOut = 0, sumSteps = 0, fastSteps = 0;
  for (const r of recs) {
    sumIn += r.inputTokens;
    sumCache += r.cacheReadTokens;
    sumOut += r.outputTokens;
    sumSteps += r.steps;
    if (r.tier === "Fast") fastSteps += r.steps;
  }
  const totalTok = sumIn + sumCache + sumOut;
  const activeTok = sumIn + sumOut;
  const cacheHitPct = sumIn + sumCache > 0 ? (sumCache / (sumIn + sumCache)) * 100 : 0;
  const fastPct = sumSteps > 0 ? (fastSteps / sumSteps) * 100 : 0;
  const avgPerCall = sumSteps > 0 ? activeTok / sumSteps : 0;
  const fin = computeCostsAndSavings(recs);
  const isPt = state.lang === "pt";

  document.getElementById("overview-kpis").innerHTML = [
    kpiTile(
      "kpi_total_tokens",
      fmtNum(totalTok),
      isPt
        ? `${cacheHitPct.toFixed(1)}% via prompt cache (${fmtNum(sumCache)})`
        : `${cacheHitPct.toFixed(1)}% served from prompt cache (${fmtNum(sumCache)})`,
      "kpi_total_tokens",
      "ok"
    ),
    kpiTile(
      "kpi_active_tokens",
      fmtNum(activeTok),
      isPt ? `Entrada ${fmtNum(sumIn)} · Saída ${fmtNum(sumOut)}` : `In ${fmtNum(sumIn)} · Out ${fmtNum(sumOut)}`,
      "kpi_active_tokens"
    ),
    kpiTile(
      "kpi_tokens_saved",
      fmtNum(fin.totalSavedTok),
      isPt
        ? `≈ ${fmtMoney(fin.totalSavedUsd)} evitados (−${fin.netSavingsPct.toFixed(0)}%)`
        : `≈ ${fmtMoney(fin.totalSavedUsd)} saved (−${fin.netSavingsPct.toFixed(0)}%)`,
      "kpi_tokens_saved",
      "ok"
    ),
    kpiTile(
      "kpi_fast_offload",
      `${fastPct.toFixed(1)}%`,
      isPt
        ? `${fmtNum(fastSteps)} de ${fmtNum(sumSteps)} chamadas no tier Fast`
        : `${fmtNum(fastSteps)} of ${fmtNum(sumSteps)} calls on Fast tier`,
      "kpi_fast_offload"
    ),
    kpiTile(
      "kpi_calls",
      fmtNum(sumSteps),
      isPt ? `Média ${fmtNum(avgPerCall)} ativos / chamada` : `Avg ${fmtNum(avgPerCall)} active tok / call`,
      "kpi_calls"
    ),
  ].join("");

  // Time Series
  const dayMap = new Map();
  for (const r of filterRecords({ ignoreDay: true })) {
    let d = dayMap.get(r.day);
    if (!d) { d = { day: r.day, input: 0, cache: 0, output: 0, steps: 0 }; dayMap.set(r.day, d); }
    d.input += r.inputTokens;
    d.cache += r.cacheReadTokens;
    d.output += r.outputTokens;
    d.steps += r.steps;
  }
  const days = [...dayMap.values()].sort((a, b) => a.day.localeCompare(b.day));
  renderTimeSeriesChart(
    document.getElementById("chart-timeseries"),
    document.getElementById("timeseries-legend"),
    days,
    {
      metric: state.metric,
      selectedDay: state.selectedDay,
      onSelectDay: (day) => {
        state.selectedDay = state.selectedDay === day ? null : day;
        renderAll();
      },
      tooltip,
      legendLabels: {
        cache: t(state.lang, "leg_cache"),
        uncached: t(state.lang, "leg_uncached"),
        output: t(state.lang, "leg_output"),
        calls: t(state.lang, "metric_calls"),
      },
    }
  );

  // Model Mix Donut
  const modelMap = new Map();
  for (const r of filterRecords({ ignoreModel: true })) {
    let m = modelMap.get(r.model);
    if (!m) { m = { label: r.model, tier: r.tier, value: 0, steps: 0, inT: 0, cacheT: 0 }; modelMap.set(r.model, m); }
    m.value += metricValue(r);
    m.steps += r.steps;
    m.inT += r.inputTokens;
    m.cacheT += r.cacheReadTokens;
  }
  const models = [...modelMap.values()]
    .map((m) => ({ ...m, cacheHitPct: m.inT + m.cacheT > 0 ? (m.cacheT / (m.inT + m.cacheT)) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);
  const centerLbl = state.metric === "steps" ? t(state.lang, "metric_calls").toLowerCase() : state.metric === "active" ? (isPt ? "ativos" : "active tok") : (isPt ? "tokens" : "total tok");
  renderDonutChart(
    document.getElementById("chart-models-donut"),
    document.getElementById("chart-models-list"),
    models,
    {
      selectedModel: state.selectedModel,
      onSelectModel: (model) => {
        state.selectedModel = state.selectedModel === model ? null : model;
        renderAll();
      },
      tooltip,
      centerLabel: centerLbl,
    }
  );

  // Project Breakdown Bars
  const projMap = new Map();
  for (const r of filterRecords({ ignoreProject: true })) {
    let p = projMap.get(r.project);
    if (!p) { p = { key: r.project, label: r.project, value: 0, inT: 0, cacheT: 0, outT: 0, steps: 0 }; projMap.set(r.project, p); }
    p.value += metricValue(r);
    p.inT += r.inputTokens;
    p.cacheT += r.cacheReadTokens;
    p.outT += r.outputTokens;
    p.steps += r.steps;
  }
  const projItems = [...projMap.values()]
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
    .map((p) => {
      const hit = p.inT + p.cacheT > 0 ? ((p.cacheT / (p.inT + p.cacheT)) * 100).toFixed(0) : "0";
      return {
        ...p,
        meta: `${fmtNum(p.value)} · ${hit}% cache`,
        tooltipRows: [
          [t(state.lang, "leg_cache"), fmtNum(p.cacheT)],
          [t(state.lang, "leg_uncached"), fmtNum(p.inT)],
          [t(state.lang, "leg_output"), fmtNum(p.outT)],
          [t(state.lang, "metric_calls"), fmtNum(p.steps)],
        ],
      };
    });
  renderHorizontalBars(document.getElementById("chart-projects"), projItems, {
    selectedKey: state.selectedProject,
    onSelect: (proj) => {
      state.selectedProject = state.selectedProject === proj ? null : proj;
      renderAll();
    },
    tooltip,
  });

  // Tier Offload Bars
  const tierOrder = ["Frontier", "Balanced", "Fast"];
  const tierColors = { Frontier: "var(--s-cobalt)", Balanced: "var(--s-amber)", Fast: "var(--s-emerald)" };
  const tierMap = new Map(tierOrder.map((k) => [k, { key: k, label: `${k} Tier`, value: 0, steps: 0, inT: 0, cacheT: 0, outT: 0 }]));
  for (const r of filterRecords({ ignoreTier: true })) {
    const bucket = tierMap.get(r.tier) || tierMap.get("Balanced");
    bucket.value += metricValue(r);
    bucket.steps += r.steps;
    bucket.inT += r.inputTokens;
    bucket.cacheT += r.cacheReadTokens;
    bucket.outT += r.outputTokens;
  }
  const tierItems = [...tierMap.values()]
    .filter((x) => x.steps > 0)
    .map((x) => {
      const hit = x.inT + x.cacheT > 0 ? ((x.cacheT / (x.inT + x.cacheT)) * 100).toFixed(1) : "0.0";
      return {
        ...x,
        meta: `${fmtNum(x.value)} · ${fmtNum(x.steps)} · ${hit}% cache`,
        tooltipRows: [
          [t(state.lang, "metric_calls"), fmtNum(x.steps)],
          [t(state.lang, "kpi_active_tokens"), fmtNum(x.inT + x.outT)],
          [t(state.lang, "leg_cache"), fmtNum(x.cacheT)],
          ["Cache Hit", `${hit}%`],
        ],
      };
    });
  renderHorizontalBars(document.getElementById("chart-tiers"), tierItems, {
    selectedKey: state.selectedTier,
    onSelect: (tier) => {
      state.selectedTier = state.selectedTier === tier ? null : tier;
      renderAll();
    },
    tooltip,
    colorFn: (it) => tierColors[it.key] || SERIES_COLORS[0],
  });

  // Cross-Filtered Session Table
  const sessions = filterSessions();
  document.getElementById("sessions-table-sub").textContent = isPt
    ? `Exibindo ${sessions.length} sessão(ões) nos filtros ativos. Clique em uma linha para filtrar o projeto.`
    : `Showing ${sessions.length} session(s) matching current filters. Click a row to cross-filter its project.`;
  const tbody = document.getElementById("sessions-tbody");
  if (!sessions.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--fg-muted);padding:20px">${isPt ? "Nenhuma sessão corresponde aos filtros." : "No sessions match the active filters."}</td></tr>`;
    return;
  }
  tbody.innerHTML = sessions
    .slice(0, 80)
    .map((s) => {
      const active = s.inputTokens + s.outputTokens;
      const hit = s.inputTokens + s.cacheReadTokens > 0 ? ((s.cacheReadTokens / (s.inputTokens + s.cacheReadTokens)) * 100).toFixed(0) : "0";
      const memCls = s.memoryStatus === "Distilled" ? "ok" : s.memoryStatus === "RawStub" ? "warn" : "";
      return `
        <tr class="clickable" data-project="${escapeHtml(s.project)}">
          <td data-label="${escapeHtml(t(state.lang, "th_date"))}" class="mono">${escapeHtml(s.day)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_project"))}"><strong>${escapeHtml(s.project)}</strong><div class="meta-line">${escapeHtml(s.sessionId.slice(0, 12))}…</div></td>
          <td data-label="${escapeHtml(t(state.lang, "th_harness"))}"><span class="pill">${escapeHtml(s.harness)}</span> <span class="pill">${escapeHtml(s.kind)}</span></td>
          <td data-label="${escapeHtml(t(state.lang, "th_model"))}">${escapeHtml(s.primaryModel)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_active"))}" class="num mono">${fmtNum(active)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_cache"))}" class="num mono">${hit}%</td>
          <td data-label="${escapeHtml(t(state.lang, "th_steps"))}" class="num mono">${fmtNum(s.steps)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_memory"))}"><span class="pill ${memCls}">${escapeHtml(s.memoryStatus)}</span></td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("tr.clickable").forEach((tr) => {
    tr.addEventListener("click", () => {
      const p = tr.dataset.project;
      state.selectedProject = state.selectedProject === p ? null : p;
      renderAll();
    });
  });
}

// --- VIEW 2: COSTS & SAVINGS (DAILY LIVE QUOTES IN BRL / USD) ---
function renderCosts() {
  const recs = filterRecords();
  const fin = computeCostsAndSavings(recs);
  const pricing = state.snapshot.pricing || {};
  const isPt = state.lang === "pt";
  const altCurrency = state.currency === "BRL" ? "USD" : "BRL";
  const fxInput = document.getElementById("fx-rate-input");
  if (document.activeElement !== fxInput) fxInput.value = getFxRate().toFixed(2);

  document.getElementById("nav-costs-badge").textContent = fmtCompactMoney(fin.totalUsd);
  document.getElementById("pricing-source-meta").textContent = `${pricing.priceSource || "Snapshot"} · ${pricing.fxSource || "FX"} (${pricing.fxDate || pricing.date || "—"})`;

  document.getElementById("costs-kpis").innerHTML = [
    kpiTile(
      "kpi_spend",
      fmtMoney(fin.totalUsd),
      `${fmtMoney(fin.totalUsd, altCurrency)} · In ${fmtMoney(fin.inUsd)} · Out ${fmtMoney(fin.outUsd)}`,
      "kpi_spend"
    ),
    kpiTile(
      "kpi_savings_money",
      fmtMoney(fin.totalSavedUsd),
      isPt
        ? `${fmtMoney(fin.totalSavedUsd, altCurrency)} · ${fmtNum(fin.totalSavedTok)} tok economizados`
        : `${fmtMoney(fin.totalSavedUsd, altCurrency)} · ${fmtNum(fin.totalSavedTok)} tok avoided`,
      "kpi_savings_money",
      "ok"
    ),
    kpiTile(
      "kpi_baseline",
      fmtMoney(fin.baselineUsd),
      isPt
        ? `Economia líquida de ${fin.netSavingsPct.toFixed(1)}% no período`
        : `Net ${fin.netSavingsPct.toFixed(1)}% cost reduction`,
      "kpi_baseline",
      "ok"
    ),
    kpiTile(
      "kpi_quote",
      `1 USD = R$ ${getFxRate().toFixed(2)}`,
      `${pricing.isLive ? (isPt ? "Ao vivo" : "Live") : "Snapshot"} · ${pricing.fxDate || pricing.date || "—"}`,
      "kpi_quote",
      pricing.isLive ? "ok" : ""
    ),
  ].join("");

  // Daily Spend Time-Series
  const dayMap = new Map();
  for (const r of filterRecords({ ignoreDay: true })) {
    let d = dayMap.get(r.day);
    if (!d) { d = { day: r.day, inUsd: 0, cacheUsd: 0, outUsd: 0, totalUsd: 0, steps: 0 }; dayMap.set(r.day, d); }
    const c = recordCost(r);
    d.inUsd += c.inUsd;
    d.cacheUsd += c.cacheUsd;
    d.outUsd += c.outUsd;
    d.totalUsd += c.totalUsd;
    d.steps += r.steps;
  }
  const days = [...dayMap.values()].sort((a, b) => a.day.localeCompare(b.day));
  renderTimeSeriesChart(
    document.getElementById("chart-spend-timeseries"),
    document.getElementById("spend-timeseries-legend"),
    days,
    {
      selectedDay: state.selectedDay,
      onSelectDay: (day) => {
        state.selectedDay = state.selectedDay === day ? null : day;
        renderAll();
      },
      tooltip,
      formatVal: (usd) => fmtCompactMoney(usd),
      seriesConfig: [
        { key: "cacheUsd", label: t(state.lang, "leg_cache"), swatch: "sw-cobalt", color: "var(--s-cobalt)", infoKey: "term_cache_read" },
        { key: "inUsd", label: t(state.lang, "leg_uncached"), swatch: "sw-emerald", color: "var(--s-emerald)", infoKey: "term_uncached_input" },
        { key: "outUsd", label: t(state.lang, "leg_output"), swatch: "sw-amber", color: "var(--s-amber)", infoKey: "term_output" },
      ],
      tooltipBuilder: (d) => [
        `${d.day}`,
        [
          [isPt ? "Total do Dia" : "Day Total", `${fmtMoney(d.totalUsd)} (${fmtMoney(d.totalUsd, altCurrency)})`],
          [t(state.lang, "leg_uncached"), fmtMoney(d.inUsd)],
          [t(state.lang, "leg_cache"), fmtMoney(d.cacheUsd)],
          [t(state.lang, "leg_output"), fmtMoney(d.outUsd)],
          [t(state.lang, "metric_calls"), fmtNum(d.steps)],
        ],
      ],
    }
  );

  // Spend by Model Donut
  const modelMap = new Map();
  for (const r of filterRecords({ ignoreModel: true })) {
    let m = modelMap.get(r.model);
    if (!m) { m = { label: r.model, tier: r.tier, value: 0, steps: 0, inT: 0, cacheT: 0 }; modelMap.set(r.model, m); }
    const c = recordCost(r);
    m.value += c.totalUsd;
    m.steps += r.steps;
    m.inT += r.inputTokens;
    m.cacheT += r.cacheReadTokens;
  }
  const modelSpend = [...modelMap.values()]
    .map((m) => ({ ...m, cacheHitPct: m.inT + m.cacheT > 0 ? (m.cacheT / (m.inT + m.cacheT)) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);
  renderDonutChart(
    document.getElementById("chart-spend-donut"),
    document.getElementById("chart-spend-models-list"),
    modelSpend,
    {
      selectedModel: state.selectedModel,
      onSelectModel: (model) => {
        state.selectedModel = state.selectedModel === model ? null : model;
        renderAll();
      },
      tooltip,
      centerLabel: state.currency,
      formatVal: (usd) => fmtMoney(usd),
    }
  );

  // Spend by Project Bars
  const projMap = new Map();
  for (const r of filterRecords({ ignoreProject: true })) {
    let p = projMap.get(r.project);
    if (!p) { p = { key: r.project, label: r.project, value: 0, inUsd: 0, cacheUsd: 0, outUsd: 0, steps: 0 }; projMap.set(r.project, p); }
    const c = recordCost(r);
    p.value += c.totalUsd;
    p.inUsd += c.inUsd;
    p.cacheUsd += c.cacheUsd;
    p.outUsd += c.outUsd;
    p.steps += r.steps;
  }
  const projSpend = [...projMap.values()]
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
    .map((p) => ({
      ...p,
      meta: `${fmtMoney(p.value)} · ${fmtMoney(p.value, altCurrency)}`,
      tooltipRows: [
        [t(state.lang, "leg_uncached"), fmtMoney(p.inUsd)],
        [t(state.lang, "leg_cache"), fmtMoney(p.cacheUsd)],
        [t(state.lang, "leg_output"), fmtMoney(p.outUsd)],
        [t(state.lang, "metric_calls"), fmtNum(p.steps)],
      ],
    }));
  renderHorizontalBars(document.getElementById("chart-spend-projects"), projSpend, {
    selectedKey: state.selectedProject,
    onSelect: (proj) => {
      state.selectedProject = state.selectedProject === proj ? null : proj;
      renderAll();
    },
    tooltip,
  });

  // Savings Breakdown Bars
  const savingsItems = [
    {
      key: "cache",
      label: isPt ? "Reuso de Prompt Cache" : "Prompt Cache Reuse",
      value: Math.max(0.001, fin.cacheSavedUsd),
      meta: `${fmtMoney(fin.cacheSavedUsd)} · ${fmtNum(fin.cacheSavedTok)} tok`,
      color: "var(--s-cobalt)",
      tooltipRows: [
        [isPt ? "Economia" : "Saved", `${fmtMoney(fin.cacheSavedUsd)} (${fmtMoney(fin.cacheSavedUsd, altCurrency)})`],
        [isPt ? "Tokens equivalentes" : "Equiv. tokens", fmtNum(fin.cacheSavedTok)],
      ],
    },
    {
      key: "tier",
      label: isPt ? "Offload p/ Fast & Balanced" : "Fast & Balanced Tier Offload",
      value: Math.max(0.001, fin.tierSavedUsd),
      meta: `${fmtMoney(fin.tierSavedUsd)} · ${fmtNum(fin.offloadedSteps)} ${isPt ? "chamadas" : "calls"}`,
      color: "var(--s-emerald)",
      tooltipRows: [
        [isPt ? "Economia vs Frontier" : "Saved vs Frontier", `${fmtMoney(fin.tierSavedUsd)} (${fmtMoney(fin.tierSavedUsd, altCurrency)})`],
        [isPt ? "Chamadas fora do Frontier" : "Non-Frontier calls", fmtNum(fin.offloadedSteps)],
      ],
    },
    {
      key: "slash",
      label: isPt ? `Skills Só-Barra 0-tok (${fin.slashOnlyCount})` : `Zero-Token Slash Skills (${fin.slashOnlyCount})`,
      value: Math.max(0.001, fin.slashSavedUsd),
      meta: `${fmtMoney(fin.slashSavedUsd)} · ${fmtNum(fin.slashSavedTok)} tok`,
      color: "var(--s-amber)",
      tooltipRows: [
        [isPt ? "Skills só-barra ativas" : "Slash-only skills", String(fin.slashOnlyCount)],
        [isPt ? "Tokens nunca injetados" : "Prompt tokens avoided", fmtNum(fin.slashSavedTok)],
        [isPt ? "Economia estimada" : "Est. savings", fmtMoney(fin.slashSavedUsd)],
      ],
    },
    {
      key: "codegraph",
      label: isPt ? "Grafo de Código Local (explore / impact)" : "Local Code Graph (explore / impact)",
      value: Math.max(0.001, fin.cgSavedUsd),
      meta: fin.cgQueries > 0
        ? `${fmtMoney(fin.cgSavedUsd)} · ${fmtNum(fin.cgAvoidedTok)} tok (${fin.cgQueries} ${isPt ? "consultas" : "queries"})`
        : (isPt ? (fin.cgInstalled ? "Instalado · 0 consultas no período" : "Não instalado") : (fin.cgInstalled ? "Installed · 0 queries in window" : "Not installed")),
      color: "var(--primary)",
      tooltipRows: [
        [isPt ? "Consultas no período" : "Queries in window", String(fin.cgQueries)],
        [isPt ? "Tokens de leitura evitados" : "Full-file read tokens avoided", fmtNum(fin.cgAvoidedTok)],
        [isPt ? "Economia estimada" : "Est. savings", fmtMoney(fin.cgSavedUsd)],
      ],
    },
    {
      key: "noise",
      label: isPt ? "Ruído Bloqueado no ai-memory" : "ai-memory Ingest Noise Blocked",
      value: Math.max(0.001, fin.totalSavedUsd * 0.08),
      meta: isPt ? `${fmtNum(fin.droppedNoise)} eventos descartados (0 tok)` : `${fmtNum(fin.droppedNoise)} events dropped (0 tok)`,
      color: "var(--s-steel)",
      tooltipRows: [
        [isPt ? "Eventos bloqueados" : "Events blocked", fmtNum(fin.droppedNoise)],
        [isPt ? "Custo de IA" : "AI token cost", "0"],
      ],
    },
  ];
  renderHorizontalBars(document.getElementById("chart-savings-breakdown"), savingsItems, {
    selectedKey: null,
    onSelect: () => {},
    tooltip,
    colorFn: (it) => it.color,
  });

  // Editable Daily Model Pricing Table
  const seenModels = new Map();
  for (const r of state.snapshot.records || []) {
    if (!seenModels.has(r.model)) seenModels.set(r.model, r.tier);
  }
  const filteredSpendByModel = new Map(modelSpend.map((m) => [m.label, m.value]));
  const sortedNames = [...seenModels.keys()].sort((a, b) => (filteredSpendByModel.get(b) || 0) - (filteredSpendByModel.get(a) || 0));

  const ptbody = document.getElementById("pricing-tbody");
  ptbody.innerHTML = sortedNames
    .map((name) => {
      const tier = seenModels.get(name);
      const rate = getRateForModel(name, tier);
      const spend = filteredSpendByModel.get(name) || 0;
      const badgeCls = rate.matchType === "live-exact" ? "ok" : rate.matchType === "custom" ? "accent" : "warn";
      const badgeLbl =
        rate.matchType === "live-exact"
          ? "Live Exact"
          : rate.matchType === "custom"
            ? (isPt ? "Editado" : "Custom")
            : rate.matchType === "baseline"
              ? "Verified"
              : `Family (${rate.resolvedFrom})`;
      return `
        <tr data-model="${escapeHtml(name)}" data-tier="${escapeHtml(tier)}">
          <td data-label="${escapeHtml(t(state.lang, "th_rate_model"))}"><strong>${escapeHtml(name)}</strong> <span class="pill">${escapeHtml(tier)}</span></td>
          <td data-label="${escapeHtml(t(state.lang, "th_rate_source"))}"><span class="pill ${badgeCls}">${escapeHtml(badgeLbl)}</span></td>
          <td data-label="${escapeHtml(t(state.lang, "th_rate_in"))}" class="num"><input type="number" class="rate-input" data-field="in1M" step="0.05" min="0" value="${rate.in1M}" aria-label="${escapeHtml(name)} input rate" /></td>
          <td data-label="${escapeHtml(t(state.lang, "th_rate_cache"))}" class="num"><input type="number" class="rate-input" data-field="cache1M" step="0.01" min="0" value="${rate.cache1M}" aria-label="${escapeHtml(name)} cache rate" /></td>
          <td data-label="${escapeHtml(t(state.lang, "th_rate_out"))}" class="num"><input type="number" class="rate-input" data-field="out1M" step="0.1" min="0" value="${rate.out1M}" aria-label="${escapeHtml(name)} output rate" /></td>
          <td data-label="${escapeHtml(t(state.lang, "th_rate_spend"))}" class="num mono"><strong>${escapeHtml(fmtMoney(spend))}</strong><div class="meta-line">${escapeHtml(fmtMoney(spend, altCurrency))}</div></td>
        </tr>
      `;
    })
    .join("");

  ptbody.querySelectorAll("input.rate-input").forEach((inp) => {
    inp.addEventListener("change", () => {
      const tr = inp.closest("tr");
      const model = tr.dataset.model;
      const tier = tr.dataset.tier;
      const current = getRateForModel(model, tier);
      const val = Number(inp.value);
      if (!Number.isFinite(val) || val < 0) return;
      state.overrides.models[model] = {
        in1M: current.in1M,
        cache1M: current.cache1M,
        out1M: current.out1M,
        [inp.dataset.field]: val,
      };
      saveOverrides();
      renderOverview();
      renderCosts();
      renderPerformance();
    });
  });
}

// --- VIEW 3: PERFORMANCE ASSESSMENT & IMPACT RANKING ---
function clamp(v, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, v));
}

function renderPerformance() {
  const isPt = state.lang === "pt";
  const recs = filterRecords();
  const sessions = filterSessions();
  const fin = computeCostsAndSavings(recs);
  const env = state.snapshot.environment;
  const mem = state.snapshot.aiMemory;
  const disk = env.disk;

  let sumIn = 0, sumCache = 0, sumOut = 0, sumSteps = 0, fastSteps = 0, balSteps = 0;
  for (const r of recs) {
    sumIn += r.inputTokens;
    sumCache += r.cacheReadTokens;
    sumOut += r.outputTokens;
    sumSteps += r.steps;
    if (r.tier === "Fast") fastSteps += r.steps;
    else if (r.tier === "Balanced") balSteps += r.steps;
  }

  const nonFrontierSteps = fastSteps + balSteps;
  const cacheHitPct = sumIn + sumCache > 0 ? (sumCache / (sumIn + sumCache)) * 100 : 0;
  const fastPct = sumSteps > 0 ? (fastSteps / sumSteps) * 100 : 0;
  const nonFrontierPct = sumSteps > 0 ? (nonFrontierSteps / sumSteps) * 100 : 0;
  const avgActivePerCall = sumSteps > 0 ? (sumIn + sumOut) / sumSteps : 0;
  const avgOutPerCall = sumSteps > 0 ? sumOut / sumSteps : 0;
  const outSharePct = fin.totalUsd > 0 ? (fin.outUsd / fin.totalUsd) * 100 : 0;
  const heavySessions = sessions.filter((s) => s.steps >= 40 || (s.steps > 0 && (s.inputTokens + s.outputTokens) / s.steps > 35000));

  const totalSkills = env.plugins.reduce((s, p) => s + p.skills, 0);
  const slashSkills = env.plugins.reduce((s, p) => s + p.slashOnly, 0);
  const slashPct = totalSkills > 0 ? (slashSkills / totalSkills) * 100 : 0;
  const autoSkills = Math.max(0, totalSkills - slashSkills);
  const ruleTokens = env.rules.reduce((s, r) => s + r.estTokens, 0);
  const toolsOk = env.toolchain.filter((x) => x.status === "ok").length;
  const toolsPct = env.toolchain.length > 0 ? (toolsOk / env.toolchain.length) * 100 : 0;
  const hasGh = env.toolchain.some((x) => x.name === "gh" && x.status === "ok");

  const ingTotal = (mem.ingest.accepted || 0) + (mem.ingest.droppedByPolicy || 0);
  const noiseDropPct = ingTotal > 0 ? (mem.ingest.droppedByPolicy / ingTotal) * 100 : 0;

  // Transparent benchmark savings for structural measures (vs unoptimized baselines)
  const avgInRate = sumSteps > 0 ? Math.max(1.5, fin.inUsd / Math.max(0.001, sumIn / 1e6)) : 3.0;
  const leanRulesSavedTok = Math.max(0, 6000 - ruleTokens) * sumSteps;
  const leanRulesSavedUsd = (leanRulesSavedTok / 1e6) * avgInRate * 0.2; // cache-adjusted
  const cliVsMcpSavedTok = (hasGh ? 4200 : 0) * sumSteps;
  const cliVsMcpSavedUsd = (cliVsMcpSavedTok / 1e6) * avgInRate * 0.2;

  // Component scores (0-100)
  const sCache = Math.round(clamp((cacheHitPct / 90) * 100));
  const sOffload = Math.round(clamp((nonFrontierPct / 35) * 100));
  const sCompact = sumSteps === 0 ? 100 : Math.round(avgActivePerCall <= 20000 ? 100 : clamp(100 - (avgActivePerCall - 20000) / 300));
  const sSlash = Math.round(clamp((slashPct / 55) * 100));
  const sRules = Math.round(ruleTokens <= 2000 ? 100 : clamp(100 - (ruleTokens - 2000) / 50));
  const sOut = sumSteps === 0 ? 100 : Math.round(avgOutPerCall <= 1800 ? 100 : clamp(100 - (avgOutPerCall - 1800) / 25));
  const sCli = Math.round(clamp(toolsPct * 0.7 + Math.min(30, env.hooks.length * 10)));
  const sMem = mem.online
    ? Math.round(clamp((noiseDropPct / 40) * 55 + (mem.derived.missingEmbeddings === 0 ? 25 : 5) + (mem.derived.llmStatus === "disabled" ? 20 : 10)))
    : 20;
  const sCodeGraph = fin.cgInstalled
    ? (fin.cgQueries > 0 ? Math.round(clamp(55 + Math.min(45, fin.cgQueries * 12))) : 50)
    : 0;

  const overallScore = Math.round(sCache * 0.24 + sOffload * 0.24 + sCompact * 0.14 + sSlash * 0.14 + sRules * 0.09 + ((sCli + sMem) / 2) * 0.09 + sCodeGraph * 0.06);
  const badge = document.getElementById("nav-perf-badge");
  if (badge) badge.textContent = `${overallScore}/100`;

  // Estimate extra savings if non-Frontier offload rises from current % to 35%
  const targetOffloadGap = Math.max(0, 0.35 - nonFrontierPct / 100);
  const extraOffloadUsd = fin.totalUsd * targetOffloadGap * 0.55;

  const levers = [
    {
      id: "cache",
      name: isPt ? "Prompt Cache & Estabilidade de Contexto" : "Prompt Caching & Context Stability",
      sub: isPt ? "Reuso de memória rápida no provedor (90–95% mais barato)" : "Warm provider prompt cache reuse (90–95% cheaper)",
      live: `${cacheHitPct.toFixed(1)}% hit`,
      target: "≥ 85%",
      impactUsd: fin.cacheSavedUsd,
      impactText: `${fmtMoney(fin.cacheSavedUsd)} · ${fmtNum(fin.cacheSavedTok)} tok`,
      score: sCache,
      view: "costs",
    },
    {
      id: "offload",
      name: isPt ? "Offload Seletivo (Fast / Balanced / Worker Local)" : "Selective Offload (Fast / Balanced / Local Worker)",
      sub: isPt ? "Delegar loops >15 linhas & buscas paralelas — nunca edições <15 linhas" : "Offload >15-line build/test loops & parallel scans — keep <15-line edits inline",
      live: `${nonFrontierPct.toFixed(1)}% (${fastPct.toFixed(1)}% Fast)`,
      target: "≥ 35%",
      impactUsd: fin.tierSavedUsd,
      impactText: `${fmtMoney(fin.tierSavedUsd)} · ${fmtNum(nonFrontierSteps)} ${isPt ? "chamadas" : "calls"}`,
      score: sOffload,
      view: "overview",
    },
    {
      id: "slash",
      name: isPt ? "Skills Só-Barra (0 Tokens Fixos)" : "Zero-Token Slash-Only Skills",
      sub: "disable-model-invocation: true",
      live: `${slashSkills}/${totalSkills} (${slashPct.toFixed(0)}%)`,
      target: "≥ 55%",
      impactUsd: fin.slashSavedUsd,
      impactText: `${fmtMoney(fin.slashSavedUsd)} · ${fmtNum(fin.slashSavedTok)} tok`,
      score: sSlash,
      view: "environment",
    },
    {
      id: "rules",
      name: isPt ? "Regras Globais Enxutas (AGENTS.md / CLAUDE.md)" : "Lean Global Rules (AGENTS.md / CLAUDE.md)",
      sub: isPt ? "Orçamento fixo vs. regra monolítica (6K tok)" : "Fixed turn budget vs. bloated 6K-tok rules",
      live: `~${fmtNum(ruleTokens)} tok/turn`,
      target: "≤ 2.0K",
      impactUsd: leanRulesSavedUsd,
      impactText: `~${fmtNum(leanRulesSavedTok)} tok (${isPt ? "est." : "est."})`,
      score: sRules,
      view: "environment",
    },
    {
      id: "cli",
      name: isPt ? "CLI-First (gh, rg, fd, ruff, biome) + Hooks 0-tok" : "CLI-First Toolchain + Deterministic Hooks (0 tok)",
      sub: isPt ? `${toolsOk}/${env.toolchain.length} CLIs + ${env.hooks.length} hooks (sem GitHub MCP)` : `${toolsOk}/${env.toolchain.length} CLIs + ${env.hooks.length} hooks (0 heavy MCP)`,
      live: `${toolsOk}/${env.toolchain.length} · ${env.hooks.length} hooks`,
      target: "100%",
      impactUsd: cliVsMcpSavedUsd,
      impactText: hasGh ? `~${fmtNum(cliVsMcpSavedTok)} tok vs MCP` : (isPt ? "Instalar gh CLI" : "Install gh CLI"),
      score: sCli,
      view: "environment",
    },
    {
      id: "compact",
      name: isPt ? "Compactação de Contexto (/compact + auto-pilot)" : "Context Compaction (/compact + auto-pilot)",
      sub: isPt ? `${heavySessions.length} sessão(ões) pesada(s) detectada(s)` : `${heavySessions.length} heavy session(s) detected`,
      live: `${fmtNum(avgActivePerCall)} / call`,
      target: "≤ 20K",
      impactUsd: Math.max(0, fin.inUsd * 0.2),
      impactText: isPt ? `Entrada nova: ${fmtMoney(fin.inUsd)}` : `Uncached in: ${fmtMoney(fin.inUsd)}`,
      score: sCompact,
      view: "overview",
    },
    {
      id: "ponytail",
      name: isPt ? "Concisão de Output (Modo Ponytail)" : "Output Conciseness (Ponytail Mode)",
      sub: isPt ? `Saída representa ${outSharePct.toFixed(0)}% do valor simulado (5× Input)` : `Output is ${outSharePct.toFixed(0)}% of simulated value (5× Input)`,
      live: `${fmtNum(avgOutPerCall)} out/call`,
      target: "≤ 1.8K",
      impactUsd: fin.outUsd * 0.15,
      impactText: isPt ? `Saída: ${fmtMoney(fin.outUsd)}` : `Output: ${fmtMoney(fin.outUsd)}`,
      score: sOut,
      view: "costs",
    },
    {
      id: "codegraph",
      name: isPt ? "Grafo de Código Local (explore / impact · 0-MCP)" : "Local Code Graph (explore / impact · 0-MCP)",
      sub: fin.cgInstalled
        ? (isPt ? `${fin.cgRepos} repo(s) medido(s) · 1 chamada substitui loops grep/Read` : `${fin.cgRepos} repo(s) measured · 1 call replaces grep/Read loops`)
        : (isPt ? "Rode setup --apply para instalar globalmente" : "Run setup --apply to install globally"),
      live: fin.cgQueries > 0 ? `${fin.cgQueries} ${isPt ? "consultas" : "queries"}` : (fin.cgInstalled ? (isPt ? "Pronto (0 uso)" : "Ready (0 uses)") : "Offline"),
      target: isPt ? "≥ 4/período" : "≥ 4/window",
      impactUsd: fin.cgSavedUsd,
      impactText: fin.cgQueries > 0 ? `${fmtMoney(fin.cgSavedUsd)} · ${fmtNum(fin.cgAvoidedTok)} tok` : (isPt ? "0 tok medidos ainda" : "0 tok measured yet"),
      score: sCodeGraph,
      view: "environment",
    },
    {
      id: "memory",
      name: isPt ? "ai-memory Local + Filtro de Ruído na Ingestão" : "ai-memory Local + Ingest Noise Policy",
      sub: isPt ? `CPU 384d (llm: ${mem.derived.llmStatus}) · ${mem.derived.missingEmbeddings} pend.` : `CPU 384d (llm: ${mem.derived.llmStatus}) · ${mem.derived.missingEmbeddings} missing`,
      live: mem.online ? `${noiseDropPct.toFixed(1)}% ${isPt ? "filtrado" : "blocked"}` : "Offline",
      target: "≥ 35%",
      impactUsd: 0.01,
      impactText: isPt ? `${mem.ingest.droppedByPolicy} eventos descartados · 0 tok LLM` : `${mem.ingest.droppedByPolicy} events dropped · 0 LLM tok`,
      score: sMem,
      view: "memory",
    },
  ].sort((a, b) => b.impactUsd - a.impactUsd);

  const winner = levers[0];
  const biggestGap = [...levers].sort((a, b) => a.score - b.score)[0];

  // Top 4 KPIs
  document.getElementById("perf-kpis").innerHTML = [
    kpiTile(
      "kpi_perf_score",
      `${overallScore}<span style="font-size:0.95rem;color:var(--fg-muted);font-weight:500"> / 100</span>`,
      overallScore >= 80
        ? (isPt ? "Ambiente altamente otimizado" : "Highly optimized setup")
        : overallScore >= 60
          ? (isPt ? "Bom — ganhos claros em aberto abaixo" : "Good — clear upside available below")
          : (isPt ? "Grande potencial de economia imediata" : "High immediate optimization upside"),
      "kpi_perf_score",
      overallScore >= 80 ? "ok" : "warn"
    ),
    kpiTile(
      "kpi_perf_winner",
      escapeHtml(winner.name.split(" (")[0].split(" &")[0]),
      `${winner.live} · ${winner.impactText}`,
      "kpi_perf_winner",
      "ok"
    ),
    kpiTile(
      "kpi_perf_gap",
      escapeHtml(biggestGap.name.split(" (")[0].split(" &")[0]),
      `${biggestGap.live} (meta ${biggestGap.target}) · score ${biggestGap.score}/100`,
      "kpi_perf_gap",
      biggestGap.score >= 80 ? "ok" : "warn"
    ),
    kpiTile(
      "kpi_perf_intensity",
      `${fmtNum(avgActivePerCall)} <span style="font-size:0.9rem;color:var(--fg-muted);font-weight:500">/ call</span>`,
      isPt
        ? `Output médio ${fmtNum(avgOutPerCall)} (${outSharePct.toFixed(0)}% do custo)`
        : `Avg output ${fmtNum(avgOutPerCall)} (${outSharePct.toFixed(0)}% of cost)`,
      "kpi_perf_intensity",
      avgActivePerCall <= 20000 && avgOutPerCall <= 1800 ? "ok" : "warn"
    ),
  ].join("");

  // Historical Day-by-Day Performance Points (ignoreDay so user sees full timeline)
  const dayMap = new Map();
  for (const r of filterRecords({ ignoreDay: true })) {
    let d = dayMap.get(r.day);
    if (!d) d = { day: r.day, inT: 0, caT: 0, outT: 0, steps: 0, nonFront: 0, fast: 0, usd: 0, cSav: 0, tSav: 0 };
    const c = recordCost(r);
    d.inT += r.inputTokens;
    d.caT += r.cacheReadTokens;
    d.outT += r.outputTokens;
    d.steps += r.steps;
    if (r.tier === "Fast") { d.fast += r.steps; d.nonFront += r.steps; }
    else if (r.tier === "Balanced") d.nonFront += r.steps;
    d.usd += c.totalUsd;
    d.cSav += c.cacheSavedUsd;
    d.tSav += c.tierSavedUsd;
    dayMap.set(r.day, d);
  }

  const envBaseScore = sSlash * 0.15 + sRules * 0.1 + ((sCli + sMem) / 2) * 0.1;
  const dailyPts = [...dayMap.values()]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((d) => {
      const cHit = d.inT + d.caT > 0 ? (d.caT / (d.inT + d.caT)) * 100 : 0;
      const off = d.steps > 0 ? (d.nonFront / d.steps) * 100 : 0;
      const avgAct = d.steps > 0 ? (d.inT + d.outT) / d.steps : 0;
      const avgOut = d.steps > 0 ? d.outT / d.steps : 0;
      const dScore = Math.round(
        clamp((cHit / 90) * 100) * 0.25 +
        clamp((off / 35) * 100) * 0.25 +
        (avgAct <= 20000 ? 100 : clamp(100 - (avgAct - 20000) / 300)) * 0.15 +
        envBaseScore
      );
      return { day: d.day, score: dScore, cacheHit: cHit, offload: off, avgActive: avgAct, avgOut, steps: d.steps, cSav: d.cSav, tSav: d.tSav };
    });

  // Sync trend selector pills
  document.querySelectorAll("#perf-trend-group button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.trend === state.perfTrend));
  });

  const trendCfg = {
    score: {
      valueKey: "score",
      color: "var(--primary)",
      targetVal: 80,
      targetLabel: isPt ? "Meta 80" : "Target 80",
      yMaxFixed: 100,
      formatVal: (v) => `${Math.round(v)}`,
    },
    cache: {
      valueKey: "cacheHit",
      color: "var(--s-cobalt)",
      targetVal: 85,
      targetLabel: isPt ? "Meta 85%" : "Target 85%",
      yMaxFixed: 100,
      formatVal: (v) => `${v.toFixed(0)}%`,
    },
    offload: {
      valueKey: "offload",
      color: "var(--s-emerald)",
      targetVal: 35,
      targetLabel: isPt ? "Meta 35%" : "Target 35%",
      yMaxFixed: 100,
      formatVal: (v) => `${v.toFixed(0)}%`,
    },
    intensity: {
      valueKey: "avgActive",
      secondaryKey: "avgOut",
      color: "var(--s-coral)",
      secondaryColor: "var(--s-amber)",
      targetVal: 20000,
      targetLabel: isPt ? "Meta ≤ 20K" : "Target ≤ 20K",
      yMaxFixed: null,
      formatVal: (v) => fmtNum(v),
    },
  }[state.perfTrend];

  renderTrendChart(document.getElementById("chart-perf-trend"), dailyPts, {
    ...trendCfg,
    selectedDay: state.selectedDay,
    onSelectDay: (day) => {
      state.selectedDay = state.selectedDay === day ? null : day;
      renderAll();
    },
    tooltip,
    tooltipBuilder: (p) => [
      p.day,
      [
        [isPt ? "Score Eficiência" : "Efficiency Score", `${p.score} / 100`],
        ["Cache Hit", `${p.cacheHit.toFixed(1)}%`],
        ["Fast/Bal Offload", `${p.offload.toFixed(1)}%`],
        [isPt ? "Ativos / chamada" : "Active / call", fmtNum(p.avgActive)],
        [isPt ? "Output / chamada" : "Output / call", fmtNum(p.avgOut)],
        [isPt ? "Economia Cache" : "Cache Saved", fmtMoney(p.cSav)],
      ],
    ],
  });

  // Live Ranked Table
  const tbody = document.getElementById("perf-rank-tbody");
  tbody.innerHTML = levers
    .map((lv, idx) => {
      const cls = lv.score >= 80 ? "ok" : lv.score >= 55 ? "warn" : "err";
      const statusTxt =
        lv.score >= 80
          ? (isPt ? "Excelente" : "Strong")
          : lv.score >= 55
            ? (isPt ? "Atenção" : "Watch")
            : (isPt ? "Melhorar" : "Opportunity");
      const barColor = lv.score >= 80 ? "var(--ok)" : lv.score >= 55 ? "var(--warn)" : "var(--err)";
      return `
        <tr class="clickable" data-jump-view="${escapeHtml(lv.view)}">
          <td data-label="#" class="mono"><strong>#${idx + 1}</strong></td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_tech"))}"><strong>${escapeHtml(lv.name)}</strong><div class="meta-line">${escapeHtml(lv.sub)}</div></td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_live"))}" class="mono">${escapeHtml(lv.live)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_target"))}" class="mono" style="white-space:nowrap">${escapeHtml(lv.target)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_impact"))}" class="mono">${escapeHtml(lv.impactText)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_score"))}" class="num">
            <span class="score-cell"><span class="mini-bar"><span class="mini-bar-fill" style="width:${lv.score}%;background:${barColor}"></span></span><span class="mono">${lv.score}</span></span>
          </td>
          <td data-label="${escapeHtml(t(state.lang, "th_perf_status"))}"><span class="pill ${cls}">${escapeHtml(statusTxt)}</span></td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("tr.clickable").forEach((tr) => {
    tr.addEventListener("click", () => setView(tr.dataset.jumpView, true));
  });

  // Dynamic Improvement Opportunities
  const opps = [];
  if (nonFrontierPct < 35 && sumSteps > 0) {
    opps.push({
      severity: "err",
      badge: isPt ? `Potencial +${fmtMoney(extraOffloadUsd)}` : `Upside +${fmtMoney(extraOffloadUsd)}`,
      title: isPt
        ? `Aumentar Offload Seletivo em loops pesados (hoje ${nonFrontierPct.toFixed(1)}% vs. meta 35%)`
        : `Increase Selective Offload on heavy loops (currently ${nonFrontierPct.toFixed(1)}% vs. 35% target)`,
      body: isPt
        ? `${fmtNum(sumSteps - nonFrontierSteps)} de ${fmtNum(sumSteps)} chamadas rodaram no Frontier. Evite comitês multi-agente em tarefas pequenas (<15 linhas ficam no Frontier), mas delegue loops iterativos de código/teste (>15 linhas), buscas paralelas e polimento [SHOULD-FIX] para Flash/Haiku ou GPU local (/local-worker).`
        : `${fmtNum(sumSteps - nonFrontierSteps)} of ${fmtNum(sumSteps)} calls ran on Frontier. Avoid multi-agent committees on small edits (<15 lines stay on Frontier), but delegate iterative build/test loops (>15 lines), parallel scans, and [SHOULD-FIX] polish to Flash/Haiku or a local GPU (/local-worker).`,
      action: isPt ? "Ação: delegação seletiva com Flash/Haiku ou /local-worker (sem cortar rigor de auditoria)" : "Action: selective delegation via Flash/Haiku or /local-worker (never cut audit rigor)",
    });
  }
  if (avgActivePerCall > 20000 || heavySessions.length > 0) {
    opps.push({
      severity: "warn",
      badge: isPt ? `${heavySessions.length} sessões pesadas` : `${heavySessions.length} heavy sessions`,
      title: isPt
        ? `Reduzir intensidade por chamada com /compact mais cedo (${fmtNum(avgActivePerCall)} vs. meta ≤ 20K)`
        : `Lower active tokens/call with earlier /compact (${fmtNum(avgActivePerCall)} vs. ≤ 20K target)`,
      body: isPt
        ? `Sessões muito longas sem compactação geram picos de Entrada Nova (${fmtMoney(fin.inUsd)} no período). Compactar quando o auto-pilot avisar mantém o contexto afiado e mais barato.`
        : `Long uncompacted sessions cause Uncached Input spikes (${fmtMoney(fin.inUsd)} in window). Running /compact when auto-pilot warns keeps prompts lean and accurate.`,
      action: isPt ? "Ação: rodar /compact ao mudar de fase ou acima de ~25 turnos" : "Action: run /compact between task phases or past ~25 turns",
    });
  }
  if (avgOutPerCall > 1800 && sumSteps > 0) {
    opps.push({
      severity: "warn",
      badge: `${outSharePct.toFixed(0)}% ${isPt ? "do valor" : "of cost"}`,
      title: isPt
        ? `Conter volume médio de Output (${fmtNum(avgOutPerCall)} tok/chamada vs. meta ≤ 1.8K)`
        : `Trim average Output volume (${fmtNum(avgOutPerCall)} tok/call vs. ≤ 1.8K target)`,
      body: isPt
        ? `Tokens de Saída custam ~5× mais caro que Entrada e já representam ${fmtMoney(fin.outUsd)} (${outSharePct.toFixed(0)}% do valor simulado). Prefira patches cirúrgicos (edit_file) e resumos curtos — mas nunca corte rigor de auditoria ou testes (evite Vazamento de Economia).`
        : `Output tokens cost ~5× Input and represent ${fmtMoney(fin.outUsd)} (${outSharePct.toFixed(0)}% of simulated value). Prefer surgical patches and concise prose — never cut audit rigor or regression tests (avoid Thrift Leakage).`,
      action: isPt ? "Ação: manter Ponytail ativo e evitar gerar .md ou resumos longos sem necessidade" : "Action: keep Ponytail active and avoid unsolicited markdown or verbose summaries",
    });
  }
  if (autoSkills > 18) {
    opps.push({
      severity: "warn",
      badge: `${autoSkills} auto-loaded`,
      title: isPt
        ? `Avaliar conversão de skills pouco usadas para só-barra (${autoSkills} carregadas automaticamente)`
        : `Review converting rarely used skills to slash-only (${autoSkills} auto-indexed)`,
      body: isPt
        ? `${slashSkills} de ${totalSkills} skills já custam 0 tokens fixos, mas ainda há ${autoSkills} skills indexadas em todo turno. Marcar fluxos eventuais com disable-model-invocation: true reduz ainda mais o custo fixo.`
        : `${slashSkills} of ${totalSkills} skills already cost 0 fixed tokens, while ${autoSkills} stay auto-indexed every turn. Adding disable-model-invocation: true to occasional skills shrinks fixed prompt overhead.`,
      action: isPt ? "Ação: inspecionar plugins em Ambiente & Stack (#environment)" : "Action: review plugin breakdown in Environment & Stack (#environment)",
    });
  }
  if (disk.pendingUserDistill > 0 || disk.rawStubCount > 5) {
    opps.push({
      severity: "warn",
      badge: isPt ? `${disk.pendingUserDistill} pendentes · ${disk.rawStubCount} stubs` : `${disk.pendingUserDistill} pending · ${disk.rawStubCount} stubs`,
      title: isPt
        ? `Destilar sessões antigas para o ai-memory (libera memória e espaço em disco)`
        : `Distill older sessions into ai-memory (improves recall & unlocks safe cleanup)`,
      body: isPt
        ? `Existem ${disk.pendingUserDistill} sessão(ões) pendente(s) e ${disk.rawStubCount} raw stub(s). Destilar com subagente Flash converte MBs de log bruto em notas compactas pesquisáveis e libera a limpeza segura Tier B.`
        : `${disk.pendingUserDistill} pending session(s) and ${disk.rawStubCount} raw stub(s) found. Distilling via a Flash subagent turns multi-MB logs into compact searchable notes and unlocks Tier B cleanup.`,
      action: "node scripts/extract-session-digest.mjs --pending",
    });
  }
  if (fin.cgInstalled && fin.cgQueries === 0 && sumSteps > 0) {
    opps.push({
      severity: "warn",
      badge: isPt ? "0 consultas" : "0 queries",
      title: isPt
        ? "Ativar Grafo de Código Local nos seus repositórios ativos (.codegraph/graph.json)"
        : "Activate Local Code Graph in active repositories (.codegraph/graph.json)",
      body: isPt
        ? "O code-graph.mjs já está instalado globalmente, mas ainda não registrou consultas neste período. Indexar um repo 1 vez (~250 ms) faz o auto-pilot acionar explore/impact automaticamente em perguntas de arquitetura, fluxo e impacto."
        : "code-graph.mjs is installed globally but logged 0 queries in this window. Indexing a repo once (~250ms) lets auto-pilot auto-route explore/impact on architecture, flow & blast-radius questions.",
      action: "node ~/.gemini/config/scripts/code-graph.mjs index .",
    });
  }
  if (cacheHitPct < 85 && sumSteps > 0) {
    opps.push({
      severity: "err",
      badge: `${cacheHitPct.toFixed(1)}% hit`,
      title: isPt
        ? `Elevar taxa de Prompt Cache (${cacheHitPct.toFixed(1)}% vs. meta ≥ 85%)`
        : `Raise Prompt Cache Hit Rate (${cacheHitPct.toFixed(1)}% vs. ≥ 85% target)`,
      body: isPt
        ? `Prompt Cache é a alavanca #1 de economia (desconto de 90–95%). Evite editar regras globais ou trocar de ferramenta no meio de sessões ativas para não invalidar o prefixo em cache.`
        : `Prompt Caching is the #1 savings lever (90–95% discount). Avoid editing global rules or switching harness configs mid-session to prevent cache prefix invalidation.`,
      action: isPt ? "Ação: manter regras estáveis durante sessões longas" : "Action: keep global rules stable during active sessions",
    });
  }

  const oppsHost = document.getElementById("perf-opps-host");
  if (!opps.length) {
    oppsHost.innerHTML = `<p class="empty-hint">${isPt ? "Todas as alavancas monitoradas estão dentro ou acima da meta neste período." : "All tracked optimization levers are at or above target for this period."}</p>`;
  } else {
    oppsHost.innerHTML = opps
      .map(
        (o) => `
        <div class="opp-row">
          <div class="opp-main">
            <span class="opp-title">${escapeHtml(o.title)}</span>
            <p class="opp-body">${escapeHtml(o.body)}</p>
            <span class="opp-action">${escapeHtml(o.action)}</span>
          </div>
          <span class="pill ${o.severity}">${escapeHtml(o.badge)}</span>
        </div>
      `
      )
      .join("");
  }
}

// --- VIEW 4: AI-MEMORY STUDIO ---
function renderMemory() {
  const m = state.snapshot.aiMemory;
  const ing = m.ingest;
  const totalIng = (ing.accepted || 0) + (ing.droppedByPolicy || 0);
  const dropPct = totalIng > 0 ? ((ing.droppedByPolicy / totalIng) * 100).toFixed(1) : "0.0";
  const semanticCount = m.wikiPages.filter((p) => p.tier === "semantic" && !p.isHeuristic).length;

  document.getElementById("memory-kpis").innerHTML = [
    kpiTile(
      "kpi_mem_server",
      m.online ? `Online v${escapeHtml(m.version || "?")}` : "Offline",
      `${escapeHtml(m.derived.embedModel)} (${m.derived.embedDim}d) · LLM: ${escapeHtml(m.derived.llmStatus)}`,
      "mem_server",
      m.online ? "ok" : "warn"
    ),
    kpiTile(
      "kpi_mem_pages",
      `${fmtNum(m.counts.pagesLatest)} <span style="font-size:0.9rem;color:var(--fg-muted);font-weight:500">/ ${fmtNum(m.counts.observations)} obs</span>`,
      `${semanticCount} semantic · ${m.derived.missingEmbeddings} missing embeddings`,
      "mem_pages",
      "ok"
    ),
    kpiTile(
      "kpi_mem_noise",
      `${dropPct}%`,
      `${fmtNum(ing.droppedByPolicy)} dropped · ${fmtNum(ing.stored)} stored · ${ing.failed} failed`,
      "mem_noise"
    ),
    kpiTile(
      "kpi_mem_storage",
      fmtBytes(m.storage.databaseBytes),
      `${fmtBytes(m.storage.reclaimableBytes)} reclaimable · spool ${m.spool.pending}/${m.spool.capacity}`,
      "mem_storage"
    ),
  ].join("");

  renderMemoryGraph(document.getElementById("chart-memory-graph"), m.graph, {
    onSelectPage: (relPath, title) => openWikiPage(relPath, title),
    onFilterWiki: (term) => {
      state.wikiSearch = state.wikiSearch === term ? "" : term;
      document.getElementById("wiki-search").value = state.wikiSearch;
      renderWikiTable();
    },
    tooltip,
  });

  renderMemoryFunnel(document.getElementById("chart-memory-funnel"), m, tooltip);

  const spoolPct = Math.min(100, (m.spool.pending / Math.max(1, m.spool.capacity)) * 100);
  const wqPct = Math.min(100, (m.writeQueue.used / Math.max(1, m.writeQueue.capacity)) * 100);
  const freePct = m.storage.pageCount > 0 ? ((m.storage.freelistCount / m.storage.pageCount) * 100).toFixed(1) : "0.0";

  document.getElementById("memory-attributes").innerHTML = `
    <div class="attr-item"><span class="attr-k">Bind &amp; Auth Posture</span><span class="attr-v">${escapeHtml(m.bind)} · ${escapeHtml(m.authPosture)}</span></div>
    <div class="attr-item"><span class="attr-k">Capture &amp; Wiki Format</span><span class="attr-v">${escapeHtml(m.captureMode)} · ${m.okfMigrated ? "OKF v0.3" : "legacy"}</span></div>
    <div class="attr-item"><span class="attr-k">FTS5 Index Parity</span><span class="attr-v">Pages ${m.derived.pagesFtsRows}/${m.counts.pagesAll} · Obs ${m.derived.observationsFtsRows}/${m.counts.observations}</span></div>
    <div class="attr-item"><span class="attr-k">Embedding Health</span><span class="attr-v">${escapeHtml(m.derived.embedStatus)} · ${m.derived.embedFailuresUnresolved} failures</span></div>
    <div class="attr-item">
      <span class="attr-k">SQLite Pages &amp; Freelist (${freePct}%)</span>
      <span class="attr-v">${m.storage.pageCount} × ${m.storage.pageSize}B (${m.storage.freelistCount} free)</span>
      <div class="gauge-bar"><div class="gauge-fill" style="width:${Math.min(100, Number(freePct))}%"></div></div>
    </div>
    <div class="attr-item">
      <span class="attr-k">Hook Spool &amp; Write Queue</span>
      <span class="attr-v">Spool ${m.spool.pending}/${m.spool.capacity} · WQ ${m.writeQueue.used}/${m.writeQueue.capacity}</span>
      <div class="gauge-bar"><div class="gauge-fill" style="width:${Math.max(spoolPct, wqPct).toFixed(1)}%"></div></div>
    </div>
    <div class="attr-item"><span class="attr-k">Consolidation Queue</span><span class="attr-v">pend ${m.consolidation.pending} · run ${m.consolidation.running} · done ${m.consolidation.completed} · fail ${m.consolidation.failed}</span></div>
    <div class="attr-item"><span class="attr-k">Tracked Projects</span><span class="attr-v">${m.projects.length} active (${m.allProjectsCount || m.projects.length} total)</span></div>
  `;

  renderWikiTable();
}

function renderWikiTable() {
  const m = state.snapshot.aiMemory;
  const q = state.wikiSearch.trim().toLowerCase();
  const filtered = m.wikiPages.filter((p) => {
    if (state.wikiTier === "semantic" && (p.tier !== "semantic" || p.isHeuristic)) return false;
    if (state.wikiTier === "episodic" && p.tier === "semantic" && !p.isHeuristic) return false;
    if (q) {
      const hay = `${p.title} ${p.project} ${p.tags.join(" ")} ${p.entities.join(" ")} ${p.citedSessions.join(" ")} ${p.relPath}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  document.getElementById("wiki-sub").textContent = state.lang === "pt"
    ? `Exibindo ${filtered.length} de ${m.wikiPages.length} páginas da wiki. Clique em qualquer linha para ler o Markdown.`
    : `Showing ${filtered.length} of ${m.wikiPages.length} stored wiki pages. Click any row to read its full Markdown.`;
  const tbody = document.getElementById("wiki-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--fg-muted);padding:20px">${state.lang === "pt" ? "Nenhuma página encontrada." : "No wiki pages match your search."}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const isDistilled = p.tier === "semantic" && !p.isHeuristic;
      const tagsHtml = [...p.tags, ...p.entities].slice(0, 4).map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join(" ");
      return `
        <tr class="clickable" data-rel="${escapeHtml(p.relPath)}" data-title="${escapeHtml(p.title)}">
          <td data-label="${escapeHtml(t(state.lang, "th_wiki_title"))}"><strong>${escapeHtml(p.title)}</strong><div class="meta-line">${escapeHtml(p.relPath)}</div></td>
          <td data-label="${escapeHtml(t(state.lang, "th_wiki_project"))}"><span class="pill accent">${escapeHtml(p.project)}</span></td>
          <td data-label="${escapeHtml(t(state.lang, "th_wiki_tier"))}"><span class="pill ${isDistilled ? "ok" : "warn"}">${isDistilled ? "Distilled" : "Session Stub"}</span></td>
          <td data-label="${escapeHtml(t(state.lang, "th_wiki_tags"))}">${tagsHtml || "—"}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_wiki_words"))}" class="num mono">${fmtNum(p.words)}</td>
          <td data-label="${escapeHtml(t(state.lang, "th_date"))}" class="mono">${escapeHtml(String(p.updatedAt || "").slice(0, 10))}</td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("tr.clickable").forEach((tr) => {
    tr.addEventListener("click", () => openWikiPage(tr.dataset.rel, tr.dataset.title));
  });
}

async function openWikiPage(relPath, title) {
  const dlg = document.getElementById("wiki-dialog");
  document.getElementById("wiki-dialog-title").textContent = title || "Wiki Page";
  document.getElementById("wiki-dialog-path").textContent = relPath;
  document.getElementById("wiki-dialog-body").textContent = state.lang === "pt" ? "Carregando página…" : "Loading page…";
  dlg.showModal();
  try {
    const res = await fetch(`/api/memory/page?path=${encodeURIComponent(relPath)}`);
    const data = await res.json();
    document.getElementById("wiki-dialog-body").textContent = res.ok ? data.content : `Error: ${data.error || "Unable to read page."}`;
  } catch (err) {
    document.getElementById("wiki-dialog-body").textContent = `Error: ${err.message}`;
  }
}

// --- VIEW 4: ENVIRONMENT & STACK ---
function renderEnvironment() {
  const env = state.snapshot.environment;
  const okTools = env.toolchain.filter((x) => x.status === "ok").length;
  const totalSkills = env.plugins.reduce((s, p) => s + p.skills, 0);
  const slashSkills = env.plugins.reduce((s, p) => s + p.slashOnly, 0);
  const ruleTokens = env.rules.reduce((s, r) => s + r.estTokens, 0);

  document.getElementById("env-kpis").innerHTML = [
    kpiTile("env_tools_title", `${okTools} / ${env.toolchain.length}`, "Fast local feedback loops (&lt; 100 ms)", "env_toolchain", okTools === env.toolchain.length ? "ok" : "warn"),
    kpiTile("env_plugins_title", String(env.plugins.length), `${totalSkills} skills (${slashSkills} slash-only · 0 tok)`, "env_plugins"),
    kpiTile("env_rules_title", `~${fmtNum(ruleTokens)} tok`, `${env.rules.length} active rule file(s)`, "env_rules"),
    kpiTile("env_hooks_title", String(env.hooks.length), "0 AI tokens per trigger", "env_hooks", "ok"),
  ].join("");

  document.getElementById("toolchain-grid").innerHTML = env.toolchain
    .map(
      (tool) => `
      <div class="tool-cell">
        <div class="tool-head">
          <span class="tool-name">${escapeHtml(tool.name)}</span>
          <span class="pill ${tool.status === "ok" ? "ok" : "err"}">${tool.status === "ok" ? "OK" : "Missing"}</span>
        </div>
        <span class="tool-ver">${escapeHtml(tool.version || "not on PATH")} · ${escapeHtml(tool.category)}</span>
      </div>
    `
    )
    .join("");

  document.getElementById("plugins-tbody").innerHTML = env.plugins
    .map(
      (p) => `
      <tr>
        <td data-label="Plugin"><strong class="mono">${escapeHtml(p.name)}</strong></td>
        <td data-label="Harness"><span class="pill">${escapeHtml(p.harness)}</span></td>
        <td data-label="Skills" class="num mono">${p.skills}</td>
        <td data-label="Slash-Only" class="num mono"><span class="pill ${p.slashOnly > 0 ? "ok" : ""}">${p.slashOnly}</span></td>
        <td data-label="Hooks" class="num mono">${p.hooks}</td>
      </tr>
    `
    )
    .join("");

  const host = document.getElementById("rules-hooks-host");
  const ruleRows = env.rules.map(
    (r) => `
      <div class="stack-row">
        <div class="stack-row-main">
          <span class="stack-row-title mono">${escapeHtml(r.name)}</span>
          <span class="stack-row-sub">Global rule · ${escapeHtml(r.harness)} · ${fmtBytes(r.bytes)}</span>
        </div>
        <span class="pill accent">~${fmtNum(r.estTokens)} tok/turn</span>
      </div>
    `
  );
  const hookRows = env.hooks.map(
    (h) => `
      <div class="stack-row">
        <div class="stack-row-main">
          <span class="stack-row-title mono">${escapeHtml(h.name)}</span>
          <span class="stack-row-sub">${escapeHtml(h.event)} · ${escapeHtml(h.scope)}</span>
        </div>
        <span class="pill ok">0 tok</span>
      </div>
    `
  );
  host.innerHTML = [...ruleRows, ...hookRows].join("") || `<p class="empty-hint">No global rules or hooks detected.</p>`;
}

// --- VIEW 5: DISK & RETENTION ---
function renderDisk() {
  const d = state.snapshot.environment.disk;
  document.getElementById("disk-kpis").innerHTML = [
    kpiTile("kpi_disk_brain", `${d.brainTotalMB} MB`, `${d.brainSessions} session folders · free ${d.freeDiskGB ?? "—"} GB`, "disk_brain"),
    kpiTile("kpi_disk_distilled", String(d.distilledCount), `${d.rawStubCount} raw stub(s) protected by gate`, "disk_distilled", "ok"),
    kpiTile("kpi_disk_pending", String(d.pendingUserDistill), d.pendingUserDistill === 0 ? "All older sessions preserved" : "Run extract-session-digest.mjs", "disk_pending", d.pendingUserDistill === 0 ? "ok" : "warn"),
    kpiTile("kpi_disk_subagents", String(d.subagentCount ?? 0), "Skipped at 0 AI tokens", "disk_inventory"),
  ].join("");
}

// --- VIEW 6: INTERCONNECTED TECHNICAL GLOSSARY ---
const TERM_BY_ID = new Map(GLOSSARY_TERMS.map((tm) => [tm.id, tm]));
const CAT_BY_ID = new Map(GLOSSARY_CATEGORIES.map((c) => [c.id, c]));

function jumpToGlossaryTerm(termId) {
  if (!TERM_BY_ID.has(termId)) return;
  state.glossaryCat = "all";
  state.glossarySearch = "";
  const searchEl = document.getElementById("glossary-search");
  if (searchEl) searchEl.value = "";
  state.highlightedTerm = termId;
  setView("glossary", true);
  renderGlossary();
  const card = document.getElementById(`gloss-${termId}`);
  if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
}

function renderGlossary() {
  const isPt = state.lang === "pt";
  const badge = document.getElementById("nav-glossary-badge");
  if (badge) badge.textContent = String(GLOSSARY_TERMS.length);

  renderGlossaryMap(document.getElementById("chart-glossary-map"), GLOSSARY_TERMS, GLOSSARY_CATEGORIES, {
    lang: state.lang,
    selectedId: state.highlightedTerm,
    onSelectTerm: (id) => {
      state.highlightedTerm = state.highlightedTerm === id ? null : id;
      state.glossaryCat = "all";
      state.glossarySearch = "";
      document.getElementById("glossary-search").value = "";
      renderGlossary();
      if (state.highlightedTerm) {
        const el = document.getElementById(`gloss-${id}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    tooltip,
  });

  // Category filter segmented pills
  const catHost = document.getElementById("glossary-cat-group");
  catHost.innerHTML = GLOSSARY_CATEGORIES.map(
    (c) => `<button type="button" data-gcat="${escapeHtml(c.id)}" aria-pressed="${String(state.glossaryCat === c.id)}">${escapeHtml(isPt ? c.pt : c.en)}</button>`
  ).join("");

  const q = state.glossarySearch.trim().toLowerCase();
  const filtered = GLOSSARY_TERMS.filter((tm) => {
    if (state.glossaryCat !== "all" && tm.cat !== state.glossaryCat) return false;
    if (q) {
      const en = tm.en;
      const pt = tm.pt;
      const hay = `${en.term} ${en.aka} ${en.plain} ${en.analogy} ${pt.term} ${pt.aka} ${pt.plain} ${pt.analogy} ${tm.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const grid = document.getElementById("glossary-grid");
  if (!filtered.length) {
    grid.innerHTML = `<p class="empty-hint">${isPt ? "Nenhum termo encontrado para esta busca." : "No glossary terms match your search."}</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((tm) => {
      const copy = tm[state.lang] || tm.en;
      const cat = CAT_BY_ID.get(tm.cat);
      const isHi = state.highlightedTerm === tm.id;
      const viewTitle = t(state.lang, `nav_${tm.view}`);
      const relChips = (tm.related || [])
        .map((rid) => {
          const rTerm = TERM_BY_ID.get(rid);
          if (!rTerm) return "";
          const rName = (rTerm[state.lang] || rTerm.en).term.replace(/\s*\([^)]*\)/g, "");
          return `<button type="button" class="term-chip" data-term-jump="${escapeHtml(rid)}">${escapeHtml(rName)}</button>`;
        })
        .join("");
      return `
        <article class="glossary-item${isHi ? " highlighted" : ""}" id="gloss-${escapeHtml(tm.id)}">
          <div class="glossary-item-head">
            <h3 class="glossary-term">${escapeHtml(copy.term)}</h3>
            <span class="pill" style="border-color:${cat?.color || "var(--border)"};color:${cat?.color || "var(--fg-muted)"}">${escapeHtml(isPt ? cat?.pt : cat?.en)}</span>
          </div>
          <span class="glossary-aka">${escapeHtml(copy.aka)}</span>
          <p class="glossary-plain">${escapeHtml(copy.plain)}</p>
          <p class="glossary-analogy">${escapeHtml(copy.analogy)}</p>
          <div class="glossary-links">
            <span class="glossary-links-lbl">${escapeHtml(t(state.lang, "gloss_related"))}</span>
            ${relChips}
            <button type="button" class="term-chip view-chip" data-view-jump="${escapeHtml(tm.view)}">${escapeHtml(t(state.lang, "gloss_where"))} ${escapeHtml(viewTitle)} →</button>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-term-jump]").forEach((btn) => {
    btn.addEventListener("click", () => jumpToGlossaryTerm(btn.dataset.termJump));
  });
  grid.querySelectorAll("[data-view-jump]").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.viewJump, true));
  });
}

// --- Master Render ---
function renderSidebarMeta() {
  const snap = state.snapshot;
  const dot = document.getElementById("hub-mode-dot");
  dot.className = `status-dot${snap.mode === "demo" ? " demo" : ""}`;
  document.getElementById("hub-mode-label").textContent = snap.mode === "demo" ? t(state.lang, "mode_demo") : t(state.lang, "mode_live");
  document.getElementById("hub-host-meta").textContent = `${snap.host.platform} · ${snap.host.nodeVersion}`;
  document.getElementById("hub-updated-at").textContent = `${t(state.lang, "updated_at")} ${new Date(snap.generatedAt).toLocaleTimeString()}`;

  document.getElementById("nav-memory-badge").textContent = snap.aiMemory.online ? String(snap.aiMemory.counts.pagesLatest) : "off";
  const okTools = snap.environment.toolchain.filter((x) => x.status === "ok").length;
  document.getElementById("nav-tools-badge").textContent = `${okTools}/${snap.environment.toolchain.length}`;
}

function renderAll() {
  if (!state.snapshot) return;
  renderSidebarMeta();
  renderFilterStrip();
  renderOverview();
  renderCosts();
  renderPerformance();
  renderMemory();
  renderEnvironment();
  renderDisk();
  renderGlossary();
}

async function loadSnapshot(force = false) {
  const btn = document.getElementById("btn-refresh");
  btn.disabled = true;
  const isFirst = !state.snapshot;
  try {
    const res = await fetch(force ? "/api/snapshot?refresh=1" : "/api/snapshot");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.snapshot = await res.json();
    if (isFirst) initLanguage(state.snapshot.mode === "demo");
    renderAll();
    if (force) setBanner(state.lang === "pt" ? "Telemetria atualizada." : "Live telemetry refreshed.", "ok");
  } catch (err) {
    setBanner(`Failed to load telemetry: ${err.message}`, "err");
  } finally {
    btn.disabled = false;
  }
}

// --- Event Wiring ---
function setView(view, updateHash = true) {
  if (!VIEW_TITLE_KEYS[view]) return;
  state.view = view;
  document.querySelectorAll(".nav-item").forEach((b) => {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  document.querySelectorAll(".view-pane").forEach((p) => { p.hidden = p.dataset.viewPane !== view; });
  document.getElementById("view-title").textContent = t(state.lang, VIEW_TITLE_KEYS[view]);
  document.getElementById("sidebar").classList.remove("open");
  if (updateHash && window.location.hash !== `#${view}`) {
    history.replaceState(null, "", `#${view}`);
  }
}

function bindControls() {
  const sidebar = document.getElementById("sidebar");
  document.getElementById("btn-menu").addEventListener("click", () => sidebar.classList.toggle("open"));
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view, true));
  });
  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace(/^#/, "");
    if (VIEW_TITLE_KEYS[h] && h !== state.view) setView(h, false);
  });

  // Language toggle (PT / EN)
  document.getElementById("lang-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-lang]");
    if (!b) return;
    state.lang = b.dataset.lang;
    try { localStorage.setItem(STORAGE_LANG, state.lang); } catch { /* ignore */ }
    applyLanguage();
    renderAll();
  });

  // Currency toggle (BRL / USD)
  document.getElementById("currency-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-currency]");
    if (!b) return;
    state.currency = b.dataset.currency;
    try { localStorage.setItem(STORAGE_CURRENCY, state.currency); } catch { /* ignore */ }
    applyLanguage();
    renderOverview();
    renderCosts();
    renderPerformance();
  });

  // Performance trend selector
  document.getElementById("perf-trend-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-trend]");
    if (!b) return;
    state.perfTrend = b.dataset.trend;
    renderPerformance();
  });

  // Editable FX rate
  document.getElementById("fx-rate-input").addEventListener("change", (e) => {
    const v = Number(e.target.value);
    if (!Number.isFinite(v) || v <= 0.1 || v > 50) return;
    state.overrides.usdToBrl = v;
    saveOverrides();
    renderOverview();
    renderCosts();
  });

  // Refresh Daily Quotes
  document.getElementById("btn-refresh-rates").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await fetch("/api/pricing?refresh=1");
      const rates = await res.json();
      if (!res.ok) throw new Error(rates.error || `HTTP ${res.status}`);
      state.snapshot.pricing = rates;
      renderOverview();
      renderCosts();
      setBanner(
        state.lang === "pt"
          ? `Cotações atualizadas (${rates.priceSource} · 1 USD = R$ ${rates.usdToBrl}).`
          : `Daily quotes refreshed (${rates.priceSource} · 1 USD = R$ ${rates.usdToBrl}).`,
        "ok"
      );
    } catch (err) {
      setBanner(`Quote refresh failed: ${err.message}`, "err");
    } finally {
      btn.disabled = false;
    }
  });

  // Reset Custom Overrides
  document.getElementById("btn-reset-rates").addEventListener("click", () => {
    state.overrides = { usdToBrl: null, models: {} };
    saveOverrides();
    renderOverview();
    renderCosts();
    setBanner(state.lang === "pt" ? "Overrides manuais restaurados para a cotação do dia." : "Custom rate overrides reset to daily quotes.", "ok");
  });

  // Period segmented control
  document.getElementById("period-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-period]");
    if (!b) return;
    state.period = b.dataset.period;
    state.selectedDay = null;
    e.currentTarget.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderAll();
  });

  // Metric mode segmented control
  document.getElementById("metric-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-metric]");
    if (!b) return;
    state.metric = b.dataset.metric;
    e.currentTarget.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderAll();
  });

  // Harness selector
  document.getElementById("harness-select").addEventListener("change", (e) => {
    state.harness = e.target.value;
    renderAll();
  });

  // Clear cross-filters
  document.getElementById("btn-clear-filters").addEventListener("click", () => {
    state.selectedProject = null;
    state.selectedModel = null;
    state.selectedTier = null;
    state.selectedDay = null;
    renderAll();
  });

  // Refresh
  document.getElementById("btn-refresh").addEventListener("click", () => loadSnapshot(true));

  // Search inputs
  document.getElementById("session-search").addEventListener("input", (e) => {
    state.sessionSearch = e.target.value;
    renderOverview();
  });
  document.getElementById("wiki-search").addEventListener("input", (e) => {
    state.wikiSearch = e.target.value;
    renderWikiTable();
  });
  document.getElementById("wiki-tier-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tier]");
    if (!b) return;
    state.wikiTier = b.dataset.tier;
    e.currentTarget.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderWikiTable();
  });

  // Glossary filters
  document.getElementById("glossary-cat-group").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-gcat]");
    if (!b) return;
    state.glossaryCat = b.dataset.gcat;
    renderGlossary();
  });
  document.getElementById("glossary-search").addEventListener("input", (e) => {
    state.glossarySearch = e.target.value;
    renderGlossary();
  });

  // Safe Compact SQLite dialog
  const compactDlg = document.getElementById("compact-dialog");
  document.getElementById("btn-open-compact").addEventListener("click", () => compactDlg.showModal());
  compactDlg.addEventListener("close", async () => {
    const choice = compactDlg.returnValue;
    compactDlg.returnValue = "";
    if (choice !== "confirm") return;
    setBanner("Running ai-memory compact --confirm…", "ok");
    try {
      const res = await fetch("/api/action/compact-memory", { method: "POST", headers: { "X-Hub-Action": "1" } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Compaction failed");
      setBanner(data.output || "SQLite compaction complete.", "ok");
      await loadSnapshot(true);
    } catch (err) {
      setBanner(`Compact failed: ${err.message}`, "err");
    }
  });

  // Safe Read-Only Disk Inventory scan
  document.getElementById("btn-disk-scan").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const host = document.getElementById("disk-inventory-host");
    host.innerHTML = `<p class="empty-hint">${state.lang === "pt" ? "Executando inventário somente-leitura (0 tokens de IA, nenhum arquivo alterado)…" : "Running read-only inventory scan (0 AI tokens, zero files modified)…"}</p>`;
    try {
      const res = await fetch("/api/action/disk-inventory", { method: "POST", headers: { "X-Hub-Action": "1" } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Inventory failed");
      const s = data.inventory?.summary || {};
      host.innerHTML = `
        <div class="attr-list">
          <div class="attr-item"><span class="attr-k">Stale Project Artifacts (Tier A)</span><span class="attr-v">${s.staleProjectMB ?? 0} MB</span></div>
          <div class="attr-item"><span class="attr-k">Package Manager Caches (Tier A)</span><span class="attr-v">${s.packageCacheMB ?? 0} MB</span></div>
          <div class="attr-item"><span class="attr-k">IDE &amp; Agent Caches (Tier A)</span><span class="attr-v">${s.ideCacheMB ?? 0} MB</span></div>
          <div class="attr-item"><span class="attr-k">Stale Brain Temp (scratch/browser)</span><span class="attr-v">${s.staleBrainTempMB ?? 0} MB</span></div>
          <div class="attr-item"><span class="attr-k">All Brain Sessions (Tier B)</span><span class="attr-v">${s.allBrainMB ?? s.brainTotalMB ?? 0} MB</span></div>
          <div class="attr-item"><span class="attr-k">User Sessions Pending Distill</span><span class="attr-v">${s.pendingUserDistill ?? 0}</span></div>
        </div>
        <p class="panel-sub">Tier A (0 tokens): <code class="mono">pwsh -NoProfile -File scripts/ai-clean-all.ps1 -RoutineTierA -KeepDays 14</code></p>
      `;
    } catch (err) {
      host.innerHTML = `<p class="empty-hint">Scan failed: ${escapeHtml(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
}

loadOverrides();
initTheme();
initLanguage(false);
initDialogFallbacks();
initInfoToggletips();
bindControls();
const initialView = new URLSearchParams(window.location.search).get("view") || window.location.hash.replace(/^#/, "");
if (VIEW_TITLE_KEYS[initialView]) setView(initialView, false);
loadSnapshot(false);
