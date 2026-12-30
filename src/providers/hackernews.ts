/** The front page of Hacker News. */

import { z } from "zod";
import { fetchJson } from "../utils/http.ts";
import type { Provider } from "./provider.ts";

const API = "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30";

const FrontPage = z.object({
  hits: z.array(
    z.object({
      objectID: z.string(),
      title: z.string(),
      points: z.number(),
      num_comments: z.number().nullish(),
      created_at_i: z.number(),
    }),
  ),
});

export const hackernews: Provider = {
  name: "hackernews",
  example: "https://news.ycombinator.com",
  owns: (url) => url.hostname === "news.ycombinator.com",
  async listPosts() {
    const { hits } = await fetchJson(API, FrontPage);
    return hits.map((hit) => ({
      title: hit.title,
      url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      publishedAt: new Date(hit.created_at_i * 1000),
      count: hit.points,
      unit: "points",
      comments: hit.num_comments ?? undefined,
    }));
  },
};
