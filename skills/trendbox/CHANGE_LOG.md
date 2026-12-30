# Change Log

History of this skill, newest first. `SKILL.md` describes only the current behavior.

Last reviewed: 2026-12-30

## v2.1.2 — 2026-12-30
- Changed: a git clone as the config's folder, not `scans`, tells that GitHub scans. Removed: `own` and `config --init`, because
  the CLI no longer has them.

## v2.1.1 — 2026-12-30
- Changed: SOURCE names TikTok or YouTube before the source, as the table now does.
- Removed: text said twice, on `place`, `partial`, `gained` and when not to scan. Each stands once; no rule is gone.

## v2.1.0 — 2026-12-30
- Changed: skim the new short table of `trendbox hot` first, and take the JSON only for the candidates, because the table of 3 days
  is about 7 KB and the JSON 115 KB. Removed: the `jq` lines that only listed titles.

## v2.0.0 — 2026-12-30
- Removed: `--saved` and `--new`, because the CLI no longer has them: `hot` without links always answers from the saved scans.
- Added: when to run `trendbox scan` and when not to, what `hot <link>` leaves out, and that a source without a scan is in `failed`.
- Changed: the scan on GitHub runs twice a day, and few posts are without `topics`.

## v1.4.0 — 2026-12-30
- Added: how to choose with `hot --topic`, how to read `topics` and `share`, and `topic` on a source, because posts and stories
  now carry the subject they are about.

## v1.3.0 — 2026-12-30
- Added: a config with `scans` gets the morning scan of another machine by itself through `--saved`, and a new source must be
  committed and pushed, because the daily scan can now run on GitHub.

## v1.2.0 — 2026-12-30
- Added: how to read `stories` and `text`, because `hot` now groups the posts about one event. Removed: the advice to look for
  such groups by hand.

## v1.1.0 — 2026-12-30
- Added: when to use `hot --saved`, and how to read `gained` and `partial`, because `hot` now saves what every scan reads.
