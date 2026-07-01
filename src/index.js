#!/usr/bin/env node
process.loadEnvFile?.(new URL("../.env", import.meta.url));
import { Command } from "commander";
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
import { toConsole, toMarkdown, saveMarkdownReport } from "./report.js";

const program = new Command();
program.name("econ-news").description("Country economics news monitoring agent");

program
  .command("run")
  .description("Fetch, filter and print/save the latest briefing")
  .option("--save", "also write a markdown report to reports/")
  .action(async (opts) => {
    const config = loadConfig();
    if (!config.topics.length && !config.competitors.length && !config.sources.length) {
      console.log("No topics, competitors or sources configured yet. Use `config topic add \"<name>\"` etc.");
      return;
    }

    const { items: ranked, meta } = await runPipeline(config, process.env);

    console.log(toConsole(ranked, config, meta));

    if (opts.save) {
      const markdown = toMarkdown(ranked, config, meta);
      const filePath = saveMarkdownReport(markdown);
      console.log(`\nSaved report to ${filePath}`);
    }
  });

const config = program.command("config").description("Manage topics, sources and competitors");

config
  .command("list")
  .description("Show current configuration")
  .action(() => {
    console.log(JSON.stringify(loadConfig(), null, 2));
  });

config
  .command("country <name>")
  .description("Set the country to track")
  .action((name) => {
    const cfg = loadConfig();
    cfg.country = name;
    saveConfig(cfg);
    console.log(`Country set to "${name}"`);
  });

const topic = config.command("topic").description("Manage tracked topics");

topic
  .command("add <name>")
  .description("Track a new topic (e.g. \"inflation\")")
  .action((name) => {
    console.log(addTopic(name) ? `Added topic "${name}"` : `Topic "${name}" already tracked`);
  });

topic
  .command("remove <name>")
  .description("Stop tracking a topic")
  .action((name) => {
    console.log(removeTopic(name) ? `Removed topic "${name}"` : `Topic "${name}" not found`);
  });

const competitor = config.command("competitor").description("Manage tracked competitors");

competitor
  .command("add <name>")
  .description("Track a new competitor/company")
  .action((name) => {
    console.log(addCompetitor(name) ? `Added competitor "${name}"` : `Competitor "${name}" already tracked`);
  });

competitor
  .command("remove <name>")
  .description("Stop tracking a competitor/company")
  .action((name) => {
    console.log(removeCompetitor(name) ? `Removed competitor "${name}"` : `Competitor "${name}" not found`);
  });

const source = config.command("source").description("Manage tracked custom RSS sources");

source
  .command("add <name> <url>")
  .description("Track a custom RSS feed URL")
  .action((name, url) => {
    console.log(addSource(name, url) ? `Added source "${name}"` : `Source already tracked`);
  });

source
  .command("remove <nameOrUrl>")
  .description("Stop tracking a source by name or URL")
  .action((nameOrUrl) => {
    console.log(removeSource(nameOrUrl) ? `Removed source "${nameOrUrl}"` : `Source not found`);
  });

program.parseAsync(process.argv);
