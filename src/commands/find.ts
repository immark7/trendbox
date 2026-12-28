/** `find`: the posts about a topic that are unusually hot for their own channel, from channels nobody had to name. */

import { remember } from "../core/cache.ts";
import type { Source } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { findNormal } from "../heat.ts";
import { searchPosts } from "../providers/index.ts";
import { type Ranking, rankPosts, ratePosts } from "./rank.ts";
import { readSources } from "./read.ts";

const SEEN = 1000; // with fewer views, many times the normal of a tiny channel is still nobody

export async function findTopic(topic: string, { days }: { days: number }): Promise<Ranking> {
  if (!topic.trim()) throw new Failure("usage", "the topic is empty", "say what to look for");
  const all = await remember(`find ${days} ${topic}`, () => searchPosts(topic, days));
  const found = all.filter(({ post }) => (post.count ?? 0) >= SEEN);
  if (!found.length)
    throw new Failure("source", `nothing much watched about '${topic}'`, "try other words, or more --days");

  const channels = new Map<string, Source>(found.map(({ channel }) => [channel.url, { ...channel, tags: [] }]));
  const { read, failed } = await readSources([...channels.values()]);
  const rated = read.flatMap(({ source, posts }) => {
    const about = found.filter(({ channel }) => channel.url === source.url).map(({ post }) => post);
    return ratePosts(source, about, findNormal(posts));
  });
  return rankPosts(rated, days, failed);
}
