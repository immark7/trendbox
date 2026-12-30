/** `find`: how a topic does for the channels that cover it, and which of its videos did best, from channels nobody had to
 *  name. */

import type { Source } from "../data/config.ts";
import type { Post } from "../data/post.ts";
import { searchPosts } from "../providers/index.ts";
import type { Found as FoundPost } from "../providers/provider.ts";
import { findNormal } from "../ranking/heat.ts";
import { byAge, chooseRecent, HOT, isRecent, type RatedPost, ratePosts } from "../ranking/rank.ts";
import { readSources } from "../reading/read.ts";
import { restoreTitles } from "../reading/titles.ts";
import { remember } from "../utils/cache.ts";
import { type Failed, Failure } from "../utils/failure.ts";

const SEEN = 1000; // with fewer views, many times the normal of a tiny channel is still nobody
const SMALL = 100; // a normal under this jumps many times by chance
const CLEAR = 3; // channels more than expected; one or two more are chance, for a topic is covered by 10 to 20

export interface Topic {
  /** Channels that covered it and whose normal can be told. */
  channels: number;
  /** How many of them reached twice their normal with it, by their middle video when they made several. */
  hit: number;
  /** How many would with any video, going by their others of the same days; null when they made no others. */
  expected: number | null;
  /** Whether the topic itself draws viewers: clearly more channels reached it than expected. */
  pulls: boolean;
  /** Every video that counted, hottest first, to see whether they are about it at all. */
  videos: Pick<RatedPost, "title" | "url" | "source" | "count" | "normal" | "heat">[];
}

export interface Found {
  topic: Topic;
  /** Videos about it with at least twice the normal of their channel, hottest first. */
  hot: RatedPost[];
  /** Those of channels whose normal cannot be told, newest first. */
  unranked: RatedPost[];
  failed: Failed[];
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
  const all = await remember(`find ${days} ${topic}`, () => search(topic, days));
  const found = all.filter(({ post }) => isRecent(post, days) && isAbout(post.title, topic));
  if (!found.length)
    throw new Failure("source", `nothing about '${topic}'`, "try fewer or other words, or more --days");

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
  const recent = chooseRecent(rated, days);
  return {
    topic: measureTopic(covered),
    hot: recent.filter(({ heat }) => heat !== null && heat >= HOT).sort((a, b) => b.heat! - a.heat!),
    unranked: recent.filter(({ heat }) => heat === null).sort(byAge),
    failed,
  };
}

async function search(topic: string, days: number): Promise<FoundPost[]> {
  const found = await searchPosts(topic, days);
  const posts = await restoreTitles(found.map(({ post }) => post));
  return found.map(({ channel }, at) => ({ channel, post: posts[at]! }));
}

/** Whether `title` has more than half of the words of `topic`: a search with few matches is filled up with popular videos
 *  about anything. */
function isAbout(title: string, topic: string): boolean {
  const said = toWords(title);
  const asked = [...toWords(topic)];
  return asked.filter((word) => said.has(word)).length > asked.length / 2;
}

/** Without accents, for many people leave them out. */
function toWords(text: string): Set<string> {
  const plain = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
  return new Set(plain.match(/[\p{L}\p{N}]+/gu));
}

/** Each channel counts once, so that a busy one does not speak for the topic. */
function measureTopic(covered: Covered[]): Topic {
  const shares = covered.flatMap(({ about, others, normal }) => {
    if (!normal || normal < SMALL) return [];
    const topic = shareOfHot(about, normal);
    return topic === null ? [] : [{ topic, others: shareOfHot(others, normal) }];
  });
  const usual = shares.map(({ others }) => others).filter((share) => share !== null);
  const hit = shares.filter(({ topic }) => topic >= 0.5).length;
  const expected = usual.length ? (usual.reduce((a, b) => a + b) / usual.length) * shares.length : null;
  return {
    channels: shares.length,
    hit,
    expected: expected === null ? null : Math.round(expected * 10) / 10,
    pulls: expected !== null && hit - expected >= CLEAR,
    videos: covered
      .flatMap(({ source, about, normal }) => ratePosts(source, about, normal))
      .map(({ title, url, source, count, normal, heat }) => ({ title, url, source, count, normal, heat }))
      .sort((a, b) => (b.heat ?? 0) - (a.heat ?? 0)),
  };
}

function shareOfHot(posts: Post[], normal: number): number | null {
  const counted = posts.filter(({ count }) => count !== null);
  return counted.length ? counted.filter(({ count }) => count! / normal >= HOT).length / counted.length : null;
}
