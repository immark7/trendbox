/** Every provider. To add a site, write its file beside this one and name it in the list below. */

import { feed } from "./feed.ts";
import { googletrends } from "./googletrends.ts";
import { hackernews } from "./hackernews.ts";
import type { Post, Provider } from "./provider.ts";
import { tiktok } from "./tiktok.ts";
import { youtube } from "./youtube.ts";

export const providers: Provider[] = [tiktok, youtube, hackernews, googletrends, feed]; // `feed` owns every link, so it is last

/** The recent posts at `url`, from the provider that owns it. */
export function listPosts(url: URL): Promise<Post[]> {
  return providers.find((provider) => provider.owns(url))!.listPosts(url);
}
