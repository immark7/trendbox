/** A TikTok account. */

import { setTimeout } from "node:timers/promises";
import { RateLimit } from "../utils/failure.ts";
import { isOn, type Provider } from "./provider.ts";
import { toPost } from "./shared/video-post.ts";
import { listVideos, readSpeech, type Video } from "./shared/ytdlp.ts";

const NEWEST = 150; // a busy account posts 25 a day, and 30 posts would be one day of it
const PAUSE = 1; // seconds; the site gives 15 posts a request
const WAIT = 10_000; // milliseconds; its gateway refuses a request now and then, and answers again within this
const TRIES = 5;

export const tiktok: Provider = {
  name: "tiktok",
  site: "TikTok",
  example: "https://www.tiktok.com/@tiktok",
  owns: (url) => isOn(url, "tiktok.com"),
  async listPosts({ href }) {
    // a post there has a caption and no title: yt-dlp gives its first words as the title, and all of it as the description
    return (await readAccount(href)).map((video) => ({
      ...toPost(video),
      title: video.description || video.title || "",
    }));
  },
  readText: readSpeech,
};

/** One refused request makes yt-dlp give up the account, so the account is read again after a wait. */
async function readAccount(url: string): Promise<Video[]> {
  for (let tries = 1; ; tries++) {
    try {
      return await listVideos(url, NEWEST, PAUSE);
    } catch (error) {
      if (!(error instanceof RateLimit) || tries === TRIES) throw error;
      await setTimeout(WAIT);
    }
  }
}
