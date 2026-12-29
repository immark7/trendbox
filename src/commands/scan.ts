/** `scan`: reads every source of the config for other machines, which take the file it writes. */

import { readConfig } from "../core/config.ts";
import { takeScans, writeScan } from "../scans.ts";
import { scan } from "./hot.ts";
import type { Failed } from "./read.ts";

export interface Scanned {
  file: string;
  posts: number;
  failed: Failed[];
}

const DAYS = 7; // whose hot posts are asked what is said in them

export async function scanAll(): Promise<Scanned> {
  await takeScans(); // what is known already is not asked for again
  const failed = await scan(readConfig().sources, DAYS);
  return { ...writeScan(), failed };
}
