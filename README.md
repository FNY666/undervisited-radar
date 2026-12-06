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
platform is flat, in a quiet week it drifts down, and a week where nothing broke
out is slower and weaker still.

The signal that separates the four kinds is the **median, over every game in
the snapshot, of the last day's visits over the first day's** — the platform's
per-game drift. On the practice snapshots it measures

| kind | drift |
|------|-------|
| nothing broke out | 0.737 – 0.781 |
| quiet | 0.914 – 0.973 |
| normal | 1.041 – 1.114 |
| viral | 1.500 – 1.578 |

and the platform's own total ratio agrees (at most 0.994 in a "nothing" week,
at least 1.166 in every other).

### 2. The list length

The score divides the gain by the sum of `1/log2(i+2)` over
`max(len(picks), min(len(breakouts), 10))`. A list longer than the number of
breakouts is expensive — with two breakouts, ten picks cap the score at 0.36,
under the 0.4 bar — while a shorter list only forfeits extra hits, since
only the first ten picks can ever be picked.

The length therefore follows the number of breakouts the kind of week implies,
and a little under it: nothing 0, quiet 2, normal 3, viral 10. The program
reads the length off a piecewise-linear map from the drift, whose knots were
measured on the practice set: two by 0.90, three by 1.05, four by 1.25, ten
from 1.45 up.

A normal week gets one pick more than that. The score divides by the sum of
`1/log2(i+2)` over `max(len(picks), min(len(breakouts), 10))`, so a pick
added to a list **shorter than the number of breakouts** does not enlarge
the divisor and cannot dilute the score: it adds `1/log2(5)` of a point when
it is a breakout and nothing when it is not. The kit's rules give a normal
week four to eight breakouts, against the list of three the map asks for, so
the fourth pick is free; the practice set's own normal weeks hold five,
four and seven breakouts, so it is free there too. On the whole-policy
bootstrap over five seeds, taking the extra pick in a normal week is worth
**+0.56** of the hidden hundred (0.50, 0.54, 0.62, 0.50 and 0.54 on the
five streams), and the risk of reading a quiet week as a normal one is
0.45 % of the normal-week draws, which cost 2.2 points against 235 gained.
The extra pick is taken only in a normal week: a quiet week holds two to
four breakouts against a list of two, where a third pick is not free.

### 3. The ranking, as a projection

Measured on the practice snapshots: by **every single feature** the breakouts
sit in the body of the eligible pool, never at the top of one feature's tail.
Ranking each feature on its own and taking each case's median breakout rank,
the fourteen features put it between the 8th and the 160th place, with the
best of them (the last day's visits, the mean of the last three, the slope)
in the 16th to 29th place on the median. They are a distinct population —
young games, a rising level, a real favourites share — and the features that
point at them are not the ones that point at the head of the pool, so a
hand-weighted score over the top of the tail scores zero.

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
0.586 under a leave-one-case-out. The projection reaches 0.754 on the same
twelve, under the same protocol — each model's list length is the case's own
breakout count, so only the ranking differs. The two agree on the list length
but not on the picks: the regression's top picks are spikes. Over the twelve
cases, 28 of the regression's 120 top-ten picks are games whose previous three
days were zero, against none of the projection's; on `p01`, three of the
regression's top four carry the ratio 4.0, the value that feature takes when
the previous three days are zero. The brief says the program "has to decide
which of them are genuinely on the way up rather than carried by a single
spike". The projection weighs the level and the trend separately, so the
sustained risers it misses no longer cost.

## The week where nothing broke out

Ten of the hundred hidden points sit in the two weeks where nothing broke out:
those want an empty list, and a list of any length scores zero there. It is
the one decision worth ten points at a stroke, so it gets its own statistic.

The one-day drift above separates the three "nothing" practice weeks from the
others, but only just: it reads 0.737 to 0.781 in the nothing weeks and 0.914
up in the rest, a gap of 0.133 against a measurement noise band of 0.088.
Resampling the snapshot's games a thousand times puts the cutoff inside that
band, and the program then misses a nothing week outright and loses five
points.

A week of traffic is steadier than a day of it. The program's second statistic
is the **median, over every game, of the mean of its last seven days of visits
over the mean of its first seven**. On the practice snapshots it reads

| kind | weekly fade |
|------|-------------|
| nothing broke out | 0.863 – 0.887 |
| quiet | 0.946 – 0.979 |
| normal | 1.031 – 1.046 |
| viral | 1.221 – 1.295 |

and its own resampling band, on the three nothing weeks, is about half as wide
as the one-day drift's (0.037 against 0.088, the fifth to the ninety-fifth
percentile of the bootstrap of each).

### The cutoff, and where its risk belongs

The cutoff on that statistic is the one free parameter the practice data does
not pin, so it was measured rather than guessed. The three "nothing" practice
weeks read **0.863, 0.887 and 0.874**; the nine weeks where something broke
out read **0.946 to 1.295**. The committed cutoff of 0.93 sat 0.016 below the
lowest breakout week — inside the noise the statistic carries. Two independent
instruments place the cutoff, and they agree.

#### 1. The bootstrap

Resampling each snapshot's games with replacement (4,000 bootstrap draws)
moves the statistic by about 0.037 — the fifth to the ninety-fifth percentile
of the bootstrap of each nothing week. On the fade, at the committed cut of
0.915, that band puts a **breakout week** on the wrong side of the line
**0.0 %** of the time and calls the nothing weeks right **99.8 %** of the
time. The two errors are not worth the same: a breakout week answered with
an empty list scores zero at every bar, which costs 6 points a case over
fifteen such weeks, so the risk belongs on the breakout weeks.

That margin is the reason for the second statistic. The older one, the last
seven days over the first **three**, is noisier: at the same cut of 0.915
it misreads a breakout week **7.0 %** of the time, and at the old cut of
0.93 it misreads **15.5 %**. Read on its own, the fade at 0.93 would look
safe (a breakout week misread 1.0 % of the time), but 0.93 is 0.016 below
the lowest breakout week the fade reads, so the margin there is carried by
the practice set alone rather than by the noise band. The committed cut
moves the decision to where the band is thinnest.

Scoring each candidate cut by the estimator that matches the hidden scoring
(a case passes when its score reaches its bar): this bootstrap moves the
DECISION — the nothing call and the list length — but holds the RANKING at the
practice snapshot's.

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

Over 4,000 draws per practice snapshot, the middle 98 % of the breakout
weeks' draws runs from **0.9237** up, and the middle 98 % of the nothing
weeks' runs up to **0.9122**: the two bands leave a gap between 0.9122 and
0.9237. Scoring each population's misread probability against the hidden
set's shape — a misread breakout week costs the 6 points of that week, over
15 weeks, a misread nothing week its 5 points, over 2 weeks — puts the
optimum at **0.914 – 0.916**:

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
two tables use different estimators, so read each for its own shape; both pick
0.915.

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
| p05 | normal | 4 | 0.6367 | | p12 | nothing | 0 | 1.0000 |
| p06 | normal | 7 | 0.5857 | | | | | |

**All 13 public examples pass** — 100 of the 100 public points.

## The hidden set

The hidden set is 17 cases: 15 weeks where games broke out (six quiet, three
normal, six viral) at bars of 0.2, 0.4 and 0.6, and 2 weeks where nothing
broke out. Two things are estimated for it, both by resampling the practice
snapshots' games and re-running the whole policy on the resample:

- the **list length** a hidden week would get, which decides how many of the
  bar steps it can clear;
- the **probability that a hidden week is called a nothing week**, which
  decides the ten points in the two nothing weeks.

Because the whole policy is re-run, the ranking moves with the resampled pool,
as a hidden week's would: this is the more faithful of the two estimators here,
the cutoff table above moving the decision only and holding the ranking at the
practice snapshot's. The two are not on one scale and are not to be compared
with each other.

On this estimator the program scores **77.328 of the 100 hidden points**: the
ten points of the nothing weeks are held nearly in full (the weekly fade calls
both kinds of nothing week right in 99.8 % of the resamples), and the shortfall
is in the breakout weeks, where the projection's expected score sits close to
the 0.6 bar. The same estimator, on the other configurations:

| the configuration | the whole-policy bootstrap |
|---|---|
| the old cut 0.93 | 76.868 |
| **the committed cut 0.915** | **77.328** |
| the one-day cutoff alone (s1 < 0.80), the same length map | 76.015 |
| the one-day cutoff alone, the older length map | 77.065 |

The difference between the two cutoffs is entirely in the nothing weeks: the
one-day cutoff's empty-list rate is 0.867, against 0.998 for the weekly fade's.
That is the whole argument for the second statistic, measured rather than
asserted.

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
