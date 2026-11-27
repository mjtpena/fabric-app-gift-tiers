import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { Client, GiftHistory, Pick, Programme, Schema, Tier } from '../model';
import { OVER_ALLOCATION_TOLERANCE_PCT } from './config';
import { allocateBudget, checkNoRepeat, scoreAndTierClients } from './rules';

export class RuleError extends Error {
  readonly category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface GiftTiersWorkspace {
  programme: Programme | null;
  tiers: Tier[];
  clients: Client[];
  history: GiftHistory[];
  picks: Pick[];
}

export async function loadWorkspace(store: DataStore<Schema>): Promise<GiftTiersWorkspace> {
  const [programmes, tiers, clients, history, picks] = await Promise.all([
    store.repo('Programme').list(),
    store.repo('Tier').list(),
    store.repo('Client').list(),
    store.repo('GiftHistory').list(),
    store.repo('Pick').list(),
  ]);
  return {
    programme: programmes[0] ?? null,
    tiers: [...tiers].sort((a, b) => b.minScore - a.minScore),
    clients: [...clients].sort((a, b) => b.revenue - a.revenue),
    history,
    picks,
  };
}

export async function addPick(
  store: DataStore<Schema>,
  actor: Person,
  programme: Programme,
  client: Client,
  allocated: number,
  clientHistory: GiftHistory[],
  existingPicks: Pick[],
  item: string,
  value: number,
): Promise<Pick> {
  if (!actor.isAdmin && client.ownerSub !== actor.sub) {
    throw new PermissionError('You can only record gift picks for your own clients.');
  }
  if (client.doNotGift) {
    throw new RuleError(`${client.name} is marked Do Not Gift (${client.doNotGiftReason ?? 'policy'}).`);
  }
  const trimmed = item.trim();
  if (trimmed.length < 3 || trimmed.length > 80) {
    throw new RuleError('Gift item must be between 3 and 80 characters.');
  }
  if (value <= 0) throw new RuleError('Gift value must be positive.');

  // Rule 3: No repeat within noRepeatYears
  const repeat = checkNoRepeat(trimmed, clientHistory, programme.year, programme.noRepeatYears);
  if (repeat.blocked) {
    throw new RuleError(
      `Repeat gift blocked: "${repeat.matchedItem}" was already sent to ${client.name} in ${repeat.lastYear} (within ${programme.noRepeatYears} years).`,
    );
  }

  // Rule 4: >10% over allocation requires programme owner
  const newTotal = existingPicks.reduce((s, p) => s + p.value, 0) + value;
  if (allocated > 0 && newTotal > allocated * (1 + OVER_ALLOCATION_TOLERANCE_PCT) && !actor.isAdmin) {
    throw new PermissionError(
      `Exceeds ${client.name}'s allocation by more than 10%. Only the programme owner can approve this pick.`,
    );
  }

  return store.repo('Pick').create({
    clientId: client.id,
    ownerSub: client.ownerSub,
    item: trimmed,
    value,
    decidedAt: new Date().toISOString().slice(0, 10),
  });
}

export async function saveTierCutoffs(
  store: DataStore<Schema>,
  actor: Person,
  programme: Programme,
  draftTiers: Tier[],
  clients: Client[],
): Promise<void> {
  if (!actor.isAdmin) {
    throw new PermissionError('Only the programme owner can update tier cut-offs.');
  }
  const scores = scoreAndTierClients(clients, draftTiers);
  const alloc = allocateBudget(programme, clients, scores);
  if (!alloc.feasible) {
    throw new RuleError(`Budget is infeasible: short by $${alloc.shortfall.toFixed(2)}.`);
  }
  const tierRepo = store.repo('Tier');
  for (const t of draftTiers) {
    await tierRepo.update(t.id, { minScore: t.minScore, weight: t.weight });
  }
  const clientRepo = store.repo('Client');
  for (const c of clients) {
    const sc = scores.get(c.id);
    const nextAlloc = alloc.allocations.get(c.id) ?? 0;
    await clientRepo.update(c.id, {
      tierId: sc?.tierId ?? null,
      allocated: nextAlloc,
    });
  }
}
