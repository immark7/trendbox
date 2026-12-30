# trendbox

Find out **which topics pull viewers**, and which posts did best **for their own channel, forum or feed**. For you and
your agent. No account, no API key.

![trendbox find: home gym pulls viewers, sourdough does not](assets/demo.svg)

A million views is an ordinary day for one channel and a small miracle for another. trendbox compares each post with what
its own source usually gets, so a forum thread, a TikTok and a Hacker News story can stand in one ranking.

```text
$ trendbox hot https://www.tiktok.com/@beatvn_official https://news.ycombinator.com

HOT, the best tenth of each source

 1 of 30      1.3K points   18h  Pulling up the ladder, locking down the future
               normal 333        …
7 of 150       1.3M views    4d  …
              normal 105K        …
```

## Use

```bash
trendbox find home coffee     # does this topic pull viewers, and which videos did best?
trendbox hot                  # every source of your config
trendbox hot --tag vn,news    # only the sources that have both tags
trendbox hot --topic health   # only what is about health, from any source
trendbox hot --saved          # everything from the scans before, at once and without reading a source
trendbox hot --new            # only what it has not shown you yet, for a daily look
trendbox hot <link>           # any link, in no config
trendbox config               # your sources, their tags, and the file they are in
```

| Option | Meaning | Default |
| --- | --- | --- |
| `--tag <tags>` | `hot` only: sources that have all these tags | every source |
| `--topic <topics>` | `hot` only: stories and posts about one of these [topics](#topics-what-it-is-about) | every topic |
| `--days <n>` | Only posts of the last n days | 7 for `hot`, 30 for `find` |
| `--new` | `hot` only: posts that no earlier run with `--new` gave. What the table had no room for comes next time | |
| `--saved` | `hot` only: answer from the scans before and read no source | |
| `--json` | One JSON object, not shortened, for programs and agents | |

The table leaves posts out to stay short: at most 3 a source and 20 a part. The JSON has all of them.

## Stories: what is widespread

When you follow several sources of one country, `hot` first shows the events that many of them tell of:

```text
STORIES, by how many of the sources that carry them they did well in

   4 of 5  best 3 of 127          12 năm nuôi em, ngày em thành thủ khoa…
                                  hosomat91  https://…  and 4 more
```

- A story is there when at least 3 sources carry it and a post about it is in the best third of at least 2. First comes the one
  that **did well in the most sources**, then the one with the best place. Views are never added up: a large account would win
  each time, and a view is not a reply.
- Posts belong together when they share rare words and are at most 3 days apart. It is counting, with no AI, so it costs nothing and
  gives the same answer each time. In a test week about 7 of 10 were cleanly one story: **read the titles** before you use one.
- A caption often does not say what a post is about, so the words spoken in each hot TikTok post are read too, once, where TikTok has
  written them down. That takes about 3 seconds a post: minutes on the first scan, little on a daily one. With fewer than 3 sources
  it is left out.
- Sources with the same `name` count as one, so give a paper's account and its feeds one name.
- `confirms: true` on a source means that its posts only add to stories, and are not shown alone. It suits the feeds of newspapers,
  which say what is told and not what is watched.
- Widespread now does not mean that a new post about it will do well.

## Topics: what it is about

A tag tells what a source is, but one news channel has every subject. So the scan on GitHub, described below, also gives each post
one or two of the 17 topics that news agencies use:

`arts`, `conflict`, `crime`, `disaster`, `economy`, `education`, `environment`, `health`, `human-interest`, `labour`, `lifestyle`,
`politics`, `religion`, `science`, `society`, `sport`, `weather`

- A free [model](https://huggingface.co/classla/multilingual-IPTC-news-topic-classifier) for many languages tells them, on GitHub's
  machine: no account, no tokens, nothing to install on yours. `topic-labeler/` holds all of it.
- **It is often right, not always.** On one day's news, 80% of 99 Vietnamese articles and 65% of 69 English ones had the topic of
  their newspaper section. Short titles about technology do worst. A story has the mean of its posts, which is surer than one post.
- `share` in the JSON tells how sure it is, from 0 to 1.
- Posts read only on your machine have no topic yet; `hot --topic` says how many it could not judge.
- For a source on one subject, write `topic: science` in your config, and its posts all have that one.

## Its memory

A busy account lists only its last few days, and its counts say nothing of yesterday. So every `hot` saves what it reads, one
reading a day of each post, in `history.db` in the user's data folder. A scan every morning makes `--days 30` answer
over all of those days, and lets several programs ask with `--saved` for one scan:

```text
30 6 * * *  trendbox hot > /dev/null
```

Or let GitHub scan, and no machine of yours has to be on. [scan.yml](.github/workflows/scan.yml) runs `trendbox scan` twice a day
in a copy of this repository and saves a file a day in its branch `data`. That branch holds your `config.yaml`, with
the line `scans: scans` to name the folder of these files, and a `.gitignore` for `history.db`, `cache/` and `bin/`. Clone it as your
config folder:

```bash
git clone -b data <your repository> ~/.config/trendbox
```

`hot` then takes in new files by itself, with or without `--saved`. A change to your sources counts for the scan once it is pushed.
In a public copy, everybody can read that branch.

## The scans, open to use

The scans of this repository are in its branch [`data`](https://github.com/immark7/trendbox/tree/data), mostly Vietnamese news and
TikTok, twice a day. You can use them without trendbox. A file is a day, and a line is a post, with its topics:

```bash
curl -s https://raw.githubusercontent.com/immark7/trendbox/data/scans/2026-12-30.jsonl |
  jq -c 'select(any(.topics[]?; .name == "health")) | {title, count, url}'
```

These are the plain counts. What did well for its own source, and which posts are one story, is what `trendbox hot` adds.
The fields are described [there](https://github.com/immark7/trendbox/blob/data/README.md).

- **gained** in the JSON is how much a post's count grew since the last earlier day it was read; null on its first day, and for a
  post that its source lists no more.
- **partial** names the sources whose saved posts do not cover all the days you ask for, with the first and last day that they do.
  Days without a scan in between are not told.
- Nothing is ever deleted from it: 19 busy accounts take about 100 MB a year. It cannot be made again, so back it up by copying
  the file.

## Is a topic worth making?

One hot video may be luck. `find` asks whether a topic lifts **most** channels that cover it, and compares that with their other
videos of the same days:

```text
$ trendbox find gửi tiết kiệm lãi suất        # savings rates
TOPIC  pulls viewers: 8 of 9 channels reached twice their normal with it; with any other video, about 2 would

$ trendbox find nhà ở xã hội                  # social housing
TOPIC  no clear pull: 1 of 14 channels reached twice their normal with it; with any other video, about 4 would
```

The first topic pulls viewers now; the second is in the news every day and pulls none. Try several topics and compare. You need
to know no channel, and one worth following goes into your config.

- It searches YouTube, 30 videos a search, without Shorts, and takes 10 to 20 seconds.
- **pulls viewers** needs at least 3 channels more than expected; one or two more can be chance. A channel counts once, by its
  middle video about the topic, and only when its normal is 100 or more.
- It is a sample, and YouTube puts what is watched first. Try two or three wordings: a real pull shows in most of them.
- YouTube is not TikTok. What pulls on one may not on the other.
- With few matches YouTube fills the search with popular videos about anything. Only titles with **more than half of the words**
  you typed count, with or without accents. So type 2 to 4 plain words: a whole question finds nothing.
- `topic.videos` in the JSON has every video that counted, so that you can see whether they are about the topic.
- Search in the language of the viewers.
- A video under 1,000 views is not listed, but it counts for the topic.

## Your own sources

It works at once with [the default sources](config.default.yaml). `trendbox config --init` copies them to a file of your own,
`~/.config/trendbox/config.yaml`; from then on only that file is read. To add a source, add an entry:

```yaml
sources:
  - url: https://www.youtube.com/@some-cook
    name: Some Cook          # optional
    tags: [en, food]         # optional, any words
    topic: lifestyle         # optional, see "Topics"
    confirms: true           # optional, see "Stories"
```

Tags describe the source, not each post: a news channel also posts about money, which `--topic economy` finds. Three questions
make good ones: which country or language, which topics, and what kind of source (`press`, `forum`, `creator`).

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

- **place** (`3 of 140`): the post's place by count among the recent posts of its own source: the last 150 of a TikTok account,
  30 of a YouTube channel, all that a feed lists, and with them the saved ones of the days you ask for. **Hot** is the best
  tenth, when it also has at least twice the source's normal. Times the normal alone does not compare: one
  news account reaches 5x with every tenth post, another 99x.
- **thin**: posts with views for the best tenth, but under 5 likes, comments and shares together per 1,000 views. Most are
  advertisements; bought views would look the same, and now and then a real post does. They are listed apart, in the JSON, and
  do not count for places. Only where the site gives likes, which is TikTok.
- **heat** (`12.4x`): the post's count over the source's normal. The normal is the median count of the *older half* of its
  recent posts, for a post of an hour ago has not gathered its views yet. `find` shows a video as hot from 2x.
- **normal** is that number. Read both: 280x of a normal of 200 is still a small video.
- **text** in the JSON is the start of what a post says beside its title: a feed's summary, or the words spoken.
- **topics** is what it is about, at most two, the surest first.
- **likes, comments, shares, saves** are in the JSON where the site lists them: all four for TikTok, comments for Hacker News.
- Posts of a source with fewer than 10 counts have no place and no heat. They are listed apart, newest first.
- A forum's feed often dates a thread by its last reply. Where trendbox knows that, the age is `?`, and `--days` cannot
  leave the thread out: a chat thread of many years may then rank high. News boards rank better than chat boards.
- YouTube gives only "2 days ago", so its dates are approximate.

## Install

Needs Node 24.15 or later. Until the first release, from a copy of this repository:

```bash
git clone https://github.com/immark7/trendbox && cd trendbox
pnpm install && pnpm build && npm install -g .
```

TikTok and YouTube are read by [yt-dlp](https://github.com/yt-dlp/yt-dlp). trendbox fetches its official binary on first use
and looks for a newer one once a day. What was read is kept for an hour, so that asking again does not ask the sites again.

**TikTok takes about 20 seconds an account.** Its gateway refuses a request now and then (429) and answers again within seconds, so
trendbox waits 10 seconds and reads that account again, 5 times at most.

All of this is in the user's data folder.
`TRENDBOX_HOME` puts everything, the config too, in one folder of your choice.

## Replies

With `--json`: `{"ok": true, "data": …}`, or `{"ok": false, "error": {"code", "message", "hint"}}`. A source that fails is
named in `failed` and does not stop the others. Exit code 0, 2 for a wrong command, 1 for anything else.

Agents: [`skills/trendbox/SKILL.md`](skills/trendbox/SKILL.md) says how to look for a topic with it.

## Adding a site

Try its feed first: that needs no code. Otherwise write one file in `src/providers/` and name it in
`src/providers/index.ts`; `hackernews.ts` is a short one to copy. Then `pnpm try <name>` reads its example for real.

MIT
