#!/usr/bin/env node
/** trendbox command line. Prints a table, or with `--json` exactly one JSON object:
 *
 *    {"ok": true, "data": ...}
 *    {"ok": false, "error": {"code": "...", "message": "...", "hint": "..."}}
 *
 *  Exit 0 on success, 2 on a usage error, 1 on any other. */

import { readFileSync } from "node:fs";
import { Command, CommanderError, InvalidArgumentError } from "commander";
import { addLinks } from "./commands/add.ts";
import { findHot, type HotOptions } from "./commands/hot.ts";
import { Failure } from "./core/failure.ts";
import { formatAdded, formatHot } from "./format.ts";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  version: string;
};
const json = process.argv.includes("--json");

const program = new Command("trendbox")
  .description("Find the posts that are unusually hot for their own channel, forum or feed.")
  .version(version, "--version")
  .configureOutput({ writeErr: () => {} })
  .configureHelp({ helpWidth: 100 })
  .exitOverride();

program
  .command("hot")
  .description("show the hottest recent posts of some links, or of a saved list")
  .argument("[link...]", "a TikTok or YouTube channel, Hacker News, Google Trends, or any feed")
  .option("--list <name>", "the saved list to read when no link is given", toName, "default")
  .option("--days <n>", "only posts of the last n days", toCount, 7)
  .option("--limit <n>", "most posts shown", toCount, 20)
  .option("--json", "print JSON")
  .action(async (links: string[], options: HotOptions) => print(await findHot(links, options), formatHot));

program
  .command("add")
  .description("remember links in a list; one that cannot be read is not saved")
  .argument("<link...>", "links, or the name of a ready list: vietnam, tech")
  .option("--list <name>", "the list to add to", toName, "default")
  .option("--json", "print JSON")
  .action(async (links: string[], { list }: { list: string }) => print(await addLinks(links, list), formatAdded));

function print<T>(data: T, format: (data: T) => string): void {
  console.log(json ? JSON.stringify({ ok: true, data }) : format(data));
}

function toCount(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new InvalidArgumentError("Give a whole number above 0.");
  return Number(value);
}

function toName(value: string): string {
  if (!/^[\p{L}\p{N}_-]+$/u.test(value)) throw new InvalidArgumentError("Use letters, digits, '_' and '-' only.");
  return value;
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
