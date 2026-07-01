const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

function buildPrompt(items, config) {
  const list = items
    .map(
      (item, i) =>
        `${i}. [${item.matchedKind}: ${item.matchedOn}] "${item.title}" (source: ${item.source})`
    )
    .join("\n");

  return `You are a news analyst monitoring ${config.country}'s economy for a business audience.
For each numbered headline below, decide if it is a MEANINGFUL economic/business update worth
surfacing (real policy moves, financial results, market-moving events, significant corporate
news) versus NOISE (routine stock-price ticks, duplicated wire reprints, opinion/horoscope-style
filler, vague or promotional content).

Return ONLY a JSON array, one object per headline, in this exact shape:
[{"i": <index>, "keep": <true|false>, "why": "<one short sentence on why this matters, or why it's noise>"}]

Headlines:
${list}`;
}

function extractJsonArray(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1) throw new Error("No JSON array found in model response");
  return JSON.parse(raw.slice(start, end + 1));
}

async function callGemini(prompt, apiKey) {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2 }
    })
  });

  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 200)}`);

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
}

async function callOpenRouter(prompt, apiKey, model) {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2
    })
  });

  if (!res.ok) throw new Error(`OpenRouter API ${res.status}: ${(await res.text()).slice(0, 200)}`);

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

// Providers are tried in order; each config entry captures how to call it and
// what env var to read the key from. Gemini goes first (fastest, best JSON
// discipline); OpenRouter's free Nemotron model is the fallback when Gemini's
// free-tier rate limit is hit, so a single 429 doesn't take down the AI pass.
function buildProviderChain(env) {
  const chain = [];
  if (env.GEMINI_API_KEY) {
    chain.push({ name: "gemini", call: (prompt) => callGemini(prompt, env.GEMINI_API_KEY) });
  }
  if (env.OPENROUTER_API_KEY) {
    const model = env.OPENROUTER_MODEL || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free";
    chain.push({
      name: `openrouter:${model}`,
      call: (prompt) => callOpenRouter(prompt, env.OPENROUTER_API_KEY, model)
    });
  }
  return chain;
}

export async function classifyAndSummarize(items, config, env = process.env) {
  const providers = buildProviderChain(env);

  if (!providers.length || !items.length) {
    return {
      items: items.map((item) => ({ ...item, aiKeep: true, aiWhy: null })),
      aiApplied: false,
      aiProvider: null,
      aiError: providers.length ? null : "No AI provider configured (GEMINI_API_KEY / OPENROUTER_API_KEY)"
    };
  }

  const prompt = buildPrompt(items, config);
  const errors = [];

  for (const provider of providers) {
    try {
      const text = await provider.call(prompt);
      const verdicts = extractJsonArray(text);
      const byIndex = new Map(verdicts.map((v) => [v.i, v]));

      const enriched = items.map((item, i) => {
        const verdict = byIndex.get(i);
        return {
          ...item,
          aiKeep: verdict ? Boolean(verdict.keep) : true,
          aiWhy: verdict?.why || null
        };
      });

      return { items: enriched, aiApplied: true, aiProvider: provider.name, aiError: null };
    } catch (err) {
      errors.push(`${provider.name}: ${err.message}`);
    }
  }

  return {
    items: items.map((item) => ({ ...item, aiKeep: true, aiWhy: null })),
    aiApplied: false,
    aiProvider: null,
    aiError: errors.join(" | ")
  };
}
