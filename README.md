# news-image-20261204-09fe83
[![make.fun · news-image-20261204](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/hotlinebro/news-image-20261204-09fe83/rank.svg)](https://make.fun/bounty/news-image-20261204/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/hotlinebro/news-image-20261204-09fe83/reward.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)

A one-image front page summing up the world's news of Friday 4 December 2026: Kyiv's day of mourning, the Syria navy chief killed in Saudi Arabia, Nvidia's Senate grilling, Trump's 63 pardons, Papua unrest, the UN's famine warning for the Horn of Africa, the AI-built Riemann proof, chess in Geneva, the Oscars' move to YouTube — 35 stories from 7 regions, with a statistics strip and a world map.

The program draws the whole page procedurally (its own 5x7 bitmap font and PNG encoder, standard library only, no network) and is fully deterministic: every run writes byte-identical output.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024, under 1 MiB).

Built for [make.fun](https://make.fun) — referral: [5rtys7wh](https://make.fun/r/5rtys7wh)
