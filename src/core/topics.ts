/** The subjects a post can have: the 17 of IPTC, the standard of news agencies. They are in every saved scan, so none ever
 *  changes its name or meaning. */

import { z } from "zod";

export const TOPICS = [
  "arts",
  "conflict",
  "crime",
  "disaster",
  "economy",
  "education",
  "environment",
  "health",
  "human-interest",
  "labour",
  "lifestyle",
  "politics",
  "religion",
  "science",
  "society",
  "sport",
  "weather",
] as const;

const MOST = 2;
const SECOND = 0.2; // the share from which a second topic is more than a guess

export const TopicName = z.enum(TOPICS, { error: `not a topic; they are ${TOPICS.join(", ")}` });
export const Topic = z.object({
  name: TopicName,
  /** How sure it is, from 0 to 1. */
  share: z.number(),
});
export type TopicName = z.infer<typeof TopicName>;
export type Topic = z.infer<typeof Topic>;

/** The first of `all` and, when it has a fair share, the second. */
export function chooseTopics(all: Topic[]): Topic[] {
  return all
    .toSorted((a, b) => b.share - a.share)
    .slice(0, MOST)
    .filter(({ share }, at) => at === 0 || share >= SECOND)
    .map(({ name, share }) => ({ name, share: Math.round(share * 100) / 100 }));
}
