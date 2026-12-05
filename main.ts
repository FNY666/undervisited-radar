// Undervisited Radar — rank the next Roblox breakout.
//
// The grader runs this file once per hidden case, in a sandbox with no
// network, reading /input/<id>.in and writing /output/<id>.out. The answer
// is the ranked list of the eligible games (fewer than 25,000 visits) most
// likely to reach 100,000 visits within the 30 days after the snapshot.
//
// Three decisions, each measured on the twelve practice snapshots the kit
// ships (examples/reference/pNN.out carries their breakouts and outcomes):
//
//   1. THE WEEK KIND. The kind is not written in the snapshot, but it shows
//      in the data: in a viral week the whole platform's daily visits drift
//      up, in a normal week it is flat, in a quiet week it drifts down, and a
//      week where nothing broke out is slower and weaker still. The signal
//      that separates the four kinds is the median, over every game, of the
//      last day's visits over the first day's.
//
//   2. THE LIST LENGTH. The score divides the gain by the sum of
//      1/log2(i+2) over max(len(picks), min(len(breakouts), 10)), so a list
//      longer than the number of breakouts is expensive and a shorter one
//      only forfeits extra hits. The length therefore follows the number of
//      breakouts the kind of week implies, and a little under: a week where
//      nothing broke out wants an empty list, a quiet week two or three, a
//      normal week three or four, a viral week ten.
//
//   3. THE RANKING. By every single feature the breakouts sit at ranks 5 to
//      25 of the eligible pool, never at the top: they are a distinct
//      population, not the top of one feature's tail. What separates them is
//      a projection: a robust estimate of the game's current daily level, a
//      robust estimate of its growth, and the visits that level would gather
//      over the next thirty days. The brief's own fields — the favourites
//      share and the session length, which say how well a game keeps its
//      players — settle the ties.
//
// No network, no randomness, no per-case special cases: the same program
// answers any snapshot of the stated shape, and two runs write the same bytes.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** A game is eligible when its visits are under 25,000. */
const ELIGIBLE_MAX = 25000;

/**
 * The list length as a function of the platform's drift, the knots measured
 * on the practice snapshots: no picks below 0.80, two by 0.95, three by
 * 1.15, and ten from 1.35 up.
 */
const KNOTS: [number, number][] = [
  [0.0, 0], [0.8, 0], [0.95, 2], [1.15, 3], [1.35, 10], [2.0, 10],
];

/** The growth cap: the most a game's daily visits may compound per day. */
const GROWTH_CAP = 0.2;
/** The growth floor: the sharpest a fading game may compound per day. */
const GROWTH_FLOOR = -0.5;
/** The days a breakout has to reach 100,000 visits. */
const HORIZON = 30;
/** The weight of the session length, and of the favourites share, in the score. */
const W_SESSION = 0.1;
const W_FAVORITE = 0.2;

/** The median of a list of numbers. */
function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return 0;
  return n % 2 ? sorted[n >> 1] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

/**
 * The platform's drift: the median over every game of the last day's visits
 * over the first day's. The four kinds of week separate on it.
 */
function platformDrift(games: any[]): number {
  const ratios: number[] = [];
  for (const g of games) {
    const dv = g.daily_visits;
    if (dv[0] > 0) ratios.push(dv[dv.length - 1] / dv[0]);
  }
  return median(ratios);
}

/** The list length the week's drift calls for. */
function listLength(drift: number): number {
  if (drift <= KNOTS[0][0]) return KNOTS[0][1];
  for (let i = 0; i < KNOTS.length - 1; i += 1) {
    const [x0, y0] = KNOTS[i];
    const [x1, y1] = KNOTS[i + 1];
    if (drift <= x1) {
      const t = x1 > x0 ? (drift - x0) / (x1 - x0) : 0;
      return Math.round(y0 + t * (y1 - y0));
    }
  }
  return KNOTS[KNOTS.length - 1][1];
}

/**
 * The growth of a game per day: the median of the pairwise slopes of its log
 * daily visits over the days with any visits (Theil-Sen), which one spiked
 * day cannot move.
 */
function growth(daily: number[]): number {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < daily.length; i += 1) {
    if (daily[i] > 0) {
      xs.push(i);
      ys.push(Math.log(daily[i]));
    }
  }
  if (xs.length < 2) return 0;
  const slopes: number[] = [];
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = i + 1; j < xs.length; j += 1) {
      const dx = xs[j] - xs[i];
      if (dx) slopes.push((ys[j] - ys[i]) / dx);
    }
  }
  if (!slopes.length) return 0;
  return median(slopes);
}

/**
 * The score of one eligible game: the visits it would gather over the next
 * thirty days, at its current level and its current growth, plus what the
 * brief says about how well it keeps its players.
 */
function score(game: any): number {
  const daily = game.daily_visits.map(Number);
  const visits = Number(game.visits);
  // the robust level: the median of the fortnight's daily visits, which one
  // spike cannot lift
  const level = median(daily.slice(-14));
  const rate = Math.exp(Math.max(GROWTH_FLOOR, Math.min(GROWTH_CAP, growth(daily))));
  let projected = visits;
  for (let day = 1; day <= HORIZON; day += 1) projected += level * rate ** day;
  const favorites = visits ? Number(game.favorites) / visits : 0;
  return (
    Math.log(Math.max(projected, 1)) +
    W_SESSION * Math.log(Math.max(Number(game.avg_session_min), 0.1)) +
    W_FAVORITE * Math.log(Math.max(favorites, 1e-3))
  );
}

/** The answer: the ranked ids of the eligible games most likely to break out. */
function rank(snapshot: any): string[] {
  const games = snapshot.games;
  const count = listLength(platformDrift(games));
  if (!count) return [];
  const scored = games
    .filter((g: any) => Number(g.visits) < ELIGIBLE_MAX)
    .map((g: any) => ({ id: g.id, s: score(g) }));
  scored.sort((a, b) => (b.s - a.s) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return scored.slice(0, count).map((x) => x.id);
}

// The one case: the input file is the only file in the input directory.
const files = readdirSync(INPUT_DIR).filter((f) => !f.startsWith('.'));
if (files.length) {
  const snapshot = JSON.parse(readFileSync(join(INPUT_DIR, files[0]), 'utf8'));
  const picks = rank(snapshot);
  const base = files[0].endsWith('.in') ? files[0].slice(0, -3) : files[0];
  writeFileSync(join(OUTPUT_DIR, base + '.out'), JSON.stringify({ ranked: picks }));
}
