const GOOGLE_NEWS_BASE = "https://news.google.com/rss/search";

// Google News RSS requires no API key and supports arbitrary search queries,
// which lets topics/competitors be added or removed at runtime without
// re-provisioning API credentials for each new source.
export function googleNewsFeedUrl(query, country) {
  const params = new URLSearchParams({
    q: query,
    hl: "en-US",
    gl: "US",
    ceid: "US:en"
  });
  if (country) {
    params.set("q", `${query} ${country}`);
  }
  return `${GOOGLE_NEWS_BASE}?${params.toString()}`;
}

export function buildFeedList(config) {
  const feeds = [];

  for (const topic of config.topics) {
    feeds.push({
      label: `topic:${topic}`,
      kind: "topic",
      key: topic,
      url: googleNewsFeedUrl(topic, config.country)
    });
  }

  for (const competitor of config.competitors) {
    feeds.push({
      label: `competitor:${competitor}`,
      kind: "competitor",
      key: competitor,
      url: googleNewsFeedUrl(competitor, null)
    });
  }

  for (const source of config.sources) {
    feeds.push({
      label: `source:${source.name}`,
      kind: "source",
      key: source.name,
      url: source.url
    });
  }

  return feeds;
}
