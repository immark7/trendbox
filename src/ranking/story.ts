/** Which posts tell the same story: those that share rare words and are close in time. No model, only counting. */

import type { Post } from "../data/post.ts";
import { DAY } from "../utils/time.ts";

const GAP = 3; // days between two posts; the same words later are more often another event
const LINE = 0.28; // the likeness, of 0 to 1, from which two groups are one story
const SHARED = 3; // terms that some two posts of them share
const COMMON = 0.05; // a term in more of the posts than this says nothing of what one is about
const HABIT = 0.8; // a term of which one source has more than this is its hashtag or its greeting
const OFTEN = 8; // posts with a term before it can be a habit
const NAME = /\p{Lu}[\p{Ll}\p{M}]+(?:\s+\p{Lu}[\p{Ll}\p{M}]+)+/gu;

/** How much each term of a post weighs; all of them together have the length 1. */
type Weights = Map<string, number>;

interface Group {
  posts: number[];
  /** The likeness of the group to itself, summed over its posts. */
  own: number;
  /** The likenesses of its posts to those of another group, summed. */
  links: Map<Group, number>;
  /** The group it is most like, when they are alike enough to join. */
  nearest: Group | null;
  likeness: number;
}

/** The posts in groups of two or more. A post without a date is in none. */
export function findStories<T extends Post & { sourceUrl: string }>(all: T[]): T[][] {
  const posts = all.filter(({ publishedAt }) => publishedAt).sort((a, b) => +a.publishedAt! - +b.publishedAt!);
  const groups = new Set(linkPosts(posts));
  for (const group of groups) findNearest(group);
  for (;;) {
    let most: Group | undefined;
    for (const group of groups) if (group.nearest && group.likeness > (most?.likeness ?? 0)) most = group;
    if (!most) break;
    groups.delete(most.nearest!);
    join(most, most.nearest!);
  }
  return [...groups].filter((group) => group.posts.length > 1).map((group) => group.posts.map((at) => posts[at]!));
}

/** A group for each post, linked to the ones that share a term with it. `posts` go from old to new. */
function linkPosts(posts: (Post & { sourceUrl: string })[]): Group[] {
  const weights = weighTerms(posts);
  const groups = posts.map((_, at): Group => {
    return { posts: [at], own: weights[at]!.size ? 1 : 0, links: new Map(), nearest: null, likeness: 0 };
  });
  const times = posts.map(({ publishedAt }) => +publishedAt!);
  const having = new Map<string, number[]>(); // the posts before this one with a term
  groups.forEach((group, at) => {
    const near = new Map<number, { sum: number; terms: number }>();
    for (const [term, weight] of weights[at]!) {
      const earlier = having.get(term) ?? [];
      for (let i = earlier.length - 1; i >= 0 && times[at]! - times[earlier[i]!]! <= GAP * DAY; i--) {
        const other = earlier[i]!;
        const pair = near.get(other) ?? { sum: 0, terms: 0 };
        pair.sum += weight * weights[other]!.get(term)!;
        pair.terms++;
        near.set(other, pair);
      }
      earlier.push(at);
      having.set(term, earlier);
    }
    for (const [other, { sum, terms }] of near) if (terms >= SHARED) connect(group, groups[other]!, sum);
  });
  return groups;
}

function connect(a: Group, b: Group, sum: number): void {
  a.links.set(b, sum);
  b.links.set(a, sum);
}

function findNearest(group: Group): void {
  group.nearest = null;
  group.likeness = 0;
  for (const other of group.links.keys()) offer(group, other);
}

/** Makes `other` the nearest of `group` when it is alike enough, and more than the one before. */
function offer(group: Group, other: Group): void {
  const likeness = group.links.get(other)! / Math.sqrt(group.own * other.own);
  if (likeness < LINE || likeness <= group.likeness) return;
  group.nearest = other;
  group.likeness = likeness;
}

/** Puts `b` into `a`. Sums only add up, so no words are compared again. */
function join(a: Group, b: Group): void {
  a.own += b.own + 2 * a.links.get(b)!;
  a.posts.push(...b.posts);
  a.links.delete(b);
  b.links.delete(a);
  for (const [other, sum] of b.links) {
    connect(a, other, sum + (a.links.get(other) ?? 0));
    other.links.delete(b);
  }
  findNearest(a);
  for (const other of a.links.keys()) {
    if (other.nearest === a || other.nearest === b) findNearest(other);
    else offer(other, a);
  }
}

function weighTerms(posts: (Post & { sourceUrl: string })[]): Weights[] {
  const terms = posts.map(({ title, text = "" }) => findTerms(`${title} . ${text}`));
  const sources = new Map<string, Map<string, number>>(); // how often each source has a term
  terms.forEach((found, at) => {
    for (const term of found.keys()) {
      const counts = sources.get(term) ?? new Map<string, number>();
      const { sourceUrl } = posts[at]!;
      sources.set(term, counts.set(sourceUrl, (counts.get(sourceUrl) ?? 0) + 1));
    }
  });
  const rarity = new Map<string, number>();
  for (const [term, counts] of sources) {
    const having = [...counts.values()];
    const all = having.reduce((a, b) => a + b);
    const isHabit = all > OFTEN && Math.max(...having) > HABIT * all;
    if (all > 1 && all <= COMMON * posts.length && !isHabit) rarity.set(term, Math.log(posts.length / all));
  }
  return terms.map((found) => {
    const weights = [...found].flatMap(([term, times]) => {
      const rare = rarity.get(term);
      return rare ? [[term, rare * times] as const] : [];
    });
    const length = Math.hypot(...weights.map(([, weight]) => weight));
    return new Map(weights.map(([term, weight]) => [term, weight / length]));
  });
}

/** Each word and each two neighbours of `text`, with how many times it counts: two neighbours in a name count twice. */
function findTerms(text: string): Map<string, number> {
  const plain = text.normalize("NFC");
  const words = toWords(plain);
  const terms = new Map([...words, ...toPairs(words)].map((term) => [term, 1]));
  for (const [name] of plain.matchAll(NAME)) {
    for (const pair of toPairs(toWords(name))) if (terms.has(pair)) terms.set(pair, 2);
  }
  return terms;
}

function toWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function toPairs(words: string[]): string[] {
  return words.slice(1).map((word, at) => `${words[at]} ${word}`);
}
