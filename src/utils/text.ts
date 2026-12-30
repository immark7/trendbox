/** What strangers wrote, made safe and short. */

import { stripVTControlCharacters } from "node:util";

const WORDS = 40; // of the text; the rest rarely says more of what it is about

/** One plain line: a title is a stranger's text, and must not steer the terminal. */
export function cleanLine(text: string): string {
  return stripVTControlCharacters(text)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim();
}

/** The start of what a post says, all that is ever used of it. */
export function cutText(text: string): string {
  return cleanLine(text).split(" ", WORDS).join(" ");
}
