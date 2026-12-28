/** A TikTok account. */

import { isOn, type Provider } from "./provider.ts";
import { listChannelPosts } from "./utils/video-channel.ts";

export const tiktok: Provider = {
  name: "tiktok",
  example: "https://www.tiktok.com/@tiktok",
  owns: (url) => isOn(url, "tiktok.com"),
  listPosts: (url) => listChannelPosts(url.href),
};
