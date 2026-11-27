import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { Client, Schema, Tier } from './model';
import { allocateBudget, round2, scoreAndTierClients } from './domain/rules';

function mulberry32(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLIENT_NAMES = [
  'Meridian Logistics', 'Northstar Maritime', 'Vanguard BioLabs', 'Alder & Finch', 'Solstice Energy',
  'Kestrel Aviation', 'Harbourview Capital', 'Cinder & Loom', 'Cobalt Rail', 'Pinnacle Robotics',
  'Bramble & Pine', 'Silverline Freight', 'Oakhaven Health', 'Veridian Grid', 'Linden Architecture',
  'Summit Photonics', 'Tidewater Marine', 'Crestwood Foods', 'Aurelia Textiles', 'Redwood Analytics',
  'Bayside Municipal', 'Cascadia Water Authority', 'Beacon Transit', 'Crown Civic Trust',
  'Halcyon Ventures', 'Ironwood Foundry', 'Marigold Media', 'Saffron Hospitality', 'Quartz Telecom',
  'Driftwood Studios', 'Emberstone Mining', 'Fairwind Renewables', 'Granite Insurance', 'Hawthorn Legal',
  'Juniper Pharma', 'Keystone Materials', 'Larkspur Retail', 'Monarch Packaging', 'Nimbus Cloudworks',
  'Osprey Marine', 'Palisade Security', 'Quarry Logistics', 'Riverbend Agri', 'Sequoia Labs',
  'Thistle & Rye', 'Upland Timber', 'Valiant Motors', 'Westgate Financial', 'Zephyr Acoustics',
  'Boreal Fisheries', 'Cedarbrook Realty', 'Davenport Textiles', 'Evergreen Mobility', 'Foxglove Bio',
];

const GIFT_CATALOG = [
  'Single Malt Reserve',
  'Artisan Chocolate Coffret',
  'Cashmere Travel Throw',
  'Murano Glass Carafe',
  'Leather Folio & Pen',
  'Specialty Tea Chest',
  'Champagne Brut Magnum',
  'Olive Oil & Truffle Set',
  'Merino Wool Scarf',
  'Porcelain Espresso Duo',
  'Botanical Candle Trio',
  'Hardcover Architecture Monograph',
];

const COUNTRIES = ['US', 'UK', 'FR', 'DE', 'CA', 'SG', 'JP', 'AU'];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const adminSub = ctx.personas[0]?.sub ?? 'demo-admin';
  const amA = ctx.personas[1]?.sub ?? 'demo-am-a';
  const amB = ctx.personas[2]?.sub ?? 'demo-am-b';
  const rng = mulberry32(6102026);
  const year = ctx.now.getUTCFullYear();

  const programme = await store.repo('Programme').create({
    progName: `${year} Client Gifting Programme`,
    year,
    budget: 40_000,
    minPerClient: 100,
    maxPerClient: 1500,
    noRepeatYears: 3,
    ownerSub: adminSub,
  });

  const tierSpecs = [
    { tierName: 'Crown', minScore: 82, weight: 5.5 },
    { tierName: 'Salons', minScore: 66, weight: 3.4 },
    { tierName: 'Gallery', minScore: 48, weight: 2.0 },
    { tierName: 'Atelier', minScore: 30, weight: 1.2 },
    { tierName: 'Studio', minScore: 0, weight: 0.7 },
  ];

  const tiers: Tier[] = [];
  for (const ts of tierSpecs) {
    tiers.push(
      await store.repo('Tier').create({
        programmeId: programme.id,
        ownerSub: adminSub,
        tierName: ts.tierName,
        minScore: ts.minScore,
        weight: ts.weight,
      }),
    );
  }

  // 54 clients: 4 do-not-gift (public sector indices 20..23), 2 policy-capped (indices 10, 11)
  const clients: Client[] = [];
  for (let i = 0; i < 54; i++) {
    const doNotGift = i >= 20 && i <= 23;
    const policyCap = i === 10 ? 250 : i === 11 ? 350 : null;
    const ownerSub = i % 3 === 0 ? adminSub : i % 2 === 0 ? amA : amB;
    const revenue = Math.round(60_000 + Math.pow(rng(), 1.4) * 1_800_000);
    const strategic = 1 + Math.floor(rng() * 5);
    const tenureYears = 1 + Math.floor(rng() * 12);
    clients.push(
      await store.repo('Client').create({
        programmeId: programme.id,
        name: CLIENT_NAMES[i],
        revenue,
        strategic,
        tenureYears,
        country: COUNTRIES[i % COUNTRIES.length],
        ownerSub,
        tierId: null,
        allocated: 0,
        policyCap,
        doNotGift,
        doNotGiftReason: doNotGift ? 'Public-sector zero-gift policy' : null,
      }),
    );
  }

  // Score & allocate exact $40,000
  const scores = scoreAndTierClients(clients, tiers);
  const alloc = allocateBudget(programme, clients, scores);
  for (const c of clients) {
    const sc = scores.get(c.id);
    const allocated = alloc.allocations.get(c.id) ?? 0;
    c.tierId = sc?.tierId ?? null;
    c.allocated = allocated;
    await store.repo('Client').update(c.id, { tierId: c.tierId, allocated });
  }

  // 130 gift history rows over the prior 3 years
  let histCount = 0;
  for (let i = 0; i < clients.length && histCount < 130; i++) {
    const c = clients[i];
    if (c.doNotGift) continue;
    const yearsBack = [1, 2, 3];
    for (const dy of yearsBack) {
      if (histCount >= 130) break;
      if (dy === 3 && rng() < 0.35) continue;
      const item = GIFT_CATALOG[(i + dy * 3) % GIFT_CATALOG.length];
      await store.repo('GiftHistory').create({
        clientId: c.id,
        ownerSub: c.ownerSub,
        year: year - dy,
        item,
        value: round2(180 + Math.floor(rng() * 700)),
      });
      histCount += 1;
    }
  }

  // 31 picks (including 2 over allocation by >10%)
  const eligible = clients.filter((c) => !c.doNotGift);
  const decidedAt = ctx.now.toISOString().slice(0, 10);
  for (let i = 0; i < 31 && i < eligible.length; i++) {
    const c = eligible[i];
    const isOver = i === 1 || i === 2;
    const value = isOver
      ? round2(c.allocated * 1.18)
      : round2(Math.max(80, c.allocated * (0.78 + rng() * 0.2)));
    // Pick an item not in their recent history
    const item = GIFT_CATALOG[(i + 5) % GIFT_CATALOG.length];
    await store.repo('Pick').create({
      clientId: c.id,
      ownerSub: c.ownerSub,
      item,
      value,
      decidedAt,
    });
  }
}
