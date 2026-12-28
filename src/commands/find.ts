/** `find`: how a topic does for the channels that cover it, and which of its videos did best, from channels nobody had to
 *  name. */

import { remember } from "../core/cache.ts";
import type { Source } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { findNormal } from "../heat.ts";
import { searchPosts } from "../providers/index.ts";
import type { Post } from "../providers/provider.ts";
import { HOT, isRecent, type Ranking, rankPosts, ratePosts } from "./rank.ts";
import { readSources } from "./read.ts";

const SEEN = 1000; // with fewer views, many times the normal of a tiny channel is still nobody
const SMALL = 100; // a normal under this jumps many times by chance

export interface Topic {
  /** Channels that covered it and whose normal can be told. */
  channels: number;
  /** How many of them reached twice their normal with it, by their middle video when they made several. */
  hit: number;
  /** The share of their other videos of the same days that did so, from 0 to 1; null when they made no others. */
  usual: number | null;
}

export interface Found extends Ranking {
  topic: Topic;
}

interface Covered {
  source: Source;
  /** The videos of the channel about the topic. */
  about: Post[];
  /** Its other recent ones. */
  others: Post[];
  normal: number | null;
}

export async function findTopic(topic: string, { days }: { days: number }): Promise<Found> {
  if (!topic.trim()) throw new Failure("usage", "the topic is empty", "say what to look for");
  const all = await remember(`find ${days} ${topic}`, () => searchPosts(topic, days));
  const found = all.filter(({ post }) => isRecent(post, days));
  if (!found.length) throw new Failure("source", `nothing about '${topic}'`, "try other words, or more --days");

  const channels = new Map<string, Source>(found.map(({ channel }) => [channel.url, { ...channel, tags: [] }]));
  const { read, failed } = await readSources([...channels.values()]);
  const covered = read.map(({ source, posts }): Covered => {
    const about = found.filter(({ channel }) => channel.url === source.url).map(({ post }) => post);
    const links = new Set(about.map(({ url }) => url));
    const others = posts.filter((post) => !links.has(post.url) && isRecent(post, days));
    return { source, about, others, normal: findNormal(posts) };
  });
  const rated = covered.flatMap(({ source, about, normal }) =>
    ratePosts(
      source,
      about.filter(({ count }) => (count ?? 0) >= SEEN),
      normal,
    ),
  );
  return { topic: measureTopic(covered), ...rankPosts(rated, days, failed) };
}

/** Each channel counts once, so that a busy one does not speak for the topic. */
function measureTopic(covered: Covered[]): Topic {
  const shares = covered.flatMap(({ about, others, normal }) => {
    if (!normal || normal < SMALL) return [];
    const topic = shareOfHot(about, normal);
    return topic === null ? [] : [{ topic, others: shareOfHot(others, normal) }];
  });
  const usual = shares.map(({ others }) => others).filter((share) => share !== null);
  return {
    channels: shares.length,
    hit: shares.filter(({ topic }) => topic >= 0.5).length,
    usual: usual.length ? Math.round((usual.reduce((a, b) => a + b) / usual.length) * 100) / 100 : null,
  };
}

function shareOfHot(posts: Post[], normal: number): number | null {
  const counted = posts.filter(({ count }) => count !== null);
  return counted.length ? counted.filter(({ count }) => count! / normal >= HOT).length / counted.length : null;
}
