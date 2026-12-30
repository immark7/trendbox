/** `hot`: the best posts of each source, by its own measure, and the stories that many of them carry. */

import { readConfig, type Source, toSource } from "../data/config.ts";
import { pullScans, recallPosts, type Saved, toSaved } from "../data/history.ts";
import type { Topic, TopicName } from "../data/topics.ts";
import { isAbout, type RankedPost, type Ranking, type Reach, rankPosts, rankStories } from "../ranking/rank.ts";
import { findStories } from "../ranking/story.ts";
import { readSources } from "../reading/read.ts";
import { restoreTitles } from "../reading/titles.ts";
import { type Failed, Failure } from "../utils/failure.ts";
import { DAY, toDay } from "../utils/time.ts";

export interface HotOptions {
  tag: string[];
  /** Only what is about one of these. */
  topic: TopicName[];
  days: number;
}

/** Reads `links` now. Without any, it answers from the scans of the sources in the config. */
export async function findHot(links: string[], { tag: tags, topic: topics, days }: HotOptions): Promise<Ranking> {
  if (links.length && (tags.length || topics.length))
    throw new Failure("usage", "a link has no tags or topics", "give links, or these for the sources of the config");
  const { saved, failed } = links.length ? await readLinks(links, days) : await recallSources(tags, days);
  const { hot, thin, unranked, posts } = rankPosts(saved, days);
  const choose = <T extends { topics?: Topic[] }>(all: T[]) =>
    topics.length ? all.filter((one) => isAbout(one, topics)) : all;
  return {
    stories: choose(rankStories(findStories(posts))), // chosen last, so a story has the same posts for any topic
    hot: await restoreTitles(choose(hot)),
    thin: await restoreTitles(choose(thin)),
    unranked: await restoreTitles(choose(unranked)),
    partial: findPartial(saved, days),
    failed: topics.length ? [...failed, ...findUnknown([...hot, ...unranked])] : failed,
  };
}

async function readLinks(links: string[], days: number): Promise<{ saved: Saved[]; failed: Failed[] }> {
  const { read, failed } = await readSources([...new Set(links)].map(toSource));
  const day = toDay(Date.now());
  return { saved: read.map(({ source, posts }) => toSaved(source, [{ day, posts }], days)), failed };
}

async function recallSources(tags: string[], days: number): Promise<{ saved: Saved[]; failed: Failed[] }> {
  const sources = chooseSources(tags);
  const missed = await pullScans();
  const saved = recallPosts(sources, days);
  const message = "no scan has it in these days";
  const hint = "run: trendbox scan";
  if (!saved.length) throw new Failure("source", missed[0]?.message ?? message, missed[0]?.hint ?? hint);
  const known = new Set(saved.map(({ source }) => source));
  const unread = sources.filter((source) => !known.has(source));
  return { saved, failed: [...missed, ...unread.map(({ name, url }) => ({ source: name, url, message, hint }))] };
}

/** Tells of the posts that `--topic` cannot find. */
function findUnknown(posts: RankedPost[]): Failed[] {
  const unknown = posts.filter(({ topics }) => !topics).length;
  const message = `not known yet for ${unknown} of ${posts.length} posts`;
  return unknown ? [{ source: "topics", url: "", message, hint: "without --topic they are listed" }] : [];
}

/** Those saved only from a later day than asked for, or not read today. */
function findPartial(saved: Saved[], days: number): Reach[] {
  const [start, today] = [toDay(Date.now() - days * DAY), toDay(Date.now())];
  return saved
    .filter(({ source, since, until }) => !source.confirms && (since > start || until < today))
    .map(({ source, since, until }) => ({ source: source.name, since, until }));
}

/** The sources of the config that have every one of `tags`. */
function chooseSources(tags: string[]): Source[] {
  const { sources } = readConfig();
  const chosen = sources.filter((source) => tags.every((tag) => source.tags.includes(tag)));
  if (chosen.length) return chosen;
  const known = [...new Set(sources.flatMap((source) => source.tags))].join(", ");
  throw new Failure("usage", `no source has ${tags.join(" and ")}`, `the tags are: ${known || "none"}`);
}
