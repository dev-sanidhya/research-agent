import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { icons } from "./icons.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORTS_DIR = path.join(__dirname, "..", "reports");

const SECTIONS = [
  ["topic", "Topics"],
  ["competitor", "Competitors"],
  ["source", "Watched Sources"]
];

function groupByKind(items) {
  const groups = { topic: [], competitor: [], source: [] };
  for (const item of items) {
    groups[item.matchedKind]?.push(item);
  }
  return groups;
}

function groupByKey(items) {
  const byKey = {};
  for (const item of items) {
    byKey[item.matchedOn] = byKey[item.matchedOn] || [];
    byKey[item.matchedOn].push(item);
  }
  return byKey;
}

function formatDate(iso) {
  if (!iso) return "unknown date";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function toMarkdown(items, config, meta) {
  const groups = groupByKind(items);
  const lines = [];
  lines.push(`# Economics News Briefing — ${config.country}`);
  lines.push(`_Generated ${new Date().toLocaleString()}_`);
  lines.push("");
  lines.push(`Scanned ${meta.feedCount} feeds, found ${meta.rawCount} raw items, kept ${items.length} after filtering.`);
  lines.push(`AI relevance pass: ${meta.aiApplied ? `applied (${meta.aiProvider})` : `skipped (${meta.aiError || "no key"})`}`);
  if (meta.errors.length) {
    lines.push("");
    lines.push(`**Feed errors:** ${meta.errors.map((e) => e.feed).join(", ")}`);
  }
  lines.push("");

  for (const [kind, label] of SECTIONS) {
    const groupItems = groups[kind];
    if (!groupItems.length) continue;
    lines.push(`## ${label}`);
    lines.push("");

    const byKey = groupByKey(groupItems);
    for (const [key, keyItems] of Object.entries(byKey)) {
      lines.push(`### ${key}`);
      for (const item of keyItems) {
        lines.push(`- **${item.title}** (score ${item.score}, ${formatDate(item.publishedAt)}, ${item.source})`);
        if (item.aiWhy) lines.push(`  > ${item.aiWhy}`);
        lines.push(`  ${item.link}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

export function toConsole(items, config, meta) {
  const lines = [];
  lines.push(`\n=== Economics News Briefing: ${config.country} ===`);
  lines.push(`Feeds scanned: ${meta.feedCount} | Raw items: ${meta.rawCount} | Kept: ${items.length}`);
  lines.push(`AI relevance pass: ${meta.aiApplied ? `applied (${meta.aiProvider})` : `skipped (${meta.aiError || "no key"})`}`);
  if (meta.errors.length) {
    lines.push(`Feed errors: ${meta.errors.map((e) => e.feed).join(", ")}`);
  }
  lines.push("");

  if (!items.length) {
    lines.push("No meaningful updates found in this window.");
    return lines.join("\n");
  }

  for (const item of items) {
    lines.push(`[${item.matchedKind}:${item.matchedOn}] (score ${item.score}) ${item.title}`);
    if (item.aiWhy) lines.push(`  ~ ${item.aiWhy}`);
    lines.push(`  ${formatDate(item.publishedAt)} — ${item.source}`);
    lines.push(`  ${item.link}`);
    lines.push("");
  }

  return lines.join("\n");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCard(item) {
  return `
    <article class="card">
      <div class="card-head">
        <span class="badge badge-${escapeHtml(item.matchedKind)}"><i class="icon">${icons[item.matchedKind] || ""}</i> ${escapeHtml(item.matchedOn)}</span>
        <span class="badge badge-score">relevance ${item.score}</span>
      </div>
      <a class="card-title" href="${escapeHtml(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a>
      ${item.aiWhy ? `<p class="card-why"><span class="ai-tag">AI</span> ${escapeHtml(item.aiWhy)}</p>` : ""}
      <div class="card-meta">${formatDate(item.publishedAt)} · ${escapeHtml(item.source)}</div>
    </article>`;
}

export function toHtml(items, config, meta) {
  const groups = groupByKind(items);

  const sectionHtml = SECTIONS.map(([kind, label]) => {
    const groupItems = groups[kind];
    if (!groupItems.length) return "";

    const byKey = groupByKey(groupItems);
    const keyBlocks = Object.entries(byKey)
      .map(
        ([key, keyItems]) => `
        <div class="key-group">
          <h3><i class="icon">${icons[kind] || ""}</i> ${escapeHtml(key)} <span class="count">${keyItems.length}</span></h3>
          <div class="card-grid">${keyItems.map(renderCard).join("")}</div>
        </div>`
      )
      .join("");

    return `<section class="briefing-section"><h2>${label}</h2>${keyBlocks}</section>`;
  }).join("");

  const aiStatus = meta.aiApplied
    ? `<span class="pill pill-ok">AI relevance pass · ${escapeHtml(meta.aiProvider)}</span>`
    : `<span class="pill pill-warn" title="${escapeHtml(meta.aiError || "")}">AI pass skipped${meta.aiError ? " — " + escapeHtml(meta.aiError) : ""}</span>`;

  return `
    <div class="stat-row">
      <div class="stat"><strong>${meta.feedCount}</strong><span>feeds scanned</span></div>
      <div class="stat"><strong>${meta.rawCount}</strong><span>raw items</span></div>
      <div class="stat"><strong>${items.length}</strong><span>kept</span></div>
      ${aiStatus}
      ${meta.errors.length ? `<span class="pill pill-err">${escapeHtml(meta.errors.map((e) => e.feed).join(", "))}</span>` : ""}
    </div>
    ${items.length ? sectionHtml : `<p class="empty">No meaningful updates found in this window.</p>`}
  `;
}

export function saveMarkdownReport(markdown) {
  if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filePath = path.join(REPORTS_DIR, `briefing-${timestamp}.md`);
  fs.writeFileSync(filePath, markdown, "utf-8");
  return filePath;
}
