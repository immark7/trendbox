/** One post, as every site, the scan files and the ranking know it. */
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
