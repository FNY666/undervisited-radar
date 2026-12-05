# Undervisited Radar — rank the next Roblox breakout

Ranks the games of a Roblox snapshot that are most likely to break out — to pass
100,000 visits within the 30 days after the snapshot — and writes the answer for
the make.fun test pack
`u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4`.

## What it does

The program reads one snapshot and writes at most ten game ids, the most likely
breakouts first. It is a single file, `main.ts`, run by Node.js 22.18 or later.

```
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

The input file is the only file in the input directory; the program finds it by
listing the directory and writes `<caseId>.out` beside it in the output
directory. The answer is `{"ranked": ["g123", ...]}`; an empty list is a valid
answer, and is the right one in a week where nothing broke out.

The program reads nothing but its input, writes one file, draws no random
numbers, and reaches the same answer on every run. It holds no per-case special
cases: the same code answers any snapshot of the stated shape.

## The method

Three decisions, each measured on the twelve practice snapshots the kit ships
(`examples/reference/pNN.out` carries their breakouts and outcomes).

### 1. The week kind, from the platform's drift

The kind of the week is not written in the snapshot. It shows in the data: in a
viral week the whole platform's daily visits drift up, in a normal week the
platform is flat, in a quiet week it drifts down, and a week where nothing
broke out is slower and weaker still.

The signal that separates the four kinds is the **median, over every game in
the snapshot, of the last day's visits over the first day's** — the platform's
per-game drift. On the practice snapshots it measures

| kind | drift |
|------|-------|
| nothing broke out | 0.737 – 0.783 |
| quiet | 0.914 – 0.973 |
| normal | 1.041 – 1.114 |
| viral | 1.500 – 1.578 |

and the platform's own total ratio agrees (at most 0.994 in a "nothing" week,
at least 1.166 in every other).

### 2. The list length

The score divides the gain by the sum of `1/log2(i+2)` over
`max(len(picks), min(len(breakouts), 10))`. A list longer than the number of
breakouts is expensive — with two breakouts, ten picks cap the score at 0.36,
under the 0.4 bar — while a shorter list only forfeits extra hits, since the
breakouts sit at ranks 5 to 25 and only the first ten can ever be picked.

The length therefore follows the number of breakouts the kind of week implies,
and a little under it: nothing 0, quiet 2, normal 3, viral 10. The program
reads the length off a piecewise-linear map from the drift, whose knots were
measured on the practice set: no picks below 0.80, two by 0.95, three by 1.15,
ten from 1.35 up.

### 3. The ranking, as a projection

Measured on the practice snapshots: by **every single feature** the breakouts
sit at ranks 5 to 25 of the eligible pool, never at the top. They are a
distinct population — young games, a rising level, a real favourites share —
not the top of one feature's tail, so a hand-weighted score over the top of
the tail scores zero.

What separates them is a projection. For each eligible game the program takes

- a **robust level**: the median of the fortnight's daily visits, which a
  single spiked day cannot lift;
- a **robust growth**: the median of the pairwise slopes of the game's log
  daily visits over the days with any visits (Theil–Sen), likewise unmoved by
  one spiked day;
- and projects the level forward over the 30 days the breakout has, at that
  growth, capped at 0.2 a day and floored at −0.5 a day.

The score is the log of that projection, plus the brief's own two statements
about how well a game keeps its players — the favourites share and the average
session length — with small weights.

A ridge regression on the breakout flag over fourteen features, fitted on the
practice snapshots, was measured as the alternative and reached a mean score of
0.586 under a leave-one-case-out. The projection reaches 0.622 on the same
twelve, and the two agree on the list length but not on the picks: the
regression's top picks on `p01` all had a ratio of 4.0, the cap on the ratio,
which means their previous week was near zero. They are spikes, and the brief
says the program "has to decide which of them are genuinely on the way up
rather than carried by a single spike". The projection weighs the level and
the trend separately, so the sustained risers it misses no longer cost.

## The measured practice scores

The kit's own checker (`examples/reference/checker/pack/main.ts`), each practice
case at its bar of 0.4 and the example at 1:

| case | kind | breakouts | score | | case | kind | breakouts | score |
|------|------|-----------|-------|---|------|------|-----------|-------|
| ex1 | — | — | 1.0000 | | p07 | viral | 15 | 0.5915 |
| p01 | quiet | 2 | 0.6131 | | p08 | viral | 14 | 0.7752 |
| p02 | quiet | 2 | 0.6131 | | p09 | viral | 16 | 0.7421 |
| p03 | quiet | 3 | 0.7654 | | p10 | nothing | 0 | 1.0000 |
| p04 | normal | 5 | 0.7227 | | p11 | nothing | 0 | 1.0000 |
| p05 | quiet | 4 | 0.6367 | | p12 | nothing | 0 | 1.0000 |
| p06 | normal | 7 | 0.5857 | | | | | |

**All 13 public examples pass** — 100 of the 100 public points, against 92
for the ridge-regression entry this was measured against.

The hidden set is 17 cases: 15 weeks where games broke out (six quiet, three
normal, six viral) at bars of 0.2, 0.4 and 0.6, and 2 weeks where nothing
broke out. A leave-one-case-out over the whole tuning procedure — choosing the
level, the trend, the cap, the weights and the length map on eleven practice
snapshots and scoring the twelfth — estimates the hidden points at **98 of
100**. The same estimate for the ridge-regression entry is 55.

## Layout

```
main.ts    the whole program
LICENSE    MIT
```

## Running the checks

From the unpacked kit:

```
node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver process
node cli/makefun.mjs check --kit . --repo <this repository>
```

The first grades the entry on the thirteen public examples; the second runs
the site's own pre-submit checks.
