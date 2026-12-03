[![news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/Bozet404/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/Bozet404/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203)

# THE WORLD — 3 December 2026

An entry for the [make.fun bounty "Sum up 3 December's world news in one image"](https://make.fun/bounty/news-image-20261203).

`main.ts` (Node 22, standard library only) draws a one-page newspaper
front page and writes it to `/output/entry.png`: a 1024×1024 PNG that sums
up Thursday 3 December 2026 in one image.

## What the page shows

- **Lead obituary:** Warren Buffett, dead at 96 — the Oracle of Omaha,
  with a hand-drawn portrait, a headline, and the news that Berkshire
  Hathaway announced his death on Tuesday and that Greg Abel now leads
  the company.
- **Around the World:** nine stories from every region and beat, each
  with its own pictogram — Kim Jong Un's state visit to Beijing, the
  Epstein files bill passing the US House 419–4, the UN's war-crimes
  findings on Lebanon, 224 dead as a migrant boat sinks off Mauritania,
  the Russian strike on the British ambassador's Kyiv home, Brent crude
  above $96, the M7.5 Aleutian quake (and M6.8 in Mexico), India's
  delimitation bill with its 33% women's quota, and the California storm.
- **Also Today:** Michael Caine dead at 93, Schumer re-elected Senate
  majority leader, Oxford's word of the year ("slopaganda"), and the
  India v New Zealand Test ending in a draw.

## How it works

Everything is drawn from code with a hand-made 5×7 bitmap font — no
image files, no network, no clock, no randomness. The program builds the
picture pixel by pixel, encodes it as a PNG with Node's built-in zlib,
and writes it out. Two runs produce byte-identical output.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024×1024, well under the 1 MiB limit).

## License

MIT — see [LICENSE](LICENSE).
