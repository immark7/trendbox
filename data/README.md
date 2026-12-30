# The scans

What [trendbox](https://github.com/immark7/trendbox) read of the sources in [`config.yaml`](https://github.com/immark7/trendbox/blob/main/config.yaml), twice a day, by GitHub
Actions. `2026-12-30.jsonl` is one day, by the clock of Vietnam; the later scan of a day replaces the earlier one.

A line is a post, as JSON:

| Field | Meaning |
| --- | --- |
| `source` | The link of its source in `config.yaml` |
| `title`, `url` | As the source gives them |
| `text` | The first 40 words of its summary, or of what is said in the video; not always there |
| `publishedAt` | In UTC; null when the source does not say |
| `count`, `unit` | How many `views`, `points`, `searches` or `replies` it had at the scan; null when the source gives none |
| `likes`, `comments`, `shares`, `saves` | At the scan, where the source gives them |
| `topics` | At most two of the 17 [IPTC](https://iptc.org) topics, the surest first; `share`, 0 to 1, is how sure. A model tells them, and is wrong in about 2 of 10 |

A post is in the file of each day on which its source still listed it, so its counts can be compared from day to day.

```bash
curl -s https://raw.githubusercontent.com/immark7/trendbox/main/data/2026-12-30.jsonl |
  jq -c 'select(any(.topics[]?; .name == "health")) | {title, count, url}'
```

Titles and texts belong to their authors. Follow `url` for the whole post.
