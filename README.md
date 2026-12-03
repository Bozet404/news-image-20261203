[![make.fun](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/Bozet404/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/Bozet404/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203)

# The World — Thursday, 3 December 2026

An entry for the [make.fun bounty "Sum up 3 December's world news in one image"](https://make.fun/bounty/news-image-20261203): a program that draws one newspaper front page summing up the world's news of Thursday, 3 December 2026, and writes it to `/output/entry.png`.

## What the page shows

- **Lead story:** Warren Buffett dies at 96 — the Oracle of Omaha, with a drawn portrait.
- **Nine news cards:** Kim Jong Un's state visit to Beijing; the Epstein files bill passing the US House 419–4; the UN report on Lebanon; 224 migrants feared dead off Mauritania; Russian missiles hitting Kyiv; Brent crude topping $96; two big earthquakes (M7.5 off Alaska, M6.8 in Mexico); India's parliament expanding to 850 seats; and the storm battering Los Angeles.
- **Also today:** Michael Caine dies at 93; Schumer re-elected Senate majority leader; Oxford's Word of the Year, "slopaganda"; and sport — India–New Zealand drawn 0–0, Gukesh draws Game 7.

## How it works

`main.ts` is a single self-contained program (Node 22, no dependencies, no network, no clock, no randomness). It contains:

- a tiny software rasterizer (RGB buffer plus rect / line / circle / ellipse / triangle primitives),
- a hand-built 5×7 bitmap font,
- a hand-written PNG encoder (CRC32 + zlib deflate),
- the front-page layout: masthead, lead story with portrait, news grid, "also today" strip.

Because every input is fixed, the two grader runs write byte-identical PNGs.

## Run it

```sh
node main.ts
# writes /output/entry.png (1024x1024, about 25 KB)
```

## License

MIT — see [LICENSE](LICENSE).
