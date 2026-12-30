/** What was read in the last hour, so that asking again, or by another tag, does not ask the sites again. */

import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { dataDir, writeWhole } from "./storage.ts";

const FRESH = 3600_000; // milliseconds

/** What `read` gives, or gave for the same `key` within the hour. A failure is not kept. */
export async function remember<T>(key: string, read: () => Promise<T>): Promise<T> {
  const file = join(dataDir("cache"), createHash("sha256").update(key).digest("hex"));
  const savedAt = statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  if (Date.now() - savedAt < FRESH) {
    try {
      return deserialize(readFileSync(file)) as T;
    } catch {
      // written by another version of Node: read it anew
    }
  }
  const value = await read();
  writeWhole(file, serialize(value));
  return value;
}
