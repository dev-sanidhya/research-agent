function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hoursSince(dateString) {
  if (!dateString) return Infinity;
  const then = new Date(dateString).getTime();
  if (Number.isNaN(then)) return Infinity;
  return (Date.now() - then) / (1000 * 60 * 60);
}

function relevanceScore(item, config) {
  const haystack = item.title.toLowerCase();
  let score = 0;

  // Direct match with the topic/competitor that produced this item's feed.
  if (haystack.includes(item.matchedOn.toLowerCase())) score += 2;

  // Cross-mentions of other tracked topics/competitors add signal
  // (e.g. an RBI-policy article that also names a tracked competitor).
  const allTerms = [...config.topics, ...config.competitors];
  for (const term of allTerms) {
    if (term.toLowerCase() !== item.matchedOn.toLowerCase() && haystack.includes(term.toLowerCase())) {
      score += 1;
    }
  }

  return score;
}

export function filterAndRank(items, config) {
  const filters = config.filters || {};
  const maxAgeHours = filters.maxAgeHours ?? 72;
  const minRelevanceScore = filters.minRelevanceScore ?? 1;
  const blockedKeywords = (filters.blockedKeywords || []).map((k) => k.toLowerCase());

  const seenTitles = new Set();
  const seenLinks = new Set();
  const deduped = [];

  for (const item of items) {
    if (!item.title || !item.link) continue;
    const normTitle = normalizeTitle(item.title);
    if (seenTitles.has(normTitle) || seenLinks.has(item.link)) continue;

    if (blockedKeywords.some((kw) => item.title.toLowerCase().includes(kw))) continue;
    if (hoursSince(item.publishedAt) > maxAgeHours) continue;

    seenTitles.add(normTitle);
    seenLinks.add(item.link);
    deduped.push({ ...item, score: relevanceScore(item, config) });
  }

  const ranked = deduped
    .filter((item) => item.score >= minRelevanceScore)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
    });

  return ranked;
}
