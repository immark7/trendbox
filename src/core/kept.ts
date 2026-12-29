/** The videos of each account as they were last read, so that a later run asks only for the newest. */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir, writeWhole } from "./storage.ts";
import type { Video } from "./ytdlp.ts";

/** The newest `whole` videos of `url`. `read` gives its newest ones, latest first, as many as it is asked for. Once an account
 *  is known, only the `newest` are read anew; the older ones keep the counts of their last reading. */
export async function readKept(
  url: string,
  { whole, newest }: { whole: number; newest: number },
  read: (limit: number) => Promise<Video[]>,
): Promise<Video[]> {
  const kept = recall(url);
  const videos = (await readNew()) ?? (await read(whole));
  writeWhole(fileOf(url), Buffer.from(JSON.stringify(videos)));
  return videos;

  /** Null when nothing is kept, or when videos in between would be missed. */
  async function readNew(): Promise<Video[] | null> {
    if (!kept.length) return null;
    const fresh = await read(newest);
    if (fresh.length < newest) return fresh; // that is the whole account
    const known = new Set(kept.map((video) => video.url));
    if (!fresh.some((video) => known.has(video.url))) return null;
    const oldest = fresh.at(-1)!.timestamp ?? 0; // a kept video after it, and not among the fresh ones, was deleted
    return [...fresh, ...kept.filter(({ timestamp }) => (timestamp ?? 0) < oldest)].slice(0, whole);
  }
}

/** The videos of `url` as they were last read, without asking the site; none when it was never read. */
export function recall(url: string): Video[] {
  const file = fileOf(url);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Video[]) : [];
}

function fileOf(url: string): string {
  return join(dataDir("kept"), `${createHash("sha256").update(url).digest("hex")}.json`);
}
