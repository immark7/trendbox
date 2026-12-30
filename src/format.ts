/** The replies as text for a person. Only here is the reply shortened; the JSON has all of it. */

import type { ConfigReport } from "./commands/config.ts";
import type { Found, Topic } from "./commands/find.ts";
import type { Scanned } from "./commands/scan.ts";
import type { Failed } from "./core/failure.ts";
import type { RankedPost, Ranking, RatedPost, Reach, Story } from "./ranking/rank.ts";

const TITLE = 70;
const ROWS = 20;
const PER_SOURCE = 3; // of several sources, so that one loud source does not fill the table
const compact = new Intl.NumberFormat("en", { notation: "compact" });

const FEW = 5; // channels; with fewer, how a topic does cannot be told

export function formatFound(found: Found): string {
  const { topic, hot, unranked, failed } = found;
  return joinParts([
    formatTopic(topic),
    formatPart("HOT, by times the normal of its own channel", hot) || "No video about it stands out. Try more --days.",
    formatPart("NEW, from channels with too few counts to rank", unranked),
    failed.map(formatFailed).join("\n"),
  ]);
}

export function formatScan({ file, posts, failed }: Scanned): string {
  return joinParts([`${posts} posts in ${file}`, failed.map(formatFailed).join("\n")]);
}

/** A post in one of the stories shown is not also in `hot`. */
export function formatRanking({ stories, hot, thin, unranked, partial, failed }: Ranking): string {
  const shown = stories.slice(0, ROWS);
  const told = new Set(shown.flatMap(({ posts }) => posts.map(({ url }) => url)));
  const alone = hot.filter(({ url }) => !told.has(url));
  const posts = [
    formatStories(shown, stories.length - shown.length),
    formatPart("HOT, the best tenth of each source", alone),
    thin.length ? `Left out: ${thin.length} with many views and almost no reactions; --json has them` : "",
    formatPart("NEW, from sources with too few counts to rank", unranked),
  ];
  const nothing = "Nothing stands out right now. Try more --days.";
  return joinParts([joinParts(posts) || nothing, formatReach(partial), failed.map(formatFailed).join("\n")]);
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

function formatTopic({ channels, hit, expected, pulls }: Topic): string {
  if (channels < FEW) return "TOPIC  too few channels covered it to tell how it does";
  const verdict = pulls ? "pulls viewers" : "no clear pull";
  const others = expected === null ? "" : `; with any other video, about ${Math.round(expected)} would`;
  return `TOPIC  ${verdict}: ${hit} of ${channels} channels reached twice their normal with it${others}`;
}

function formatPart(heading: string, posts: (RatedPost | RankedPost)[]): string {
  if (!posts.length) return "";
  const shown = shorten(posts);
  return `${heading}\n\n${shown.map(formatPost).join("\n")}${formatLeft(posts.length - shown.length)}`;
}

function formatLeft(left: number): string {
  return left ? `\n\n${" ".repeat(34)}${left} more with --json` : "";
}

/** The posts of one part that the table has room for. */
function shorten<T extends RatedPost>(posts: T[]): T[] {
  const bySource = Map.groupBy(posts, ({ source }) => source);
  const most = bySource.size > 1 ? PER_SOURCE : ROWS;
  return posts.filter((post) => bySource.get(post.source)!.indexOf(post) < most).slice(0, ROWS);
}

function formatPost(post: RatedPost | RankedPost): string {
  const { heat, normal, count, unit, publishedAt, title, source, url } = post;
  const times = heat === null ? "" : `${heat}x`;
  const rank = "of" in post ? (post.place ? `${post.place} of ${post.of}` : "") : times;
  const counted = count === null ? "" : `${compact.format(count)} ${unit}`;
  const usual = normal === null ? "" : `normal ${compact.format(normal)}`;
  return [
    `${rank.padStart(9)}  ${counted.padStart(15)}  ${formatAge(publishedAt).padStart(4)}  ${cut(title)}`,
    `${usual.padStart(26)}        ${source}  ${url}`,
  ].join("\n");
}

function cut(title: string): string {
  return title.length > TITLE ? `${title.slice(0, TITLE - 1)}…` : title;
}

function formatAge(date: Date | null): string {
  if (!date) return "?";
  const hours = Math.max(0, Math.round((Date.now() - +date) / 3600_000));
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatStories(stories: Story[], left: number): string {
  if (!stories.length) return "";
  const rows = stories.map(({ title, sources, wellIn, topics, posts: [best, ...others] }) =>
    [
      `${`${wellIn} of ${sources}`.padStart(9)}  best ${best!.place} of ${best!.of}`.padEnd(34) + cut(title),
      `${`  ${topics.map(({ name }) => name).join(", ")}`.padEnd(34)}${best!.source}  ${best!.url}  and ${others.length} more`,
    ].join("\n"),
  );
  const heading = "STORIES, by how many of the sources that carry them they did well in";
  return `${heading}\n\n${rows.join("\n")}${formatLeft(left)}`;
}

function formatReach(partial: Reach[]): string {
  if (!partial.length) return "";
  const covered = partial.map(({ source, since, until }) => `${source} (${since} to ${until})`);
  return `Saved for only a part of these days: ${covered.join(", ")}`;
}

function formatFailed({ source, url, message, hint }: Failed): string {
  return `failed   ${source}  ${url}\n         ${message}${hint ? `; ${hint}` : ""}`;
}
