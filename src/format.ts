/** The replies as text for a person. */

import type { Added } from "./commands/add.ts";
import type { Hot, RankedPost } from "./commands/hot.ts";
import type { Failed } from "./commands/read.ts";

const TITLE = 70;
const compact = new Intl.NumberFormat("en", { notation: "compact" });

export function formatHot({ hot, unranked, failed }: Hot): string {
  const parts = [
    hot.length ? `HOT, by times the normal of its own source\n\n${hot.map(formatPost).join("\n")}` : "",
    unranked.length ? `NEW, from sources with too few counts to rank\n\n${unranked.map(formatPost).join("\n")}` : "",
    formatFailed(failed),
  ];
  return parts.filter(Boolean).join("\n\n") || "Nothing stands out right now. Try more --days.";
}

export function formatAdded({ list, file, added, known, failed }: Added): string {
  const parts = [
    ...added.map((link) => `added    ${link}`),
    ...known.map((link) => `known    ${link}`),
    formatFailed(failed),
    `List '${list}': ${file}`,
  ];
  return parts.filter(Boolean).join("\n");
}

function formatPost({ heat, count, unit, publishedAt, title, source, url }: RankedPost): string {
  const times = heat === null ? "" : `${heat}x`;
  const counted = count === null ? "" : `${compact.format(count)} ${unit}`;
  const short = title.length > TITLE ? `${title.slice(0, TITLE - 1)}…` : title;
  const { hostname, pathname } = new URL(source);
  const place = `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}`;
  return `${times.padStart(7)}  ${counted.padStart(15)}  ${formatAge(publishedAt).padStart(4)}  ${short}\n${" ".repeat(32)}${place}  ${url}`;
}

function formatAge(date: Date | null): string {
  if (!date) return "?";
  const hours = Math.max(0, Math.round((Date.now() - +date) / 3600_000));
  return hours < 48 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatFailed(failed: Failed[]): string {
  return failed
    .map(({ source, message, hint }) => `failed   ${source}\n         ${message}${hint ? `; ${hint}` : ""}`)
    .join("\n");
}
