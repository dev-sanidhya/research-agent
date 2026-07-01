# Economics News Monitoring Agent

An AI agent that watches a country's economic news — by topic (e.g.
"inflation"), by competitor/company, and by custom feed — filters out noise
with a real LLM relevance pass, and delivers a structured briefing via a
local web dashboard (or CLI/console/markdown).

## Why this design

- **No news API keys required.** Google News RSS (`news.google.com/rss/search?q=...`)
  gives full-text search over global news for free, with no signup and no
  rate-limit friction — ideal for a fast-turnaround prototype. Each tracked
  topic or competitor becomes its own search query/feed, and any custom RSS
  URL (e.g. a specific outlet) can be added the same way. This keeps the
  "sources" abstraction uniform: everything is a feed URL under the hood.
- **Config-driven, not hardcoded.** `data/config.json` holds `country`,
  `topics`, `competitors`, `sources`, and `filters`. Both the CLI
  (`config topic add/remove`, etc.) and the web dashboard mutate this same
  file directly, so adding/removing what's monitored needs no code changes
  or restarts — it's read fresh on every run.
- **Two-stage filtering — rules, then AI.** Raw RSS results are noisy
  (duplicates across outlets, unrelated stories that share a keyword, stale
  items). Stage 1 (`src/filter.js`, cheap and deterministic):
  1. Dedupes by normalized title and by link.
  2. Drops items older than `filters.maxAgeHours` (default 72h).
  3. Drops items containing `filters.blockedKeywords` (noise like horoscopes,
     sponsored posts).
  4. Scores relevance: +2 if the title contains the exact term that produced
     the feed, +1 for every other tracked topic/competitor also mentioned.
  5. Sorts by score, then recency, and drops anything below
     `filters.minRelevanceScore`.

  Stage 2 (`src/ai.js`) sends the *survivors* of stage 1 to an LLM in a
  single batched call, asking it to judge each headline as a genuine
  economic/business update vs. noise, and to write a one-line "why this
  matters" note. This is the actual "agent" reasoning step — it catches noise
  keyword-matching can't (e.g. a routine stock-ticker blip that happens to
  mention a tracked competitor) and adds a human-readable rationale per
  story. It tries **Gemini** (`gemini-2.5-flash`) first, and automatically
  falls back to a free model on **OpenRouter**
  (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`) if Gemini's free-tier
  rate limit is hit or the key is missing — both are free, no-card-required
  providers, so the agent stays resilient without needing a paid key. If both
  fail, the pipeline degrades gracefully to stage-1-only (rule-based) results
  rather than crashing the run.
- **Structured, dual-surface output.** `node src/server.js` serves a live
  dashboard (config editing + a "Run now" button + AI-annotated cards grouped
  by topic/competitor/source). `node src/index.js run` prints the same data
  as a console briefing, and `--save` writes a timestamped Markdown report to
  `reports/`.

## Project layout

```
src/
  config.js    # load/save data/config.json + add/remove helpers
  sources.js   # turns config into a list of feed URLs (Google News + custom RSS)
  fetch.js     # parallel RSS fetch via rss-parser, tolerant of individual feed failures
  filter.js    # stage 1: dedupe, recency filter, noise filter, keyword relevance scoring
  ai.js        # stage 2: Gemini batched relevance judgment + one-line "why it matters"
  pipeline.js  # wires fetch -> filter -> ai into one call, shared by CLI and server
  report.js    # console / markdown / HTML formatting, report file writer
  index.js     # commander CLI
  server.js    # local web dashboard (config editing + live briefing)
data/config.json  # the monitored topics/competitors/sources/filters
reports/          # generated markdown briefings (--save)
.env              # GEMINI_API_KEY (gitignored)
```

## Usage

```bash
npm install
cat > .env <<'EOF'
GEMINI_API_KEY=your-gemini-key        # free key: https://aistudio.google.com/apikey
OPENROUTER_API_KEY=your-openrouter-key # free key: https://openrouter.ai/keys
OPENROUTER_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free
EOF

# see current config
node src/index.js config list

# adjust what's monitored (CLI)
node src/index.js config country "India"
node src/index.js config topic add "inflation"
node src/index.js config competitor add "Reliance Industries"
node src/index.js config source add "Moneycontrol Economy" "https://www.moneycontrol.com/rss/economy.xml"

# run the agent
node src/index.js run            # prints briefing to console
node src/index.js run --save     # also writes reports/briefing-<timestamp>.md

# or run the web dashboard (recommended)
PORT=4500 node src/server.js     # open http://localhost:4500
```

The dashboard lets you add/remove topics, competitors, and sources from the
browser (same config file, no restart needed) and re-run the agent with one
click.

## What I'd use in production

- **Paid/structured news APIs** (NewsAPI.ai, GNews, Bing News Search, or a
  Bloomberg/Reuters/Refinitiv feed) for better coverage, full article bodies,
  and no scraping-adjacent fragility — Google News RSS is free but
  undocumented/unofficial and can change format without notice.
- **A stronger/production-tier LLM setup**: today the AI pass is a single
  batched call per run against Gemini's free tier (rate-limited). Production
  would use a paid tier, add retries/backoff, and likely move to per-item
  structured output (JSON mode) plus caching so re-runs don't re-judge
  already-seen articles.
- **Persistent storage** (Postgres/SQLite) instead of a JSON config + flat
  markdown files, so history, seen-item state, and per-user configs survive
  and scale.
- **Scheduled execution** (cron / a queue worker) plus delivery via
  Slack/email/webhook instead of a manually-triggered dashboard.
- **Full-text article fetch** (readability extraction) where the feed only
  gives a title/snippet, so the AI pass has more than a headline to reason
  over.

## Known limitations of this prototype

- The AI pass runs on free-tier providers (Gemini, with OpenRouter's free
  Nemotron model as fallback), both rate-limited. One batched call per run
  stays comfortably within either tier, but frequent "Run now" clicks in a
  short window could exhaust both; the pipeline falls back to rule-based
  results in that case rather than failing.
- Google News RSS is unofficial; it can rate-limit or change format, and only
  returns titles/snippets, not full article text — the AI pass reasons over
  headlines only, not full articles.
- No persistence of "already seen" items across runs — re-running shortly
  after will re-fetch and re-judge the same stories (by design for a
  stateless prototype; a real product needs a seen-items store).
- Single-locale/single-language assumption (`en-US`); no multi-language
  source support.
- No tests included given the time box — `filter.js`'s scoring/dedupe logic
  and `ai.js`'s response parsing would be the first candidates for unit
  tests.

## Further development note

**Phase 1 (1-2 weeks): reliability & delivery**
- Add a "seen items" store (SQLite) so a run only reports genuinely new
  updates since the last run, and so AI judgments are cached per article
  (cheaper, faster re-runs).
- Add a scheduler (cron/systemd timer) and a delivery channel (Slack webhook
  or email digest) so the agent runs unattended.
- Swap/add a licensed news API alongside Google News RSS for resilience, and
  move the AI pass to a paid tier with retry/backoff.

**Phase 2 (2-4 weeks): smarter filtering**
- Move the AI pass to structured JSON-mode output with a numeric relevance
  score (not just keep/discard) and topic auto-tagging.
- Add sentiment/impact tagging (e.g. flag market-moving vs. routine news).
- Support per-topic/competitor briefing cadence (e.g. daily digest vs.
  real-time alert for high-score items).

**Phase 3 (1-2 months): product surface**
- Multi-user dashboard with per-user/team configs and auth.
- Historical search/trend view (e.g. "show all Reliance Industries coverage
  this quarter").
- Multi-language and multi-country support in one config.
