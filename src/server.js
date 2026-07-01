process.loadEnvFile?.(new URL("../.env", import.meta.url));

import http from "http";
import {
  loadConfig,
  saveConfig,
  addTopic,
  removeTopic,
  addCompetitor,
  removeCompetitor,
  addSource,
  removeSource
} from "./config.js";
import { runPipeline } from "./pipeline.js";
import { toHtml } from "./report.js";
import { icons } from "./icons.js";

const PORT = process.env.PORT || 3000;

let cache = {
  html: `<p class="empty">Running first briefing…</p>`,
  meta: null,
  generatedAt: null
};

async function regenerate() {
  const config = loadConfig();
  const { items, meta } = await runPipeline(config, process.env);
  cache = { html: toHtml(items, config, meta), meta, generatedAt: new Date() };
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function chip(kind, value) {
  return `<span class="chip">${escapeHtml(value)}<form class="chip-form" method="POST" action="/config/${kind}/remove">
    <input type="hidden" name="value" value="${escapeHtml(value)}"/>
    <button type="submit" aria-label="remove ${escapeHtml(value)}"><i class="icon icon-sm">${icons.close}</i></button>
  </form></span>`;
}

function aiStatusBlock() {
  const meta = cache.meta;
  if (!meta) {
    return `<div class="ai-status ai-status-pending"><span class="dot"></span> Not run yet</div>`;
  }
  if (meta.aiApplied) {
    return `<div class="ai-status ai-status-ok"><span class="dot"></span> ${escapeHtml(meta.aiProvider)}</div>`;
  }
  return `<div class="ai-status ai-status-warn" title="${escapeHtml(meta.aiError || "")}"><span class="dot"></span> AI skipped</div>`;
}

function layout(config) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Economics News Agent · ${escapeHtml(config.country)}</title>
<style>
  :root {
    --bg: #f3f4f7; --panel: #ffffff; --border: #e6e8ec; --text: #14161a; --muted: #6b7280;
    --accent: #2f6fed; --accent-soft: #eaf1ff;
    --ok: #12805c; --ok-soft: #e4f7ef;
    --warn: #a15c00; --warn-soft: #fff2df;
    --err: #b3261e; --err-soft: #fde8e8;
    --side-bg: #12141c; --side-bg-raised: #191c26; --side-border: rgba(255,255,255,0.08);
    --side-text: #e7e9ee; --side-muted: #8b8fa3;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; color: var(--text); background: var(--bg);
    font-family: "Inter", -apple-system, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .icon { display: inline-flex; width: 1em; height: 1em; vertical-align: -0.15em; }
  .icon svg { width: 100%; height: 100%; }
  .icon-sm { width: 0.75em; height: 0.75em; }

  .shell { display: grid; grid-template-columns: 288px 1fr; min-height: 100vh; }

  /* ---------- Sidebar ---------- */
  .sidebar { background: var(--side-bg); color: var(--side-text); display: flex; flex-direction: column; }
  .sidebar-scroll { flex: 1; overflow-y: auto; padding: 1.4rem 1.3rem 1rem; }
  .brand { display: flex; align-items: center; gap: 0.65rem; margin-bottom: 1.6rem; }
  .brand-mark {
    width: 34px; height: 34px; border-radius: 9px; flex-shrink: 0;
    background: linear-gradient(135deg, #4c82f7, #2952c8);
    display: flex; align-items: center; justify-content: center; color: white;
  }
  .brand-mark .icon { width: 18px; height: 18px; }
  .brand-name { font-weight: 650; font-size: 0.95rem; line-height: 1.2; }
  .brand-sub { font-size: 0.72rem; color: var(--side-muted); margin-top: 0.1rem; }

  .side-card {
    background: var(--side-bg-raised); border: 1px solid var(--side-border); border-radius: 10px;
    padding: 0.75rem 0.85rem; margin-bottom: 1.4rem;
  }
  .ai-status { display: flex; align-items: center; gap: 0.5rem; font-size: 0.78rem; font-weight: 600; }
  .ai-status .dot { width: 7px; height: 7px; border-radius: 999px; background: var(--side-muted); flex-shrink: 0; }
  .ai-status-ok { color: #6ee7ac; } .ai-status-ok .dot { background: #34d399; box-shadow: 0 0 0 3px rgba(52,211,153,0.18); }
  .ai-status-warn { color: #fbbf6a; } .ai-status-warn .dot { background: #f5a623; box-shadow: 0 0 0 3px rgba(245,166,35,0.18); }
  .ai-status-pending { color: var(--side-muted); }
  .side-card-label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--side-muted); margin-bottom: 0.4rem; }

  .side-section { margin-bottom: 1.6rem; }
  .side-section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.6rem; }
  .side-section-head h4 { display: flex; align-items: center; gap: 0.4rem; font-size: 0.76rem; font-weight: 650; text-transform: uppercase; letter-spacing: 0.06em; color: var(--side-muted); margin: 0; }
  .side-section-head .count { font-size: 0.68rem; color: var(--side-muted); background: var(--side-bg-raised); border: 1px solid var(--side-border); border-radius: 999px; padding: 0.05rem 0.45rem; }

  .chips { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.55rem; }
  .chip {
    display: inline-flex; align-items: center; gap: 0.35rem;
    background: rgba(79,130,247,0.14); color: #a9c6ff; border: 1px solid rgba(79,130,247,0.25);
    border-radius: 999px; padding: 0.3rem 0.3rem 0.3rem 0.7rem; font-size: 0.78rem;
  }
  .chip-form { margin: 0; display: inline-flex; }
  .chip button { border: none; background: rgba(255,255,255,0.08); color: #a9c6ff; cursor: pointer; border-radius: 999px; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; padding: 0; }
  .chip button:hover { background: var(--err); color: white; }

  .source-list { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.55rem; }
  .source-item { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; background: var(--side-bg-raised); border: 1px solid var(--side-border); border-radius: 8px; padding: 0.4rem 0.55rem; font-size: 0.78rem; }
  .source-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .source-item form { margin: 0; }
  .source-item button { border: none; background: none; color: var(--side-muted); cursor: pointer; padding: 0.1rem; }
  .source-item button:hover { color: var(--err); }

  .empty-hint { color: var(--side-muted); font-size: 0.78rem; font-style: italic; margin-bottom: 0.55rem; }

  .add-form { display: flex; gap: 0.35rem; }
  .add-form input {
    flex: 1; min-width: 0; padding: 0.42rem 0.6rem; border-radius: 7px; font-size: 0.8rem;
    background: var(--side-bg-raised); border: 1px solid var(--side-border); color: var(--side-text);
  }
  .add-form input::placeholder { color: var(--side-muted); }
  .add-form input:focus, .country-form input:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
  .add-form button, .country-form button {
    border: none; background: var(--accent); color: white; border-radius: 7px;
    width: 32px; flex-shrink: 0; cursor: pointer; display: flex; align-items: center; justify-content: center;
  }
  .add-form button:hover, .country-form button:hover { background: #4c82f7; }
  .text-btn { width: auto !important; padding: 0 0.75rem; font-size: 0.8rem; font-weight: 600; }
  .country-form { display: flex; gap: 0.35rem; }
  .country-form input {
    flex: 1; padding: 0.42rem 0.6rem; border-radius: 7px; font-size: 0.82rem; font-weight: 600;
    background: var(--side-bg-raised); border: 1px solid var(--side-border); color: var(--side-text);
  }
  .sidebar-footer { padding: 0.9rem 1.3rem; border-top: 1px solid var(--side-border); font-size: 0.7rem; color: var(--side-muted); }

  /* ---------- Main content ---------- */
  main { padding: 1.9rem 2.4rem 3rem; }
  .topbar { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 1.4rem; gap: 1rem; }
  .topbar h1 { font-size: 1.35rem; margin: 0; letter-spacing: -0.01em; }
  .last-run { color: var(--muted); font-size: 0.8rem; margin-top: 0.25rem; }
  .run-btn {
    background: var(--accent); color: white; border: none; padding: 0.62rem 1.2rem; border-radius: 8px;
    font-size: 0.86rem; font-weight: 600; cursor: pointer; box-shadow: 0 1px 2px rgba(47,111,237,0.35);
    display: inline-flex; align-items: center; gap: 0.4rem;
  }
  .run-btn:hover { background: #4c82f7; }
  .run-btn[disabled] { opacity: 0.65; cursor: wait; }

  .stat-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.6rem; }
  .stat { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 0.55rem 1rem; text-align: center; min-width: 84px; }
  .stat strong { display: block; font-size: 1.15rem; }
  .stat span { font-size: 0.68rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.03em; }
  .pill { border-radius: 999px; padding: 0.4rem 0.8rem; font-size: 0.78rem; font-weight: 600; }
  .pill-ok { background: var(--ok-soft); color: var(--ok); }
  .pill-warn { background: var(--warn-soft); color: var(--warn); }
  .pill-err { background: var(--err-soft); color: var(--err); }

  .briefing-section { margin-bottom: 2.1rem; }
  .briefing-section > h2 { font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); border-bottom: 1px solid var(--border); padding-bottom: 0.55rem; font-weight: 700; }
  .key-group { margin-top: 1.2rem; }
  .key-group h3 { font-size: 0.95rem; margin: 0 0 0.65rem; display: flex; align-items: center; gap: 0.45rem; color: #2a2d34; }
  .count { background: var(--border); color: var(--muted); font-size: 0.68rem; border-radius: 999px; padding: 0.1rem 0.5rem; }
  .card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 0.8rem; }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 0.95rem 1.05rem;
    display: flex; flex-direction: column; gap: 0.45rem; box-shadow: 0 1px 2px rgba(20,22,26,0.04);
    transition: box-shadow 0.15s, transform 0.15s;
  }
  .card:hover { box-shadow: 0 4px 14px rgba(20,22,26,0.08); transform: translateY(-1px); }
  .card-head { display: flex; gap: 0.4rem; flex-wrap: wrap; }
  .badge { display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.68rem; font-weight: 650; padding: 0.18rem 0.55rem; border-radius: 999px; background: var(--border); color: var(--muted); }
  .badge-topic { background: #e9f3ff; color: #1a5fc4; }
  .badge-competitor { background: #fdeee0; color: #b5560a; }
  .badge-source { background: #eef0f4; color: #444b57; }
  .badge-score { background: #f0f0f0; color: #555; }
  .card-title { font-weight: 620; font-size: 0.93rem; color: var(--text); text-decoration: none; line-height: 1.4; }
  .card-title:hover { color: var(--accent); }
  .card-why { font-size: 0.82rem; color: #3b3f45; background: #f7f9fc; border-left: 3px solid var(--accent); padding: 0.4rem 0.6rem; margin: 0; border-radius: 0 7px 7px 0; line-height: 1.4; }
  .ai-tag { display: inline-block; background: var(--accent); color: white; font-size: 0.62rem; font-weight: 700; border-radius: 4px; padding: 0.05rem 0.35rem; margin-right: 0.3rem; vertical-align: 1px; }
  .card-meta { font-size: 0.72rem; color: var(--muted); }
  .empty { color: var(--muted); font-style: italic; }

  @media (max-width: 900px) {
    .shell { grid-template-columns: 1fr; }
    .sidebar { border-right: none; }
  }
</style>
</head>
<body>
  <div class="shell">
    <aside class="sidebar">
      <div class="sidebar-scroll">
        <div class="brand">
          <div class="brand-mark"><i class="icon">${icons.bolt}</i></div>
          <div>
            <div class="brand-name">Econ News Agent</div>
            <div class="brand-sub">AI-monitored economics briefing</div>
          </div>
        </div>

        <div class="side-card">
          <div class="side-card-label">AI engine</div>
          ${aiStatusBlock()}
        </div>

        <div class="side-section">
          <div class="side-section-head"><h4>Country</h4></div>
          <form class="country-form" method="POST" action="/config/country">
            <input type="text" name="value" value="${escapeHtml(config.country)}" required />
            <button type="submit" class="text-btn" aria-label="Set country">Set</button>
          </form>
        </div>

        <div class="side-section">
          <div class="side-section-head">
            <h4><i class="icon">${icons.topic}</i> Topics</h4>
            <span class="count">${config.topics.length}</span>
          </div>
          <div class="chips">${config.topics.map((t) => chip("topic", t)).join("")}</div>
          ${!config.topics.length ? `<div class="empty-hint">No topics tracked yet</div>` : ""}
          <form class="add-form" method="POST" action="/config/topic/add">
            <input type="text" name="value" placeholder="e.g. inflation" required/>
            <button type="submit" aria-label="Add topic"><i class="icon icon-sm">${icons.plus}</i></button>
          </form>
        </div>

        <div class="side-section">
          <div class="side-section-head">
            <h4><i class="icon">${icons.competitor}</i> Competitors</h4>
            <span class="count">${config.competitors.length}</span>
          </div>
          <div class="chips">${config.competitors.map((c) => chip("competitor", c)).join("")}</div>
          ${!config.competitors.length ? `<div class="empty-hint">No competitors tracked yet</div>` : ""}
          <form class="add-form" method="POST" action="/config/competitor/add">
            <input type="text" name="value" placeholder="e.g. Adani Group" required/>
            <button type="submit" aria-label="Add competitor"><i class="icon icon-sm">${icons.plus}</i></button>
          </form>
        </div>

        <div class="side-section">
          <div class="side-section-head">
            <h4><i class="icon">${icons.source}</i> Sources</h4>
            <span class="count">${config.sources.length}</span>
          </div>
          <div class="source-list">
            ${config.sources
              .map(
                (s) => `<div class="source-item">
                  <span title="${escapeHtml(s.url)}">${escapeHtml(s.name)}</span>
                  <form method="POST" action="/config/source/remove">
                    <input type="hidden" name="value" value="${escapeHtml(s.name)}"/>
                    <button type="submit" aria-label="remove ${escapeHtml(s.name)}"><i class="icon icon-sm">${icons.close}</i></button>
                  </form>
                </div>`
              )
              .join("")}
          </div>
          ${!config.sources.length ? `<div class="empty-hint">No custom sources yet</div>` : ""}
          <form class="add-form" method="POST" action="/config/source/add">
            <input type="text" name="name" placeholder="name" required style="max-width:38%"/>
            <input type="text" name="url" placeholder="RSS URL" required/>
            <button type="submit" aria-label="Add source"><i class="icon icon-sm">${icons.plus}</i></button>
          </form>
        </div>
      </div>
      <div class="sidebar-footer">Google News RSS + custom feeds · rule-based filter · LLM relevance pass</div>
    </aside>

    <main>
      <div class="topbar">
        <div>
          <h1>Economics Briefing — ${escapeHtml(config.country)}</h1>
          <div class="last-run">${cache.generatedAt ? `Last run: ${cache.generatedAt.toLocaleString()}` : "Not run yet"}</div>
        </div>
        <form method="POST" action="/run" onsubmit="this.querySelector('button').disabled=true; this.querySelector('button').innerHTML='Running…';">
          <button class="run-btn" type="submit"><i class="icon icon-sm">${icons.bolt}</i> Run now</button>
        </form>
      </div>
      __BODY__
    </main>
  </div>
</body>
</html>`;
}

function page(config) {
  return layout(config).replace("__BODY__", cache.html);
}

function parseForm(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(Object.fromEntries(new URLSearchParams(body)));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function redirect(res) {
  res.writeHead(302, { Location: "/" });
  res.end();
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(page(loadConfig()));
      return;
    }

    if (req.method === "POST" && req.url === "/run") {
      await regenerate();
      redirect(res);
      return;
    }

    if (req.method === "POST" && req.url === "/config/country") {
      const { value } = await parseForm(req);
      const cfg = loadConfig();
      cfg.country = value;
      saveConfig(cfg);
      redirect(res);
      return;
    }

    if (req.method === "POST" && req.url.startsWith("/config/")) {
      const { value, name, url } = await parseForm(req);
      const [, , entity, action] = req.url.split("/");

      if (entity === "topic" && action === "add") addTopic(value);
      else if (entity === "topic" && action === "remove") removeTopic(value);
      else if (entity === "competitor" && action === "add") addCompetitor(value);
      else if (entity === "competitor" && action === "remove") removeCompetitor(value);
      else if (entity === "source" && action === "add") addSource(name, url);
      else if (entity === "source" && action === "remove") removeSource(value);

      redirect(res);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Server error: ${err.message}`);
  }
});

server.listen(PORT, async () => {
  console.log(`Econ News Agent running at http://localhost:${PORT}`);
  await regenerate();
  console.log("Initial briefing generated.");
});
