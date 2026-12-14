// Zero-dependency interactive SVG chart & visualization library for AI_Use_Enhancer Control Hub.
// All visuals are cross-linked via callback handlers and support keyboard/pointer hover tooltips.

const SVG_NS = "http://www.w3.org/2000/svg";

export const SERIES_COLORS = [
  "var(--s-cobalt)",
  "var(--s-emerald)",
  "var(--s-amber)",
  "var(--s-coral)",
  "var(--s-steel)",
  "var(--s-ochre)",
];

export function fmtNum(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.round(num));
}

export function fmtBytes(b) {
  const n = Number(b || 0);
  if (n >= 1_073_741_824) return `${(n / 1_073_741_824).toFixed(2)} GB`;
  if (n >= 1_048_576) return `${(n / 1_048_576).toFixed(2)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

function el(tag, attrs = {}, text = "") {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

export function createTooltipController(tipEl) {
  function show(ev, title, rows) {
    tipEl.innerHTML =
      `<div class="tooltip-title">${escapeHtml(title)}</div>` +
      rows.map(([k, v]) => `<div class="tooltip-row"><span>${escapeHtml(k)}</span><strong class="mono">${escapeHtml(v)}</strong></div>`).join("");
    tipEl.hidden = false;
    move(ev);
  }
  function move(ev) {
    if (tipEl.hidden) return;
    const pad = 14;
    const rect = tipEl.getBoundingClientRect();
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    if (x + rect.width > window.innerWidth - 8) x = Math.max(8, ev.clientX - rect.width - pad);
    if (y + rect.height > window.innerHeight - 8) y = Math.max(8, ev.clientY - rect.height - pad);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  }
  function hide() {
    tipEl.hidden = true;
  }
  return { show, move, hide };
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function infoBtnHtml(infoKey, label = "Info") {
  return `<button type="button" class="info-btn" data-info="${escapeHtml(infoKey)}" aria-label="${escapeHtml(label)}" aria-expanded="false">i</button>`;
}

// 1. Stacked Interactive Time-Series Bar Chart (Tokens OR Spend)
export function renderTimeSeriesChart(
  container,
  legendEl,
  days,
  { metric, selectedDay, onSelectDay, tooltip, formatVal = fmtNum, seriesConfig = null, legendLabels = null, tooltipBuilder = null }
) {
  container.innerHTML = "";
  const lbl = legendLabels || { cache: "Cache Read", uncached: "Uncached Input", output: "Output", calls: "Model Calls" };
  if (seriesConfig) {
    legendEl.innerHTML = seriesConfig
      .map((s) => `<span class="leg-item"><i class="swatch ${s.swatch}"></i>${escapeHtml(s.label)}${s.infoKey ? infoBtnHtml(s.infoKey, s.label) : ""}</span>`)
      .join("");
  } else if (metric === "total") {
    legendEl.innerHTML = `
      <span class="leg-item"><i class="swatch sw-cobalt"></i>${escapeHtml(lbl.cache)}${infoBtnHtml("term_cache_read", lbl.cache)}</span>
      <span class="leg-item"><i class="swatch sw-emerald"></i>${escapeHtml(lbl.uncached)}${infoBtnHtml("term_uncached_input", lbl.uncached)}</span>
      <span class="leg-item"><i class="swatch sw-amber"></i>${escapeHtml(lbl.output)}${infoBtnHtml("term_output", lbl.output)}</span>
    `;
  } else if (metric === "active") {
    legendEl.innerHTML = `
      <span class="leg-item"><i class="swatch sw-emerald"></i>${escapeHtml(lbl.uncached)}${infoBtnHtml("term_uncached_input", lbl.uncached)}</span>
      <span class="leg-item"><i class="swatch sw-amber"></i>${escapeHtml(lbl.output)}${infoBtnHtml("term_output", lbl.output)}</span>
    `;
  } else {
    legendEl.innerHTML = `<span class="leg-item"><i class="swatch sw-cobalt"></i>${escapeHtml(lbl.calls)}${infoBtnHtml("kpi_calls", lbl.calls)}</span>`;
  }

  if (!days.length) {
    container.innerHTML = `<p class="empty-hint">No data matches the active cross-filters.</p>`;
    return;
  }

  const width = Math.max(520, days.length * 46 + 78);
  const height = 228;
  const pad = { top: 14, right: 16, bottom: 34, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const valueOf = (d) => {
    if (seriesConfig) return seriesConfig.reduce((s, cfg) => s + (d[cfg.key] || 0), 0);
    return metric === "total" ? d.input + d.cache + d.output : metric === "active" ? d.input + d.output : d.steps;
  };
  const maxVal = Math.max(0.0001, ...days.map(valueOf));

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height,
    role: "img",
    "aria-label": "Daily time series chart",
  });

  // Gridlines + Y-axis labels
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = pad.top + plotH * (1 - frac);
    svg.appendChild(el("line", { x1: pad.left, x2: width - pad.right, y1: y, y2: y, stroke: "var(--border)", "stroke-dasharray": i === 0 ? "" : "3 3" }));
    svg.appendChild(
      el("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", fill: "var(--fg-subtle)", "font-size": 12, "font-family": "var(--font-mono)" }, formatVal(maxVal * frac))
    );
  }

  const slotW = plotW / days.length;
  const barW = Math.min(34, Math.max(12, slotW * 0.64));

  days.forEach((d, idx) => {
    const x = pad.left + idx * slotW + (slotW - barW) / 2;
    const isSel = selectedDay === d.day;
    const g = el("g", { cursor: "pointer", opacity: selectedDay && !isSel ? "0.42" : "1" });

    // Invisible hit target across full column height
    g.appendChild(el("rect", { x: pad.left + idx * slotW, y: pad.top, width: slotW, height: plotH, fill: isSel ? "var(--primary-tint)" : "transparent" }));

    let curY = pad.top + plotH;
    const stacks = seriesConfig
      ? seriesConfig.map((cfg) => ({ val: d[cfg.key] || 0, color: cfg.color }))
      : metric === "total"
        ? [
            { val: d.cache, color: "var(--s-cobalt)" },
            { val: d.input, color: "var(--s-emerald)" },
            { val: d.output, color: "var(--s-amber)" },
          ]
        : metric === "active"
          ? [
              { val: d.input, color: "var(--s-emerald)" },
              { val: d.output, color: "var(--s-amber)" },
            ]
          : [{ val: d.steps, color: "var(--s-cobalt)" }];

    for (const seg of stacks) {
      if (seg.val <= 0) continue;
      const h = Math.max(2, (seg.val / maxVal) * plotH);
      curY -= h;
      g.appendChild(el("rect", { x, y: curY, width: barW, height: h, rx: 1.5, fill: seg.color }));
    }

    if (isSel) {
      g.appendChild(el("rect", { x: x - 2, y: curY - 2, width: barW + 4, height: pad.top + plotH - curY + 2, fill: "none", stroke: "var(--primary)", "stroke-width": 1.75, rx: 3 }));
    }

    const labelStep = Math.max(1, Math.ceil(days.length / 10));
    if (idx % labelStep === 0 || idx === days.length - 1 || isSel) {
      svg.appendChild(
        el("text", { x: x + barW / 2, y: height - 10, "text-anchor": "middle", fill: isSel ? "var(--primary)" : "var(--fg-muted)", "font-size": 12, "font-family": "var(--font-mono)" }, d.day.slice(5))
      );
    }

    g.addEventListener("pointerenter", (ev) => {
      if (tooltipBuilder) {
        const [title, rows] = tooltipBuilder(d);
        tooltip.show(ev, title, rows);
      } else {
        const hitPct = d.input + d.cache > 0 ? ((d.cache / (d.input + d.cache)) * 100).toFixed(1) : "0.0";
        tooltip.show(ev, `${d.day}`, [
          [lbl.cache, fmtNum(d.cache)],
          [lbl.uncached, fmtNum(d.input)],
          [lbl.output, fmtNum(d.output)],
          ["Cache Hit", `${hitPct}%`],
          [lbl.calls, fmtNum(d.steps)],
        ]);
      }
    });
    g.addEventListener("pointermove", (ev) => tooltip.move(ev));
    g.addEventListener("pointerleave", () => tooltip.hide());
    g.addEventListener("click", () => onSelectDay(d.day));
    svg.appendChild(g);
  });

  container.appendChild(svg);
}

// 2. Interactive Donut Chart for Model Mix (Tokens OR Spend)
export function renderDonutChart(donutHost, listHost, items, { selectedModel, onSelectModel, tooltip, centerLabel, formatVal = fmtNum }) {
  donutHost.innerHTML = "";
  listHost.innerHTML = "";

  if (!items.length) {
    donutHost.innerHTML = `<p class="empty-hint">No model data.</p>`;
    return;
  }

  const total = items.reduce((s, it) => s + it.value, 0) || 0.0001;
  const size = 152;
  const cx = size / 2;
  const cy = size / 2;
  const r = 54;
  const strokeW = 20;
  const circ = 2 * Math.PI * r;

  const svg = el("svg", { viewBox: `0 0 ${size} ${size}`, width: size, height: size, role: "img", "aria-label": "Model distribution" });
  svg.appendChild(el("circle", { cx, cy, r, fill: "none", stroke: "var(--border)", "stroke-width": strokeW }));

  let offset = 0;
  items.forEach((it, idx) => {
    const color = SERIES_COLORS[idx % SERIES_COLORS.length];
    const frac = it.value / total;
    const dash = Math.max(0, frac * circ - 1.5);
    const isSel = selectedModel === it.label;

    const seg = el("circle", {
      cx,
      cy,
      r,
      fill: "none",
      stroke: color,
      "stroke-width": isSel ? strokeW + 4 : strokeW,
      "stroke-dasharray": `${dash} ${circ}`,
      "stroke-dashoffset": -offset,
      transform: `rotate(-90 ${cx} ${cy})`,
      cursor: "pointer",
      opacity: selectedModel && !isSel ? "0.35" : "1",
    });

    seg.addEventListener("pointerenter", (ev) =>
      tooltip.show(ev, `${it.label} (${it.tier})`, [
        ["Share", `${(frac * 100).toFixed(1)}%`],
        ["Value", formatVal(it.value)],
        ["Calls", fmtNum(it.steps)],
        ["Cache Hit", `${it.cacheHitPct.toFixed(1)}%`],
      ])
    );
    seg.addEventListener("pointermove", (ev) => tooltip.move(ev));
    seg.addEventListener("pointerleave", () => tooltip.hide());
    seg.addEventListener("click", () => onSelectModel(it.label));
    svg.appendChild(seg);
    offset += frac * circ;

    // Interactive legend row
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `model-row${isSel ? " active" : ""}`;
    btn.innerHTML = `
      <span class="swatch" style="background:${color}"></span>
      <span class="model-row-name">${escapeHtml(it.label)}</span>
      <span class="model-row-val">${(frac * 100).toFixed(0)}% · ${escapeHtml(formatVal(it.value))}</span>
    `;
    btn.addEventListener("click", () => onSelectModel(it.label));
    listHost.appendChild(btn);
  });

  svg.appendChild(el("text", { x: cx, y: cy - 2, "text-anchor": "middle", fill: "var(--fg)", "font-size": 14, "font-weight": 700, "font-family": "var(--font-mono)" }, formatVal(total)));
  svg.appendChild(el("text", { x: cx, y: cy + 15, "text-anchor": "middle", fill: "var(--fg-muted)", "font-size": 12 }, centerLabel));
  donutHost.appendChild(svg);
}

// 3. Interactive Horizontal Bar List (Projects & Tiers)
export function renderHorizontalBars(container, items, { selectedKey, onSelect, tooltip, colorFn }) {
  container.innerHTML = "";
  if (!items.length) {
    container.innerHTML = `<p class="empty-hint">No items match active filters.</p>`;
    return;
  }

  const maxVal = Math.max(1, ...items.map((x) => x.value));
  const list = document.createElement("div");
  list.className = "hbar-list";

  items.forEach((it, idx) => {
    const pct = Math.max(2, (it.value / maxVal) * 100);
    const isSel = selectedKey === it.key;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `hbar-btn${isSel ? " active" : ""}`;
    const barColor = colorFn ? colorFn(it, idx) : SERIES_COLORS[idx % SERIES_COLORS.length];
    btn.innerHTML = `
      <div class="hbar-top">
        <span class="hbar-name">${escapeHtml(it.label)}</span>
        <span class="hbar-meta">${escapeHtml(it.meta)}</span>
      </div>
      <div class="hbar-track">
        <div class="hbar-fill" style="width:${pct.toFixed(1)}%;background:${barColor}"></div>
      </div>
    `;
    btn.addEventListener("pointerenter", (ev) => {
      if (it.tooltipRows) tooltip.show(ev, `${it.label} (click to filter)`, it.tooltipRows);
    });
    btn.addEventListener("pointermove", (ev) => tooltip.move(ev));
    btn.addEventListener("pointerleave", () => tooltip.hide());
    btn.addEventListener("click", () => onSelect(it.key));
    list.appendChild(btn);
  });

  container.appendChild(list);
}

// 4. ai-memory Ingestion & Indexing Pipeline Funnel (SVG)
export function renderMemoryFunnel(container, aiMemory, tooltip) {
  container.innerHTML = "";
  const ing = aiMemory.ingest || {};
  const der = aiMemory.derived || {};
  const cnt = aiMemory.counts || {};

  const received = (ing.accepted || 0) + (ing.droppedByPolicy || 0);
  const stored = ing.stored || 0;
  const dropped = ing.droppedByPolicy || 0;
  const dropPct = received > 0 ? ((dropped / received) * 100).toFixed(1) : "0.0";
  const ftsPct = cnt.observations > 0 ? Math.min(100, (der.observationsFtsRows / cnt.observations) * 100).toFixed(0) : "100";
  const embPct = cnt.pagesAll > 0 ? Math.min(100, (der.embeddingRows / cnt.pagesAll) * 100).toFixed(0) : "100";

  const stages = [
    { label: "Hook Events Observed", val: received || cnt.observations, max: Math.max(1, received || cnt.observations), color: "var(--s-steel)", detail: `${fmtNum(received)} seen since restart` },
    { label: `Noise Filtered (${dropPct}%)`, val: dropped, max: Math.max(1, received), color: "var(--s-amber)", detail: `${fmtNum(dropped)} pre-tool-use blocked` },
    { label: "Persisted to SQLite", val: stored, max: Math.max(1, received || stored), color: "var(--s-cobalt)", detail: `${fmtNum(stored)} stored · ${ing.failed || 0} failed` },
    { label: `FTS5 Full-Text (${ftsPct}%)`, val: der.observationsFtsRows, max: Math.max(1, cnt.observations), color: "var(--s-emerald)", detail: `${fmtNum(der.observationsFtsRows)} / ${fmtNum(cnt.observations)} obs` },
    { label: `384d Embeddings (${embPct}%)`, val: der.embeddingRows, max: Math.max(1, cnt.pagesAll), color: "var(--primary)", detail: `${der.embeddingRows} / ${cnt.pagesAll} pages · MiniLM` },
  ];

  const list = document.createElement("div");
  list.className = "hbar-list";
  for (const st of stages) {
    const pct = st.max > 0 ? Math.max(3, Math.min(100, (st.val / st.max) * 100)) : 0;
    const row = document.createElement("div");
    row.className = "hbar-btn";
    row.style.cursor = "default";
    row.innerHTML = `
      <div class="hbar-top">
        <span class="hbar-name">${escapeHtml(st.label)}</span>
        <span class="hbar-meta">${escapeHtml(st.detail)}</span>
      </div>
      <div class="hbar-track">
        <div class="hbar-fill" style="width:${pct.toFixed(1)}%;background:${st.color}"></div>
      </div>
    `;
    row.addEventListener("pointerenter", (ev) =>
      tooltip.show(ev, st.label, [
        ["Count", fmtNum(st.val)],
        ["Detail", st.detail],
      ])
    );
    row.addEventListener("pointermove", (ev) => tooltip.move(ev));
    row.addEventListener("pointerleave", () => tooltip.hide());
    list.appendChild(row);
  }
  container.appendChild(list);
}

// 5. ai-memory Interactive Knowledge Graph (Layered SVG Network: Projects <-> Wiki Pages <-> Tags)
export function renderMemoryGraph(container, graph, { onSelectPage, onFilterWiki, tooltip }) {
  container.innerHTML = "";
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];
  if (!nodes.length) {
    container.innerHTML = `<p class="empty-hint">No ai-memory wiki pages found yet. Write a durable note or run a session to populate the knowledge graph.</p>`;
    return;
  }

  const projects = nodes.filter((n) => n.type === "project");
  const pages = nodes.filter((n) => n.type === "semantic" || n.type === "episodic").slice(0, 18);
  const keptPageIds = new Set(pages.map((p) => p.id));
  const keptEdges = edges.filter((e) =>
    (e.kind === "owns" && keptPageIds.has(e.target)) || (e.kind === "tagged" && keptPageIds.has(e.source))
  );
  const usedTagIds = new Set(keptEdges.filter((e) => e.kind === "tagged").map((e) => e.target));
  const tags = nodes.filter((n) => n.type === "tag" && usedTagIds.has(n.id)).slice(0, 18);
  const keptTagIds = new Set(tags.map((t) => t.id));
  const finalEdges = keptEdges.filter((e) => e.kind !== "tagged" || keptTagIds.has(e.target));

  const maxRows = Math.max(projects.length, pages.length, tags.length, 4);
  const width = 760;
  const height = Math.max(330, Math.min(540, maxRows * 32 + 44));
  const colX = { project: 112, page: 328, tag: 615 };

  const pos = new Map();
  const placeColumn = (arr, x) => {
    const step = (height - 44) / Math.max(1, arr.length);
    arr.forEach((n, i) => {
      pos.set(n.id, { x, y: 24 + step * (i + 0.5), node: n });
    });
  };
  placeColumn(projects, colX.project);
  placeColumn(pages, colX.page);
  placeColumn(tags, colX.tag);

  // Build adjacency map for hover highlight
  const adj = new Map();
  for (const e of finalEdges) {
    if (!adj.has(e.source)) adj.set(e.source, new Set());
    if (!adj.has(e.target)) adj.set(e.target, new Set());
    adj.get(e.source).add(e.target);
    adj.get(e.target).add(e.source);
  }

  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img", "aria-label": "ai-memory knowledge graph" });

  // Column headers
  svg.appendChild(el("text", { x: colX.project, y: 15, "text-anchor": "middle", fill: "var(--fg-subtle)", "font-size": 12.5, "font-weight": 600 }, `PROJECTS (${projects.length})`));
  svg.appendChild(el("text", { x: colX.page, y: 15, "text-anchor": "middle", fill: "var(--fg-subtle)", "font-size": 12.5, "font-weight": 600 }, `WIKI PAGES (${pages.length})`));
  svg.appendChild(el("text", { x: colX.tag, y: 15, "text-anchor": "middle", fill: "var(--fg-subtle)", "font-size": 12.5, "font-weight": 600 }, `TAGS & ENTITIES (${tags.length})`));

  const edgeEls = [];
  for (const e of finalEdges) {
    const a = pos.get(e.source);
    const b = pos.get(e.target);
    if (!a || !b) continue;
    const midX = (a.x + b.x) / 2;
    const pathEl = el("path", {
      d: `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`,
      fill: "none",
      stroke: "var(--border-strong)",
      "stroke-width": 1.25,
      opacity: "0.55",
    });
    pathEl.dataset.source = e.source;
    pathEl.dataset.target = e.target;
    svg.appendChild(pathEl);
    edgeEls.push(pathEl);
  }

  const nodeEls = [];
  const colorByType = {
    project: "var(--s-cobalt)",
    semantic: "var(--s-emerald)",
    episodic: "var(--s-amber)",
    tag: "var(--s-steel)",
  };

  for (const [id, info] of pos.entries()) {
    const n = info.node;
    const g = el("g", { cursor: "pointer" });
    g.dataset.id = id;
    const fill = colorByType[n.type] || "var(--s-steel)";
    const radius = n.type === "project" ? 7 : n.type === "tag" ? 5.5 : 6.5;

    g.appendChild(el("circle", { cx: info.x, cy: info.y, r: radius, fill, stroke: "var(--surface)", "stroke-width": 1.5 }));

    const labelX = n.type === "project" ? info.x - 11 : n.type === "tag" ? info.x + 10 : info.x + 11;
    const anchor = n.type === "project" ? "end" : "start";
    const maxChars = n.type === "project" ? 14 : n.type === "tag" ? 16 : 30;
    const shortLbl = n.label.length > maxChars ? n.label.slice(0, maxChars - 1) + "…" : n.label;
    g.appendChild(
      el("text", { x: labelX, y: info.y + 4, "text-anchor": anchor, fill: "var(--fg)", "font-size": 13, "font-family": n.type === "tag" ? "var(--font-mono)" : "var(--font-sans)" }, shortLbl)
    );

    g.addEventListener("pointerenter", (ev) => {
      const neighbors = adj.get(id) || new Set();
      for (const ne of nodeEls) {
        const nid = ne.dataset.id;
        ne.setAttribute("opacity", nid === id || neighbors.has(nid) ? "1" : "0.2");
      }
      for (const ee of edgeEls) {
        const linked = ee.dataset.source === id || ee.dataset.target === id;
        ee.setAttribute("opacity", linked ? "0.95" : "0.1");
        ee.setAttribute("stroke", linked ? "var(--primary)" : "var(--border-strong)");
        ee.setAttribute("stroke-width", linked ? "2" : "1.25");
      }
      const rows =
        n.type === "semantic" || n.type === "episodic"
          ? [
              ["Project", n.project],
              ["Tier", n.type === "semantic" ? "Distilled (Semantic)" : "Session (Episodic)"],
              ["Words", String(n.words || 0)],
              ["Action", "Click to open Markdown"],
            ]
          : [
              ["Connections", String(neighbors.size)],
              ["Action", "Click to filter wiki below"],
            ];
      tooltip.show(ev, n.fullTitle || n.label, rows);
    });

    g.addEventListener("pointermove", (ev) => tooltip.move(ev));
    g.addEventListener("pointerleave", () => {
      for (const ne of nodeEls) ne.setAttribute("opacity", "1");
      for (const ee of edgeEls) {
        ee.setAttribute("opacity", "0.55");
        ee.setAttribute("stroke", "var(--border-strong)");
        ee.setAttribute("stroke-width", "1.25");
      }
      tooltip.hide();
    });

    g.addEventListener("click", () => {
      if (n.relPath) onSelectPage(n.relPath, n.fullTitle || n.label);
      else onFilterWiki(n.label.replace(/^#/, ""));
    });

    svg.appendChild(g);
    nodeEls.push(g);
  }

  container.appendChild(svg);
}

// 6. Interactive Glossary Concept Map (4-pillar layered SVG linking all Hub terms)
export function renderGlossaryMap(container, terms, categories, { lang, selectedId, onSelectTerm, tooltip }) {
  container.innerHTML = "";
  const cols = categories.filter((c) => c.id !== "all");
  const byCat = new Map(cols.map((c) => [c.id, terms.filter((tm) => tm.cat === c.id)]));
  const maxRows = Math.max(4, ...[...byCat.values()].map((a) => a.length));
  const width = 980;
  const height = Math.max(330, maxRows * 40 + 52);
  const colPositions = [118, 365, 622, 862];

  const pos = new Map();
  cols.forEach((cat, ci) => {
    const arr = byCat.get(cat.id) || [];
    const step = (height - 52) / Math.max(1, arr.length);
    arr.forEach((tm, ri) => {
      pos.set(tm.id, { x: colPositions[ci], y: 34 + step * (ri + 0.5), term: tm, color: cat.color });
    });
  });

  // Deduplicated undirected edges between related terms
  const edges = [];
  const seenEdge = new Set();
  const adj = new Map();
  for (const tm of terms) {
    for (const relId of tm.related || []) {
      if (!pos.has(relId)) continue;
      const key = tm.id < relId ? `${tm.id}|${relId}` : `${relId}|${tm.id}`;
      if (seenEdge.has(key)) continue;
      seenEdge.add(key);
      edges.push({ a: tm.id, b: relId });
      if (!adj.has(tm.id)) adj.set(tm.id, new Set());
      if (!adj.has(relId)) adj.set(relId, new Set());
      adj.get(tm.id).add(relId);
      adj.get(relId).add(tm.id);
    }
  }

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height,
    role: "img",
    "aria-label": lang === "pt" ? "Mapa de conceitos conectados do Hub" : "Connected Hub concept map",
  });

  // Pillar column headers
  cols.forEach((cat, ci) => {
    svg.appendChild(
      el(
        "text",
        { x: colPositions[ci], y: 18, "text-anchor": "middle", fill: cat.color, "font-size": 12.5, "font-weight": 700 },
        (lang === "pt" ? cat.pt : cat.en).toUpperCase()
      )
    );
  });

  // Connection curves
  const edgeEls = [];
  for (const e of edges) {
    const pa = pos.get(e.a);
    const pb = pos.get(e.b);
    const sameCol = Math.abs(pa.x - pb.x) < 5;
    const d = sameCol
      ? `M ${pa.x} ${pa.y} Q ${pa.x + 42} ${(pa.y + pb.y) / 2}, ${pb.x} ${pb.y}`
      : `M ${pa.x} ${pa.y} C ${(pa.x + pb.x) / 2} ${pa.y}, ${(pa.x + pb.x) / 2} ${pb.y}, ${pb.x} ${pb.y}`;
    const pEl = el("path", { d, fill: "none", stroke: "var(--border-strong)", "stroke-width": 1.2, opacity: "0.52" });
    pEl.dataset.a = e.a;
    pEl.dataset.b = e.b;
    svg.appendChild(pEl);
    edgeEls.push(pEl);
  }

  const nodeEls = [];
  const applyHighlight = (focusId) => {
    if (!focusId) {
      for (const ne of nodeEls) ne.setAttribute("opacity", "1");
      for (const ee of edgeEls) {
        ee.setAttribute("opacity", "0.52");
        ee.setAttribute("stroke", "var(--border-strong)");
        ee.setAttribute("stroke-width", "1.2");
      }
      return;
    }
    const nbrs = adj.get(focusId) || new Set();
    for (const ne of nodeEls) {
      const nid = ne.dataset.id;
      ne.setAttribute("opacity", nid === focusId || nbrs.has(nid) ? "1" : "0.22");
    }
    for (const ee of edgeEls) {
      const linked = ee.dataset.a === focusId || ee.dataset.b === focusId;
      ee.setAttribute("opacity", linked ? "0.95" : "0.08");
      ee.setAttribute("stroke", linked ? "var(--primary)" : "var(--border-strong)");
      ee.setAttribute("stroke-width", linked ? "2" : "1.15");
    }
  };

  for (const [id, info] of pos.entries()) {
    const copy = info.term[lang] || info.term.en;
    const isSel = selectedId === id;
    const shortName = copy.term.replace(/\s*\([^)]*\)/g, "");
    const label = shortName.length > 26 ? shortName.slice(0, 25) + "…" : shortName;
    const pillW = Math.min(212, Math.max(96, label.length * 7.5 + 24));
    const pillH = 26;

    const g = el("g", { cursor: "pointer" });
    g.dataset.id = id;
    g.appendChild(
      el("rect", {
        x: info.x - pillW / 2,
        y: info.y - pillH / 2,
        width: pillW,
        height: pillH,
        rx: 6,
        fill: isSel ? "var(--primary-tint)" : "var(--surface)",
        stroke: isSel ? "var(--primary)" : info.color,
        "stroke-width": isSel ? 2 : 1.25,
      })
    );
    g.appendChild(
      el(
        "text",
        { x: info.x, y: info.y + 4.5, "text-anchor": "middle", fill: "var(--fg)", "font-size": 12.5, "font-weight": isSel ? 700 : 550 },
        label
      )
    );

    g.addEventListener("pointerenter", (ev) => {
      applyHighlight(id);
      const relCount = (adj.get(id) || new Set()).size;
      tooltip.show(ev, copy.term, [
        [lang === "pt" ? "Resumo" : "Summary", copy.aka],
        [lang === "pt" ? "Conexões" : "Connected terms", String(relCount)],
        [lang === "pt" ? "Ação" : "Action", lang === "pt" ? "Clique para ler abaixo" : "Click to jump below"],
      ]);
    });
    g.addEventListener("pointermove", (ev) => tooltip.move(ev));
    g.addEventListener("pointerleave", () => {
      applyHighlight(selectedId || null);
      tooltip.hide();
    });
    g.addEventListener("click", () => onSelectTerm(id));
    svg.appendChild(g);
    nodeEls.push(g);
  }

  if (selectedId) applyHighlight(selectedId);
  container.appendChild(svg);
}

// 7. Interactive Historical Performance Trend Line/Area Chart (with Target Benchmark Line)
export function renderTrendChart(
  container,
  points,
  {
    valueKey,
    secondaryKey = null,
    color = "var(--primary)",
    secondaryColor = "var(--s-amber)",
    targetVal = null,
    targetLabel = "",
    yMaxFixed = null,
    formatVal = fmtNum,
    selectedDay = null,
    onSelectDay = () => {},
    tooltip,
    tooltipBuilder,
  }
) {
  container.innerHTML = "";
  if (!points.length) {
    container.innerHTML = `<p class="empty-hint">No historical data matches the current filters.</p>`;
    return;
  }

  const width = Math.max(620, points.length * 56 + 100);
  const height = 248;
  const pad = { top: 18, right: 24, bottom: 34, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => Number(p[valueKey]) || 0);
  const secVals = secondaryKey ? points.map((p) => Number(p[secondaryKey]) || 0) : [];
  const rawMax = Math.max(1, ...vals, ...secVals, targetVal ?? 0);
  const yMax = yMaxFixed ?? rawMax * 1.12;

  const xOf = (idx) => (points.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (points.length - 1)) * plotW);
  const yOf = (v) => pad.top + plotH * (1 - Math.max(0, Math.min(1, v / yMax)));

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height,
    role: "img",
    "aria-label": "Historical optimization trend chart",
  });

  // Gridlines + Y ticks
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = pad.top + plotH * (1 - frac);
    svg.appendChild(
      el("line", { x1: pad.left, x2: width - pad.right, y1: y, y2: y, stroke: "var(--border)", "stroke-dasharray": i === 0 ? "" : "3 3" })
    );
    svg.appendChild(
      el("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", fill: "var(--fg-subtle)", "font-size": 12, "font-family": "var(--font-mono)" }, formatVal(yMax * frac))
    );
  }

  // Target benchmark line
  if (targetVal !== null && targetVal <= yMax) {
    const ty = yOf(targetVal);
    svg.appendChild(
      el("line", { x1: pad.left, x2: width - pad.right, y1: ty, y2: ty, stroke: "var(--ok)", "stroke-width": 1.35, "stroke-dasharray": "6 4", opacity: "0.85" })
    );
    if (targetLabel) {
      svg.appendChild(
        el("text", { x: width - pad.right - 4, y: ty - 6, "text-anchor": "end", fill: "var(--ok)", "font-size": 12, "font-weight": 600, "font-family": "var(--font-mono)" }, targetLabel)
      );
    }
  }

  // Area fill under primary line
  if (points.length >= 2) {
    const linePts = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(Number(p[valueKey]) || 0).toFixed(1)}`);
    const areaD = `M ${xOf(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${linePts.join(" L ")} L ${xOf(points.length - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;
    svg.appendChild(el("path", { d: areaD, fill: color, opacity: "0.12" }));
    svg.appendChild(el("polyline", { points: linePts.join(" "), fill: "none", stroke: color, "stroke-width": 2.25, "stroke-linejoin": "round", "stroke-linecap": "round" }));

    if (secondaryKey) {
      const secPts = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(Number(p[secondaryKey]) || 0).toFixed(1)}`);
      svg.appendChild(el("polyline", { points: secPts.join(" "), fill: "none", stroke: secondaryColor, "stroke-width": 1.85, "stroke-dasharray": "4 3", "stroke-linejoin": "round" }));
    }
  }

  // Interactive points & vertical hover hit zones
  const slotW = points.length > 1 ? plotW / (points.length - 1) : plotW;
  const labelStep = Math.max(1, Math.ceil(points.length / 10));

  points.forEach((p, idx) => {
    const cx = xOf(idx);
    const cy = yOf(Number(p[valueKey]) || 0);
    const isSel = selectedDay === p.day;

    const g = el("g", { cursor: "pointer" });
    g.appendChild(
      el("rect", {
        x: Math.max(pad.left, cx - slotW / 2),
        y: pad.top,
        width: Math.min(slotW, width - pad.right - Math.max(pad.left, cx - slotW / 2)),
        height: plotH,
        fill: isSel ? "var(--primary-tint)" : "transparent",
      })
    );

    if (secondaryKey) {
      const sy = yOf(Number(p[secondaryKey]) || 0);
      g.appendChild(el("circle", { cx, cy: sy, r: isSel ? 5 : 3.5, fill: secondaryColor, stroke: "var(--surface)", "stroke-width": 1.5 }));
    }
    g.appendChild(el("circle", { cx, cy, r: isSel ? 6 : 4.25, fill: color, stroke: "var(--surface)", "stroke-width": 1.75 }));

    if (idx % labelStep === 0 || idx === points.length - 1 || isSel) {
      svg.appendChild(
        el("text", { x: cx, y: height - 10, "text-anchor": "middle", fill: isSel ? "var(--primary)" : "var(--fg-muted)", "font-size": 12, "font-family": "var(--font-mono)" }, p.day.slice(5))
      );
    }

    g.addEventListener("pointerenter", (ev) => {
      const [title, rows] = tooltipBuilder(p);
      tooltip.show(ev, title, rows);
    });
    g.addEventListener("pointermove", (ev) => tooltip.move(ev));
    g.addEventListener("pointerleave", () => tooltip.hide());
    g.addEventListener("click", () => onSelectDay(p.day));
    svg.appendChild(g);
  });

  container.appendChild(svg);
}
