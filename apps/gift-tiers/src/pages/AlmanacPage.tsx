import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { checkNoRepeat } from '../domain/rules';
import { addPick } from '../domain/store';
import { useWorkspace } from '../domain/useWorkspace';

export function AlmanacPage() {
  const { store, me } = useApp<Schema>();
  const {
    programme,
    clients,
    allocation,
    historyByClient,
    picksByClient,
    loading,
    error,
    reload,
  } = useWorkspace();

  const [searchParams, setSearchParams] = useSearchParams();
  const visibleClients = useMemo(
    () => (me.isAdmin ? clients : clients.filter((c) => c.ownerSub === me.sub)),
    [clients, me.isAdmin, me.sub],
  );

  const selectedId = searchParams.get('client') ?? visibleClients[0]?.id ?? '';
  const client = visibleClients.find((c) => c.id === selectedId) ?? visibleClients[0] ?? null;

  const [item, setItem] = useState('');
  const [value, setValue] = useState('320');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const clientHistory = useMemo(
    () => (client ? [...(historyByClient.get(client.id) ?? [])].sort((a, b) => b.year - a.year) : []),
    [client, historyByClient],
  );
  const clientPicks = useMemo(
    () => (client ? picksByClient.get(client.id) ?? [] : []),
    [client, picksByClient],
  );
  const allocated = client ? allocation.allocations.get(client.id) ?? 0 : 0;

  const liveRepeat = useMemo(() => {
    if (!programme || !item.trim()) return null;
    return checkNoRepeat(item, clientHistory, programme.year, programme.noRepeatYears);
  }, [programme, item, clientHistory]);

  const handleAddPick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programme || !client) return;
    setFormError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await addPick(store, me, programme, client, allocated, clientHistory, clientPicks, item, Number(value));
      await reload();
      setSavedMsg(`Recorded "${item.trim()}" for ${client.name}.`);
      setItem('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not record gift pick.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <DataState state={{ data: programme, loading, error, reload }}>
        {() => (
          <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
            <PageHeader title="Almanac — Gift history &amp; No-repeat check" />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 p-5 space-y-4">
                <Field htmlFor="alm-client" label="Client">
                  <Select
                    id="alm-client"
                    aria-label="Client"
                    value={client?.id ?? ''}
                    onChange={(e) => {
                      setSearchParams({ client: e.target.value });
                      setFormError(null);
                      setSavedMsg(null);
                    }}
                  >
                    {visibleClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.country}){c.doNotGift ? ' — Do Not Gift' : ''}
                      </option>
                    ))}
                  </Select>
                </Field>

                {client && (
                  <form onSubmit={handleAddPick} className="space-y-4 pt-2 border-t border-border">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Allocated budget</span>
                      <span className="font-mono font-semibold">${allocated.toFixed(2)}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <Field htmlFor="alm-item" label="Gift item">
                          <Input
                            id="alm-item"
                            aria-label="Gift item"
                            value={item}
                            onChange={(e) => setItem(e.target.value)}
                            placeholder="e.g. Murano Glass Carafe"
                            required
                          />
                        </Field>
                      </div>
                      <Field htmlFor="alm-value" label="Value ($)">
                        <Input
                          id="alm-value"
                          aria-label="Gift value"
                          type="number"
                          min="1"
                          step="0.01"
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                          required
                        />
                      </Field>
                    </div>

                    {liveRepeat?.blocked && (
                      <Callout tone="bad" title={`Repeat gift blocked (${liveRepeat.lastYear})`}>
                        &ldquo;{liveRepeat.matchedItem}&rdquo; was sent to {client.name} in {liveRepeat.lastYear}.
                      </Callout>
                    )}

                    {formError && <InlineError error={formError} />}
                    {savedMsg && <div className="text-sm text-accent-11 font-medium">{savedMsg}</div>}

                    <div className="flex justify-end">
                      <Button type="submit" disabled={saving || client.doNotGift}>
                        Record pick
                      </Button>
                    </div>
                  </form>
                )}
              </Card>

              <Section title={`Prior-year gifts (${clientHistory.length})`}>
                {clientHistory.length === 0 ? (
                  <div className="text-sm text-muted">No recorded prior gifts.</div>
                ) : (
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Year</Th>
                          <Th>Item</Th>
                          <Th numeric>Value</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {clientHistory.map((h) => (
                          <Tr key={h.id}>
                            <Td className="font-mono">{h.year}</Td>
                            <Td className="font-medium">{h.item}</Td>
                            <Td numeric>${h.value.toFixed(0)}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                )}

                {clientPicks.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <div className="text-xs font-semibold text-muted uppercase tracking-wide">Current picks</div>
                    {clientPicks.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-sm py-1 border-b border-border">
                        <span>{p.item}</span>
                        <Badge tone="ok">${p.value.toFixed(0)}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Section>
            </div>
          </div>
        )}
      </DataState>
    </AppShell>
  );
}
