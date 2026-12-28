/** Reading many links at once, shared by the commands. */

import { Failure } from "../core/failure.ts";
import { listPosts } from "../providers/index.ts";
import type { Post } from "../providers/provider.ts";

export interface Read {
  source: string;
  posts: Post[];
}

export interface Failed {
  source: string;
  message: string;
  hint?: string;
}

/** Reads every link. One that fails does not stop the others. */
export async function readSources(sources: string[]): Promise<{ read: Read[]; failed: Failed[] }> {
  const read: Read[] = [];
  const failed: Failed[] = [];
  const links = sources.map((source) => ({ source, url: toUrl(source) }));
  const sites = Map.groupBy(links, ({ url }) => url.hostname);
  // sites at the same time, but the links of one site in turn: TikTok refuses many at once
  await Promise.all(
    [...sites.values()].map(async (site) => {
      for (const { source, url } of site) {
        try {
          const posts = await listPosts(url);
          if (!posts.length) throw new Failure("source", "no posts there");
          read.push({ source, posts });
        } catch (error) {
          if (!(error instanceof Failure) || error.code !== "source") throw error;
          failed.push({ source, message: error.message, hint: error.hint });
        }
      }
    }),
  );
  return { read, failed };
}

function toUrl(source: string): URL {
  const url = URL.parse(source);
  if (url?.protocol === "https:" || url?.protocol === "http:") return url;
  throw new Failure("usage", `not a link: ${source}`, "a link starts with https://");
}
