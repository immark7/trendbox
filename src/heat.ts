/** How hot a post is for the place it was posted in. */

import type { Post } from "./providers/provider.ts";

const ENOUGH = 10; // counted posts; with fewer there is no telling what is normal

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

function median(numbers: number[]): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return (sorted[Math.floor(middle)]! + sorted[Math.ceil(middle)]!) / 2;
}
