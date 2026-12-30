/** What every scan has read, so that a reply can look further back than a site lists and tell how a post has grown. Unlike the
 *  cache it cannot be made again, so nothing here deletes from it. */

import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Source } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { dataDir } from "../core/storage.ts";
import type { Topic } from "../core/topics.ts";
import type { Post } from "../providers/provider.ts";

const PATIENCE = 10_000; // milliseconds to wait for another scan that is saving
const PINNED = 3; // old posts that a TikTok account can keep at its top; they do not tell how far back its list goes
/** Each brings a file of the version before to the next one; the first starts an empty one. Only ever add to them. */
const STEPS = [
  `CREATE TABLE post (
    id INTEGER PRIMARY KEY, -- of one source, a higher one is newer
    source TEXT NOT NULL,   -- its link in the config
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    published_at INTEGER,   -- milliseconds since 1970
    unit TEXT NOT NULL,
    UNIQUE (source, url)
  );
  CREATE TABLE reading (
    post INTEGER NOT NULL REFERENCES post,
    day TEXT NOT NULL,      -- 2026-12-30, where the machine is
    count INTEGER, likes INTEGER, comments INTEGER, shares INTEGER, saves INTEGER,
    PRIMARY KEY (post, day)
  ) WITHOUT ROWID;`,
  "ALTER TABLE post ADD text TEXT", // null while nobody asked for it
  "CREATE TABLE file (name TEXT PRIMARY KEY, size INTEGER NOT NULL)", // the scans taken in from other machines
  "ALTER TABLE post ADD topics TEXT", // as JSON; null while they are not known
];

/** A post with what it is about, once that is known. */
export interface KnownPost extends Post {
  topics?: Topic[];
}

export interface SavedPost extends KnownPost {
  /** Its count less that of the last earlier day it was read; null without one, or when the last scan did not list it. */
  gained: number | null;
}

export interface Saved {
  source: Source;
  /** Those the last scan listed and those published in the days asked for, newest first where the site gives no dates. */
  posts: SavedPost[];
  /** The days that the saved posts cover, as 2026-12-30. */
  since: string;
  until: string;
}

/** Keeps one reading a day of each post: a later one of the same day takes its place. */
export function savePosts(read: { source: Pick<Source, "url">; posts: KnownPost[] }[], day = toDay(Date.now())): void {
  using db = open();
  const keepPost = db.prepare(`
    INSERT INTO post (source, url, title, text, topics, published_at, unit) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT DO UPDATE SET
      title = excluded.title, text = coalesce(excluded.text, text), unit = excluded.unit,
      topics = coalesce(excluded.topics, topics), published_at = coalesce(excluded.published_at, published_at)
    RETURNING id`);
  const keepReading = db.prepare("REPLACE INTO reading VALUES (?, ?, ?, ?, ?, ?, ?)");
  inOneStep(db, () => {
    // sites list the newest first, and the newest gets the highest id
    for (const { source, posts } of read)
      for (const { url, title, text, topics, publishedAt, unit, count, ...counts } of posts.toReversed()) {
        const { likes, comments, shares, saves } = counts;
        const about = topics ? JSON.stringify(topics) : null;
        const time = publishedAt && +publishedAt;
        const { id } = keepPost.get(source.url, url, title, text ?? null, about, time, unit) as { id: number };
        keepReading.run(id, day, count, likes ?? null, comments ?? null, shares ?? null, saves ?? null);
      }
  });
}

/** Keeps what is said in the post at `url`, empty for nothing, so that it is asked for once. Its topics were told
 *  without these words, so they are to be told again. */
export function saveText(url: string, text: string): void {
  using db = open();
  db.prepare("UPDATE post SET text = ?, topics = NULL WHERE url = ?").run(text, url);
}

/** The posts of `source` that were read today, newest first. */
export function readToday(source: Source): KnownPost[] {
  using db = open();
  const today = toDay(Date.now());
  const rows = db
    .prepare(
      "SELECT *, NULL AS gained FROM post JOIN reading ON post = id WHERE source = ? AND day = ? ORDER BY id DESC",
    )
    .all(source.url, today) as unknown as Row[];
  return rows.map((row) => {
    const { gained, ...post } = toPost(source, row, today);
    return post;
  });
}

/** Whether the scan of another machine in this file is saved. One written again has another size. */
export function hasFile(name: string, size: number): boolean {
  using db = open();
  return db.prepare("SELECT 1 FROM file WHERE name = ? AND size = ?").get(name, size) !== undefined;
}

export function keepFile(name: string, size: number): void {
  using db = open();
  db.prepare("REPLACE INTO file VALUES (?, ?)").run(name, size);
}

/** `2026-12-30`, where the machine is. */
export function toDay(time: number): string {
  return new Date(time).toLocaleDateString("sv");
}

/** What is saved of each source for the last `days`. A source with nothing from those days is left out. */
export function recallPosts(sources: Source[], days: number): Saved[] {
  using db = open();
  const from = `-${days} days`;
  const findDays = db.prepare(`
    SELECT min(day) AS first, max(day) AS last FROM reading JOIN post ON id = post WHERE source = ?`);
  const findStart = db.prepare(`
    SELECT date(published_at / 1000, 'unixepoch', 'localtime') AS since FROM post JOIN reading ON post = id
    WHERE source = ? AND day = ? AND published_at IS NOT NULL ORDER BY published_at LIMIT 1 OFFSET ${PINNED}`);
  const findPosts = db.prepare(`
    SELECT post.*, newest.*, count - (
      SELECT count FROM reading WHERE post = id AND day < newest.day ORDER BY day DESC LIMIT 1
    ) AS gained
    FROM post JOIN reading AS newest ON newest.post = id
    WHERE source = :source AND day = (SELECT max(day) FROM reading WHERE post = id)
      AND (published_at >= unixepoch('now', :from) * 1000 OR day = :last AND day >= date('now', 'localtime', :from))
    ORDER BY id DESC`);
  return sources.flatMap((source) => {
    const { first, last } = findDays.get(source.url) as { first: string | null; last: string | null };
    if (!first || !last) return [];
    const rows = findPosts.all({ source: source.url, from, last }) as unknown as Row[];
    if (!rows.length) return [];
    const start = findStart.get(source.url, first) as { since: string } | undefined;
    return [{ source, posts: rows.map((row) => toPost(source, row, last)), since: start?.since ?? first, until: last }];
  });
}

interface Row {
  url: string;
  title: string;
  text: string | null;
  topics: string | null;
  published_at: number | null;
  unit: Post["unit"];
  day: string;
  count: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  gained: number | null;
}

function toPost(source: Source, { published_at, day, gained, ...row }: Row, last: string): SavedPost {
  const topics = row.topics ? (JSON.parse(row.topics) as Topic[]) : undefined;
  return {
    title: row.title,
    url: row.url,
    text: row.text ?? undefined,
    topics: source.topic ? [{ name: source.topic, share: 1 }] : topics,
    publishedAt: published_at === null ? null : new Date(published_at),
    count: row.count,
    unit: row.unit,
    likes: row.likes ?? undefined,
    comments: row.comments ?? undefined,
    shares: row.shares ?? undefined,
    saves: row.saves ?? undefined,
    gained: day === last ? gained : null,
  };
}

function open(): DatabaseSync {
  const file = join(dataDir(), "history.db");
  const db = new DatabaseSync(file, { timeout: PATIENCE });
  if (readVersion(db) > STEPS.length) throw new Failure("setup", `${file} is of a newer trendbox`, "update trendbox");
  if (readVersion(db) < STEPS.length)
    inOneStep(db, () => {
      // read again: another scan may have done it while this one waited
      for (const step of STEPS.slice(readVersion(db))) db.exec(step);
      db.exec(`PRAGMA user_version = ${STEPS.length}`);
    });
  return db;
}

function readVersion(db: DatabaseSync): number {
  return (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
}

/** All of `write` or, when it fails, nothing. */
function inOneStep(db: DatabaseSync, write: () => void): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    write();
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
