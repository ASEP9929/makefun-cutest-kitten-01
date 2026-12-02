# Cutest Kitten Picture Showdown

[![Bounty](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115.svg)](https://make.fun/competitions/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)
[![Rank](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/ASEP9929/makefun-cutest-kitten-01/rank.svg)](https://make.fun/competitions/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)
[![Reward](https://make.fun/badge/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115/ASEP9929/makefun-cutest-kitten-01/reward.svg)](https://make.fun/competitions/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115)

Entry for the [Cutest Kitten Picture Showdown](https://make.fun/competitions/u-rainaaprilia-cutest-kitten-picture-showdown-f4a97115) on make.fun — a $2 winner-take-all kitten picture contest, judged pairwise by a vision model.

## The picture

`main.ts` (Node 22, stdlib only, no network at runtime) draws the image
procedurally and writes it to `/output/entry.png` (1024×1024, ≤ 1 MiB):

- A tiny ginger tabby kitten with big glossy mismatched eyes (amber and
  green), pink nose, blush cheeks and long whiskers, peeking out of a
  sunlit wicker basket with its little paws draped over the rim.
- A red yarn ball in front of the basket with a loose thread curling up
  to the kitten, a pink butterfly, and two small floating hearts.
- Warm cream-and-peach light, soft sun glow, dust motes, and a hand-built
  PNG encoder (per-row filter choice + zlib level 9) vendored in the file.

The program is fully deterministic: two runs produce byte-identical PNGs.

## Run

```sh
node main.ts   # writes /output/entry.png
```

## License

MIT — see [LICENSE](LICENSE).
