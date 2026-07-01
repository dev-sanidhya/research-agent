import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, "..", "data", "config.json");

const DEFAULT_CONFIG = {
  country: "India",
  topics: [],
  competitors: [],
  sources: [],
  filters: {
    maxAgeHours: 72,
    minRelevanceScore: 1,
    blockedKeywords: []
  }
};

export function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    saveConfig(DEFAULT_CONFIG);
    return structuredClone(DEFAULT_CONFIG);
  }
  const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  return { ...structuredClone(DEFAULT_CONFIG), ...parsed };
}

export function saveConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), "utf-8");
}

function addUnique(list, value) {
  const exists = list.some((v) => v.toLowerCase() === value.toLowerCase());
  if (!exists) list.push(value);
  return !exists;
}

export function addTopic(topic) {
  const config = loadConfig();
  const added = addUnique(config.topics, topic);
  saveConfig(config);
  return added;
}

export function removeTopic(topic) {
  const config = loadConfig();
  const before = config.topics.length;
  config.topics = config.topics.filter((t) => t.toLowerCase() !== topic.toLowerCase());
  saveConfig(config);
  return config.topics.length < before;
}

export function addCompetitor(name) {
  const config = loadConfig();
  const added = addUnique(config.competitors, name);
  saveConfig(config);
  return added;
}

export function removeCompetitor(name) {
  const config = loadConfig();
  const before = config.competitors.length;
  config.competitors = config.competitors.filter((c) => c.toLowerCase() !== name.toLowerCase());
  saveConfig(config);
  return config.competitors.length < before;
}

export function addSource(name, url) {
  const config = loadConfig();
  const exists = config.sources.some((s) => s.url === url);
  if (!exists) config.sources.push({ name, type: "rss", url });
  saveConfig(config);
  return !exists;
}

export function removeSource(nameOrUrl) {
  const config = loadConfig();
  const before = config.sources.length;
  config.sources = config.sources.filter(
    (s) => s.name !== nameOrUrl && s.url !== nameOrUrl
  );
  saveConfig(config);
  return config.sources.length < before;
}

export { CONFIG_PATH };
