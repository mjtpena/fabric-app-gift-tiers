import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  useHotkeys,
  ViewAsSwitch,
  ViewToggle,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { useWorkspace } from '../domain/useWorkspace';
import { EtagereSvg, type EtagereLens } from '../etagere/EtagereSvg';

const LENSES: Array<{ value: EtagereLens; label: string; key: string }> = [
  { value: 'tier', label: 'Tier', key: '1' },
  { value: 'utilisation', label: 'Unpicked', key: '2' },
  { value: 'clamps', label: 'Clamps', key: '3' },
  { value: 'repeats', label: 'Over-budget', key: '4' },
  { value: 'owner', label: 'Account mgr', key: '5' },
];

const VIEW_MODES = [
  { value: 'owner', label: 'Programme owner' },
  { value: 'am', label: 'Account manager' },
];

export function HomePage() {
  const { me } = useApp<Schema>();
  const {
    programme,
    tiers,
    clients,
    scores,
    allocation,
    historyByClient,
    utilByClient,
    loading,
    error,
    reload,
  } = useWorkspace();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<EtagereLens>('tier');
  const [viewAs, setViewAs] = useState<string>(me.isAdmin ? 'owner' : 'am');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // AC4: Account manager sees only their clients; programme owner sees all
  const visibleClients = useMemo(() => {
    if (!me.isAdmin || viewAs === 'am') {
      return clients.filter((c) => c.ownerSub === me.sub);
    }
    return clients;
  }, [clients, me.isAdmin, me.sub, viewAs]);

  useHotkeys({
    '1': () => setLens('tier'),
    '2': () => setLens('utilisation'),
    '3': () => setLens('clamps'),
    '4': () => setLens('repeats'),
    '5': () => setLens('owner'),
    v: () => setViewAs((cur) => (cur === 'owner' ? 'am' : 'owner')),
    Escape: () => setSelectedId(null),
  });

  const todayItems = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; severity: 'warn' | 'bad' | 'info' }> = [];

    const overList = visibleClients.filter((c) => utilByClient.get(c.id)?.overByMoreThan10Pct);
    for (const c of overList.slice(0, 2)) {
      const u = utilByClient.get(c.id)!;
      items.push({
        id: c.id,
        title: `${c.name} over allocation (${u.utilisationPct}%)`,
        detail: `Picked $${u.pickedTotal.toFixed(0)} vs $${(allocation.allocations.get(c.id) ?? 0).toFixed(0)}`,
        severity: 'warn',
      });
    }

    const unpickedVip = visibleClients.find(
      (c) => !c.doNotGift && (utilByClient.get(c.id)?.pickedTotal ?? 0) === 0 && (scores.get(c.id)?.score ?? 0) >= 65,
    );
    if (unpickedVip) {
      items.push({
        id: unpickedVip.id,
        title: `Unpicked VIP: ${unpickedVip.name}`,
        detail: `$${(allocation.allocations.get(unpickedVip.id) ?? 0).toFixed(2)} ready to assign`,
        severity: 'info',
      });
    }

    const clamped = visibleClients.find((c) => c.policyCap !== null);
    if (clamped) {
      items.push({
        id: clamped.id,
        title: `Policy cap on ${clamped.name}`,
        detail: `Capped at $${clamped.policyCap} by client policy`,
        severity: 'info',
      });
    }

    const doNotGiftCount = visibleClients.filter((c) => c.doNotGift).length;
    if (doNotGiftCount > 0) {
      items.push({
        id: 'dng',
        title: `${doNotGiftCount} do-not-gift exclusions`,
        detail: 'Share redistributed to eligible clients',
        severity: 'info',
      });
    }

    return items.slice(0, 5);
  }, [visibleClients, utilByClient, allocation.allocations, scores]);

  const selectedClient = selectedId ? visibleClients.find((c) => c.id === selectedId) ?? null : null;
  const selectedScore = selectedClient ? scores.get(selectedClient.id) : null;
  const selectedAlloc = selectedClient ? allocation.allocations.get(selectedClient.id) ?? 0 : 0;
  const selectedUtil = selectedClient ? utilByClient.get(selectedClient.id) : null;
  const selectedHistory = selectedClient ? historyByClient.get(selectedClient.id) ?? [] : [];

  const legendItems = [
    { label: 'Picked gift', color: '#3a7cb0' },
    { label: 'Unpicked allocation', color: '#b8d0e4' },
    { label: 'Over allocation (>10%)', color: '#c97a16' },
    { label: 'Prior-year ribbon tags', color: '#b28735' },
  ];

  return (
    <AppShell immersive>
      <DataState state={{ data: programme, loading, error, reload }}>
        {() => (
          <StagePage
            label="Parisian étagère"
            view={view}
            title={programme?.progName ?? 'Gift Tiers'}
            meta={`$${allocation.totalAllocated.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} allocated across ${visibleClients.filter((c) => !c.doNotGift).length} eligible clients · ${tiers.length} tiers`}
            breadcrumb={[
              { label: 'Étagère', onClick: () => setSelectedId(null) },
              ...(selectedClient ? [{ label: selectedClient.name }] : []),
            ]}
            topRight={<ViewToggle value={view} onChange={setView} stageLabel="Étagère" glass={view === 'stage'} />}
            lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as EtagereLens)} />}
            legend={<Legend title="Tokens" items={legendItems} collapsible />}
            bottomRight={
              me.isAdmin ? <ViewAsSwitch options={VIEW_MODES} value={viewAs} onChange={setViewAs} /> : undefined
            }
            side={
              <TodayPanel
                bare
                items={todayItems}
                activeId={selectedId ?? undefined}
                onSelect={(item) => {
                  if (item.id !== 'dng') setSelectedId(item.id);
                }}
              />
            }
            sideCount={todayItems.length}
            stage={
              <div className="relative w-full h-full flex items-center justify-center w-[calc(100%-var(--side-w,0px))]">
                <EtagereSvg
                  tiers={tiers}
                  clients={visibleClients}
                  scores={scores}
                  allocations={allocation.allocations}
                  clampedIds={allocation.clampedIds}
                  historyByClient={historyByClient}
                  utilByClient={utilByClient}
                  lens={lens}
                  selectedId={selectedId}
                  onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
                />

                {selectedClient && (
                  <FloatingPanel
                    className="absolute bottom-16 left-4 z-20 w-80 max-w-[calc(100vw-2rem)] p-4 space-y-2.5"
                    data-testid="client-inspector"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-fg">{selectedClient.name}</div>
                        <div className="text-xs text-muted">
                          {selectedScore?.tierName ?? '—'} tier · Score {selectedScore?.score.toFixed(1)} · {selectedClient.country}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="text-xs text-muted hover:text-fg px-1.5 py-0.5"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono">
                      <span className="text-muted">Allocated</span>
                      <span className="text-right font-semibold">${selectedAlloc.toFixed(2)}</span>
                      <span className="text-muted">Picked</span>
                      <span className="text-right">${(selectedUtil?.pickedTotal ?? 0).toFixed(2)}</span>
                      <span className="text-muted">Utilisation</span>
                      <span className="text-right">{(selectedUtil?.utilisationPct ?? 0).toFixed(0)}%</span>
                      <span className="text-muted">Prior gifts</span>
                      <span className="text-right">{selectedHistory.length}</span>
                    </div>

                    {selectedUtil?.overByMoreThan10Pct && (
                      <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                        Exceeds allocation by more than 10% (programme owner approval required).
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <Link
                        to={`/almanac?client=${selectedClient.id}`}
                        className="text-xs text-accent-11 hover:underline"
                      >
                        Open in Almanac
                      </Link>
                    </div>
                  </FloatingPanel>
                )}
              </div>
            }
            list={
              <div className="p-4 sm:p-6">
                <TableWrap>
                  <Table data-testid="etagere-list-table">
                    <thead>
                      <Tr>
                        <Th>Client</Th>
                        <Th>Country</Th>
                        <Th>Tier</Th>
                        <Th numeric>Score</Th>
                        <Th numeric>Allocated</Th>
                        <Th numeric>Picked</Th>
                        <Th>Status</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {visibleClients.map((c) => {
                        const sc = scores.get(c.id);
                        const alloc = allocation.allocations.get(c.id) ?? 0;
                        const util = utilByClient.get(c.id);
                        return (
                          <Tr key={c.id} data-client-id={c.id}>
                            <Td className="font-medium">{c.name}</Td>
                            <Td>{c.country}</Td>
                            <Td>{c.doNotGift ? 'Excluded' : sc?.tierName ?? '—'}</Td>
                            <Td numeric>{(sc?.score ?? 0).toFixed(1)}</Td>
                            <Td numeric className="font-semibold">${alloc.toFixed(2)}</Td>
                            <Td numeric>${(util?.pickedTotal ?? 0).toFixed(2)}</Td>
                            <Td>
                              <Badge
                                tone={
                                  c.doNotGift
                                    ? 'neutral'
                                    : util?.overByMoreThan10Pct
                                      ? 'warn'
                                      : (util?.pickedTotal ?? 0) > 0
                                        ? 'ok'
                                        : 'info'
                                }
                              >
                                {c.doNotGift
                                  ? 'Do not gift'
                                  : util?.overByMoreThan10Pct
                                    ? 'Over >10%'
                                    : (util?.pickedTotal ?? 0) > 0
                                      ? 'Picked'
                                      : 'Unpicked'}
                              </Badge>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
        )}
      </DataState>
    </AppShell>
  );
}
