import Parser from "rss-parser";
import { buildFeedList } from "./sources.js";

const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "Mozilla/5.0 (econ-news-agent/1.0)" }
});

export async function fetchAllItems(config) {
  const feeds = buildFeedList(config);
  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const parsed = await parser.parseURL(feed.url);
      return (parsed.items || []).map((item) => ({
        title: item.title?.trim() || "(untitled)",
        link: item.link,
        publishedAt: item.isoDate || item.pubDate || null,
        source: item.creator || parsed.title || feed.label,
        matchedOn: feed.key,
        matchedKind: feed.kind
      }));
    })
  );

  const items = [];
  const errors = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      errors.push({ feed: feeds[i].label, error: result.reason?.message || String(result.reason) });
    }
  });

  return { items, errors, feedCount: feeds.length };
}
