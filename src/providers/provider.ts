/** What a site can do for trendbox. How it does it is in its own file, and nowhere else. */
export interface Provider {
  name: string;
  /** A link that works, for `pnpm try` and for the reader. */
  example: string;
  /** Whether `url` is this provider's. The first one that says so gets it. */
  owns(url: URL): boolean;
  /** The recent posts at `url`, in the site's own order. */
  listPosts(url: URL): Promise<Post[]>;
  /** How many links the site bears at the same time; 1 when not said. */
  atOnce?: number;
  /** The title of the post at `url` as its author wrote it; only where the site lists titles translated. */
  readTitle?(url: string): Promise<string>;
  /** What is said in the post at `url`, empty when nothing is; only where it can be read apart from the list. */
  readText?(url: string): Promise<string>;
  /** Posts about `topic` of the last `days` or a little longer, from anyone; only where a site can be searched. */
  search?(topic: string, days: number): Promise<Found[]>;
}

/** A post that was searched for, with the link that lists the like of it from the same channel. */
export interface Found {
  post: Post;
  channel: { name: string; url: string };
}

export interface Post {
  title: string;
  url: string;
  /** What it says beside its title: a summary, or the words spoken. Left out while that is not known. */
  text?: string;
  /** Null when the site does not say. */
  publishedAt: Date | null;
  /** How many `unit`; null when the site does not say. */
  count: number | null;
  unit: "views" | "replies" | "points" | "searches";
  /** What else the site counts; left out when it does not say. */
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
}

/** Whether `url` is on `domain` or a part of it. */
export function isOn(url: URL, domain: string): boolean {
  return url.hostname === domain || url.hostname.endsWith(`.${domain}`);
}
