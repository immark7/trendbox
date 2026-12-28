/** Reading many sources at once. */

import { remember } from "../core/cache.ts";
import type { Source } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { findProvider } from "../providers/index.ts";
import type { Post } from "../providers/provider.ts";

export interface Read {
  source: Source;
  posts: Post[];
}

export interface Failed {
  /** The name of the source. */
  source: string;
  url: string;
  message: string;
  hint?: string;
}

/** Reads every source. One that fails does not stop the others, unless all do. */
export async function readSources(sources: Source[]): Promise<{ read: Read[]; failed: Failed[] }> {
  const read: Read[] = [];
  const failed: Failed[] = [];
  const sites = Map.groupBy(sources, ({ url }) => new URL(url).hostname);
  await Promise.all(
    [...sites.values()].flatMap((site) => {
      const { atOnce = 1 } = findProvider(site[0]!.url);
      const waiting = site.values(); // shared: each reader takes the next one
      return Array.from({ length: atOnce }, () => readEach(waiting));
    }),
  );
  if (!read.length) throw new Failure("source", `nothing could be read: ${failed[0]!.message}`, failed[0]!.hint);
  return { read, failed };

  async function readEach(waiting: Iterable<Source>): Promise<void> {
    for (const source of waiting) {
      try {
        read.push({ source, posts: await remember(source.url, () => readPosts(source.url)) });
      } catch (error) {
        if (!(error instanceof Failure) || error.code !== "source") throw error;
        failed.push({ source: source.name, url: source.url, message: error.message, hint: error.hint });
      }
    }
  }
}

async function readPosts(url: string): Promise<Post[]> {
  const posts = await findProvider(url).listPosts(new URL(url));
  if (!posts.length) throw new Failure("source", "no posts there");
  return posts;
}
