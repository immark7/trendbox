#!/usr/bin/env node
/** trendbox command line. Prints a table, or with `--json` exactly one JSON object:
 *
 *    {"ok": true, "data": ...}
 *    {"ok": false, "error": {"code": "...", "message": "...", "hint": "..."}}
 *
 *  Exit 0 on success, 2 on a usage error, 1 on any other. */

import { readFileSync } from "node:fs";
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { showConfig } from "./commands/config.ts";
import { findTopic } from "./commands/find.ts";
import { findHot, type HotOptions } from "./commands/hot.ts";
import { scanAll } from "./commands/scan.ts";
import { Failure } from "./core/failure.ts";
import { markSeen } from "./core/seen.ts";
import { TopicName } from "./core/topics.ts";
import { chooseShown, formatConfig, formatFound, formatRanking, formatScan, shorten } from "./format.ts";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  version: string;
};
const json = process.argv.includes("--json");

const program = new Command("trendbox")
  .description("Find the posts that did best for their own channel, forum or feed.")
  .version(version, "--version")
  .configureOutput({ writeErr: () => {} })
  .configureHelp({ helpWidth: 100 })
  .exitOverride();

program
  .command("hot")
  .description("show the best recent posts of each of your sources, or of the links you give")
  .argument("[link...]", "a TikTok or YouTube channel, Hacker News, Google Trends, or any feed")
  .option("--tag <tags>", "only sources that have all these tags, as in vn,news", toList, [])
  .option("--topic <topics>", "only what is about one of these, as in health,science", toTopics, [])
  .option("--days <n>", "only posts of the last n days", toCount, 7)
  .option("--new", "only posts that no earlier run with --new showed")
  .option("--saved", "answer at once from the scans before, and read no source")
  .option("--json", "print JSON")
  .action(async (links: string[], options: HotOptions) => {
    const ranking = await findHot(links, options);
    print(ranking, () => formatRanking(ranking, options.new));
    // what the table had no room for comes next time
    const { stories, hot, unranked } = json ? ranking : chooseShown(ranking);
    const told = stories.flatMap(({ posts }) => posts);
    if (options.new && json) markSeen([...told, ...hot, ...ranking.thin, ...unranked]);
    else if (options.new) markSeen([...told, ...shorten(hot), ...shorten(unranked)]);
  });

program
  .command("find")
  .description("show whether a topic does well on YouTube, and its hottest recent videos, from any channel")
  .argument("<topic...>", "words to search for, in the language of the videos you want")
  .option("--days <n>", "only videos of the last n days, at most a year", toCount, 30)
  .option("--json", "print JSON")
  .action(async (words: string[], options: { days: number }) =>
    print(await findTopic(words.join(" "), options), formatFound),
  );

program
  .command("scan")
  .description("read all your sources and write the day as a file, for other machines to take in")
  .option("--json", "print JSON")
  .action(async () => print(await scanAll(), formatScan));

program
  .command("config")
  .description("show your sources, their tags and the file they are in")
  .option("--init", "first make a file of your own, a copy of the default")
  .option("--json", "print JSON")
  .action((options: { init?: boolean }) => print(showConfig(options), formatConfig));

function print<T>(data: T, format: (data: T) => string): void {
  console.log(json ? JSON.stringify({ ok: true, data }) : format(data));
}

function toCount(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new InvalidArgumentError("Give a whole number above 0.");
  return Number(value);
}

function toList(value: string): string[] {
  const names = value.split(",").map((name) => name.trim());
  if (names.includes("")) throw new InvalidArgumentError("Give names with a comma between them.");
  return names;
}

function toTopics(value: string): TopicName[] {
  return toList(value).map((name) => {
    const topic = TopicName.safeParse(name);
    if (!topic.success) throw new InvalidArgumentError(`${name}: ${topic.error.issues[0]!.message}.`);
    return topic.data;
  });
}

function toFailure(error: unknown): Failure {
  if (error instanceof Failure) return error;
  if (error instanceof CommanderError)
    return new Failure("usage", error.message.replace(/^error: /, ""), "run: trendbox --help");
  console.error(error);
  return new Failure("bug", String(error));
}

try {
  await program.parseAsync();
} catch (error) {
  if (error instanceof CommanderError && (error.exitCode === 0 || error.code === "commander.help")) {
    if (error.exitCode) program.outputHelp();
    process.exit(error.exitCode ? 2 : 0);
  }
  const { code, message, hint } = toFailure(error);
  if (json) console.log(JSON.stringify({ ok: false, error: { code, message, hint } }));
  else console.error(`${message}${hint ? `\n${hint}` : ""}`);
  process.exitCode = code === "usage" ? 2 : 1;
}
