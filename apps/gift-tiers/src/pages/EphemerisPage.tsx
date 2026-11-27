import { useMemo } from 'react';

import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  DataState,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { buildEphemerisCsv } from '../domain/rules';
import { useWorkspace } from '../domain/useWorkspace';

export function EphemerisPage() {
  const { me } = useApp<Schema>();
  const { programme, clients, scores, allocation, picksByClient, utilByClient, loading, error, reload } =
    useWorkspace();

  const visibleClients = useMemo(
    () => (me.isAdmin ? clients : clients.filter((c) => c.ownerSub === me.sub)),
    [clients, me.isAdmin, me.sub],
  );

  const csvText = useMemo(
    () => buildEphemerisCsv(visibleClients, scores, allocation.allocations, picksByClient),
    [visibleClients, scores, allocation.allocations, picksByClient],
  );

  const handleDownload = () => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gift-tiers-ephemeris-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <DataState state={{ data: programme, loading, error, reload }}>
        {() => (
          <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
            <PageHeader
              title="Ephemeris — Allocation ledger"
              actions={
                <Button size="sm" onClick={handleDownload}>
                  Download CSV
                </Button>
              }
            />

            <StatStrip>
              <Stat label="Programme budget" value={`$${(programme?.budget ?? 0).toLocaleString()}`} />
              <Stat label="Allocated" value={`$${allocation.totalAllocated.toFixed(2)}`} />
              <Stat label="Clients shown" value={String(visibleClients.length)} />
              <Stat label="Clamped" value={String(allocation.clampedIds.size)} />
            </StatStrip>

            <TableWrap>
              <Table>
                <thead>
                  <Tr>
                    <Th>Client</Th>
                    <Th>Country</Th>
                    <Th>Tier</Th>
                    <Th numeric>Score</Th>
                    <Th numeric>Allocated</Th>
                    <Th numeric>Picked</Th>
                    <Th>Policy</Th>
                  </Tr>
                </thead>
                <tbody>
                  {visibleClients.map((c) => {
                    const sc = scores.get(c.id);
                    const alloc = allocation.allocations.get(c.id) ?? 0;
                    const util = utilByClient.get(c.id);
                    return (
                      <Tr key={c.id}>
                        <Td className="font-medium">{c.name}</Td>
                        <Td>{c.country}</Td>
                        <Td>{c.doNotGift ? 'Excluded' : sc?.tierName ?? '—'}</Td>
                        <Td numeric>{(sc?.score ?? 0).toFixed(1)}</Td>
                        <Td numeric className="font-semibold">${alloc.toFixed(2)}</Td>
                        <Td numeric>${(util?.pickedTotal ?? 0).toFixed(2)}</Td>
                        <Td>
                          {c.doNotGift ? (
                            <Badge tone="neutral">Do not gift</Badge>
                          ) : c.policyCap !== null ? (
                            <Badge tone="info">Cap ${c.policyCap}</Badge>
                          ) : (
                            <span className="text-muted text-xs">Standard</span>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          </div>
        )}
      </DataState>
    </AppShell>
  );
}
