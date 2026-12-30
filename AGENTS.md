# trendbox: repository rules

Commands are in `README.md`. TypeScript, ESM, Node 24.15 or later, Linux and macOS. An import goes only down this list. `pnpm check`
fails on any circle, and when `providers/`, `data/` or `utils/` reaches further than it may.

| Path | Owns |
| --- | --- |
| `src/cli.ts`, `src/format.ts` | Arguments, exit codes, JSON; the text for people, the only place that shortens a reply |
| `src/commands/` | One file a command: `hot.ts`, `find.ts`, `scan.ts`, `config.ts` |
| `src/ranking/` | `heat.ts` how hot a post is, `story.ts` which posts are one story, `rank.ts` both put in order. It only calculates |
| `src/reading/` | `read.ts` many sources at once, `texts.ts` what is said in hot posts, `titles.ts` titles as written. Knows no site |
| `src/providers/` | One file a site. `provider.ts` is the interface, `index.ts` the list. A provider never imports another; what they share, as yt-dlp and feeds, is in `shared/` |
| `src/data/` | What trendbox knows and keeps: `config.ts` the sources, `topics.ts` the 17 topics, `post.ts` a post, `history.ts` the scan files, a file a day. `hot` answers from them alone. Only `history.ts` runs git, and it only pulls |
| `src/utils/` | Tools that know nothing of posts or trends: HTTP, programs, files, the hour's cache, text, time, failures |
| `scripts/label-topics.ts` | Writes the topics into a scan file, with a model that it fetches into `model/`. Run by GitHub after a scan, never by trendbox |
| `config.yaml`, `data/` | The sources, and a file for each day. [scan.yml](.github/workflows/scan.yml) alone writes `data/`: never edit a file there |
| `skills/trendbox/` | How an agent uses it |

A clone of this repository in `~/.config/trendbox` is used in place of this one, so that work on the code does not disturb it.

- **A site is a provider.** What is particular to one site is in its file and nowhere else.
- **A site that can be searched** gives `search`, and `find` uses it with no other change.
- **A count is a number or null**, never text and never a guess.
- **One signal, explained in a sentence.** No blended score: `hot` goes by place in the own source, `find` by times the normal,
  a story by the number of sources it did well in.
  Few reactions set a post apart; they never change its place. How a topic does is the same signal, counted over channels.
- **trendbox knows topics, not the model.** It reads the field `topics` of a scan file and works without it. The model, its names and its
  library stay in `scripts/label-topics.ts`. A post alone is often mistaken, so a story takes the mean of its posts.
- **A scan file has the start of a text only**, the 40 words that are used, for it is public and the text is not ours.
- **The 17 topics are a contract**: they are in every saved scan and never change their name or meaning.
- **Check at the edge, once.** `commander` checks arguments, `zod` the config and what a site answers.
- **The config grows by optional fields**, of a source or beside `sources`. A field that exists keeps its name and meaning, and
  so do those of the JSON. A key belongs in an environment variable, never in the config.
- **A failure is fixed at its cause.** Know what was refused and why before writing code for it; no layers that live with it. No
  way round a site's limit: wait, and ask again a few times at most.
- **A scan cannot be made again.** Nothing deletes a file of another day. A new field of a line is optional: old files lack it.
- **An error code is an action**: `usage`, `source`, `setup`, `bug`. Only `source` lets the other links go on.
- **A title is a stranger's text.** It is cleaned before it is printed.
- Replies and options are a contract: a change is told in the release.

Verify: `pnpm format && pnpm check`, then `pnpm build`, `trendbox config` and `trendbox hot`.

- After a change in how a scan is made: `export XDG_CONFIG_HOME=$(mktemp -d)`, a small `trendbox/config.yaml` in it, then
  `trendbox scan && trendbox hot`.
- After a change in a provider: `trendbox hot <link>` with a link of its site.
- After a change in `scripts/label-topics.ts`: run it on a copy of a scan file.
