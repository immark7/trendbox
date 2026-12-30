# trendbox

See **what is hot right now**, by topic, from TikTok, YouTube, forums and news. For you and your agent. No account, no API key.

![The table of trendbox hot: the top stories, then hot posts by topic](assets/demo.svg)

A million views is an ordinary day for one channel and a miracle for another. So trendbox compares each post with **its own
source**, never with the views of others.

## Install

Needs Node 24.15 or later, on Linux or macOS.

```bash
git clone https://github.com/immark7/trendbox && cd trendbox
pnpm install && pnpm build && npm install -g .
trendbox hot
```

## Use

```bash
trendbox hot                  # what is hot, from the last scans
trendbox hot --days 3         # only the last 3 days
trendbox hot --topic health   # only one topic, or more: health,science
trendbox hot --tag vn,news    # only the sources with these tags
trendbox hot <link>           # one channel or feed, read now
trendbox find home coffee     # does this topic pull viewers on YouTube?
trendbox scan                 # read all sources and save the day; GitHub does it for you
trendbox config               # your sources, and the file they are in
```

Add `--json` for all the details. Agents: see [the skill](skills/trendbox/SKILL.md).

## Read the table

| Column | Meaning |
| --- | --- |
| `HEAT` | Against its own source: `very hot` is the best 2%, `hot` the best 10%, `warm` below that |
| `COUNT` | Views, replies or points. Not used to compare sources |
| `SOURCE` | Who posted it, and on which site. `+5` means that 5 other sources tell the same story |
| `AGE` | `23h` or `2d` ago; `?` when the source does not say |

`TOP` has the stories that do well in the most sources. In a terminal, click a title to open it.

**Topics:** arts, conflict, crime, disaster, economy, education, environment, health, human-interest, labour, lifestyle, politics,
religion, science, society, sport, weather. A free model gives them during the scan on GitHub, and is wrong in about 2 of 10.

The scans come with the repository: GitHub reads the sources of [config.yaml](config.yaml) twice a day, mostly Vietnamese news and
TikTok, and saves [a file a day](data). `hot` fetches the new ones by itself.

## Your own sources

1. Fork this repository, and allow Actions in the fork.
2. Put your sources in `config.yaml`, which tells of every option:

   ```yaml
   sources:
     - url: https://www.youtube.com/@some-cook
       name: Some Cook     # optional
       tags: [en, food]    # optional
   ```

3. Install from your fork. GitHub now scans your sources.

It reads TikTok accounts, YouTube channels, Hacker News, Google Trends, and any RSS, Atom or JSON feed.

## Good to know

- Hot now does not promise that a new video about it will do well.
- Stories are grouped by shared words, and some mix two events. Read the titles before you use one.
- Adding a site takes one file: see [AGENTS.md](AGENTS.md).

MIT
