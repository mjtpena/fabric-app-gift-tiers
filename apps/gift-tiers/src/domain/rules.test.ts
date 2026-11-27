import { describe, expect, it } from 'vitest';

import type { Client, GiftHistory, Programme, Tier } from '../model';
import {
  allocateBudget,
  checkNoRepeat,
  computeClientUtilisation,
  computeWhatIf,
  round2,
  scoreAndTierClients,
} from './rules';

const prog: Programme = {
  id: 'prog-1',
  progName: 'Winter Client Gifting',
  year: 2026,
  budget: 40_000,
  minPerClient: 100,
  maxPerClient: 1500,
  noRepeatYears: 3,
  ownerSub: 'admin',
};

const tiers: Tier[] = [
  { id: 't1', programmeId: 'prog-1', ownerSub: 'admin', tierName: 'Crown', minScore: 80, weight: 5 },
  { id: 't2', programmeId: 'prog-1', ownerSub: 'admin', tierName: 'Gallery', minScore: 50, weight: 2.5 },
  { id: 't3', programmeId: 'prog-1', ownerSub: 'admin', tierName: 'Atelier', minScore: 0, weight: 1 },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('AC1: Water-filling allocation property test & infeasible shortfall', () => {
  it('sums to exact budget to the cent across 25 random inputs while respecting min, max, caps & exclusions', () => {
    const rng = mulberry32(6102026);
    for (let trial = 0; trial < 25; trial++) {
      const count = 15 + Math.floor(rng() * 35);
      const clients: Client[] = Array.from({ length: count }, (_, i) => {
        const doNotGift = i % 11 === 0;
        const policyCap = !doNotGift && i % 9 === 0 ? 250 : null;
        return {
          id: `c-${trial}-${i}`,
          programmeId: 'prog-1',
          name: `Client ${i}`,
          revenue: Math.round(20_000 + rng() * 900_000),
          strategic: 1 + Math.floor(rng() * 5),
          tenureYears: Math.floor(rng() * 14),
          country: 'US',
          ownerSub: 'owner-1',
          tierId: null,
          allocated: 0,
          policyCap,
          doNotGift,
          doNotGiftReason: doNotGift ? 'Public sector' : null,
        };
      });

      const eligible = clients.filter((c) => !c.doNotGift && (c.policyCap === null || c.policyCap > 0));
      const minSum = eligible.reduce((s, c) => s + Math.min(100, c.policyCap ?? 1500), 0);
      const maxSum = eligible.reduce((s, c) => s + Math.min(1500, c.policyCap ?? 1500), 0);
      const budget = round2(minSum + rng() * (maxSum - minSum));

      const scores = scoreAndTierClients(clients, tiers);
      const res = allocateBudget({ budget, minPerClient: 100, maxPerClient: 1500 }, clients, scores);

      expect(res.feasible).toBe(true);
      expect(res.shortfall).toBe(0);
      const sum = round2([...res.allocations.values()].reduce((a, b) => a + b, 0));
      expect(sum).toBe(budget);

      for (const c of clients) {
        const alloc = res.allocations.get(c.id) ?? 0;
        if (c.doNotGift) {
          expect(alloc).toBe(0);
        } else {
          const cap = c.policyCap !== null ? Math.min(1500, c.policyCap) : 1500;
          expect(alloc).toBeGreaterThanOrEqual(Math.min(100, cap));
          expect(alloc).toBeLessThanOrEqual(cap);
        }
      }
    }
  });

  it('reports exact shortfall when budget < sum of minimums', () => {
    const clients: Client[] = Array.from({ length: 10 }, (_, i) => ({
      id: `c-${i}`,
      programmeId: 'prog-1',
      name: `Client ${i}`,
      revenue: 100_000,
      strategic: 3,
      tenureYears: 5,
      country: 'UK',
      ownerSub: 'owner-1',
      tierId: null,
      allocated: 0,
      policyCap: null,
      doNotGift: false,
      doNotGiftReason: null,
    }));
    const scores = scoreAndTierClients(clients, tiers);
    const res = allocateBudget({ budget: 750, minPerClient: 100, maxPerClient: 1500 }, clients, scores);
    expect(res.feasible).toBe(false);
    expect(res.shortfall).toBe(250);
  });
});

describe('AC2: No-repeat gift rule within 3 years', () => {
  const history: GiftHistory[] = [
    { id: 'h1', clientId: 'c1', ownerSub: 'o1', year: 2024, item: 'Vintage Bordeaux Hamper', value: 450 },
    { id: 'h2', clientId: 'c1', ownerSub: 'o1', year: 2022, item: 'Cashmere Throw', value: 300 },
  ];

  it('blocks a repeat within 3 years (case-insensitive) and names the year', () => {
    const hit = checkNoRepeat('  vintage bordeaux hamper ', history, 2026, 3);
    expect(hit.blocked).toBe(true);
    expect(hit.lastYear).toBe(2024);
  });

  it('allows an item sent more than 3 years ago', () => {
    const ok = checkNoRepeat('Cashmere Throw', history, 2026, 3);
    expect(ok.blocked).toBe(false);
  });
});

describe('Rule 4 & Rule 5: Utilisation and What-if', () => {
  it('flags picks exceeding allocation by > 10%', () => {
    const u = computeClientUtilisation(500, [
      { id: 'p1', clientId: 'c1', ownerSub: 'o1', item: 'Crystal Decanter', value: 560, decidedAt: '2026-11-20' },
    ]);
    expect(u.overByMoreThan10Pct).toBe(true);
    expect(u.utilisationPct).toBe(112);
  });

  it('computes pure what-if deltas when tier cut-off changes', () => {
    const clients: Client[] = [
      { id: 'c1', programmeId: 'prog-1', name: 'Alpha', revenue: 500_000, strategic: 5, tenureYears: 8, country: 'US', ownerSub: 'o1', tierId: null, allocated: 0, policyCap: null, doNotGift: false, doNotGiftReason: null },
      { id: 'c2', programmeId: 'prog-1', name: 'Beta', revenue: 250_000, strategic: 3, tenureYears: 5, country: 'UK', ownerSub: 'o1', tierId: null, allocated: 0, policyCap: null, doNotGift: false, doNotGiftReason: null },
      { id: 'c3', programmeId: 'prog-1', name: 'Gamma', revenue: 100_000, strategic: 2, tenureYears: 2, country: 'FR', ownerSub: 'o1', tierId: null, allocated: 0, policyCap: null, doNotGift: false, doNotGiftReason: null },
    ];
    const draftTiers = tiers.map((t) => (t.tierName === 'Crown' ? { ...t, minScore: 45 } : t));
    const diff = computeWhatIf({ ...prog, budget: 2000 }, clients, tiers, draftTiers);
    expect(diff.feasible).toBe(true);
    expect(diff.movedCount).toBeGreaterThan(0);
    expect(diff.deltas.length).toBeGreaterThan(0);
  });
});
