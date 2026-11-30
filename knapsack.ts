// SmartMeal DP — 0/1 Knapsack solved with Dynamic Programming.
// Budget = knapsack capacity, price = weight, nutrition/value score = value.

export const CATEGORIES = [
  "Breakfast", "Lunch", "Dinner", "Snack", "Beverage", "Vegetable", "Noodles", "Snack/Meal", "Sandwich",
] as const;
export type Category = (typeof CATEGORIES)[number];
export type Meal = { id: string; name: string; price: number; value: number; category?: Category };
export type Step = { i: number; c: number; budget: number; skip: number; take: number | null; takeFrom: number | null; value: number; took: boolean };
export type Plan = { idx: number[]; cost: number; value: number };
export type Solution = {
  budget: number; unit: number; cols: number[]; table: number[][]; took: boolean[][]; steps: Step[]; path: [number, number][];
  selectedIdx: number[]; selected: Meal[]; totalCost: number; totalValue: number; remaining: number;
  visualizationLimited?: boolean;
};

function gcd(a: number, b: number): number { while (b) [a, b] = [b, a % b]; return a; }

/**
 * Main 0/1 Knapsack DP. The answer is computed with a memory-safe 1D pass.
 * A 2D table is generated for the visualization only when it is reasonably sized.
 * This keeps the planner responsive even when users add many meals.
 */
export function solveKnapsack(meals: Meal[], budget: number): Solution {
  const n = meals.length;
  const B = Math.max(0, Math.floor(budget));
  const unit = Math.max(1, meals.reduce((g, m) => gcd(g, m.price), 0));
  const W = Math.floor(B / unit);
  const cols = Array.from({ length: W + 1 }, (_, c) => c * unit);
  const weight = meals.map((m) => Math.floor(m.price / unit));

  // 1D DP for the actual answer and traceback choices.
  const dp = new Array(W + 1).fill(0);
  const took1D = Array.from({ length: n }, () => new Uint8Array(W + 1));
  for (let i = 0; i < n; i++) {
    const wi = weight[i], vi = meals[i].value;
    for (let c = W; c >= wi; c--) {
      const take = vi + dp[c - wi];
      if (take > dp[c]) { dp[c] = take; took1D[i][c] = 1; }
    }
  }

  const selectedIdx: number[] = [];
  let cAnswer = W;
  for (let i = n - 1; i >= 0; i--) {
    if (took1D[i][cAnswer]) { selectedIdx.unshift(i); cAnswer -= weight[i]; }
  }
  const selected = selectedIdx.map((k) => meals[k]);
  const totalCost = selected.reduce((s, m) => s + m.price, 0);
  const totalValue = selected.reduce((s, m) => s + m.value, 0);

  // Visualization guard: 60k cells is enough for classroom demos without making the UI sluggish.
  const MAX_VIS_CELLS = 60000;
  const visualizationLimited = n * (W + 1) > MAX_VIS_CELLS;
  const previewN = visualizationLimited ? Math.min(n, 20) : n;
  const previewW = visualizationLimited ? Math.min(W, 80) : W;
  const previewCols = cols.slice(0, previewW + 1);
  const table: number[][] = Array.from({ length: previewN + 1 }, () => new Array(previewW + 1).fill(0));
  const took: boolean[][] = Array.from({ length: previewN + 1 }, () => new Array(previewW + 1).fill(false));
  const steps: Step[] = [];

  for (let i = 1; i <= previewN; i++) {
    const wi = weight[i - 1], vi = meals[i - 1].value;
    for (let c = 0; c <= previewW; c++) {
      const skip = table[i - 1][c];
      const fits = wi <= c;
      const take = fits ? vi + table[i - 1][c - wi] : null;
      const useTake = take !== null && take > skip;
      table[i][c] = useTake ? take : skip;
      took[i][c] = useTake;
      steps.push({ i, c, budget: previewCols[c], skip, take, takeFrom: fits ? c - wi : null, value: table[i][c], took: useTake });
    }
  }

  const path: [number, number][] = [];
  if (!visualizationLimited) {
    let c = W;
    for (let i = n; i >= 1; i--) {
      path.push([i, c]);
      if (took[i][c]) c -= weight[i - 1];
    }
    path.push([0, c]);
  }

  return {
    budget: B, unit, cols: previewCols, table, took, steps, path, selectedIdx, selected,
    totalCost, totalValue, remaining: B - totalCost, visualizationLimited,
  };
}

export function solveKnapsack1D(meals: Meal[], budget: number) {
  const B = Math.max(0, Math.floor(budget));
  const dp = new Array(B + 1).fill(0);
  let ops = 0;
  for (const meal of meals) for (let b = B; b >= 0; b--) { ops++; if (meal.price <= b) dp[b] = Math.max(dp[b], meal.value + dp[b - meal.price]); }
  return { best: dp[B], ops, arraySize: B + 1 };
}

export function bruteForce(meals: Meal[], budget: number) {
  const n = meals.length;
  if (n > 20) return null;
  let best = 0;
  const total = 1 << n;
  for (let mask = 0; mask < total; mask++) {
    let cost = 0, value = 0;
    for (let k = 0; k < n; k++) if (mask & (1 << k)) { cost += meals[k].price; value += meals[k].value; }
    if (cost <= budget && value > best) best = value;
  }
  return { best, combos: total };
}

/**
 * Returns close alternative plans without enumerating 2^n combinations.
 * We re-solve the DP problem after temporarily removing selected meals. This keeps
 * the feature practical for large meal lists while still producing genuinely valid alternatives.
 */
export function topPlans(meals: Meal[], budget: number, k = 3): Plan[] {
  if (!meals.length || k <= 0) return [];
  const best = solveKnapsack(meals, budget);
  const candidates: Plan[] = [];
  const seen = new Set<string>();
  const add = (idx: number[]) => {
    const key = [...idx].sort((a, b) => a - b).join(",");
    if (seen.has(key) || !key) return;
    const cost = idx.reduce((s, i) => s + meals[i].price, 0);
    const value = idx.reduce((s, i) => s + meals[i].value, 0);
    if (cost <= budget) { seen.add(key); candidates.push({ idx, cost, value }); }
  };

  // One alternative for each selected meal: remove it and re-run DP.
  for (const removed of best.selectedIdx) {
    const remaining = meals.map((m, i) => ({ m, i })).filter((x) => x.i !== removed);
    const solved = solveKnapsack(remaining.map((x) => x.m), budget);
    add(solved.selectedIdx.map((j) => remaining[j].i));
  }

  // Add a few plans that explicitly include strong unselected candidates.
  const unselected = meals.map((m, i) => ({ m, i })).filter((x) => !best.selectedIdx.includes(x.i)).sort((a, b) => b.m.value - a.m.value).slice(0, 8);
  for (const forced of unselected) {
    if (forced.m.price > budget) continue;
    const remaining = meals.map((m, i) => ({ m, i })).filter((x) => x.i !== forced.i);
    const solved = solveKnapsack(remaining.map((x) => x.m), budget - forced.m.price);
    add([forced.i, ...solved.selectedIdx.map((j) => remaining[j].i)]);
  }

  return candidates.sort((a, b) => b.value - a.value || a.cost - b.cost || a.idx.length - b.idx.length).slice(0, k);
}

export const SOURCE_2D = `function knapsack(meals, budget) {
  const n = meals.length;
  const dp = Array.from({ length: n + 1 }, () => Array(budget + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    const { price, value } = meals[i - 1];
    for (let b = 0; b <= budget; b++) {
      dp[i][b] = dp[i - 1][b];
      if (price <= b) dp[i][b] = Math.max(dp[i][b], value + dp[i - 1][b - price]);
    }
  }
  return dp[n][budget];
}`;

export const SOURCE_1D = `function knapsack1D(meals, budget) {
  const dp = Array(budget + 1).fill(0);
  for (const { price, value } of meals) {
    for (let b = budget; b >= price; b--)
      dp[b] = Math.max(dp[b], value + dp[b - price]);
  }
  return dp[budget];
}`;
