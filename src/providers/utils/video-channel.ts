/** Shared by the video sites that yt-dlp reads. */

import { listVideos } from "../../core/ytdlp.ts";
import type { Post } from "../provider.ts";

const NEWEST = 30; // enough for a normal, and one page of the site

export async function listChannelPosts(url: string): Promise<Post[]> {
  const videos = await listVideos(url, NEWEST);
  return videos.map((video) => ({
    title: video.title ?? "",
    url: video.url,
    publishedAt: video.timestamp ? new Date(video.timestamp * 1000) : null,
    count: video.view_count ?? null,
    unit: "views",
  }));
}
