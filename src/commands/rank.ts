/** Turns posts into the replies of `hot` and `find`: how hot each is, in order. */

import { stripVTControlCharacters } from "node:util";
import type { Source } from "../core/config.ts";
import { findNormal, findPlaces, isThin } from "../heat.ts";
import type { SavedPost } from "../history.ts";
import type { Post } from "../providers/provider.ts";
import type { Failed } from "./read.ts";

const DAY = 24 * 3600_000;
const BEST = 0.1; // the share of its source that a hot post is in
/** Times the normal from which a post did better than its source always does. */
export const HOT = 2;

export interface RatedPost extends Post {
  /** The name of its source. */
  source: string;
  sourceUrl: string;
  /** What a post of its source usually reaches; null when that cannot be told. */
  normal: number | null;
  /** How many times the normal it reached. */
  heat: number | null;
}

export interface RankedPost extends RatedPost {
  /** Its place by count among the recent posts of its source, 1 for the best; null when that cannot be told. */
  place: number | null;
  /** How many posts were compared. */
  of: number;
  /** How much its count grew since the last earlier day it was read; null when that is not known. */
  gained: number | null;
}

/** A source whose saved posts do not cover all the days asked for. */
export interface Reach {
  /** The name of the source. */
  source: string;
  /** The first and the last day that they cover, as 2026-12-30. */
  since: string;
  until: string;
}

export interface Ranking {
  /** In the best tenth of their source and at least twice its normal, the best place first. */
  hot: RankedPost[];
  /** Those in the best tenth by views alone, but with almost no reactions; the most viewed first. */
  thin: RankedPost[];
  /** Those that cannot be compared, newest first. */
  unranked: RankedPost[];
  partial: Reach[];
  failed: Failed[];
}

/** The `posts` of one source, against its `normal`. */
export function ratePosts<T extends Post>(source: Source, posts: T[], normal: number | null): (T & RatedPost)[] {
  return posts.map((post) => ({
    ...post,
    title: cleanTitle(post.title),
    source: source.name,
    sourceUrl: source.url,
    normal,
    heat: post.count !== null && normal ? Math.round((post.count / normal) * 10) / 10 : null,
  }));
}

/** The posts of one source in the parts of the reply. Views without reactions do not count for what is normal there. */
export function rankSource(source: Source, all: SavedPost[]): Omit<Ranking, "partial" | "failed"> {
  const posts = all.filter((post) => !isThin(post));
  const normal = findNormal(posts);
  const rank = (among: SavedPost[]): RankedPost[] => {
    const { of, place } = findPlaces(among);
    return ratePosts(source, among, normal).map((post) => ({ ...post, place: place(post), of }));
  };
  const isBest = ({ place, of }: RankedPost) => place !== null && place <= of * BEST;
  const ranked = rank(posts);
  return {
    hot: ranked.filter((post) => isBest(post) && (post.heat ?? 0) >= HOT),
    thin: rank(all).filter((post) => isBest(post) && isThin(post)),
    unranked: ranked.filter(({ heat }) => heat === null),
  };
}

/** The posts of the last `days`, each once: two feeds of one site can carry the same post. */
export function chooseRecent<T extends Post>(posts: T[], days: number): T[] {
  return [...new Map(posts.map((post) => [post.url, post])).values()].filter((post) => isRecent(post, days));
}

export function byAge(a: Post, b: Post): number {
  return +(b.publishedAt ?? 0) - +(a.publishedAt ?? 0);
}

/** Of the last `days`, or of an unknown age. */
export function isRecent({ publishedAt }: Post, days: number): boolean {
  return !publishedAt || Date.now() - +publishedAt < days * DAY;
}

/** One plain line: a title is a stranger's text, and must not steer the terminal. */
export function cleanTitle(title: string): string {
  return stripVTControlCharacters(title)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}
