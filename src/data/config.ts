/** The sources trendbox reads. They are in one YAML file: the person's own, or else the one that comes with trendbox. The two
 *  are never mixed, so one file always tells everything that is read. */

import { constants, copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LineCounter, parseDocument } from "yaml";
import { z } from "zod";
import { Failure } from "../utils/failure.ts";
import { ownConfigFile } from "../utils/storage.ts";
import { TopicName } from "./topics.ts";

const DEFAULT = fileURLToPath(new URL("../../config.default.yaml", import.meta.url));

const Url = z.url({ protocol: /^https?$/, error: "not a link; one starts with https://" });
const Tag = z.string().regex(/^[\p{L}\p{N}_-]+$/u, "a tag is one word: letters, digits, '_' and '-'");
const Source = z
  .strictObject({
    url: Url,
    name: z.string().min(1).optional(),
    tags: z.array(Tag).default([]),
    /** The one subject of all its posts; without it, each post has its own. */
    topic: TopicName.optional(),
    /** Its posts only add to the stories of others; alone they are not shown. */
    confirms: z.boolean().optional(),
  })
  .transform(({ name, ...source }) => ({ name: name ?? shorten(source.url), ...source }));
const Sources = z.array(Source).min(1, "there are no sources").superRefine(refuseRepeats);
const Config = z.strictObject({
  /** The folder of the scans, one in git, from the folder of this file; without it they stay on this machine. */
  scans: z.string().min(1).optional(),
  sources: Sources,
});

export type Source = z.infer<typeof Source>;

export interface Config {
  file: string;
  /** Whether `file` is the person's own. */
  own: boolean;
  /** The git folder with the scans, which other machines share. */
  scans?: string;
  sources: Source[];
}

export function readConfig(): Config {
  const own = existsSync(ownConfigFile());
  const file = own ? ownConfigFile() : DEFAULT;
  const { scans, sources } = parse(readFileSync(file, "utf8"), file);
  return { file, own, scans: scans && resolve(dirname(file), scans), sources };
}

/** Gives the person a file of their own: a copy of the default, to edit. */
export function createConfig(): void {
  const file = ownConfigFile();
  mkdirSync(dirname(file), { recursive: true });
  try {
    copyFileSync(DEFAULT, file, constants.COPYFILE_EXCL);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    throw new Failure("usage", `you have a config already: ${file}`, "edit that file");
  }
}

/** A source for a link that is in no config. */
export function toSource(link: string): Source {
  const source = Source.safeParse({ url: link });
  if (source.success) return source.data;
  throw new Failure("usage", `not a link: ${link}`, "a link starts with https://");
}

function parse(text: string, file: string): z.infer<typeof Config> {
  const lines = new LineCounter();
  const document = parseDocument(text, { lineCounter: lines });
  const broken = document.errors[0];
  if (broken) throw new Failure("usage", `${file}: ${broken.message.trim()}`, "correct the file");
  const config = Config.safeParse(document.toJS());
  if (config.success) return config.data;

  const wrong = config.error.issues.map(({ path, message }) => {
    // what is missing has no line, so then it is the line of what it is missing from
    const places = path.map((_, i) => document.getIn(path.slice(0, path.length - i), true));
    const place = places.find((node) => node !== undefined) as { range?: [number, number, number] } | undefined;
    const field = typeof path.at(-1) === "string" ? `${String(path.at(-1))}: ` : "";
    return `line ${lines.linePos(place?.range?.[0] ?? 0).line}: ${field}${message}`;
  });
  throw new Failure("usage", `${file}\n${wrong.join("\n")}`, "correct the file");
}

function refuseRepeats(sources: { url: string }[], context: z.RefinementCtx): void {
  const seen = new Set<string>();
  sources.forEach(({ url }, i) => {
    if (seen.has(url)) context.addIssue({ code: "custom", path: [i, "url"], message: `${url} is there twice` });
    seen.add(url);
  });
}

/** `https://www.tiktok.com/@someone/` → `tiktok.com/@someone` */
function shorten(url: string): string {
  const { hostname, pathname } = new URL(url);
  return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}`;
}
