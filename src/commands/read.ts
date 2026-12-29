/** Reading many sources at once. */

import { remember } from "../core/cache.ts";
import type { Source } from "../core/config.ts";
import { Failure, RateLimit } from "../core/failure.ts";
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

/** Reads every source. One that fails does not stop the others, unless all do; but a site that
 *  refuses is left alone, and what is kept of its sources is used: such a source is both in `read` and in `failed`. */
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
        const refused = error instanceof RateLimit;
        for (const left of refused ? [source, ...waiting] : [source]) {
          const posts = refused ? (findProvider(left.url).recallPosts?.(new URL(left.url)) ?? []) : [];
          if (posts.length) read.push({ source: left, posts });
          const message = posts.length ? `${error.message}; these are its posts of an earlier reading` : error.message;
          failed.push({ source: left.name, url: left.url, message, hint: error.hint });
        }
      }
    }
  }
}

async function readPosts(url: string): Promise<Post[]> {
  const posts = await findProvider(url).listPosts(new URL(url));
  if (!posts.length) throw new Failure("source", "no posts there");
  return posts;
}
