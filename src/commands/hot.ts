/** `hot`: the posts that are unusually hot for the place they were posted in. */

import { readConfig, type Source, toSource } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { dropSeen } from "../core/seen.ts";
import { findNormal } from "../heat.ts";
import { type Ranking, rankPosts, ratePosts } from "./rank.ts";
import { readSources } from "./read.ts";
import { restoreTitles } from "./titles.ts";

export interface HotOptions {
  tag: string[];
  days: number;
  /** Only posts that no earlier run with it gave. */
  new?: boolean;
}

/** Reads `links`, or the sources of the config when there are none. */
export async function findHot(links: string[], { tag: tags, days, new: onlyNew }: HotOptions): Promise<Ranking> {
  if (links.length && tags.length)
    throw new Failure("usage", "a link has no tags", "give links, or --tag for the sources of the config");
  const sources = links.length ? [...new Set(links)].map(toSource) : chooseSources(tags);
  const { read, failed } = await readSources(sources);
  const rated = read.flatMap(({ source, posts }) => ratePosts(source, posts, findNormal(posts)));
  const { hot, unranked } = rankPosts(onlyNew ? dropSeen(rated) : rated, days, failed);
  return { hot: await restoreTitles(hot), unranked: await restoreTitles(unranked), failed };
}

/** The sources of the config that have every one of `tags`. */
function chooseSources(tags: string[]): Source[] {
  const { sources } = readConfig();
  const chosen = sources.filter((source) => tags.every((tag) => source.tags.includes(tag)));
  if (chosen.length) return chosen;
  const known = [...new Set(sources.flatMap((source) => source.tags))].join(", ");
  throw new Failure("usage", `no source has ${tags.join(" and ")}`, `the tags are: ${known || "none"}`);
}
