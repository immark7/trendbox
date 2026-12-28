/** Shared by the video sites that yt-dlp reads. */

import { listVideos, type Video } from "../../core/ytdlp.ts";
import type { Post } from "../provider.ts";

const NEWEST = 30; // enough for a normal, and one page of the site

export async function listChannelPosts(url: string): Promise<Post[]> {
  const videos = await listVideos(url, NEWEST);
  return videos.map(toPost);
}

export function toPost(video: Video): Post {
  return {
    title: video.title ?? "",
    url: video.url,
    publishedAt: video.timestamp ? new Date(video.timestamp * 1000) : null,
    count: video.view_count ?? null,
    unit: "views",
    likes: video.like_count ?? undefined,
    comments: video.comment_count ?? undefined,
    shares: video.repost_count ?? undefined,
    saves: video.save_count ?? undefined,
  };
}
