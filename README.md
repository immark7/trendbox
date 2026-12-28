# trendbox

Find the posts that are unusually hot **for their own channel, forum or feed**. No account, no API key.

A million views is an ordinary day for one channel and a small miracle for another. trendbox compares each post with what
its own source usually gets, so a forum thread, a TikTok and a Hacker News story can stand in one ranking.

```text
$ trendbox hot https://www.tiktok.com/@beatvn_official https://news.ycombinator.com

HOT, by times the normal of its own source

  12.4x       1.3M views    4d  …
   3.9x     1.3K points    18h  Pulling up the ladder, locking down the future
```

## Use

```bash
trendbox hot --list tech      # a ready list: tech, vietnam
trendbox hot <link>           # any link, with no list
trendbox lists                # your lists, and where their files are
```

To follow your own sources, write their links in a text file, one a line. `trendbox lists` shows the folder:

```text
# ~/.local/share/trendbox/lists/cooking.txt on Linux
https://www.youtube.com/@some-cook
https://a-food-forum.example/index.rss
```

Then `trendbox hot --list cooking`. A file named `default.txt` is read when no list is named, and one with the name of a ready
list replaces it. A line that cannot be read is named after the table; the others still show.

| Option of `hot` | Meaning | Default |
| --- | --- | --- |
| `--list <name>` | The list to scan | `default` |
| `--days <n>` | Only posts of the last n days | 7 |
| `--limit <n>` | Most posts shown | 20 |
| `--json` | One JSON object, for programs and agents | |

## Links it reads

| Link | Counts |
| --- | --- |
| A TikTok account | views |
| A YouTube channel; add `/shorts` for its Shorts | views |
| `https://news.ycombinator.com` | points |
| `https://trends.google.com/trending?geo=US`, any country | searches |
| Any RSS, Atom or JSON feed, or a page that names its feed | replies, when the feed has them (many forums do) |

For a site with no feed, [RSSHub](https://github.com/DIYgod/RSSHub) can often make one: run it yourself and give trendbox its
link.

## What the numbers mean

- **heat** (`12.4x`): the post's count over the source's normal. The normal is the median count of the *older half* of its
  recent posts, for a post of an hour ago has not gathered its views yet. A post is shown as hot from 2x.
- **perHour**, in the JSON: the count over the hours since it was posted. A young post with a high one is rising.
- Posts of a source with fewer than 10 counts have no heat. They are listed apart, newest first.
- Of several sources, each shows at most 3 posts in each part, so that a loud one does not fill the table.
- A forum's feed often dates a thread by its last reply. Where trendbox knows that, the age is `?`, and `--days` cannot
  leave the thread out: a chat thread of many years may then rank high. News boards rank better than chat boards.
- YouTube gives only "2 days ago", so its dates are approximate.

## Install

Needs Node 24 or later. Until the first release, from a copy of this repository:

```bash
pnpm install && pnpm build && npm install -g .
```

TikTok and YouTube are read by [yt-dlp](https://github.com/yt-dlp/yt-dlp). Without one on the PATH, trendbox fetches it on
first use. Lists and yt-dlp are kept in the user's data folder, or in `TRENDBOX_HOME`.

## Replies

With `--json`: `{"ok": true, "data": …}`, or `{"ok": false, "error": {"code", "message", "hint"}}`. A source that fails is
named in `failed` and does not stop the others. Exit code 0, 2 for a wrong command, 1 for anything else.

## Adding a site

Try its feed first: that needs no code. Otherwise write one file in `src/providers/` and name it in
`src/providers/index.ts`; `hackernews.ts` is a short one to copy. Then `pnpm try <name>` reads its example for real.

MIT
