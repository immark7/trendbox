/** The only module that runs yt-dlp. */

import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Failure, RateLimit } from "./failure.ts";
import { run } from "./process.ts";
import { dataDir } from "./storage.ts";
import { ytDlpPath } from "./ytdlp-binary.ts";

const PATIENCE = 180_000; // milliseconds for one channel; 150 posts with pauses take 45 seconds

const Video = z.object({
  title: z.string().nullish(),
  description: z.string().nullish(),
  url: z.string(),
  /** Seconds since 1970. */
  timestamp: z.number().nullish(),
  view_count: z.number().nullish(),
  like_count: z.number().nullish(),
  comment_count: z.number().nullish(),
  repost_count: z.number().nullish(),
  save_count: z.number().nullish(),
  channel: z.string().nullish(),
  channel_url: z.string().nullish(),
});
const Channel = z.object({ entries: z.array(Video) });

export type Video = z.infer<typeof Video>;

/** The first `limit` videos that the page at `url` lists: a channel, or a search. `pause` is the seconds between two requests,
 *  for a site that refuses fast reading. */
export async function listVideos(url: string, limit: number, pause = 0): Promise<Video[]> {
  const program = await ytDlpPath();
  const folder = mkdtempSync(join(dataDir("bin"), ".run-")); // the binary unpacks itself here
  try {
    const env = { ...process.env, TMPDIR: folder, TEMP: folder, TMP: folder };
    // YouTube gives no date in a list, only "2 days ago", which this option turns into one
    const dates = ["--extractor-args", "youtubetab:approximate_date"];
    const list = ["--flat-playlist", "--playlist-end", `${limit}`, "--sleep-requests", `${pause}`, "-J"];
    // the person's own yt-dlp settings could change what is printed
    const { code, out, err } = await run(program, ["--ignore-config", ...dates, ...list, "--", url], env, PATIENCE);
    if (code === null) throw new Failure("source", "yt-dlp took over three minutes");
    if (/HTTP Error 429/.test(err)) throw new RateLimit();
    if (code) throw new Failure("source", explain(err));
    const channel = Channel.safeParse(JSON.parse(out));
    if (!channel.success) throw new Failure("source", "not a list of videos", "give the link of a channel");
    return channel.data.entries;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function explain(said: string): string {
  const lines = said.trim().split("\n");
  return (
    (lines.findLast((line) => line.startsWith("ERROR:")) ?? lines.at(-1) ?? "").replace(/^ERROR: /, "") ||
    "yt-dlp failed"
  );
}
