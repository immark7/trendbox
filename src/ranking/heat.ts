/** How hot a post is for the place it was posted in. */

import type { Post } from "../providers/provider.ts";

const ENOUGH = 10; // counted posts; with fewer there is no telling what is normal
const FEW = 5; // reactions per 1,000 views; posts of ordinary accounts get 20 to 50, advertisements often less than 2

/** What a post of this source usually reaches: the median count of the older half. A post of an hour ago has not gathered
 *  its views yet, and would make the normal look lower than it is. Null when it cannot be told. */
export function findNormal(posts: Post[]): number | null {
  const counted = posts.filter((post) => post.count !== null);
  if (counted.length < ENOUGH) return null;
  // newest first; a site that gives no dates lists them so already
  counted.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
  const older = counted.slice(Math.floor(counted.length / 2)).map((post) => post.count!);
  return median(older) || null; // nothing is a number of times zero
}

/** The place of each post among `posts` by its count, 1 for the best, and equal counts share the lower place. Null for a post
 *  without a count, and for all when there are too few to compare. */
export function findPlaces(posts: Post[]): { of: number; place: (post: Post) => number | null } {
  const counts = posts.flatMap(({ count }) => count ?? []);
  return {
    of: counts.length,
    place: ({ count }) =>
      count === null || counts.length < ENOUGH ? null : counts.filter((other) => other >= count).length,
  };
}

/** Whether almost nobody who was counted as a viewer reacted, as with advertisements. Only told where the site gives likes. */
export function isThin({ count, unit, likes, comments = 0, shares = 0 }: Post): boolean {
  if (!count || unit !== "views" || likes === undefined) return false;
  return ((likes + comments + shares) / count) * 1000 < FEW;
}

function median(numbers: number[]): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return (sorted[Math.floor(middle)]! + sorted[Math.ceil(middle)]!) / 2;
}
