/** Turns posts into the reply of `hot` and `find`: how hot each is, in order. */

import { stripVTControlCharacters } from "node:util";
import type { Source } from "../core/config.ts";
import type { Post } from "../providers/provider.ts";
import type { Failed } from "./read.ts";

const DAY = 24 * 3600_000;
/** Times the normal from which a post is hot; under that it does about as well as its source always does. */
export const HOT = 2;

export interface RankedPost extends Post {
  /** The name of its source. */
  source: string;
  sourceUrl: string;
  /** What a post of its source usually reaches; null when that cannot be told. */
  normal: number | null;
  /** How many times the normal it reached. */
  heat: number | null;
}

export interface Ranking {
  /** At least twice the normal of their source, hottest first. */
  hot: RankedPost[];
  /** Those whose heat cannot be told, newest first. */
  unranked: RankedPost[];
  failed: Failed[];
}

/** The `posts` of one source, against its `normal`. */
export function ratePosts(source: Source, posts: Post[], normal: number | null): RankedPost[] {
  return posts.map((post) => ({
    ...post,
    title: cleanTitle(post.title),
    source: source.name,
    sourceUrl: source.url,
    normal,
    heat: post.count !== null && normal ? Math.round((post.count / normal) * 10) / 10 : null,
  }));
}

/** The posts of the last `days`, in order. */
export function rankPosts(rated: RankedPost[], days: number, failed: Failed[]): Ranking {
  const posts = dropRepeats(rated).filter((post) => isRecent(post, days));
  return {
    hot: posts.filter(({ heat }) => heat !== null && heat >= HOT).sort((a, b) => b.heat! - a.heat!),
    unranked: posts.filter(({ heat }) => heat === null).sort((a, b) => +(b.publishedAt ?? 0) - +(a.publishedAt ?? 0)),
    failed,
  };
}

/** Of the last `days`, or of an unknown age. */
export function isRecent({ publishedAt }: Post, days: number): boolean {
  return !publishedAt || Date.now() - +publishedAt < days * DAY;
}

/** Two feeds of one site can carry the same post. */
function dropRepeats(posts: RankedPost[]): RankedPost[] {
  return [...new Map(posts.map((post) => [post.url, post])).values()];
}

/** One plain line: a title is a stranger's text, and must not steer the terminal. */
export function cleanTitle(title: string): string {
  return stripVTControlCharacters(title)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}
