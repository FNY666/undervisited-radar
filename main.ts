import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const ELIGIBLE_MAX = 25000;

const KNOTS: [number, number][] = [
  [0.0, 0], [0.9, 2], [1.05, 3], [1.25, 4], [1.45, 10], [2.0, 10],
];

const NOTHING_BELOW = 0.915;

const GROWTH_CAP = 0.2;
const GROWTH_FLOOR = -0.5;
const HORIZON = 30;
const W_SESSION = 0.1;
const W_FAVORITE = 0.2;

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return 0;
  return n % 2 ? sorted[n >> 1] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

function mean(values: number[]): number {
  let sum = 0;
  for (const v of values) sum += v;
  return values.length ? sum / values.length : 0;
}

function platformDrift(games: any[]): number {
  const ratios: number[] = [];
  for (const g of games) {
    const dv = g.daily_visits.map(Number);
    if (dv[0] > 0) ratios.push(dv[dv.length - 1] / dv[0]);
  }
  return median(ratios);
}

function weeklyFade(games: any[]): number {
  const ratios: number[] = [];
  for (const g of games) {
    const dv = g.daily_visits.map(Number);
    const first = mean(dv.slice(0, 7));
    if (first > 0) ratios.push(mean(dv.slice(-7)) / first);
  }
  return median(ratios);
}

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

function score(game: any): number {
  const daily = game.daily_visits.map(Number);
  const visits = Number(game.visits);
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

function rank(snapshot: any): string[] {
  const games = snapshot.games;
  if (weeklyFade(games) < NOTHING_BELOW) return [];
  const count = listLength(platformDrift(games));
  if (!count) return [];
  const scored = games
    .filter((g: any) => Number(g.visits) < ELIGIBLE_MAX)
    .map((g: any) => ({ id: g.id, s: score(g) }));
  scored.sort((a, b) => (b.s - a.s) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return scored.slice(0, count).map((x) => x.id);
}

const files = readdirSync(INPUT_DIR).filter((f) => !f.startsWith('.'));
if (files.length) {
  const snapshot = JSON.parse(readFileSync(join(INPUT_DIR, files[0]), 'utf8'));
  const picks = rank(snapshot);
  const base = files[0].endsWith('.in') ? files[0].slice(0, -3) : files[0];
  writeFileSync(join(OUTPUT_DIR, base + '.out'), JSON.stringify({ ranked: picks }));
}
