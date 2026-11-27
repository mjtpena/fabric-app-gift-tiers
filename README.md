# Gift Tiers

Score clients on revenue, strategic value, and tenure, set gifting tiers, allocate the programme budget to the exact cent with minimum, maximum, and policy-cap clamps, remove do-not-gift clients, and stop repeat gifts across years.

![Screenshot](apps/gift-tiers/docs/screenshot.png)


## This repository

```text
apps/gift-tiers/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

Corporate gifting programmes drift when account managers lobby ad-hoc, public-sector clients slip onto gift lists, and top clients receive the same gift three years in a row.

Gift Tiers enforces five deterministic rules:
1. **Scoring & tiers:** `score = 0.60 × revenuePercentile + 0.25 × (strategic / 5) × 100 + 0.15 × (min(tenure, 10) / 10) × 100`. Each client lands in the highest tier with `minScore ≤ score`.
2. **Water-filling allocation:** `raw = budget × weight / Σweight`, clamped to `[minPerClient, maxPerClient]` and `≤ policyCap`, excluding `doNotGift` clients and redistributing their share. Cents are assigned by **largest remainder** so `Σ allocated === budget` to the exact cent; infeasible budgets report the exact shortfall.
3. **No repeat:** any pick matching a prior-year gift (case-insensitive) within `noRepeatYears` (3) is blocked and names the year it was last sent.
4. **Utilisation:** picks exceeding a client's allocation by more than 10% require the programme owner.
5. **What-if:** changing tier cut-offs previews winners and losers purely before saving.

## What it looks like

The home centrepiece is a **Parisian marble-and-brass étagère** (SVG): a turned brass central spindle with tiered marble trays stepping wider from Crown at the top to Studio at the base. Every eligible client is a wrapped gift token standing on its tier shelf, sized by its clamped allocation, lit by utilisation, haloed in amber when over allocation, and tagged beneath with prior-year ribbon markers.

- **Lenses (`1`–`5`):** Tier, Unpicked, Clamps, Over-budget, Account mgr.
- **View as (`V`):** Programme owner or Account manager.
- **Tools:** **Observatory** (tier cut-offs & what-if), **Almanac** (client history & no-repeat pick entry), **Ephemeris** (allocation ledger & CSV), and **About**.
- **Fallbacks:** Pure SVG (works identically with `?nowebgl`), `prefers-reduced-motion` support, and a full accessible List view.

## Prerequisites

- Microsoft Fabric Apps workload enabled in a workspace on a capacity.
- Workspace Edit permission to deploy.
- Node.js 20+.

## Run locally

```bash
npm install
npm run dev --workspace=@x10/gift-tiers
```

- `npm run dev` runs in demo mode on port `5292` with deterministic seed data and a persona switcher.
- `npm run dev:fabric` connects to a live Fabric workspace via Rayfin.

## Deploy

```bash
cd apps/gift-tiers
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -- --admin-email you@org.com
```

## How it works

| Entity | Purpose | Row-level security |
| --- | --- | --- |
| `Programme` | Year, budget, min/max, no-repeat window | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `Tier` | Tier name, minScore, budget weight | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `Client` | Revenue, strategic, tenure, policyCap, doNotGift | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `GiftHistory` | Prior-year gifts per client | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |
| `Pick` | Current-year gift selection | Read all authenticated; write `claims.sub.eq(item.ownerSub)` |

## Known limits

- Programme owner overrides (>10% over-allocation) and no-repeat checks are enforced in `src/domain/store.ts` in addition to GraphQL RLS.
- This application supports gifting allocation and anti-repeat checks; it is not legal or anti-bribery compliance advice.

## Later

- Direct vendor catalogue integration and automated dispatch tracking.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 6.10 – Gift Tiers

**Blurb:** Managing a $40,000 client gifting budget across dozens of accounts shouldn't be a spreadsheet tug-of-war. Built by Datachain Consulting for AI at Work, Gift Tiers displays every eligible client on a Parisian marble-and-brass étagère sized by exact water-filled allocation to the cent. Preview tier cut-off changes in the Observatory before saving, exclude public-sector do-not-gift accounts automatically, block three-year repeat gifts in the Almanac, and export the final ledger from the Ephemeris.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
