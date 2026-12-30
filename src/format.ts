/** The replies as text for a person. Only here is the reply shortened; the JSON has all of it. */

import type { ConfigReport } from "./commands/config.ts";
import type { Found, Topic as Measured } from "./commands/find.ts";
import type { Scanned } from "./commands/scan.ts";
import { toSource } from "./data/config.ts";
import type { Topic, TopicName } from "./data/topics.ts";
import { findProvider } from "./providers/index.ts";
import type { RankedPost, Ranking, RatedPost, Reach, Story } from "./ranking/rank.ts";
import type { Failed } from "./utils/failure.ts";

const TITLE = 60;
const SOURCE = 25;
const WIDTHS = [TITLE, 11, 13, SOURCE, 3]; // of the columns
const VERY_HOT = 0.02; // the share of its source that a very hot post is in; the first one always is
const HOT = 0.1;
const TOP = 5; // stories
const PER_TOPIC = 5;
const ROWS = 20; // of the only part, or of a topic that was asked for
const PER_SOURCE = 3; // of several sources, so that one loud source does not fill the table
const FEW = 5; // channels; with fewer, how a topic does cannot be told
const OTHER = "other"; // posts whose topic is not known
const compact = new Intl.NumberFormat("en", { notation: "compact" });

interface Row {
  title: string;
  heat: string;
  count: string;
  source: string;
  age: string;
  url: string;
  topics: Topic[];
}

export function formatFound(found: Found): string {
  const { topic, hot, unranked, failed } = found;
  const parts = [formatPart("HOT", shorten(hot).map(toRow)), formatPart("NEW", shorten(unranked).map(toRow))];
  return joinParts([
    formatTopic(topic),
    formatTable(parts) || "No video about it stands out. Try more --days.",
    failed.map(formatFailed).join("\n"),
  ]);
}

export function formatScan({ file, posts, failed }: Scanned): string {
  return joinParts([`${posts} posts in ${file}`, failed.map(formatFailed).join("\n")]);
}

/** The most widespread stories, then what is hot by topic. A post of a story is not told again. With `asked`, only those topics,
 *  and more of each. */
export function formatRanking({ stories, hot, thin, unranked, partial, failed }: Ranking, asked: TopicName[]): string {
  const told = new Set(stories.flatMap(({ posts }) => posts.map(({ url }) => url)));
  const rows = [...stories.slice(TOP), ...hot.filter(({ url }) => !told.has(url))].map(toRow);
  const table = formatTable([formatPart("TOP", stories.slice(0, TOP).map(toRow)), ...formatTopics(rows, asked)]);
  const uncounted = unranked.length ? `${unranked.length} new articles without counts: see --json` : "";
  return joinParts([
    table || formatTable([formatPart("NEW", shorten(unranked).map(toRow))]) || "Nothing stands out. Try more --days.",
    table && uncounted,
    thin.length ? `${thin.length} posts with many views and almost no reactions: see --json` : "",
    formatReach(partial),
    failed.map(formatFailed).join("\n"),
  ]);
}

/** A part for each topic, in the order of their first rows. */
function formatTopics(rows: Row[], asked: TopicName[]): string[] {
  const name = ({ topics }: Row) => topics.find((topic) => !asked.length || asked.includes(topic.name))?.name ?? OTHER;
  const byTopic = [...Map.groupBy(rows, name)].sort(([a], [b]) => Number(a === OTHER) - Number(b === OTHER));
  const most = asked.length || byTopic.length === 1 ? ROWS : PER_TOPIC;
  const heading = (topic: string) => (topic === OTHER && byTopic.length === 1 ? "hot" : topic);
  return byTopic.map(([topic, rows]) => formatPart(heading(topic), rows.slice(0, most), rows.length - most));
}

function joinParts(parts: string[]): string {
  return parts.filter(Boolean).join("\n\n");
}

export function formatConfig({ file, own, sources, tags }: ConfigReport): string {
  const name = Math.max(...sources.map((source) => source.name.length)) + 2;
  const tagged = Math.max(...sources.map((source) => source.tags.join(", ").length)) + 2;
  return [
    ...sources.map((source) => source.name.padEnd(name) + source.tags.join(", ").padEnd(tagged) + source.url),
    "",
    `tags  ${
      Object.entries(tags)
        .map(([tag, count]) => `${tag} ${count}`)
        .join(", ") || "none"
    }`,
    `file  ${file}`,
    ...(own ? [] : ["      this is the default; `trendbox config --init` gives you your own to edit"]),
  ].join("\n");
}

function formatTopic({ channels, hit, expected, pulls }: Measured): string {
  if (channels < FEW) return "TOPIC  too few channels covered it to tell how it does";
  const verdict = pulls ? "pulls viewers" : "no clear pull";
  const others = expected === null ? "" : `; with any other video, about ${Math.round(expected)} would`;
  return `TOPIC  ${verdict}: ${hit} of ${channels} channels reached twice their normal with it${others}`;
}

/** The parts under one line of headings; empty when all parts are. */
function formatTable(parts: string[]): string {
  const rows = joinParts(parts);
  const headings = ["TITLE", "HEAT", "COUNT", "SOURCE", "AGE"];
  return rows && `${joinCells(process.stdout.isTTY ? headings : [...headings, "LINK"])}\n\n${rows}`;
}

function formatPart(heading: string, rows: Row[], left = 0): string {
  if (!rows.length) return "";
  return [heading.toUpperCase(), ...rows.map(formatRow), ...(left > 0 ? [`and ${left} more`] : [])].join("\n");
}

/** The posts of one part that the table has room for. */
function shorten<T extends RatedPost>(posts: T[]): T[] {
  const bySource = Map.groupBy(posts, ({ source }) => source);
  const most = bySource.size > 1 ? PER_SOURCE : ROWS;
  return posts.filter((post) => bySource.get(post.source)!.indexOf(post) < most).slice(0, ROWS);
}

/** A story is told by its best post, and by how many sources carry it too. */
function toRow(one: Story | RankedPost | RatedPost): Row {
  const post = "posts" in one ? one.posts[0]! : one;
  const { count, unit, publishedAt, source, sourceUrl, url } = post;
  const { name } = findProvider(sourceUrl);
  const told = !name || source.includes(name) || source === toSource(sourceUrl).name; // a source without a name is called by its link
  const others = "posts" in one ? ` +${one.sources - 1}` : "";
  return {
    title: one.title,
    heat: tellHeat(post),
    count: count === null ? "?" : `${compact.format(count)} ${unit}`,
    source: cut(told ? source : `${name} ${source}`, SOURCE - others.length) + others,
    age: formatAge(publishedAt),
    url,
    topics: ("topics" in one && one.topics) || [],
  };
}

/** By the place in the own source. In a search the places are not known, only the times of what is usual. */
function tellHeat(post: RankedPost | RatedPost): string {
  if (!("of" in post)) return post.heat === null ? "?" : `${Math.round(post.heat)}x usual`;
  const { place, of } = post;
  if (!place) return "?";
  if (place === 1 || place <= of * VERY_HOT) return "very hot";
  return place <= of * HOT ? "hot" : "warm";
}

/** In a terminal the title is the link; a program gets the link at the end. */
function formatRow({ title, heat, count, source, age, url }: Row): string {
  const name = cut(cleanTitle(title), TITLE);
  const row = joinCells([name, heat, count, source, age]);
  return process.stdout.isTTY
    ? `\u001b]8;;${url}\u0007${name}\u001b]8;;\u0007${row.slice(name.length)}`
    : `${row}  ${url}`;
}

function joinCells(cells: string[]): string {
  return cells.map((cell, i) => cell.padEnd(WIDTHS[i] ?? 0)).join("  ");
}

/** Without emojis, which are wider than a letter, and without the hashtags at the end; as it is when nothing else is there. */
function cleanTitle(title: string): string {
  const letters = title.normalize().replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f/gu, "");
  return letters.replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u, "").trim() || title;
}

function cut(text: string, most: number): string {
  return text.length > most ? `${text.slice(0, most - 1)}…` : text;
}

function formatAge(date: Date | null): string {
  if (!date) return "?";
  const hours = Math.max(0, Math.round((Date.now() - +date) / 3600_000));
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatReach(partial: Reach[]): string {
  if (!partial.length) return "";
  const covered = partial.map(({ source, since, until }) => `${source} (${since} to ${until})`);
  return `Saved for only a part of these days: ${covered.join(", ")}`;
}

function formatFailed({ source, url, message, hint }: Failed): string {
  return `failed   ${source}  ${url}\n         ${message}${hint ? `; ${hint}` : ""}`;
}
