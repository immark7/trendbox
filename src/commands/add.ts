/** `add`: remembers links in a list, after reading each once. */

import { Failure } from "../core/failure.ts";
import { listFile, readList, readReadyList, saveLink } from "../core/lists.ts";
import { type Failed, readSources } from "./read.ts";

export interface Added {
  list: string;
  file: string;
  added: string[];
  /** In the list already. */
  known: string[];
  /** Could not be read, so not saved. */
  failed: Failed[];
}

/** `targets` are links, or names of the lists that come with trendbox. */
export async function addLinks(targets: string[], list: string): Promise<Added> {
  const links = new Set(targets.flatMap((target) => (target.includes("://") ? [target] : readReadyList(target))));
  const saved = readList(list);
  const known = [...links].filter((link) => saved.includes(link));
  const { read, failed } = await readSources([...links].filter((link) => !saved.includes(link)));
  if (failed.length && !read.length && !known.length)
    throw new Failure("source", `nothing was added: ${failed[0]!.message}`, failed[0]!.hint);
  const added = read.map(({ source }) => source);
  for (const link of added) saveLink(list, link);
  return { list, file: listFile(list), added, known, failed };
}
