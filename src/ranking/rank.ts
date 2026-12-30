/** Turns posts into the replies of `hot` and `find`: how hot each is, in order. */

import type { Source } from "../data/config.ts";
import type { Saved, SavedPost } from "../data/history.ts";
import type { Post } from "../data/post.ts";
import { chooseTopics, TOPICS, type Topic, type TopicName } from "../data/topics.ts";
import type { Failed } from "../utils/failure.ts";
import { cleanLine, cutText } from "../utils/text.ts";
import { DAY } from "../utils/time.ts";
import { findNormal, findPlaces, isThin } from "./heat.ts";

const WELL = 1 / 3; // the share in which a post did well
const CARRY = 3; // sources that carry a story, from which it is widespread
const DID_WELL = 2; // of them, where it also did well
/** The share of its source that a hot post is in. */
export const BEST = 0.1;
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
  /** What it is about; left out while that is not known. */
  topics?: Topic[];
}

/** An event that several sources tell of. */
export interface Story {
  /** That of its best placed post. */
  title: string;
  /** How many sources carry it. */
  sources: number;
  /** In how many of them a post about it is in the best third. */
  wellIn: number;
  /** What it is about, by all its posts together; empty while that is not known. */
  topics: Topic[];
  /** The best placed first, those without a place last. */
  posts: RankedPost[];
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
  /** Carried by at least 3 sources and well placed in 2; the one that did well in the most sources first. */
  stories: Story[];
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
    title: cleanLine(post.title),
    text: post.text === undefined ? undefined : cutText(post.text),
    source: source.name,
    sourceUrl: source.url,
    normal,
    heat: post.count !== null && normal ? Math.round((post.count / normal) * 10) / 10 : null,
  }));
}

interface Ranked extends Pick<Ranking, "hot" | "thin" | "unranked"> {
  /** All but the thin ones. */
  posts: RankedPost[];
}

/** The posts of one source in the parts of the reply. Views without reactions do not count for what is normal there. */
function rankSource(source: Source, all: SavedPost[]): Ranked {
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
    unranked: source.confirms ? [] : ranked.filter(({ heat }) => heat === null),
    posts: ranked,
  };
}

/** The posts of the last `days` in the parts of the reply, each in its order. */
export function rankPosts(saved: Saved[], days: number): Ranked {
  const ranked = saved.map(({ source, posts }) => rankSource(source, posts));
  const gather = (part: keyof Ranked) =>
    chooseRecent(
      ranked.flatMap((source) => source[part]),
      days,
    );
  return {
    hot: gather("hot").sort((a, b) => a.place! / a.of - b.place! / b.of || b.heat! - a.heat!),
    thin: gather("thin").sort((a, b) => b.count! - a.count!),
    unranked: gather("unranked").sort(byAge),
    posts: gather("posts"),
  };
}

/** The widespread ones of `groups`, each the posts of one story, in order. Counts are never added up: a view on one site is
 *  not a reply on another. */
export function rankStories(groups: RankedPost[][]): Story[] {
  return groups
    .map((group) => {
      const posts = group.sort((a, b) => shareOf(a) - shareOf(b));
      const wellIn = countSources(posts.filter((post) => shareOf(post) <= WELL));
      return { title: posts[0]!.title, sources: countSources(posts), wellIn, topics: addTopics(posts), posts };
    })
    .filter(({ sources, wellIn }) => sources >= CARRY && wellIn >= DID_WELL)
    .sort((a, b) => b.wellIn - a.wellIn || shareOf(a.posts[0]!) - shareOf(b.posts[0]!) || b.sources - a.sources);
}

/** The mean of the topics of `posts`: one post alone is often taken for another subject. */
function addTopics(posts: RankedPost[]): Topic[] {
  const known = posts.flatMap(({ topics }) => (topics ? [topics] : []));
  const all = TOPICS.map((name) => {
    const shares = known.flat().filter((topic) => topic.name === name);
    return { name, share: shares.reduce((sum, { share }) => sum + share, 0) / known.length };
  });
  return known.length ? chooseTopics(all) : [];
}

export function isAbout({ topics = [] }: { topics?: Topic[] }, names: TopicName[]): boolean {
  return topics.some(({ name }) => names.includes(name));
}

/** The share of its source that is placed as well or better; above 1 when it has no place. */
function shareOf({ place, of }: RankedPost): number {
  return place === null ? 2 : place / of;
}

/** By name: the account and the feeds of one paper have the same name, and are one voice. */
function countSources(posts: RankedPost[]): number {
  return new Set(posts.map(({ source }) => source)).size;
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
