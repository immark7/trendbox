/** `hot`: the best posts of each source, by its own measure, among those just read and those saved before. */

import { readConfig, type Source, toSource } from "../core/config.ts";
import { Failure } from "../core/failure.ts";
import { dropSeen } from "../core/seen.ts";
import type { Topic, TopicName } from "../core/topics.ts";
import { recallPosts, type Saved, savePosts, toDay } from "../history/history.ts";
import { takeScans } from "../history/scan-files.ts";
import {
  byAge,
  CARRY,
  chooseRecent,
  isAbout,
  type RankedPost,
  type Ranking,
  type Reach,
  rankSource,
  rankStories,
} from "../ranking/rank.ts";
import { findStories } from "../ranking/story.ts";
import { type Failed, readSources } from "../reading/read.ts";
import { readTexts } from "../reading/texts.ts";
import { restoreTitles } from "../reading/titles.ts";

export interface HotOptions {
  tag: string[];
  /** Only what is about one of these. */
  topic: TopicName[];
  days: number;
  /** Only posts that no earlier run with it gave. */
  new?: boolean;
  /** Answer from the scans before, and read no source. */
  saved?: boolean;
}

const DAY = 24 * 3600_000;

/** Reads `links`, or the sources of the config when there are none. */
export async function findHot(
  links: string[],
  { tag: tags, topic: topics, days, new: onlyNew, saved: onlySaved }: HotOptions,
): Promise<Ranking> {
  if (links.length && (tags.length || topics.length))
    throw new Failure("usage", "a link has no tags or topics", "give links, or these for the sources of the config");
  const sources = links.length ? [...new Set(links)].map(toSource) : chooseSources(tags);
  const missed = links.length ? undefined : await takeScans();
  const failed = onlySaved ? [] : await scan(sources, days);
  if (missed) failed.push({ source: "scans of another machine", url: "", message: missed, hint: "see the git folder" });
  const saved = recallPosts(sources, days);
  if (onlySaved) failed.push(...findUnsaved(sources, saved));
  const ranked = rankSaved(saved, days);
  const choose = <T extends { topics?: Topic[] }>(all: T[]) =>
    topics.length ? all.filter((one) => isAbout(one, topics)) : all;
  const give = (posts: RankedPost[]) => restoreTitles(choose(onlyNew ? dropSeen(posts) : posts));
  const stories = choose(rankStories(findStories(ranked.posts))); // chosen last, so a story has the same posts for any topic
  if (topics.length) failed.push(...findUnknown([...ranked.hot, ...ranked.unranked]));
  return {
    // one that goes on is given again as long as it has a new post
    stories: onlyNew ? stories.filter(({ posts }) => dropSeen(posts).length) : stories,
    hot: await give(ranked.hot),
    thin: await give(ranked.thin),
    unranked: await give(ranked.unranked),
    partial: findPartial(saved, days),
    failed,
  };
}

/** Reads the sources and saves what they list, and what is said in their hot posts. */
export async function scan(sources: Source[], days: number): Promise<Failed[]> {
  const { read, failed } = await readSources(sources);
  savePosts(read);
  if (sources.length < CARRY) return failed; // the text is for stories, and these can have none
  const { hot } = rankSaved(recallPosts(sources, days), days);
  return [...failed, ...(await readTexts(hot))];
}

/** The posts of the last `days` in the parts of the reply, each in its order. */
function rankSaved(saved: Saved[], days: number) {
  const ranked = saved.map(({ source, posts }) => rankSource(source, posts));
  const gather = (part: "hot" | "thin" | "unranked" | "posts") =>
    chooseRecent(
      ranked.flatMap((source) => source[part]),
      days,
    );
  return {
    hot: gather("hot").sort((a, b) => a.place! / a.of - b.place! / b.of || b.heat! - a.heat!),
    thin: gather("thin").sort((a, b) => b.count! - a.count!),
    unranked: gather("unranked").sort(byAge),
    posts: gather("posts"),
  };
}

function findUnsaved(sources: Source[], saved: Saved[]): Failed[] {
  const message = "nothing is saved from these days";
  const hint = "run it without --saved";
  if (!saved.length) throw new Failure("source", message, hint);
  const known = new Set(saved.map(({ source }) => source));
  return sources.filter((source) => !known.has(source)).map(({ name, url }) => ({ source: name, url, message, hint }));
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
