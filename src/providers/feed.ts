/** Any other link: a feed, or a page that names its feed. */

import { fetchText } from "../utils/http.ts";
import type { Provider } from "./provider.ts";
import { parsePosts } from "./shared/feed-posts.ts";

export const feed: Provider = {
  name: "feed",
  example: "https://lobste.rs/rss",
  owns: () => true,
  async listPosts(url) {
    const text = await fetchText(url.href);
    const named = findFeedLink(text, url);
    return parsePosts(named ? await fetchText(named) : text);
  },
};

/** The feed that the web page `text` names in its head. */
function findFeedLink(text: string, page: URL): string | undefined {
  if (!/<html[\s>]/i.test(text.slice(0, 2000))) return undefined;
  const link = text.match(/<link\s[^>]*>/gi)?.find((tag) => /type=["']application\/(rss|atom)\+xml/i.test(tag));
  const href = /href=["']([^"']+)/i.exec(link ?? "")?.[1];
  return href && new URL(href.replaceAll("&amp;", "&"), page).href;
}
