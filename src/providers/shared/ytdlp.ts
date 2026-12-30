/** The only module that runs yt-dlp. */

import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Failure, RateLimit } from "../../utils/failure.ts";
import { run } from "../../utils/process.ts";
import { dataDir } from "../../utils/storage.ts";
import { ytDlpPath } from "./ytdlp-binary.ts";

const PATIENCE = 60_000; // milliseconds for one channel or video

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

/** The first `limit` videos that the page at `url` lists: a channel, or a search. `pause` is the seconds between two requests. */
export async function listVideos(url: string, limit: number, pause = 0): Promise<Video[]> {
  // YouTube gives no date in a list, only "2 days ago", which this option turns into one
  const dates = ["--extractor-args", "youtubetab:approximate_date"];
  const list = ["--flat-playlist", "--playlist-end", `${limit}`, "--sleep-requests", `${pause}`, "-J"];
  return runYtDlp([...dates, ...list, "--", url], (out) => {
    const channel = Channel.safeParse(JSON.parse(out));
    if (!channel.success) throw new Failure("source", "not a list of videos", "give the link of a channel");
    return channel.data.entries;
  });
}

/** The words spoken in the video at `url`, as the site wrote them down; empty when it did not. */
export async function readSpeech(url: string): Promise<string> {
  const subtitles = [
    "--skip-download",
    "--write-subs",
    "--write-auto-subs",
    "--sub-langs",
    "all",
    "--sub-format",
    "vtt",
  ];
  return runYtDlp([...subtitles, "--output", "video", "--", url], (_, folder) => {
    const file = readdirSync(folder).find((name) => name.endsWith(".vtt"));
    return file ? parseSubtitles(readFileSync(join(folder, file), "utf8")) : "";
  });
}

/** Runs yt-dlp in a folder of its own, and gives what `read` takes from its output or from that folder. */
async function runYtDlp<T>(args: string[], read: (out: string, folder: string) => T): Promise<T> {
  const program = await ytDlpPath();
  const folder = mkdtempSync(join(dataDir("bin"), ".run-")); // the binary unpacks itself here
  try {
    const env = { ...process.env, TMPDIR: folder, TEMP: folder, TMP: folder };
    // the person's own yt-dlp settings could change what is printed
    const always = ["--ignore-config", "--paths", folder];
    const { code, out, err } = await run(program, [...always, ...args], env, PATIENCE);
    if (code === null) throw new Failure("source", "yt-dlp took over a minute");
    if (/HTTP Error 429/.test(err)) throw new RateLimit();
    if (code) throw new Failure("source", explain(err));
    return read(out, folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The lines of a WebVTT file, without its times. */
function parseSubtitles(file: string): string {
  const [, ...cues] = file.replaceAll("\r", "").split(/\n{2,}/);
  return cues
    .flatMap((cue) => cue.split("-->")[1]?.split("\n").slice(1) ?? [])
    .join(" ")
    .trim();
}

function explain(said: string): string {
  const lines = said.trim().split("\n");
  return (
    (lines.findLast((line) => line.startsWith("ERROR:")) ?? lines.at(-1) ?? "").replace(/^ERROR: /, "") ||
    "yt-dlp failed"
  );
}
