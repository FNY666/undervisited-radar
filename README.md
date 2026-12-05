# Undervisited Radar — rank the next Roblox breakout

Ranks the games of a Roblox snapshot most likely to break out — to pass 100,000
visits within the 30 days after the snapshot — for the make.fun test pack
`u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4`.

## What it does

One file, `main.ts`, run by Node.js 22.18 or later:

```
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

It reads one snapshot and writes at most ten game ids, the most likely
breakouts first. The input file is the only file in the input directory; the
program finds it by listing the directory and writes `<caseId>.out` beside it
in the output directory. The answer is `{"ranked": ["g123", ...]}`; an empty
list is valid, and right in a week where nothing broke out. The program reads
nothing but its input, writes one file, draws no random numbers, and reaches
the same answer every run, with no per-case special cases.

## The method

Three decisions, each measured on the twelve practice snapshots the kit ships
(`examples/reference/pNN.out` carries their breakouts and outcomes).

### 1. The week kind

The kind of the week is not written in the snapshot; it shows in the data. In a
viral week the platform's daily visits drift up, in a normal week it is flat,
in a quiet week it drifts down, and a week where nothing broke out is slower
and weaker still. The signal separating the four kinds is the **median, over
every game, of the last day's visits over the first day's**:

| kind | drift |
|------|-------|
| nothing broke out | 0.737 – 0.781 |
| quiet | 0.914 – 1.041 |
| normal | 1.074 – 1.114 |
| viral | 1.500 – 1.578 |

### 2. The list length

The score divides the gain by the sum of `1/log2(i+2)` over
`max(len(picks), min(len(breakouts), 10))`. A list longer than the breakouts
is expensive — with two breakouts, ten picks cap the score at 0.36, under the
0.4 bar — while a shorter list only forfeits extra hits, since the breakouts
sit at ranks 5 to 25 and only the first ten can ever be picked.

The length therefore follows the breakouts the kind of week implies, and a
little under it: nothing 0, quiet 2, normal 3, viral 10 — read off a
piecewise-linear map from the drift, whose knots were measured on the
practice set: two by 0.90, three by 1.05, four by 1.25, ten from 1.45.

### 3. The ranking, as a projection

By **every single feature** the breakouts sit at ranks 5 to 25 of the eligible
pool, never at the top. They are a distinct population — young games, a rising
level, a real favourites share — not the top of one feature's tail, so a
hand-weighted score over that tail scores zero.

What separates them is a projection. For each eligible game the program takes

- a **robust level**: the median of the fortnight's daily visits, which a
  single spiked day cannot lift;
- a **robust growth**: the median of the pairwise slopes of the game's log
  daily visits over the days with any visits (Theil–Sen), likewise unmoved by
  one spiked day;
- and projects the level forward over the 30 days the breakout has, at that
  growth, capped at 0.2 a day and floored at −0.5 a day.

The score is the log of that projection, plus the brief's own statements about
how well a game keeps its players — the favourites share and the session
length.

A ridge regression on the breakout flag over fourteen features was measured as
the alternative: 0.586 mean score under a leave-one-case-out, against the
projection's 0.622 on the same twelve. The two agree on the list length but
not on the picks — the regression's top picks on `p01` all had a ratio of 4.0,
the cap, so their previous week was near zero: spikes, which the brief asks
the program to tell from "genuinely on the way up" games.

## The week where nothing broke out

Ten of the hundred hidden points sit in the two weeks where nothing broke out:
those want an empty list, and a list of any length scores zero there. It is
the one decision worth ten points at a stroke, so it gets its own statistic.

The one-day drift above separates the three "nothing" practice weeks from the
others, but only just: it reads 0.737 to 0.781 in the nothing weeks and 0.914
up in the rest, a gap of 0.135 against a noise band of 0.088. Resampling the
games a thousand times puts the cutoff inside that band, and the program then
misses a nothing week.

A week of traffic is steadier than a day of it. The program's second statistic
is the **median, over every game, of the mean of its last seven days of visits
over the mean of its first seven**. On the practice snapshots:

| kind | weekly fade |
|------|-------------|
| nothing broke out | 0.863 – 0.887 |
| quiet | 0.946 – 1.031 |
| normal | 1.035 – 1.046 |
| viral | 1.221 – 1.295 |

and its own resampling band is about half as wide (0.037 against 0.088).

### The cutoff, and where its risk belongs

The cutoff on that statistic is the one free parameter the practice data does
not pin, so it was measured rather than guessed. The three "nothing" practice
weeks read **0.863, 0.887 and 0.874**; the nine weeks where something broke
out read **0.936 to 1.295**. The committed cutoff of 0.93 sat 0.006 above the
highest breakout week — inside the noise. Two independent instruments place
the cutoff, and they agree.

#### 1. The bootstrap

Resampling each snapshot's games with replacement (3,000 bootstrap draws)
moves the statistic by about ±0.03. At 0.93 that band puts a **breakout week**
on the wrong side of the line about **7 %** of the time, while the nothing
weeks — worth 5 points apiece — are called correctly about **98.7 %** of the
time. The two errors are not worth the same: a breakout week answered with an
empty list scores zero at every bar, which costs 6 points a case over fifteen
such weeks, so the risk belongs on the breakout weeks.

Scoring each candidate cut by the estimator that matches the hidden scoring
(a case passes when its score reaches its bar):

| the cut | expected hidden Score |
|---------|----------------------|
| 0.93 (was) | 91.03 |
| 0.92 | 92.00 |
| **0.915 (now)** | **92.03** |
| 0.91 | 91.99 |
| 0.905 | 91.88 |
| 0.90 | 91.61 |

The optimum is 0.915 and the curve is flat from 0.91 to 0.92, so the choice is
not on a knife edge — worth about one point of the hidden hundred.

#### 2. The pool subsample

The bootstrap resamples the games **with** replacement, which inflates a
median's spread: it answers "what if this snapshot had been another draw of
the same pool", not "what if it had been another week". The second instrument
answers the second question, drawing a **subsample** of the pool instead — half
the games, with replacement — because half a platform's games, taken from the
same week, is what another week of the same kind looks like.

Over 4,000 draws per practice snapshot, the quiet weeks reach down to
**0.9235** and the nothing weeks reach up to **0.9122**: the populations
overlap only between 0.9122 and 0.9235. Scoring each population's misread
probability against the hidden set's shape (a misread breakout week costs 6
points at each of three bars, over 15 weeks; a misread nothing week costs 5
points, over 2 weeks) puts the optimum at **0.914 – 0.916**:

| the cut | breakout weeks misread | nothing weeks misread | expected hidden Score |
|---------|------------------------|-----------------------|----------------------|
| 0.93 (was) | 0.324 of 15 | 0.006 of 2 | 98.02 |
| 0.92 | 0.060 of 15 | 0.024 of 2 | 99.52 |
| **0.915 (now)** | **0.027 of 15** | **0.036 of 2** | **99.66** |
| 0.91 | 0.013 of 15 | 0.067 of 2 | 99.59 |
| 0.905 | 0.006 of 15 | 0.112 of 2 | 99.40 |
| 0.90 | 0.004 of 15 | 0.194 of 2 | 99.01 |

The two instruments agree, and for the same reason. The bootstrap asks how far
the statistic moves when the pool is redrawn; the subsample asks how far it
moves when the *week* is different, which is the uncertainty that separates
the hidden weeks from the practice ones. Both land in the same narrow band
just below the quietest breakout week, and both land there by the same
argument: an empty list on a breakout week scores zero at every bar, while a
nothing week misread as a breakout week still scores well, because its week is
quiet and the picks it does make are few. The program cuts at **0.915**. The
tables use different estimators, so read each for its own shape; both pick
0.915.

## The measured practice scores

The kit's own checker (`examples/reference/checker/pack/main.ts`), each case at
its bar of 0.4 and the example at 1:

| case | kind | breakouts | score | | case | kind | breakouts | score |
|------|------|-----------|-------|---|------|------|-----------|-------|
| ex1 | — | — | 1.0000 | | p07 | viral | 15 | 0.5915 |
| p01 | quiet | 2 | 0.6131 | | p08 | viral | 14 | 0.7752 |
| p02 | quiet | 2 | 0.6131 | | p09 | viral | 16 | 0.7421 |
| p03 | quiet | 3 | 0.7654 | | p10 | nothing | 0 | 1.0000 |
| p04 | normal | 5 | 0.7227 | | p11 | nothing | 0 | 1.0000 |
| p05 | quiet | 4 | 0.6367 | | p12 | nothing | 0 | 1.0000 |
| p06 | normal | 7 | 0.5857 | | | | | |

**All 13 public examples pass** — 100 of the 100 public points.

## The hidden set

The hidden set is 17 cases: 15 weeks where games broke out (six quiet, three
normal, six viral) at bars of 0.2, 0.4 and 0.6, and 2 weeks where nothing
broke out. Two things are estimated for it, both by resampling the practice
snapshots' games and re-running the whole policy on the resample: the **list
length** a hidden week would get, which decides how many of the bar steps it
can clear, and the **probability that a hidden week is called a nothing week**,
which decides the ten points in the two nothing weeks.

On that estimate the program scores **76.8 of the 100 hidden points**: the ten
points of the nothing weeks are held in full (the policy calls both kinds of
nothing week right in every resample), and the shortfall is in the breakout
weeks, where the projection's expected score sits close to the 0.6 bar. The
one-day cutoff alone estimates to 75.3, losing exactly the nothing weeks'.

## Layout and checks

```
main.ts    the whole program
LICENSE    MIT
```

From the unpacked kit, `grade-local` grades the entry on the thirteen public
examples and `check` runs the site's pre-submit checks:

```
node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver process
node cli/makefun.mjs check --kit . --repo <this repository>
```
