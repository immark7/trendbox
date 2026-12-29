/** Shared by the video sites that yt-dlp reads: a video as a post. */

import type { Video } from "../../core/ytdlp.ts";
import type { Post } from "../provider.ts";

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
