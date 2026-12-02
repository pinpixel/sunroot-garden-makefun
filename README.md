# sunroot-garden-makefun

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/pinpixel/sunroot-garden-makefun/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/pinpixel/sunroot-garden-makefun/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Sunroot Garden is a complete gardening game that plays offline in a desktop browser: one 28-day spring across 24 soil beds, with 8 original crops (turnip, carrot, strawberry, sunflower, tomato, corn, pumpkin, melon) that each pay off on their own schedule. Plant from the seed shelf, keep the soil moist with the watering can in the gardener's hand (or trust the rain on the season calendar — every day's weather is forecast on screen), watch each crop grow through seed, sprout, leafy and budding stages to a sparkling ripe harvest, and mind the dry nights: soil left dust-dry two nights running withers a crop. Harvest into the basket inventory and sell at market prices that drift daily, while one wanted crop pays double each week on a rotating schedule — so the real choice is always what to plant now against what the season will reward. Bank 1,500 coins of earnings before Day 28 ends to win the season. Mouse and full keyboard play, synthesized sounds, no network, no build step: the game is the static files under `game/`, and `main.ts` hands it in with its screenshots and dossier.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`. To play the game itself, serve it locally and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8090
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=70ch7zys&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
