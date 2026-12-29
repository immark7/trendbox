/** Where trendbox keeps things: the config in `~/.config/trendbox`, yt-dlp and the cache in the user's data folder. With
 *  `TRENDBOX_HOME`, everything is in that one folder. */

import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

/** The person's own config, which may not exist. */
export function ownConfigFile(): string {
  const custom = process.env.TRENDBOX_HOME;
  const folder = custom ? resolve(custom) : join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "trendbox");
  return join(folder, "config.yaml");
}

/** A folder in trendbox's data folder, made when it is missing. */
export function dataDir(...parts: string[]): string {
  const custom = process.env.TRENDBOX_HOME;
  const folder = join(custom ? resolve(custom) : join(userDataDir(), "trendbox"), ...parts);
  mkdirSync(folder, { recursive: true });
  return folder;
}

function userDataDir(): string {
  if (process.platform === "win32") return process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local");
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support");
  return process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
}

/** Writes `file` in one step, so that a run that is stopped leaves no half of it. */
export function writeWhole(file: string, bytes: Buffer, mode?: number): void {
  const own = `${file}.${process.pid}.new`; // another run can write the same file at the same time
  writeFileSync(own, bytes, { mode });
  renameSync(own, file);
}
