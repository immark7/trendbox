/** A YouTube channel. Its videos and its Shorts are two links, for their views do not compare. */

import { z } from "zod";
import { fetchJson } from "../utils/http.ts";
import { type Found, isOn, type Provider } from "./provider.ts";
import { toPost } from "./shared/video-post.ts";
import { listVideos } from "./shared/ytdlp.ts";

const CHANNEL = /^\/(@[^/]+|(channel|c|user)\/[^/]+)\/?$/; // the channel's own page, which has no videos of itself

const NEWEST = 30; // videos of a channel; enough for a normal, and one page of the site
const FOUND = 30; // videos of a search; each new channel among them is read too
const PERIODS = [
  [1, 2],
  [7, 3],
  [31, 4],
  [Number.POSITIVE_INFINITY, 5], // a year, the longest there is
] as const; // days, and YouTube's number for "uploaded within"

const Embed = z.object({ title: z.string() });

export const youtube: Provider = {
  name: "youtube",
  site: "YouTube",
  example: "https://www.youtube.com/@mkbhd",
  // a channel's feed is a feed
  owns: (url) => isOn(url, "youtube.com") && !url.pathname.startsWith("/feeds/"),
  async listPosts(url) {
    const list = CHANNEL.test(url.pathname) ? `${url.origin}${url.pathname.replace(/\/$/, "")}/videos` : url.href;
    return (await listVideos(list, NEWEST)).map(toPost);
  },
  atOnce: 4,
  readTitle,
  search,
};

/** A list has titles in the language it was asked in, when the author gave a translation; this answer never does. */
async function readTitle(url: string): Promise<string> {
  const query = new URLSearchParams({ format: "json", url });
  const { title } = await fetchJson(`https://www.youtube.com/oembed?${query}`, Embed);
  return title;
}

async function search(topic: string, days: number): Promise<Found[]> {
  const [, period] = PERIODS.find(([most]) => days <= most)!;
  const filter = Buffer.from([0x12, 4, 8, period, 0x10, 1]).toString("base64"); // no Shorts, uploaded within `period`
  const query = new URLSearchParams({ search_query: topic, sp: filter });
  const videos = await listVideos(`https://www.youtube.com/results?${query}`, FOUND);
  return videos.flatMap((video) => {
    if (!video.channel_url) return [];
    const channel = { name: video.channel ?? video.channel_url, url: `${video.channel_url}/videos` };
    return { post: toPost(video), channel };
  });
}
