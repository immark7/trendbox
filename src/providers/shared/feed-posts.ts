/** Shared by the providers that read a feed: RSS, Atom, RDF or JSON Feed. */

import { decodeHTML } from "entities";
import { parseFeed } from "feedsmith";
import type { Post } from "../../data/post.ts";
import { Failure } from "../../utils/failure.ts";

/** The posts of the feed `text`. A forum's feed also says how many replies each has. */
export function parsePosts(text: string): Post[] {
  try {
    return readFeed(text);
  } catch {
    throw new Failure("source", "no feed in the answer", "give the link of an RSS or Atom feed");
  }
}

function readFeed(text: string): Post[] {
  const { format, feed } = parseFeed(text);
  switch (format) {
    case "atom":
      return (feed.entries ?? []).map((entry) => {
        const link = entry.links?.find(({ rel }) => !rel || rel === "alternate") ?? entry.links?.[0];
        return toPost(
          entry.title?.value,
          entry.summary?.value,
          link?.href,
          entry.published ?? entry.updated,
          entry.slash?.comments,
        );
      });
    case "json":
      return (feed.items ?? []).map((item) => toPost(item.title, item.summary, item.url, item.date_published));
    case "rdf":
      return (feed.items ?? []).map((item) =>
        toPost(item.title, item.description, item.link, item.dc?.dates?.[0], item.slash?.comments),
      );
    case "rss":
      return (feed.items ?? []).map((item) =>
        // a XenForo forum dates a thread by its last reply, which says nothing of its age
        toPost(
          item.title,
          item.description,
          item.link,
          item.guid?.value?.startsWith("urn:xenforo:") ? undefined : (item.pubDate ?? item.dc?.dates?.[0]),
          item.slash?.comments,
        ),
      );
  }
}

function toPost(title = "", summary = "", url = "", date?: string, replies?: number): Post {
  const time = Date.parse(date ?? "");
  // some sites encode their titles twice, and the parser undoes it once
  return {
    title: decodeHTML(title),
    text: decodeHTML(summary.replace(/<[^>]*>/g, " ")).trim(),
    url,
    publishedAt: time ? new Date(time) : null,
    count: replies ?? null,
    unit: "replies",
  };
}
