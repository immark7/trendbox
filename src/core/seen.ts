/** The posts that `hot --new` has given, so that it gives none twice. */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir, writeWhole } from "./storage.ts";

const KEPT = 90 * 24 * 3600_000; // milliseconds; after that a source has long stopped listing most posts

/** Which of `posts` were not given yet. */
export function dropSeen<T extends { url: string }>(posts: T[]): T[] {
  const seen = readSeen();
  return posts.filter(({ url }) => !Object.hasOwn(seen, url));
}

export function markSeen(posts: { url: string }[]): void {
  const now = Date.now();
  const kept = Object.entries(readSeen()).filter(([, givenAt]) => now - givenAt < KEPT);
  const seen = Object.fromEntries([...kept, ...posts.map(({ url }) => [url, now] as const)]);
  writeWhole(seenFile(), Buffer.from(JSON.stringify(seen)));
}

/** When each link was given, in milliseconds since 1970. */
function readSeen(): Record<string, number> {
  const file = seenFile();
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, number>) : {};
}

function seenFile(): string {
  return join(dataDir(), "seen.json");
}
