/** Every provider. To add a site, write its file beside this one and name it in the list below. */

import { feed } from "./feed.ts";
import { googletrends } from "./googletrends.ts";
import { hackernews } from "./hackernews.ts";
import type { Found, Provider } from "./provider.ts";
import { tiktok } from "./tiktok.ts";
import { youtube } from "./youtube.ts";

export const providers: Provider[] = [tiktok, youtube, hackernews, googletrends, feed]; // `feed` owns every link, so it is last

/** The provider that owns `url`. */
export function findProvider(url: string): Provider {
  return providers.find((provider) => provider.owns(new URL(url)))!;
}

/** Posts about `topic`, from every site that can be searched. */
export async function searchPosts(topic: string, days: number): Promise<Found[]> {
  return (await Promise.all(providers.map((provider) => provider.search?.(topic, days) ?? []))).flat();
}
