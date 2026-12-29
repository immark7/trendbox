/** `hot`: the best posts of each source, by its own measure. */

import { readConfig, type Source, toSource } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { dropSeen } from "../core/seen.ts";
import { byAge, chooseRecent, type RankedPost, type Ranking, rankSource } from "./rank.ts";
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
  const ranked = read.map(({ source, posts }) => rankSource(source, posts));
  const choose = (posts: RankedPost[], order: (a: RankedPost, b: RankedPost) => number) => {
    const recent = chooseRecent(posts, days);
    return restoreTitles((onlyNew ? dropSeen(recent) : recent).sort(order));
  };
  return {
    hot: await choose(
      ranked.flatMap(({ hot }) => hot),
      (a, b) => a.place! / a.of - b.place! / b.of || b.heat! - a.heat!,
    ),
    thin: await choose(
      ranked.flatMap(({ thin }) => thin),
      (a, b) => b.count! - a.count!,
    ),
    unranked: await choose(
      ranked.flatMap(({ unranked }) => unranked),
      byAge,
    ),
    failed,
  };
}

/** The sources of the config that have every one of `tags`. */
function chooseSources(tags: string[]): Source[] {
  const { sources } = readConfig();
  const chosen = sources.filter((source) => tags.every((tag) => source.tags.includes(tag)));
  if (chosen.length) return chosen;
  const known = [...new Set(sources.flatMap((source) => source.tags))].join(", ");
  throw new Failure("usage", `no source has ${tags.join(" and ")}`, `the tags are: ${known || "none"}`);
}
