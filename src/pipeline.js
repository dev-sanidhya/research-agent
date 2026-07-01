import { fetchAllItems } from "./fetch.js";
import { filterAndRank } from "./filter.js";
import { classifyAndSummarize } from "./ai.js";

export async function runPipeline(config, env = process.env) {
  const { items, errors, feedCount } = await fetchAllItems(config);
  const ranked = filterAndRank(items, config);
  const { items: judged, aiApplied, aiProvider, aiError } = await classifyAndSummarize(ranked, config, env);
  const final = judged.filter((item) => item.aiKeep !== false);

  const meta = { feedCount, rawCount: items.length, errors, aiApplied, aiProvider, aiError };
  return { items: final, meta };
}
