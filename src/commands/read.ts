/** Reading many sources at once. */

import { remember } from "../core/cache.ts";
import type { Source } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { listPosts } from "../providers/index.ts";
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

/** Reads every source. One that fails does not stop the others. */
export async function readSources(sources: Source[]): Promise<{ read: Read[]; failed: Failed[] }> {
  const read: Read[] = [];
  const failed: Failed[] = [];
  const sites = Map.groupBy(sources, ({ url }) => new URL(url).hostname);
  // sites at the same time, but the sources of one site in turn: TikTok refuses many at once
  await Promise.all(
    [...sites.values()].map(async (site) => {
      for (const source of site) {
        try {
          read.push({ source, posts: await remember(source.url, () => readPosts(source.url)) });
        } catch (error) {
          if (!(error instanceof Failure) || error.code !== "source") throw error;
          failed.push({ source: source.name, url: source.url, message: error.message, hint: error.hint });
        }
      }
    }),
  );
  return { read, failed };
}

async function readPosts(url: string): Promise<Post[]> {
  const posts = await listPosts(new URL(url));
  if (!posts.length) throw new Failure("source", "no posts there");
  return posts;
}
