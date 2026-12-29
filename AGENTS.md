# trendbox: repository rules

Commands are in `README.md`. TypeScript, ESM, Node 24.15 or later. An import goes only down this list; `pnpm check` fails on
most that go up, and on any circle.

| Path | Owns |
| --- | --- |
| `src/cli.ts`, `src/format.ts` | Arguments, exit codes, JSON; the text for people, the only place that shortens a reply |
| `src/commands/` | One file a command: `hot.ts`, `find.ts`, `config.ts`; `read.ts` reads many sources at once, `rank.ts` puts posts in order. Knows no site |
| `src/heat.ts` | The formula. No network, no files |
| `src/history.ts` | What every scan has read, in SQLite. `hot` answers from it alone; a scan only adds to it |
| `src/providers/` | One file a site. `provider.ts` is the interface, `index.ts` the list. A provider never imports another; what they share is in `utils/` |
| `src/core/` | The config, the hour's cache, what `--new` has given, HTTP, yt-dlp, failures |
| `config.default.yaml` | The default sources. Every link in it must read |
| `skills/trendbox/` | How an agent uses it |

- **A site is a provider.** What is particular to one site is in its file and nowhere else.
- **A site that can be searched** gives `search`, and `find` uses it with no other change.
- **A count is a number or null**, never text and never a guess.
- **One signal, explained in a sentence.** No blended score: `hot` goes by place in the own source, `find` by times the normal.
  Few reactions set a post apart; they never change its place. How a topic does is the same signal, counted over channels.
- **Check at the edge, once.** `commander` checks arguments, `zod` the config and what a site answers.
- **The config grows by optional fields**, of a source or beside `sources`. A field that exists keeps its name and meaning, and
  so do those of the JSON. A key belongs in an environment variable, never in the config.
- **A failure is fixed at its cause.** Know what was refused and why before writing code for it; no layers that live with it. No
  way round a site's limit: wait, and ask again a few times at most.
- **The history cannot be made again.** Nothing deletes from it. A new schema raises `VERSION` and changes the old file in place.
- **An error code is an action**: `usage`, `source`, `setup`, `bug`. Only `source` lets the other links go on.
- **A title is a stranger's text.** It is cleaned before it is printed.
- Replies and options are a contract: a change is told in the release.

Verify: `pnpm format && pnpm check && pnpm try`, then `pnpm build`, `trendbox config` and
`TRENDBOX_HOME=$(mktemp -d) trendbox hot`, which reads the default sources.
