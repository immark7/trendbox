/** `hot`: the posts that are unusually hot for the place they were posted in. */

import { stripVTControlCharacters } from "node:util";
import { readConfig, type Source, toSource } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { findNormal } from "../heat.ts";
import type { Post } from "../providers/provider.ts";
import { type Failed, type Read, readSources } from "./read.ts";

const DAY = 24 * 3600_000;
const HOT = 2; // times the normal; under that a post does about as well as its source always does

export interface HotOptions {
  tag: string[];
  days: number;
}

export interface RankedPost extends Post {
  /** The name of its source. */
  source: string;
  /** What a post of its source usually reaches; null when that cannot be told. */
  normal: number | null;
  /** How many times the normal it reached. */
  heat: number | null;
}

export interface Hot {
  /** At least twice the normal of their source, hottest first. */
  hot: RankedPost[];
  /** Those whose heat cannot be told, newest first. */
  unranked: RankedPost[];
  failed: Failed[];
}

/** Reads `links`, or the sources of the config when there are none. */
export async function findHot(links: string[], { tag: tags, days }: HotOptions): Promise<Hot> {
  if (links.length && tags.length)
    throw new Failure("usage", "a link has no tags", "give links, or --tag for the sources of the config");
  const sources = links.length ? [...new Set(links)].map(toSource) : chooseSources(tags);
  const { read, failed } = await readSources(sources);
  if (!read.length) throw new Failure("source", `nothing could be read: ${failed[0]!.message}`, failed[0]!.hint);

  const oldest = Date.now() - days * DAY;
  const posts = dropRepeats(read.flatMap(rankPosts)).filter((post) => !post.publishedAt || +post.publishedAt > oldest);
  return {
    hot: posts.filter(({ heat }) => heat !== null && heat >= HOT).sort((a, b) => b.heat! - a.heat!),
    unranked: posts.filter(({ heat }) => heat === null).sort((a, b) => +(b.publishedAt ?? 0) - +(a.publishedAt ?? 0)),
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

function rankPosts({ source, posts }: Read): RankedPost[] {
  const normal = findNormal(posts);
  return posts.map((post) => ({
    ...post,
    title: cleanTitle(post.title),
    source: source.name,
    normal,
    heat: post.count !== null && normal ? Math.round((post.count / normal) * 10) / 10 : null,
  }));
}

/** Two feeds of one site can carry the same post. */
function dropRepeats(posts: RankedPost[]): RankedPost[] {
  return [...new Map(posts.map((post) => [post.url, post])).values()];
}

/** One plain line: a title is a stranger's text, and must not steer the terminal. */
function cleanTitle(title: string): string {
  return stripVTControlCharacters(title)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}
