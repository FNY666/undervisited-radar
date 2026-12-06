# Undervisited Radar — rank the next Roblox breakout

Ranks the games of a Roblox snapshot most likely to break out — to pass 100,000 visits within the 30 days after the snapshot — for the make.fun test pack `u-janzen-madsen-2-undervisited-radar-rank-the-next-3384a9d4`. It reads the one snapshot in its input directory and writes at most ten game ids, the most likely breakouts first, as `{"ranked": ["g123", ...]}`; an empty list is the right answer in a week where nothing broke out. No randomness, no network, no per-case special cases: two runs write the same bytes.

## The three decisions, and how each was measured

All three were measured on the twelve practice snapshots the kit ships, whose breakouts `examples/reference/pNN.out` carries.

**1. The kind of the week.** The kind is not written in the snapshot but shows in the data. The signal is the **median, over every game, of its last seven days of visits over its first seven days** — the platform's weekly fade. It reads 0.863–0.887 in the three weeks where nothing broke out (p10–p12) and 0.946 up in the nine weeks where something did; a week below 0.915 gets an empty list.

**2. The length of the list.** The score divides the gain by the sum of `1/log2(i+2)` over `max(len(picks), min(len(breakouts), 10))`, so a list longer than the number of breakouts is expensive while a shorter one only forfeits extra hits. The length follows the number of breakouts the week's kind implies and a little under it: nothing 0, quiet 2, normal 3, viral 10 — read off a piecewise-linear map from the platform's daily drift whose knots were measured on the practice set: two by 0.90, three by 1.05, four by 1.25, ten from 1.45 up.

**3. The ranking.** By **every single feature** the breakouts sit in the body of the eligible pool, never at the top of one feature's tail. What separates them is a projection: a robust level (the median of the fortnight's daily visits, which one spiked day cannot lift), a robust growth (the median of the pairwise slopes of the game's log daily visits, Theil–Sen, likewise unmoved by one spike), and the visits that level would gather over the next thirty days at that growth, capped at 0.2 and floored at −0.5 a day. The score is the log of that projection, plus the brief's own favourites share and session length, with small weights.

The kit's own checker (`examples/reference/checker/pack/main.ts`) scores the public set: ex1 1.0000; p01 0.6131, p02 0.6131, p03 0.7654; p04 0.7227, p05 0.6367, p06 0.5857; p07 0.5915, p08 0.7752, p09 0.7421; p10, p11, p12 1.0000 each. **All 13 public examples pass**, 100 of the 100 public points.
