/** Lists of links, one a line, `#` starts a remark. The person's own are in the data folder and may be edited by hand;
 *  the ready ones come with trendbox. */

import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Failure } from "./failure.ts";
import { dataDir } from "./storage.ts";

const READY = fileURLToPath(new URL("../../lists/", import.meta.url));

export function listFile(name: string): string {
  return join(dataDir("lists"), `${name}.txt`);
}

/** The links of the person's list `name`; none when it does not exist yet. */
export function readList(name: string): string[] {
  const file = listFile(name);
  return existsSync(file) ? parse(readFileSync(file, "utf8")) : [];
}

export function saveLink(name: string, url: string): void {
  const file = listFile(name);
  // a file edited by hand may not end with a new line
  const gap = existsSync(file) && !/(^|\n)$/.test(readFileSync(file, "utf8")) ? "\n" : "";
  appendFileSync(file, `${gap}${url}\n`);
}

/** The links of the list `name` that comes with trendbox. */
export function readReadyList(name: string): string[] {
  const names = readdirSync(READY).map((file) => file.replace(/\.txt$/, ""));
  if (!names.includes(name))
    throw new Failure("usage", `'${name}' is neither a link nor a ready list`, `ready lists: ${names.join(", ")}`);
  return parse(readFileSync(join(READY, `${name}.txt`), "utf8"));
}

function parse(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}
