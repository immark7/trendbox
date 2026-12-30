/** The titles as their authors wrote them, where a site lists them translated. */

import { cleanLine } from "../core/text.ts";
import { findProvider } from "../providers/index.ts";
import type { Post } from "../providers/provider.ts";

const AT_ONCE = 8;

/** The same posts, in the same order. One whose own title cannot be read keeps the listed one. */
export async function restoreTitles<T extends Post>(posts: T[]): Promise<T[]> {
  const restored = [...posts];
  const waiting = posts.entries(); // shared: each reader takes the next one
  await Promise.all(Array.from({ length: AT_ONCE }, readEach));
  return restored;

  async function readEach(): Promise<void> {
    for (const [at, post] of waiting) {
      const title = await findProvider(post.url)
        .readTitle?.(post.url)
        .catch(() => null);
      if (title) restored[at] = { ...post, title: cleanLine(title) };
    }
  }
}
