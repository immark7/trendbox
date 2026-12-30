/** The yt-dlp program: the official binary, kept at its latest release, for an old one stops reading a site that has changed. */

import { createHash } from "node:crypto";
import { readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { Failure } from "../../utils/failure.ts";
import { fetchBytes } from "../../utils/http.ts";
import { dataDir, writeWhole } from "../../utils/storage.ts";

const RELEASE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/";
const FRESH = 24 * 3600 * 1000; // milliseconds until it is asked again whether there is a newer release

const ASSETS: Record<string, string> = {
  "linux x64": "yt-dlp_linux",
  "linux arm64": "yt-dlp_linux_aarch64",
  "darwin x64": "yt-dlp_macos",
  "darwin arm64": "yt-dlp_macos",
};

let ready: Promise<string> | undefined;

export function ytDlpPath(): Promise<string> {
  ready ??= findProgram();
  return ready;
}

async function findProgram(): Promise<string> {
  const asset = ASSETS[`${process.platform} ${process.arch}`];
  if (asset) return keepLatest(asset);
  throw new Failure("setup", `no yt-dlp for ${process.platform} ${process.arch}`, "use Linux or macOS");
}

async function keepLatest(asset: string): Promise<string> {
  const file = join(dataDir("bin"), "yt-dlp");
  const checkedAt = statSync(file, { throwIfNoEntry: false })?.mtimeMs;
  if (checkedAt && Date.now() - checkedAt < FRESH) return file;
  try {
    const sums = (await fetchBytes(`${RELEASE}SHA2-256SUMS`, "yt-dlp's checksum")).toString("utf8").split("\n");
    const isLatest = (bytes: Buffer) => sums.includes(`${createHash("sha256").update(bytes).digest("hex")}  ${asset}`);
    if (checkedAt && isLatest(readFileSync(file))) {
      utimesSync(file, new Date(), new Date());
      return file;
    }
    console.error("fetching yt-dlp (about 40 MB)");
    const bytes = await fetchBytes(RELEASE + asset, "yt-dlp");
    if (!isLatest(bytes)) throw new Failure("setup", "yt-dlp arrived with a wrong checksum", "check the network");
    writeWhole(file, bytes, 0o755);
  } catch (error) {
    if (!checkedAt) throw error;
    console.error(`keeping the old yt-dlp: ${(error as Error).message}`);
  }
  return file;
}
