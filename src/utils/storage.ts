/** Where trendbox keeps things: the config in `~/.config/trendbox`, yt-dlp and the cache in the user's data folder. */

import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** The person's own config, which may not exist. */
export function ownConfigFile(): string {
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "trendbox", "config.yaml");
}

/** A folder in trendbox's data folder, made when it is missing. */
export function dataDir(name: string): string {
  const folder = join(userDataDir(), "trendbox", name);
  mkdirSync(folder, { recursive: true });
  return folder;
}

function userDataDir(): string {
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support");
  return process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
}

/** Writes `file` in one step, so that a run that is stopped leaves no half of it. */
export function writeWhole(file: string, bytes: Buffer, mode?: number): void {
  const own = `${file}.${process.pid}.new`; // another run can write the same file at the same time
  writeFileSync(own, bytes, { mode });
  renameSync(own, file);
}
