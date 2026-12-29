/** A TikTok account. */

import { readKept, recall } from "../core/kept.ts";
import { listVideos, type Video } from "../core/ytdlp.ts";
import { isOn, type Post, type Provider } from "./provider.ts";
import { toPost } from "./utils/video-post.ts";

const DEPTH = {
  whole: 150, // a busy account posts 25 a day, and 30 posts would be one day of it
  newest: 45, // three pages of the site
};
const PAUSE = 3; // seconds; the site gives 15 posts a request, and refuses when they follow at once

export const tiktok: Provider = {
  name: "tiktok",
  example: "https://www.tiktok.com/@tiktok",
  owns: (url) => isOn(url, "tiktok.com"),
  listPosts: async ({ href }) =>
    (await readKept(href, DEPTH, (limit) => listVideos(href, limit, PAUSE))).map(toCaptioned),
  recallPosts: ({ href }) => recall(href).map(toCaptioned),
};

/** A post there has a caption and no title: yt-dlp gives its first words as the title, and all of it as the description. */
function toCaptioned(video: Video): Post {
  return { ...toPost(video), title: video.description || video.title || "" };
}
