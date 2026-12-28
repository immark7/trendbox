/** Lists of links, one a line; a line that starts with `#` is a remark. The person writes their own in the data folder;
 *  the ready ones come with trendbox. */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Failure } from "./failure.ts";
import { dataDir } from "./storage.ts";

const READY = fileURLToPath(new URL("../../lists/", import.meta.url));

export interface List {
  name: string;
  file: string;
  links: string[];
}

/** Every list by its name. The person's own replaces a ready one of the same name. */
export function findLists(): List[] {
  const lists = [READY, dataDir("lists")].flatMap(readFolder);
  return [...new Map(lists.map((list) => [list.name, list])).values()];
}

/** The links of the list `name`. */
export function readList(name: string): string[] {
  const lists = findLists();
  const links = lists.find((list) => list.name === name)?.links ?? [];
  if (links.length) return links;
  const file = join(dataDir("lists"), `${name}.txt`);
  const others = lists.filter((list) => list.links.length).map((list) => list.name);
  throw new Failure(
    "usage",
    `no links in the list '${name}'`,
    `write them in ${file}, one a line, or use --list ${others.join(" | ")}`,
  );
}

function readFolder(folder: string): List[] {
  return readdirSync(folder)
    .filter((entry) => entry.endsWith(".txt"))
    .map((entry) => {
      const file = join(folder, entry);
      return { name: entry.slice(0, -".txt".length), file, links: parse(readFileSync(file, "utf8")) };
    });
}

function parse(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}
