/** `hot`: the posts that are unusually hot for the place they were posted in. */

import { stripVTControlCharacters } from "node:util";
import { Failure } from "../core/failure.ts";
import { readList } from "../core/lists.ts";
import { findNormal } from "../heat.ts";
import type { Post } from "../providers/provider.ts";
import { type Failed, type Read, readSources } from "./read.ts";

const HOUR = 3600_000;
const HOT = 2; // times the normal; under that a post does about as well as its source always does
const PER_SOURCE = 3; // of several sources, so that one loud source does not fill the reply

export interface HotOptions {
  list: string;
  days: number;
  limit: number;
}

export interface RankedPost extends Post {
  /** The link it was found through. */
  source: string;
  /** How many times the normal of its source; null when the normal cannot be told. */
  heat: number | null;
  /** Its count for each hour since it was posted. */
  perHour: number | null;
}

export interface Hot {
  /** At least twice the normal of their source, hottest first. */
  hot: RankedPost[];
  /** Those whose heat cannot be told, newest first. */
  unranked: RankedPost[];
  failed: Failed[];
}

/** Reads `links`, or the saved list when there are none. */
export async function findHot(links: string[], { list, days, limit }: HotOptions): Promise<Hot> {
  const sources = links.length ? links : readList(list);
  if (!sources.length)
    throw new Failure(
      "usage",
      `the list '${list}' is empty`,
      "add a link: trendbox add <link>, or try: trendbox add tech",
    );
  const { read, failed } = await readSources([...new Set(sources)]);
  if (!read.length) throw new Failure("source", `nothing could be read: ${failed[0]!.message}`, failed[0]!.hint);

  const now = Date.now();
  const isRecent = ({ publishedAt }: Post) => !publishedAt || now - +publishedAt < days * 24 * HOUR;
  const ranked = read.map((one) => rankPosts(one, now).filter(isRecent));
  const most = read.length > 1 ? PER_SOURCE : limit;
  const pick = (choose: (posts: RankedPost[]) => RankedPost[]) =>
    choose(dropRepeats(ranked.flatMap((posts) => choose(posts).slice(0, most)))).slice(0, limit);
  return { hot: pick(takeHot), unranked: pick(takeUnranked), failed };
}

function takeHot(posts: RankedPost[]): RankedPost[] {
  return posts.filter(({ heat }) => heat !== null && heat >= HOT).sort((a, b) => b.heat! - a.heat!);
}

function takeUnranked(posts: RankedPost[]): RankedPost[] {
  return posts.filter(({ heat }) => heat === null).sort((a, b) => +(b.publishedAt ?? 0) - +(a.publishedAt ?? 0));
}

/** Two feeds of one site can carry the same post. */
function dropRepeats(posts: RankedPost[]): RankedPost[] {
  return [...new Map(posts.map((post) => [post.url, post])).values()];
}

function rankPosts({ source, posts }: Read, now: number): RankedPost[] {
  const normal = findNormal(posts);
  return posts.map((post) => {
    const { count, publishedAt } = post;
    const hours = publishedAt && Math.max(1, (now - +publishedAt) / HOUR);
    return {
      ...post,
      title: cleanTitle(post.title),
      source,
      heat: count !== null && normal ? round(count / normal) : null,
      perHour: count !== null && hours ? round(count / hours) : null,
    };
  });
}

/** One plain line: a title is a stranger's text, and must not steer the terminal. */
function cleanTitle(title: string): string {
  return stripVTControlCharacters(title)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}

function round(number: number): number {
  return Math.round(number * 10) / 10;
}
