/** The replies as text for a person. Only here is the reply shortened; the JSON has all of it. */

import type { ConfigReport } from "./commands/config.ts";
import type { Found, Topic } from "./commands/find.ts";
import type { RankedPost, Ranking, RatedPost, Reach } from "./commands/rank.ts";
import type { Failed } from "./commands/read.ts";

const TITLE = 70;
const ROWS = 20;
const PER_SOURCE = 3; // of several sources, so that one loud source does not fill the table
const compact = new Intl.NumberFormat("en", { notation: "compact" });

const FEW = 5; // channels; with fewer, how a topic does cannot be told

export function formatFound(found: Found): string {
  const { topic, hot, unranked, failed } = found;
  const rest = "more with --json";
  return joinParts([
    formatTopic(topic),
    formatPart("HOT, by times the normal of its own channel", hot, rest) ||
      "No video about it stands out. Try more --days.",
    formatPart("NEW, from channels with too few counts to rank", unranked, rest),
    failed.map(formatFailed).join("\n"),
  ]);
}

/** With `onlyNew`, what there is no room for comes next time. */
export function formatRanking({ hot, thin, unranked, partial, failed }: Ranking, onlyNew = false): string {
  const rest = onlyNew ? "more next time, or now with --json" : "more with --json";
  const posts = [
    formatPart("HOT, the best tenth of each source", hot, rest),
    thin.length ? `Left out: ${thin.length} with many views and almost no reactions; --json has them` : "",
    formatPart("NEW, from sources with too few counts to rank", unranked, rest),
  ];
  const nothing = `Nothing ${onlyNew ? "new " : ""}stands out right now. Try more --days.`;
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

function formatPart(heading: string, posts: (RatedPost | RankedPost)[], rest: string): string {
  if (!posts.length) return "";
  const shown = shorten(posts);
  const left = posts.length - shown.length;
  const more = left ? `\n\n${" ".repeat(34)}${left} ${rest}` : "";
  return `${heading}\n\n${shown.map(formatPost).join("\n")}${more}`;
}

/** The posts of one part that the table has room for. */
export function shorten<T extends RatedPost>(posts: T[]): T[] {
  const bySource = Map.groupBy(posts, ({ source }) => source);
  const most = bySource.size > 1 ? PER_SOURCE : ROWS;
  return posts.filter((post) => bySource.get(post.source)!.indexOf(post) < most).slice(0, ROWS);
}

function formatPost(post: RatedPost | RankedPost): string {
  const { heat, normal, count, unit, publishedAt, title, source, url } = post;
  const times = heat === null ? "" : `${heat}x`;
  const rank = "of" in post ? (post.place ? `${post.place} of ${post.of}` : "") : times;
  const counted = count === null ? "" : `${compact.format(count)} ${unit}`;
  const short = title.length > TITLE ? `${title.slice(0, TITLE - 1)}…` : title;
  const usual = normal === null ? "" : `normal ${compact.format(normal)}`;
  return [
    `${rank.padStart(9)}  ${counted.padStart(15)}  ${formatAge(publishedAt).padStart(4)}  ${short}`,
    `${usual.padStart(26)}        ${source}  ${url}`,
  ].join("\n");
}

function formatAge(date: Date | null): string {
  if (!date) return "?";
  const hours = Math.max(0, Math.round((Date.now() - +date) / 3600_000));
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatReach(partial: Reach[]): string {
  if (!partial.length) return "";
  const covered = partial.map(({ source, since, until }) => `${source} (${since} to ${until})`);
  return `Saved for only a part of these days: ${covered.join(", ")}`;
}

function formatFailed({ source, url, message, hint }: Failed): string {
  return `failed   ${source}  ${url}\n         ${message}${hint ? `; ${hint}` : ""}`;
}
