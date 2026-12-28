/** Shared by the video sites that yt-dlp reads. */

import { listVideos, type Video } from "../../core/ytdlp.ts";
import type { Post } from "../provider.ts";

const NEWEST = 30; // enough for a normal, and one page of the site

/** The newest videos at `url`; `titleOf` says where a site keeps the title, when that is not the usual place. */
export async function listChannelPosts(url: string, titleOf = ({ title }: Video) => title): Promise<Post[]> {
  const videos = await listVideos(url, NEWEST);
  return videos.map((video) => ({ ...toPost(video), title: titleOf(video) ?? "" }));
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
