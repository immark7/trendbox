/** What a site can do for trendbox. How it does it is in its own file, and nowhere else. */
export interface Provider {
  name: string;
  /** A link that works, for `pnpm try` and for the reader. */
  example: string;
  /** Whether `url` is this provider's. The first one that says so gets it. */
  owns(url: URL): boolean;
  /** The recent posts at `url`, in the site's own order. */
  listPosts(url: URL): Promise<Post[]>;
}

export interface Post {
  title: string;
  url: string;
  /** Null when the site does not say. */
  publishedAt: Date | null;
  /** How many `unit`; null when the site does not say. */
  count: number | null;
  unit: "views" | "replies" | "points" | "searches";
}

/** Whether `url` is on `domain` or a part of it. */
export function isOn(url: URL, domain: string): boolean {
  return url.hostname === domain || url.hostname.endsWith(`.${domain}`);
}
