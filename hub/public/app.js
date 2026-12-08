import {
  SERIES_COLORS,
  createTooltipController,
  escapeHtml,
  fmtBytes,
  fmtNum,
  renderDonutChart,
  renderHorizontalBars,
  renderMemoryFunnel,
  renderMemoryGraph,
  renderTimeSeriesChart,
} from "./charts.js";

const state = {
  snapshot: null,
  view: "overview",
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
};

const tooltip = createTooltipController(document.getElementById("tooltip"));

const VIEW_TITLES = {
  overview: "Tokens & Overview",
  memory: "ai-memory Studio",
  environment: "Environment & Stack",
  disk: "Disk & Retention",
};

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
  if (state.selectedProject) active.push({ label: `Project: ${state.selectedProject}`, clear: () => { state.selectedProject = null; } });
  if (state.selectedModel) active.push({ label: `Model: ${state.selectedModel}`, clear: () => { state.selectedModel = null; } });
  if (state.selectedTier) active.push({ label: `Tier: ${state.selectedTier}`, clear: () => { state.selectedTier = null; } });
  if (state.selectedDay) active.push({ label: `Date: ${state.selectedDay}`, clear: () => { state.selectedDay = null; } });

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

  document.getElementById("overview-kpis").innerHTML = `
    <div class="kpi-tile">
      <span class="kpi-label">Total Tokens Processed</span>
      <span class="kpi-val">${fmtNum(totalTok)}</span>
      <span class="kpi-sub ok">${cacheHitPct.toFixed(1)}% served from prompt cache (${fmtNum(sumCache)})</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Active Uncached Tokens</span>
      <span class="kpi-val">${fmtNum(activeTok)}</span>
      <span class="kpi-sub">In ${fmtNum(sumIn)} · Out ${fmtNum(sumOut)}</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Fast-Tier Offload</span>
      <span class="kpi-val">${fastPct.toFixed(1)}%</span>
      <span class="kpi-sub">${fmtNum(fastSteps)} of ${fmtNum(sumSteps)} model calls on Fast tier</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Model Calls &amp; Intensity</span>
      <span class="kpi-val">${fmtNum(sumSteps)}</span>
      <span class="kpi-sub">Avg ${fmtNum(avgPerCall)} active tok / call</span>
    </div>
  `;

  // Time Series (keep full days visible when a day is selected so user can compare/toggle)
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
  const centerLbl = state.metric === "steps" ? "calls" : state.metric === "active" ? "active tok" : "total tok";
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
          ["Cache Read", fmtNum(p.cacheT)],
          ["Uncached Input", fmtNum(p.inT)],
          ["Output", fmtNum(p.outT)],
          ["Calls", fmtNum(p.steps)],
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
  const tierMap = new Map(tierOrder.map((t) => [t, { key: t, label: `${t} Tier`, value: 0, steps: 0, inT: 0, cacheT: 0, outT: 0 }]));
  for (const r of filterRecords({ ignoreTier: true })) {
    const t = tierMap.get(r.tier) || tierMap.get("Balanced");
    t.value += metricValue(r);
    t.steps += r.steps;
    t.inT += r.inputTokens;
    t.cacheT += r.cacheReadTokens;
    t.outT += r.outputTokens;
  }
  const tierItems = [...tierMap.values()]
    .filter((t) => t.steps > 0)
    .map((t) => {
      const hit = t.inT + t.cacheT > 0 ? ((t.cacheT / (t.inT + t.cacheT)) * 100).toFixed(1) : "0.0";
      return {
        ...t,
        meta: `${fmtNum(t.value)} · ${fmtNum(t.steps)} calls · ${hit}% cache`,
        tooltipRows: [
          ["Calls", fmtNum(t.steps)],
          ["Active Tokens", fmtNum(t.inT + t.outT)],
          ["Cache Read", fmtNum(t.cacheT)],
          ["Cache Hit Rate", `${hit}%`],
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
  document.getElementById("sessions-table-sub").textContent = `Showing ${sessions.length} session(s) matching current filters. Click a row to cross-filter its project.`;
  const tbody = document.getElementById("sessions-tbody");
  if (!sessions.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--fg-muted);padding:20px">No sessions match the active filters.</td></tr>`;
    return;
  }
  tbody.innerHTML = sessions
    .slice(0, 80)
    .map((s) => {
      const tot = s.inputTokens + s.cacheReadTokens + s.outputTokens;
      const hit = s.inputTokens + s.cacheReadTokens > 0 ? ((s.cacheReadTokens / (s.inputTokens + s.cacheReadTokens)) * 100).toFixed(0) : "0";
      const memCls = s.memoryStatus === "Distilled" ? "ok" : s.memoryStatus === "RawStub" ? "warn" : "";
      return `
        <tr class="clickable" data-project="${escapeHtml(s.project)}">
          <td data-label="Date" class="mono">${escapeHtml(s.day)}</td>
          <td data-label="Project"><strong>${escapeHtml(s.project)}</strong><div class="meta-line">${escapeHtml(s.sessionId.slice(0, 12))}…</div></td>
          <td data-label="Harness / Kind"><span class="pill">${escapeHtml(s.harness)}</span> <span class="pill">${escapeHtml(s.kind)}</span></td>
          <td data-label="Primary Model">${escapeHtml(s.primaryModel)}</td>
          <td data-label="Total Tokens" class="num mono">${fmtNum(tot)}</td>
          <td data-label="Cache Hit" class="num mono">${hit}%</td>
          <td data-label="Calls" class="num mono">${fmtNum(s.steps)}</td>
          <td data-label="Memory Gate"><span class="pill ${memCls}">${escapeHtml(s.memoryStatus)}</span></td>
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

// --- VIEW 2: AI-MEMORY STUDIO ---
function renderMemory() {
  const m = state.snapshot.aiMemory;
  const ing = m.ingest;
  const totalIng = (ing.accepted || 0) + (ing.droppedByPolicy || 0);
  const dropPct = totalIng > 0 ? ((ing.droppedByPolicy / totalIng) * 100).toFixed(1) : "0.0";
  const semanticCount = m.wikiPages.filter((p) => p.tier === "semantic" && !p.isHeuristic).length;

  document.getElementById("memory-kpis").innerHTML = `
    <div class="kpi-tile">
      <span class="kpi-label">Server &amp; Embedding Engine</span>
      <span class="kpi-val">${m.online ? `Online v${escapeHtml(m.version || "?")}` : "Offline"}</span>
      <span class="kpi-sub ${m.online ? "ok" : "warn"}">${escapeHtml(m.derived.embedModel)} (${m.derived.embedDim}d) · LLM: ${escapeHtml(m.derived.llmStatus)}</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Wiki Pages &amp; Observations</span>
      <span class="kpi-val">${fmtNum(m.counts.pagesLatest)} <span style="font-size:0.9rem;color:var(--fg-muted);font-weight:500">/ ${fmtNum(m.counts.observations)} obs</span></span>
      <span class="kpi-sub ok">${semanticCount} distilled semantic · ${m.derived.missingEmbeddings} missing embeddings</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Ingest Policy Noise Blocked</span>
      <span class="kpi-val">${dropPct}%</span>
      <span class="kpi-sub">${fmtNum(ing.droppedByPolicy)} dropped · ${fmtNum(ing.stored)} stored · ${ing.failed} failed</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">SQLite Storage &amp; Spool</span>
      <span class="kpi-val">${fmtBytes(m.storage.databaseBytes)}</span>
      <span class="kpi-sub">${fmtBytes(m.storage.reclaimableBytes)} reclaimable · spool ${m.spool.pending}/${m.spool.capacity}</span>
    </div>
  `;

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

  document.getElementById("wiki-sub").textContent = `Showing ${filtered.length} of ${m.wikiPages.length} stored wiki pages. Click any row to read its full Markdown.`;
  const tbody = document.getElementById("wiki-tbody");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--fg-muted);padding:20px">No wiki pages match your search.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const isDistilled = p.tier === "semantic" && !p.isHeuristic;
      const tagsHtml = [...p.tags, ...p.entities].slice(0, 4).map((t) => `<span class="pill">${escapeHtml(t)}</span>`).join(" ");
      return `
        <tr class="clickable" data-rel="${escapeHtml(p.relPath)}" data-title="${escapeHtml(p.title)}">
          <td data-label="Title"><strong>${escapeHtml(p.title)}</strong><div class="meta-line">${escapeHtml(p.relPath)}</div></td>
          <td data-label="Project"><span class="pill accent">${escapeHtml(p.project)}</span></td>
          <td data-label="Tier / Kind"><span class="pill ${isDistilled ? "ok" : "warn"}">${isDistilled ? "Distilled" : "Session Stub"}</span></td>
          <td data-label="Tags">${tagsHtml || "—"}</td>
          <td data-label="Words" class="num mono">${fmtNum(p.words)}</td>
          <td data-label="Updated" class="mono">${escapeHtml(String(p.updatedAt || "").slice(0, 10))}</td>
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
  document.getElementById("wiki-dialog-body").textContent = "Loading page…";
  dlg.showModal();
  try {
    const res = await fetch(`/api/memory/page?path=${encodeURIComponent(relPath)}`);
    const data = await res.json();
    document.getElementById("wiki-dialog-body").textContent = res.ok ? data.content : `Error: ${data.error || "Unable to read page."}`;
  } catch (err) {
    document.getElementById("wiki-dialog-body").textContent = `Error: ${err.message}`;
  }
}

// --- VIEW 3: ENVIRONMENT & STACK ---
function renderEnvironment() {
  const env = state.snapshot.environment;
  const okTools = env.toolchain.filter((t) => t.status === "ok").length;
  const totalSkills = env.plugins.reduce((s, p) => s + p.skills, 0);
  const slashSkills = env.plugins.reduce((s, p) => s + p.slashOnly, 0);
  const ruleTokens = env.rules.reduce((s, r) => s + r.estTokens, 0);

  document.getElementById("env-kpis").innerHTML = `
    <div class="kpi-tile">
      <span class="kpi-label">CLI Toolchain Ready</span>
      <span class="kpi-val">${okTools} / ${env.toolchain.length}</span>
      <span class="kpi-sub ${okTools === env.toolchain.length ? "ok" : "warn"}">Fast local feedback loops (&lt; 100 ms)</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Installed Plugins</span>
      <span class="kpi-val">${env.plugins.length}</span>
      <span class="kpi-sub">${totalSkills} skills (${slashSkills} slash-only at 0 fixed tok)</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Global Rules Footprint</span>
      <span class="kpi-val">~${fmtNum(ruleTokens)} tok</span>
      <span class="kpi-sub">${env.rules.length} active rule file(s)</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Deterministic Hooks</span>
      <span class="kpi-val">${env.hooks.length}</span>
      <span class="kpi-sub ok">0 AI tokens per trigger</span>
    </div>
  `;

  document.getElementById("toolchain-grid").innerHTML = env.toolchain
    .map(
      (t) => `
      <div class="tool-cell">
        <div class="tool-head">
          <span class="tool-name">${escapeHtml(t.name)}</span>
          <span class="pill ${t.status === "ok" ? "ok" : "err"}">${t.status === "ok" ? "OK" : "Missing"}</span>
        </div>
        <span class="tool-ver">${escapeHtml(t.version || "not on PATH")} · ${escapeHtml(t.category)}</span>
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
        <td data-label="Total Skills" class="num mono">${p.skills}</td>
        <td data-label="Slash-Only (0 tok)" class="num mono"><span class="pill ${p.slashOnly > 0 ? "ok" : ""}">${p.slashOnly}</span></td>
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

// --- VIEW 4: DISK & RETENTION ---
function renderDisk() {
  const d = state.snapshot.environment.disk;
  document.getElementById("disk-kpis").innerHTML = `
    <div class="kpi-tile">
      <span class="kpi-label">Free Disk Space</span>
      <span class="kpi-val">${d.freeDiskGB !== null ? `${d.freeDiskGB} GB` : "—"}</span>
      <span class="kpi-sub">Active local volume</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Agent Session Footprint</span>
      <span class="kpi-val">${d.brainTotalMB} MB</span>
      <span class="kpi-sub">${d.brainSessions} session folders indexed</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">Distilled in ai-memory</span>
      <span class="kpi-val">${d.distilledCount}</span>
      <span class="kpi-sub ok">${d.rawStubCount} raw stub(s) blocked by gate</span>
    </div>
    <div class="kpi-tile">
      <span class="kpi-label">User Sessions Pending Distill</span>
      <span class="kpi-val">${d.pendingUserDistill}</span>
      <span class="kpi-sub ${d.pendingUserDistill === 0 ? "ok" : "warn"}">${d.pendingUserDistill === 0 ? "All older sessions preserved" : "Run extract-session-digest.mjs"}</span>
    </div>
  `;
}

// --- Master Render ---
function renderSidebarMeta() {
  const snap = state.snapshot;
  const dot = document.getElementById("hub-mode-dot");
  dot.className = `status-dot${snap.mode === "demo" ? " demo" : ""}`;
  document.getElementById("hub-mode-label").textContent = snap.mode === "demo" ? "Demo Mode (Synthetic)" : "Live Local Telemetry";
  document.getElementById("hub-host-meta").textContent = `${snap.host.platform} · ${snap.host.nodeVersion}`;
  document.getElementById("hub-updated-at").textContent = `Updated ${new Date(snap.generatedAt).toLocaleTimeString()}`;

  document.getElementById("nav-memory-badge").textContent = snap.aiMemory.online ? String(snap.aiMemory.counts.pagesLatest) : "off";
  const okTools = snap.environment.toolchain.filter((t) => t.status === "ok").length;
  document.getElementById("nav-tools-badge").textContent = `${okTools}/${snap.environment.toolchain.length}`;
}

function renderAll() {
  if (!state.snapshot) return;
  renderSidebarMeta();
  renderFilterStrip();
  renderOverview();
  renderMemory();
  renderEnvironment();
  renderDisk();
}

async function loadSnapshot(force = false) {
  const btn = document.getElementById("btn-refresh");
  btn.disabled = true;
  try {
    const res = await fetch(force ? "/api/snapshot?refresh=1" : "/api/snapshot");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.snapshot = await res.json();
    renderAll();
    if (force) setBanner("Live telemetry refreshed.", "ok");
  } catch (err) {
    setBanner(`Failed to load telemetry: ${err.message}`, "err");
  } finally {
    btn.disabled = false;
  }
}

// --- Event Wiring ---
function setView(view, updateHash = true) {
  if (!VIEW_TITLES[view]) return;
  state.view = view;
  document.querySelectorAll(".nav-item").forEach((b) => {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  document.querySelectorAll(".view-pane").forEach((p) => { p.hidden = p.dataset.viewPane !== view; });
  document.getElementById("view-title").textContent = VIEW_TITLES[view];
  document.getElementById("sidebar").classList.remove("open");
  if (updateHash && window.location.hash !== `#${view}`) {
    history.replaceState(null, "", `#${view}`);
  }
}

function bindControls() {
  // Navigation
  const sidebar = document.getElementById("sidebar");
  document.getElementById("btn-menu").addEventListener("click", () => sidebar.classList.toggle("open"));
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view, true));
  });
  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace(/^#/, "");
    if (VIEW_TITLES[h] && h !== state.view) setView(h, false);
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
    host.innerHTML = `<p class="empty-hint">Running read-only inventory scan (0 AI tokens, zero files modified)…</p>`;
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
        <p class="panel-sub">To clean Tier A safely at 0 tokens: <code class="mono">pwsh -NoProfile -File scripts/ai-clean-all.ps1 -RoutineTierA -KeepDays 14</code></p>
      `;
    } catch (err) {
      host.innerHTML = `<p class="empty-hint">Scan failed: ${escapeHtml(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  });
}

initTheme();
initDialogFallbacks();
bindControls();
const initialView = new URLSearchParams(window.location.search).get("view") || window.location.hash.replace(/^#/, "");
if (VIEW_TITLES[initialView]) setView(initialView, false);
loadSnapshot(false);
