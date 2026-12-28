/** A YouTube channel. Its videos and its Shorts are two links, for their views do not compare. */

import { isOn, type Provider } from "./provider.ts";
import { listChannelPosts } from "./utils/video-channel.ts";

const CHANNEL = /^\/(@[^/]+|(channel|c|user)\/[^/]+)\/?$/; // the channel's own page, which has no videos of itself

export const youtube: Provider = {
  name: "youtube",
  example: "https://www.youtube.com/@mkbhd",
  // a channel's feed is a feed
  owns: (url) => isOn(url, "youtube.com") && !url.pathname.startsWith("/feeds/"),
  listPosts: (url) =>
    listChannelPosts(CHANNEL.test(url.pathname) ? `${url.origin}${url.pathname.replace(/\/$/, "")}/videos` : url.href),
};
