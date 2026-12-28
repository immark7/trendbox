# trendbox: repository rules

Commands are in `README.md`. TypeScript, ESM, Node 24 or later. An import goes only down this list; `pnpm check` fails on
most that go up, and on any circle.

| Path | Owns |
| --- | --- |
| `src/cli.ts`, `src/format.ts` | Arguments, exit codes, JSON; the text for people |
| `src/commands/` | `hot.ts`, the scan, and `read.ts`, which reads many links at once. Knows no site |
| `src/heat.ts` | The formula. No network, no files |
| `src/providers/` | One file a site. `provider.ts` is the interface, `index.ts` the list. A provider never imports another; what they share is in `utils/` |
| `src/core/` | HTTP, yt-dlp, the lists, failures |
| `lists/` | The ready lists. Every link in them must read |

- **A site is a provider.** What is particular to one site is in its file and nowhere else.
- **A count is a number or null**, never text and never a guess.
- **One signal, explained in a sentence.** No blended score.
- **Check at the edge, once.** `commander` checks arguments, `zod` what a site answers.
- **An error code is an action**: `usage`, `source`, `setup`, `bug`. Only `source` lets the other links go on.
- **A title is a stranger's text.** It is cleaned before it is printed.
- Replies and options are a contract: a change is told in the release.

Verify: `pnpm format && pnpm check && pnpm try`, then `trendbox hot --list tech` and `trendbox lists`.
