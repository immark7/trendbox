/** What a country searches for today; the country is the link's `geo`. */

import { fetchText } from "../utils/http.ts";
import type { Provider } from "./provider.ts";
import { parsePosts } from "./shared/feed-posts.ts";

export const googletrends: Provider = {
  name: "googletrends",
  example: "https://trends.google.com/trending?geo=US",
  owns: (url) => url.hostname === "trends.google.com",
  async listPosts(url) {
    const geo = url.searchParams.get("geo") ?? "US";
    const text = await fetchText(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`);
    // Google counts in an element of its own, "2,000+", which no feed reader knows
    const counts = text
      .split("<item>")
      .slice(1)
      .map((item) => /<ht:approx_traffic>([^<]*)/.exec(item)?.[1]);
    return parsePosts(text).map((post, i) => ({
      ...post,
      url: `https://trends.google.com/trends/explore?geo=${encodeURIComponent(geo)}&q=${encodeURIComponent(post.title)}`,
      count: counts[i] ? Number(counts[i].replace(/\D/g, "")) : null,
      unit: "searches",
    }));
  },
};
