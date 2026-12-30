/** What every scan has read: a file a day, with a line for each post. They are all that trendbox keeps, so that a reply can look
 *  further back than a site lists, tell how a post has grown, and come from a scan of another machine. */

import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readConfig, type Source } from "./core/config.ts";
import type { Failed } from "./core/failure.ts";
import { run } from "./core/process.ts";
import { dataDir, writeWhole } from "./core/storage.ts";
import { cutText } from "./core/text.ts";
import { Topic } from "./core/topics.ts";
import type { Post } from "./providers/provider.ts";

const DAY = 24 * 3600_000;
const PATIENCE = 30_000; // milliseconds for git
const PINNED = 3; // old posts that a TikTok account can keep at its top; they do not tell how far back its list goes
const CARRIED = 7; // days in which a post keeps its text and topics while its source does not list it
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
type Line = z.infer<typeof Line>;

export interface SavedPost extends Post {
  /** What it is about; left out while that is not known. */
  topics?: Topic[];
  /** Its count less that of the last earlier day it was read; null without one, or when the last scan did not list it. */
  gained: number | null;
}

export interface Saved {
  source: Source;
  /** Those the last scan listed, and those published in the days asked for. */
  posts: SavedPost[];
  /** The days that the posts cover, as 2026-12-30. */
  since: string;
  until: string;
}

/** What one source listed on one day. */
export interface Listed {
  day: string;
  posts: Omit<SavedPost, "gained">[];
}

/** Fetches the scans of another machine, when the config names their git folder. */
export async function pullScans(): Promise<Failed[]> {
  const { scans } = readConfig();
  if (!scans) return [];
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  // not `pull`: two at the same time mix up what they fetched
  for (const command of [["fetch"], ["merge", "--ff-only", "@{upstream}"]]) {
    const { code, err } = await run("git", ["-C", scans, ...command, "--quiet"], env, PATIENCE);
    if (code === 0) continue;
    const message = err.trim().split("\n")[0] || "git took too long";
    return [{ source: "scans of another machine", url: "", message, hint: "see the git folder" }];
  }
  return [];
}

/** What is saved of each source for the last `days`. A source with nothing from those days is left out. */
export function recallPosts(sources: Source[], days: number): Saved[] {
  const read = readDays(days).map(({ day, lines }) => ({ day, lines: Map.groupBy(lines, ({ source }) => source) }));
  return sources.flatMap((source) => {
    const listed = read.flatMap(({ day, lines }) => {
      const posts = lines.get(source.url);
      return posts ? [{ day, posts }] : [];
    });
    return listed.length ? [toSaved(source, listed, days)] : [];
  });
}

/** Puts together what `source` listed on one day or more, from old to new. */
export function toSaved(source: Source, listed: Listed[], days: number): Saved {
  const posts = new Map<string, SavedPost>(); // the first one seen first, which is the only age of a post without a date
  for (const { posts: newest } of listed) {
    const before = new Map(posts);
    for (const [url, post] of before) posts.set(url, { ...post, gained: null });
    for (const post of newest.toReversed())
      posts.set(post.url, { ...post, gained: findGained(post, before.get(post.url)) });
  }
  const last = new Set(listed.at(-1)!.posts.map(({ url }) => url));
  const isWanted = ({ url, publishedAt }: SavedPost) =>
    last.has(url) || (publishedAt !== null && Date.now() - +publishedAt < days * DAY);
  const { topic } = source;
  return {
    source,
    posts: [...posts.values()]
      .filter(isWanted)
      .toReversed()
      .map((post) => (topic ? { ...post, topics: [{ name: topic, share: 1 }] } : post)),
    since: findStart(listed[0]!),
    until: listed.at(-1)!.day,
  };
}

/** Saves what was read today. A post keeps the text and the topics that are known of it, and an earlier scan of today
 *  what this one does not list. Gives the file. */
export function savePosts(read: { source: Source; posts: Post[] }[]): string {
  const known = new Map(readDays(CARRIED).flatMap(({ lines }) => lines.map((line) => [toKey(line), line] as const)));
  const lines = read.flatMap(({ source, posts }) =>
    posts.map((post): Line => {
      const line = { source: source.url, ...post };
      const { text, topics } = known.get(toKey(line)) ?? {};
      return { ...line, text: post.text === undefined ? text : cutText(post.text), topics };
    }),
  );
  return writeToday([...lines, ...readToday()]);
}

/** Adds what is said in posts of today, by their links. Their topics were told without these words, so they are to be told
 *  again. */
export function saveTexts(texts: Map<string, string>): void {
  writeToday(
    readToday().map((line) => {
      const text = texts.get(line.url);
      return text === undefined ? line : { ...line, text: cutText(text), topics: undefined };
    }),
  );
}

/** `2026-12-30`, where the machine is. */
export function toDay(time: number): string {
  return new Date(time).toLocaleDateString("sv");
}

/** The files of the last `days` and today, from old to new. */
function readDays(days: number): { day: string; lines: Line[] }[] {
  const folder = scansFolder();
  const start = toDay(Date.now() - days * DAY);
  return readdirSync(folder)
    .flatMap((name) => FILE.exec(name)?.[1] ?? [])
    .filter((day) => day >= start)
    .sort()
    .map((day) => ({ day, lines: readLines(fileOf(day)) }));
}

function readToday(): Line[] {
  const file = fileOf(toDay(Date.now()));
  return existsSync(file) ? readLines(file) : [];
}

function readLines(file: string): Line[] {
  const text = readFileSync(file, "utf8").trimEnd();
  return text ? text.split("\n").map((line) => Line.parse(JSON.parse(line))) : [];
}

/** Writes each post of a source once, the first of `lines` about it. */
function writeToday(lines: Line[]): string {
  const once = new Map(lines.toReversed().map((line) => [toKey(line), line]));
  const file = fileOf(toDay(Date.now()));
  const kept = lines.filter((line) => once.get(toKey(line)) === line);
  writeWhole(file, Buffer.from(kept.map((line) => `${JSON.stringify(line)}\n`).join("")));
  return file;
}

function fileOf(day: string): string {
  return join(scansFolder(), `${day}.jsonl`);
}

function scansFolder(): string {
  const { scans } = readConfig();
  if (!scans) return dataDir("scans");
  mkdirSync(scans, { recursive: true });
  return scans;
}

/** Two feeds of one site can list the same post. */
function toKey({ source, url }: { source: string; url: string }): string {
  return `${source} ${url}`;
}

function findGained({ count }: Post, before: Post | undefined): number | null {
  return count === null || !before || before.count === null ? null : count - before.count;
}

/** How far back the list of a source went on its first day. */
function findStart({ day, posts }: Listed): string {
  const times = posts.flatMap(({ publishedAt }) => (publishedAt ? +publishedAt : [])).sort((a, b) => a - b);
  return times.length > PINNED ? toDay(times[PINNED]!) : day;
}
