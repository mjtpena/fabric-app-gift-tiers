import type { Client, GiftHistory, Pick, Programme, Tier } from '../model';
import {
  MAX_STRATEGIC,
  MAX_TENURE_YEARS,
  OVER_ALLOCATION_TOLERANCE_PCT,
  SCORE_WEIGHTS,
} from './config';

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface ScoredClient {
  clientId: string;
  revenuePercentile: number;
  score: number;
  tierId: string | null;
  tierName: string;
  weight: number;
}

/** Rule 1: Score clients on revenue percentile (60%), strategic (25%), tenure (15%) and assign highest matching tier. */
export function scoreAndTierClients(
  clients: Client[],
  tiers: Tier[],
  weights = SCORE_WEIGHTS,
): Map<string, ScoredClient> {
  const sortedTiers = [...tiers].sort((a, b) => b.minScore - a.minScore);
  const sortedRevs = [...clients].map((c) => c.revenue).sort((a, b) => a - b);
  const n = sortedRevs.length;

  const result = new Map<string, ScoredClient>();
  for (const c of clients) {
    // Percentile rank 0..100
    let rank = 0;
    if (n > 1) {
      let less = 0;
      let equal = 0;
      for (const r of sortedRevs) {
        if (r < c.revenue) less += 1;
        else if (r === c.revenue) equal += 1;
      }
      rank = ((less + 0.5 * (equal - 1)) / (n - 1)) * 100;
    } else if (n === 1) {
      rank = 100;
    }
    const strategicScore = (Math.max(0, Math.min(MAX_STRATEGIC, c.strategic)) / MAX_STRATEGIC) * 100;
    const tenureScore = (Math.min(Math.max(0, c.tenureYears), MAX_TENURE_YEARS) / MAX_TENURE_YEARS) * 100;
    const score = round2(
      weights.revenue * rank + weights.strategic * strategicScore + weights.tenure * tenureScore,
    );

    const matched = sortedTiers.find((t) => score >= t.minScore) ?? sortedTiers[sortedTiers.length - 1] ?? null;
    result.set(c.id, {
      clientId: c.id,
      revenuePercentile: round2(rank),
      score,
      tierId: matched?.id ?? null,
      tierName: matched?.tierName ?? 'Unassigned',
      weight: matched?.weight ?? 1,
    });
  }
  return result;
}

export interface AllocationResult {
  feasible: boolean;
  shortfall: number;
  totalAllocated: number;
  allocations: Map<string, number>;
  clampedIds: Set<string>;
}

/**
 * Rule 2: Water-filling allocation with [min, max] and policyCap clamping, exclusions,
 * and largest-remainder cent rounding so Σ allocated === budget to the exact cent.
 */
export function allocateBudget(
  programme: { budget: number; minPerClient: number; maxPerClient: number },
  clients: Client[],
  scores: Map<string, ScoredClient>,
): AllocationResult {
  const budgetCents = Math.round(programme.budget * 100);
  const allocations = new Map<string, number>();
  const clampedIds = new Set<string>();

  type ActiveItem = {
    id: string;
    weight: number;
    minCents: number;
    maxCents: number;
    fixedCents: number | null;
  };

  const active: ActiveItem[] = [];
  let sumMinCents = 0;
  let sumMaxCents = 0;

  for (const c of clients) {
    const excluded = c.doNotGift || (c.policyCap !== null && c.policyCap <= 0);
    if (excluded) {
      allocations.set(c.id, 0);
      continue;
    }
    const cap = c.policyCap !== null ? Math.min(programme.maxPerClient, c.policyCap) : programme.maxPerClient;
    const effMin = Math.min(programme.minPerClient, cap);
    const minCents = Math.round(effMin * 100);
    const maxCents = Math.round(cap * 100);
    const weight = Math.max(0.0001, scores.get(c.id)?.weight ?? 1);
    sumMinCents += minCents;
    sumMaxCents += maxCents;
    active.push({ id: c.id, weight, minCents, maxCents, fixedCents: null });
  }

  if (budgetCents < sumMinCents) {
    for (const item of active) allocations.set(item.id, 0);
    return {
      feasible: false,
      shortfall: round2((sumMinCents - budgetCents) / 100),
      totalAllocated: 0,
      allocations,
      clampedIds,
    };
  }

  // If budget >= sumMaxCents, every eligible client gets their cap
  if (budgetCents >= sumMaxCents) {
    for (const item of active) {
      allocations.set(item.id, round2(item.maxCents / 100));
      clampedIds.add(item.id);
    }
    return {
      feasible: true,
      shortfall: 0,
      totalAllocated: round2(sumMaxCents / 100),
      allocations,
      clampedIds,
    };
  }

  // Iterative water-filling in continuous cents
  let remainingCents = budgetCents;
  for (let iter = 0; iter < active.length + 2; iter++) {
    const free = active.filter((a) => a.fixedCents === null);
    if (free.length === 0) break;
    const sumW = free.reduce((s, a) => s + a.weight, 0);
    let newlyFixed = false;
    for (const item of free) {
      const raw = (remainingCents * item.weight) / sumW;
      if (raw < item.minCents) {
        item.fixedCents = item.minCents;
        remainingCents -= item.minCents;
        clampedIds.add(item.id);
        newlyFixed = true;
      } else if (raw > item.maxCents) {
        item.fixedCents = item.maxCents;
        remainingCents -= item.maxCents;
        clampedIds.add(item.id);
        newlyFixed = true;
      }
    }
    if (!newlyFixed) break;
  }

  // Largest-remainder cent distribution among remaining free items
  const free = active.filter((a) => a.fixedCents === null);
  const sumW = free.reduce((s, a) => s + a.weight, 0);

  const exactFloats = free.map((item) => {
    const exact = sumW > 0 ? (remainingCents * item.weight) / sumW : 0;
    const floored = Math.min(item.maxCents, Math.max(item.minCents, Math.floor(exact)));
    return { item, floored, remainder: exact - floored };
  });

  let allocatedCents =
    active.reduce((s, a) => s + (a.fixedCents ?? 0), 0) +
    exactFloats.reduce((s, e) => s + e.floored, 0);
  let diffCents = budgetCents - allocatedCents;

  // Distribute leftover cents by largest remainder while respecting [minCents, maxCents]
  if (diffCents > 0) {
    const byRem = [...exactFloats].sort((a, b) => b.remainder - a.remainder);
    for (const e of byRem) {
      if (diffCents <= 0) break;
      if (e.floored < e.item.maxCents) {
        e.floored += 1;
        diffCents -= 1;
      }
    }
  } else if (diffCents < 0) {
    const byRem = [...exactFloats].sort((a, b) => a.remainder - b.remainder);
    for (const e of byRem) {
      if (diffCents >= 0) break;
      if (e.floored > e.item.minCents) {
        e.floored -= 1;
        diffCents += 1;
      }
    }
  }

  let totalCents = 0;
  for (const item of active) {
    if (item.fixedCents !== null) {
      allocations.set(item.id, round2(item.fixedCents / 100));
      totalCents += item.fixedCents;
    }
  }
  for (const e of exactFloats) {
    allocations.set(e.item.id, round2(e.floored / 100));
    totalCents += e.floored;
  }

  return {
    feasible: true,
    shortfall: 0,
    totalAllocated: round2(totalCents / 100),
    allocations,
    clampedIds,
  };
}

export interface RepeatCheck {
  blocked: boolean;
  lastYear: number | null;
  matchedItem: string | null;
}

/** Rule 3: No repeat within noRepeatYears (case-insensitive). */
export function checkNoRepeat(
  item: string,
  history: GiftHistory[],
  programmeYear: number,
  noRepeatYears: number,
): RepeatCheck {
  const norm = item.trim().toLowerCase();
  if (!norm) return { blocked: false, lastYear: null, matchedItem: null };
  const minYear = programmeYear - noRepeatYears;
  const matches = history
    .filter((h) => h.year >= minYear && h.year < programmeYear && h.item.trim().toLowerCase() === norm)
    .sort((a, b) => b.year - a.year);
  if (matches.length > 0) {
    return { blocked: true, lastYear: matches[0].year, matchedItem: matches[0].item };
  }
  return { blocked: false, lastYear: null, matchedItem: null };
}

/** Rule 4: Utilisation & over-allocation check (>10% requires programme owner). */
export function computeClientUtilisation(
  allocated: number,
  picks: Pick[],
): { pickedTotal: number; utilisationPct: number; overByMoreThan10Pct: boolean } {
  const pickedTotal = round2(picks.reduce((s, p) => s + p.value, 0));
  const utilisationPct = allocated > 0 ? round2((pickedTotal / allocated) * 100) : pickedTotal > 0 ? 100 : 0;
  const overByMoreThan10Pct = allocated > 0 && pickedTotal > allocated * (1 + OVER_ALLOCATION_TOLERANCE_PCT);
  return { pickedTotal, utilisationPct, overByMoreThan10Pct };
}

export interface WhatIfDelta {
  clientId: string;
  name: string;
  oldTierName: string;
  newTierName: string;
  oldAllocated: number;
  newAllocated: number;
  delta: number;
}

/** Rule 5: Pure what-if diff when tier cut-offs change. */
export function computeWhatIf(
  programme: Programme,
  clients: Client[],
  currentTiers: Tier[],
  draftTiers: Tier[],
): { feasible: boolean; shortfall: number; deltas: WhatIfDelta[]; movedCount: number } {
  const curScores = scoreAndTierClients(clients, currentTiers);
  const curAlloc = allocateBudget(programme, clients, curScores);

  const newScores = scoreAndTierClients(clients, draftTiers);
  const newAlloc = allocateBudget(programme, clients, newScores);

  const deltas: WhatIfDelta[] = [];
  let movedCount = 0;

  for (const c of clients) {
    const oldTierName = curScores.get(c.id)?.tierName ?? '—';
    const newTierName = newScores.get(c.id)?.tierName ?? '—';
    const oldAllocated = curAlloc.allocations.get(c.id) ?? 0;
    const newAllocated = newAlloc.allocations.get(c.id) ?? 0;
    const delta = round2(newAllocated - oldAllocated);
    if (oldTierName !== newTierName) movedCount += 1;
    if (delta !== 0 || oldTierName !== newTierName) {
      deltas.push({
        clientId: c.id,
        name: c.name,
        oldTierName,
        newTierName,
        oldAllocated,
        newAllocated,
        delta,
      });
    }
  }

  deltas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { feasible: newAlloc.feasible, shortfall: newAlloc.shortfall, deltas, movedCount };
}

/** Build Ephemeris CSV export matching exact allocations. */
export function buildEphemerisCsv(
  clients: Client[],
  scores: Map<string, ScoredClient>,
  allocations: Map<string, number>,
  picksByClient: Map<string, Pick[]>,
): string {
  const header = ['Client', 'Country', 'Score', 'Tier', 'Allocated', 'Picked', 'Utilisation%', 'DoNotGift'].join(',');
  const esc = (v: string | number | boolean) => {
    const s = String(v);
    return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = clients.map((c) => {
    const sc = scores.get(c.id);
    const alloc = allocations.get(c.id) ?? 0;
    const util = computeClientUtilisation(alloc, picksByClient.get(c.id) ?? []);
    return [
      c.name,
      c.country,
      (sc?.score ?? 0).toFixed(1),
      sc?.tierName ?? '—',
      alloc.toFixed(2),
      util.pickedTotal.toFixed(2),
      util.utilisationPct.toFixed(1),
      c.doNotGift ? 'Yes' : 'No',
    ]
      .map(esc)
      .join(',');
  });
  return [header, ...rows].join('\n');
}
