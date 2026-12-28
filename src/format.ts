/** The replies as text for a person. Only here is the reply shortened; the JSON has all of it. */

import type { ConfigReport } from "./commands/config.ts";
import type { Found, Topic } from "./commands/find.ts";
import type { RankedPost, Ranking } from "./commands/rank.ts";
import type { Failed } from "./commands/read.ts";

const TITLE = 70;
const ROWS = 20;
const PER_SOURCE = 3; // of several sources, so that one loud source does not fill the table
const compact = new Intl.NumberFormat("en", { notation: "compact" });

const FEW = 5; // channels; with fewer, how a topic does cannot be told

export function formatFound(found: Found): string {
  return `${formatTopic(found.topic)}\n\n${formatRanking(found)}`;
}

/** With `onlyNew`, what there is no room for comes next time. */
export function formatRanking({ hot, unranked, failed }: Ranking, onlyNew = false): string {
  const rest = onlyNew ? "more next time, or now with --json" : "more with --json";
  const parts = [
    formatPart("HOT, by times the normal of its own source", hot, rest),
    formatPart("NEW, from sources with too few counts to rank", unranked, rest),
    failed.map(formatFailed).join("\n"),
  ];
  return parts.filter(Boolean).join("\n\n") || `Nothing ${onlyNew ? "new " : ""}stands out right now. Try more --days.`;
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

function formatPart(heading: string, posts: RankedPost[], rest: string): string {
  if (!posts.length) return "";
  const shown = shorten(posts);
  const left = posts.length - shown.length;
  const more = left ? `\n\n${" ".repeat(32)}${left} ${rest}` : "";
  return `${heading}\n\n${shown.map(formatPost).join("\n")}${more}`;
}

/** The posts of one part that the table has room for. */
export function shorten(posts: RankedPost[]): RankedPost[] {
  const bySource = Map.groupBy(posts, ({ source }) => source);
  const most = bySource.size > 1 ? PER_SOURCE : ROWS;
  return posts.filter((post) => bySource.get(post.source)!.indexOf(post) < most).slice(0, ROWS);
}

function formatPost({ heat, normal, count, unit, publishedAt, title, source, url }: RankedPost): string {
  const times = heat === null ? "" : `${heat}x`;
  const counted = count === null ? "" : `${compact.format(count)} ${unit}`;
  const short = title.length > TITLE ? `${title.slice(0, TITLE - 1)}…` : title;
  const usual = normal === null ? "" : `normal ${compact.format(normal)}`;
  return [
    `${times.padStart(7)}  ${counted.padStart(15)}  ${formatAge(publishedAt).padStart(4)}  ${short}`,
    `${usual.padStart(24)}        ${source}  ${url}`,
  ].join("\n");
}

function formatAge(date: Date | null): string {
  if (!date) return "?";
  const hours = Math.max(0, Math.round((Date.now() - +date) / 3600_000));
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatFailed({ source, url, message, hint }: Failed): string {
  return `failed   ${source}  ${url}\n         ${message}${hint ? `; ${hint}` : ""}`;
}
