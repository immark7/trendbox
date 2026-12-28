/** A TikTok account. */

import { isOn, type Provider } from "./provider.ts";
import { listChannelPosts } from "./utils/video-channel.ts";

export const tiktok: Provider = {
  name: "tiktok",
  example: "https://www.tiktok.com/@tiktok",
  owns: (url) => isOn(url, "tiktok.com"),
  // a post there has a caption and no title: yt-dlp gives its first words as the title, and all of it as the description
  listPosts: (url) => listChannelPosts(url.href, ({ title, description }) => description || title),
};
