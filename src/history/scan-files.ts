/** One machine scans for the others: `trendbox scan` writes what it read today as a file in a git folder, and `hot` on any
 *  machine with that folder takes in the files it does not have yet. */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readConfig } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { run } from "../core/process.ts";
import { writeWhole } from "../core/storage.ts";
import { cutText } from "../core/text.ts";
import { Topic } from "../core/topics.ts";
import { hasFile, keepFile, readToday, savePosts, toDay } from "./history.ts";

const PATIENCE = 30_000; // milliseconds for git
const FILE = /^(\d{4}-\d\d-\d\d)\.jsonl$/;

const Line = z.object({
  /** Its link in the config. */
  source: z.string(),
  title: z.string(),
  url: z.string(),
  text: z.string().optional(),
  topics: z.array(Topic).optional(),
  publishedAt: z.coerce.date().nullable(),
  count: z.number().nullable(),
  unit: z.enum(["views", "points", "searches", "replies"]),
  likes: z.number().optional(),
  comments: z.number().optional(),
  shares: z.number().optional(),
  saves: z.number().optional(),
});

/** Saves the scans that other machines have written. Gives why the newest could not be had, when it could not. */
export async function takeScans(): Promise<string | undefined> {
  const { scans } = readConfig();
  if (!scans) return;
  const problem = await pull(scans);
  for (const name of existsSync(scans) ? readdirSync(scans).sort() : []) {
    const day = FILE.exec(name)?.[1];
    const size = statSync(join(scans, name)).size;
    if (!day || hasFile(name, size)) continue;
    const lines = readFileSync(join(scans, name), "utf8").trimEnd().split("\n");
    const posts = lines.map((line) => Line.parse(JSON.parse(line)));
    const sources = Map.groupBy(posts, ({ source }) => source);
    savePosts(
      [...sources].map(([url, posts]) => ({ source: { url }, posts })),
      day,
    );
    keepFile(name, size);
  }
  return problem;
}

/** Writes what was read today of the sources in the config, and gives the file. */
export function writeScan(): { file: string; posts: number } {
  const { scans, sources, file: config } = readConfig();
  if (!scans) throw new Failure("usage", `${config} names no folder for scans`, "add to it: scans: scans");
  const lines = sources.flatMap((source) =>
    readToday(source).map(({ title, url, text, ...post }) =>
      JSON.stringify({ source: source.url, title, url, text: text && cutText(text), ...post }),
    ),
  );
  const file = join(scans, `${toDay(Date.now())}.jsonl`);
  writeWhole(file, Buffer.from(`${lines.join("\n")}\n`));
  return { file, posts: lines.length };
}

async function pull(folder: string): Promise<string | undefined> {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  const { code, err } = await run("git", ["-C", folder, "pull", "--ff-only", "--quiet"], env, PATIENCE);
  if (code !== 0) return err.trim().split("\n")[0] || "git took too long";
}
