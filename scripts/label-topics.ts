/** Adds topics to the posts of a scan that have none yet: `node scripts/label-topics.ts <file>`. The model runs on this machine and is
 *  fetched once. trendbox itself knows only the field, so another model changes nothing but this file. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { env, pipeline, type TextClassificationOutput } from "@huggingface/transformers";
import { chooseTopics, type Topic, type TopicName } from "../src/data/topics.ts";
import { writeWhole } from "../src/utils/storage.ts";
import { cutText } from "../src/utils/text.ts";

const MODEL = "onnx-community/multilingual-IPTC-news-topic-classifier-ONNX";
const REVISION = "3caaf3f1122ed863bd599878c73ab9e08b144a90";
const TIME = 10 * 60_000; // milliseconds; the next scan goes on with what is left

/** What the model calls them, when that is not our name. */
const NAMES: Record<string, TopicName> = {
  "arts, culture, entertainment and media": "arts",
  "conflict, war and peace": "conflict",
  "crime, law and justice": "crime",
  "disaster, accident and emergency incident": "disaster",
  "economy, business and finance": "economy",
  "human interest": "human-interest",
  "lifestyle and leisure": "lifestyle",
  "science and technology": "science",
};

interface Line {
  title: string;
  text?: string;
  publishedAt: string | null;
  topics?: Topic[];
}

const file = process.argv[2];
if (!file) throw new Error("name the file of a scan");
env.cacheDir = join(import.meta.dirname, "../model");
const classify = await pipeline("text-classification", MODEL, { revision: REVISION, dtype: "int8" });

const lines = readFileSync(file, "utf8")
  .trimEnd()
  .split("\n")
  .map((line) => JSON.parse(line) as Line);
const waiting = lines
  .filter(({ topics }) => !topics)
  .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
const start = Date.now();
let done = 0;
for (const line of waiting) {
  if (Date.now() - start > TIME) break;
  const labels = (await classify(`${line.title}. ${cutText(line.text ?? "")}`, {
    top_k: 2,
  })) as TextClassificationOutput;
  line.topics = chooseTopics(
    labels.map(({ label, score }) => ({ name: NAMES[label] ?? (label as TopicName), share: score })),
  );
  done++;
}
writeWhole(file, Buffer.from(`${lines.map((line) => JSON.stringify(line)).join("\n")}\n`));
console.log(`${done} of ${waiting.length} posts in ${Math.round((Date.now() - start) / 1000)} s`);
