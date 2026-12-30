/** `scan`: reads every source of the config and saves the day, for `hot` on this machine or any other. */

import { readConfig } from "../data/config.ts";
import { pullScans, recallPosts, savePosts, saveTexts } from "../data/history.ts";
import { rankPosts } from "../ranking/rank.ts";
import { readSources } from "../reading/read.ts";
import { readTexts } from "../reading/texts.ts";
import type { Failed } from "../utils/failure.ts";

export interface Scanned {
  file: string;
  /** How many were read now. */
  posts: number;
  failed: Failed[];
}

const DAYS = 7; // whose hot posts are asked what is said in them

export async function scanAll(): Promise<Scanned> {
  const { sources } = readConfig();
  const missed = await pullScans(); // what is known already is not asked for again
  const { read, failed } = await readSources(sources);
  const file = savePosts(read);
  const { texts, failed: unread } = await readTexts(rankPosts(recallPosts(sources, DAYS), DAYS).hot);
  saveTexts(texts);
  return { file, posts: read.flatMap(({ posts }) => posts).length, failed: [...missed, ...failed, ...unread] };
}
