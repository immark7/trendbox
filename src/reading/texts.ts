/** What is said in the best posts, for a caption often does not say what the post is about. */

import { setTimeout } from "node:timers/promises";
import { Failure, RateLimit } from "../core/failure.ts";
import { saveText } from "../history/history.ts";
import { findProvider } from "../providers/index.ts";
import type { Post } from "../providers/provider.ts";
import type { Failed } from "./read.ts";

const PAUSE = 1000; // milliseconds between two posts
const PATIENCE = 3; // failures in a row; one can be a post that was taken down, more are the site

/** Reads and saves the text of each of `posts` that has none yet, one after another. It gives up at a limit of the site, and
 *  says so; the next scan asks for the rest. */
export async function readTexts(posts: (Post & { source: string })[]): Promise<Failed[]> {
  let failures = 0;
  for (const { url, source, text } of posts) {
    const provider = findProvider(url);
    if (text !== undefined || !provider.readText) continue;
    try {
      saveText(url, await provider.readText(url));
      failures = 0;
    } catch (error) {
      if (!(error instanceof Failure) || error.code !== "source") throw error;
      failures++;
      if (error instanceof RateLimit || failures === PATIENCE)
        return [{ source, url, message: `what is said in posts: ${error.message}`, hint: "the next scan asks again" }];
    }
    await setTimeout(PAUSE);
  }
  return [];
}
