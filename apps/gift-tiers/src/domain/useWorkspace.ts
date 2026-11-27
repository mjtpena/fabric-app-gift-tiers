import { useCallback, useMemo } from 'react';

import { useAsync, usePolling } from '@x10/shared/lib';
import { useApp } from '@x10/shared/runtime';

import type { GiftHistory, Pick, Schema } from '../model';
import { allocateBudget, computeClientUtilisation, scoreAndTierClients } from './rules';
import { loadWorkspace } from './store';

export function useWorkspace(pollMs = 5000) {
  const { store } = useApp<Schema>();
  const loader = useCallback(() => loadWorkspace(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, pollMs);

  const derived = useMemo(() => {
    const d = state.data;
    if (!d || !d.programme) {
      return {
        scores: new Map(),
        allocation: {
          feasible: true,
          shortfall: 0,
          totalAllocated: 0,
          allocations: new Map<string, number>(),
          clampedIds: new Set<string>(),
        },
        historyByClient: new Map<string, GiftHistory[]>(),
        picksByClient: new Map<string, Pick[]>(),
        utilByClient: new Map<string, { pickedTotal: number; utilisationPct: number; overByMoreThan10Pct: boolean }>(),
      };
    }

    const scores = scoreAndTierClients(d.clients, d.tiers);
    const allocation = allocateBudget(d.programme, d.clients, scores);

    const historyByClient = new Map<string, GiftHistory[]>();
    for (const h of d.history) {
      const list = historyByClient.get(h.clientId) ?? [];
      list.push(h);
      historyByClient.set(h.clientId, list);
    }

    const picksByClient = new Map<string, Pick[]>();
    for (const p of d.picks) {
      const list = picksByClient.get(p.clientId) ?? [];
      list.push(p);
      picksByClient.set(p.clientId, list);
    }

    const utilByClient = new Map<string, { pickedTotal: number; utilisationPct: number; overByMoreThan10Pct: boolean }>();
    for (const c of d.clients) {
      const alloc = allocation.allocations.get(c.id) ?? 0;
      utilByClient.set(c.id, computeClientUtilisation(alloc, picksByClient.get(c.id) ?? []));
    }

    return { scores, allocation, historyByClient, picksByClient, utilByClient };
  }, [state.data]);

  return {
    ...state,
    programme: state.data?.programme ?? null,
    tiers: state.data?.tiers ?? [],
    clients: state.data?.clients ?? [],
    history: state.data?.history ?? [],
    picks: state.data?.picks ?? [],
    ...derived,
  };
}
