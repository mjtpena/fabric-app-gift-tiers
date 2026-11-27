import { useEffect, useMemo, useState } from 'react';

import { AdminOnly, AppShell, useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  InlineError,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import type { Schema, Tier } from '../model';
import { SCORE_WEIGHTS } from '../domain/config';
import { computeWhatIf } from '../domain/rules';
import { saveTierCutoffs } from '../domain/store';
import { useWorkspace } from '../domain/useWorkspace';

export function ObservatoryPage() {
  const { store, me } = useApp<Schema>();
  const { programme, tiers, clients, loading, error, reload } = useWorkspace();

  const [draftTiers, setDraftTiers] = useState<Tier[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftTiers(tiers.map((t) => ({ ...t })));
  }, [tiers]);

  const isDirty = useMemo(() => {
    if (draftTiers.length !== tiers.length) return false;
    return draftTiers.some((dt, idx) => dt.minScore !== tiers[idx]?.minScore || dt.weight !== tiers[idx]?.weight);
  }, [draftTiers, tiers]);

  const whatIf = useMemo(() => {
    if (!programme || draftTiers.length === 0) return null;
    return computeWhatIf(programme, clients, tiers, draftTiers);
  }, [programme, clients, tiers, draftTiers]);

  const updateDraft = (id: string, patch: Partial<Tier>) => {
    setSavedMsg(null);
    setSaveError(null);
    setDraftTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleConfirmSave = async () => {
    if (!programme) return;
    setSaving(true);
    setSaveError(null);
    setSavedMsg(null);
    try {
      await saveTierCutoffs(store, me, programme, draftTiers, clients);
      await reload();
      setSavedMsg('Saved new tier cut-offs and updated allocations.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save tier cut-offs.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <DataState state={{ data: programme, loading, error, reload }}>
        {() => (
          <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
            <PageHeader title="Observatory — Tier cut-offs &amp; What-if" />

            <StatStrip>
              <Stat label="Revenue weight" value={`${SCORE_WEIGHTS.revenue * 100}%`} />
              <Stat label="Strategic weight" value={`${SCORE_WEIGHTS.strategic * 100}%`} />
              <Stat label="Tenure weight" value={`${SCORE_WEIGHTS.tenure * 100}%`} />
              <Stat
                label="What-if moved"
                value={String(whatIf?.movedCount ?? 0)}
                hint={isDirty ? 'Unsaved preview' : 'Matches saved'}
              />
            </StatStrip>

            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-fg">Tier cut-offs &amp; weights (pure what-if)</h2>
                <AdminOnly>
                  <div className="flex gap-2">
                    {isDirty && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDraftTiers(tiers.map((t) => ({ ...t })))}
                      >
                        Reset
                      </Button>
                    )}
                    <Button size="sm" onClick={handleConfirmSave} disabled={!isDirty || saving}>
                      Confirm &amp; save
                    </Button>
                  </div>
                </AdminOnly>
              </div>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Tier</Th>
                      <Th numeric>Min score (0–100)</Th>
                      <Th numeric>Budget weight</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {draftTiers.map((t) => (
                      <Tr key={t.id}>
                        <Td className="font-medium">{t.tierName}</Td>
                        <Td numeric>
                          <Input
                            aria-label={`${t.tierName} min score`}
                            type="number"
                            min="0"
                            max="100"
                            className="w-24 ml-auto text-right font-mono"
                            value={t.minScore}
                            onChange={(e) => updateDraft(t.id, { minScore: Number(e.target.value) })}
                          />
                        </Td>
                        <Td numeric>
                          <Input
                            aria-label={`${t.tierName} weight`}
                            type="number"
                            step="0.1"
                            min="0.1"
                            className="w-24 ml-auto text-right font-mono"
                            value={t.weight}
                            onChange={(e) => updateDraft(t.id, { weight: Number(e.target.value) })}
                          />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>

              {whatIf && !whatIf.feasible && (
                <Callout tone="bad" title="Infeasible budget">
                  Budget is short by ${whatIf.shortfall.toFixed(2)} to cover minimum allocations.
                </Callout>
              )}

              {saveError && <InlineError error={saveError} />}
              {savedMsg && <div className="text-sm text-accent-11 font-medium">{savedMsg}</div>}
            </Card>

            {whatIf && whatIf.deltas.length > 0 && (
              <Section title={`What-if winners & losers (${whatIf.deltas.length} clients affected)`}>
                <TableWrap>
                  <Table data-testid="whatif-deltas-table">
                    <thead>
                      <Tr>
                        <Th>Client</Th>
                        <Th>Tier change</Th>
                        <Th numeric>Current</Th>
                        <Th numeric>Draft</Th>
                        <Th numeric>Delta</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {whatIf.deltas.slice(0, 15).map((d) => (
                        <Tr key={d.clientId}>
                          <Td className="font-medium">{d.name}</Td>
                          <Td>
                            {d.oldTierName === d.newTierName ? (
                              <span className="text-muted">{d.oldTierName}</span>
                            ) : (
                              <span>
                                {d.oldTierName} &rarr; <strong>{d.newTierName}</strong>
                              </span>
                            )}
                          </Td>
                          <Td numeric>${d.oldAllocated.toFixed(2)}</Td>
                          <Td numeric>${d.newAllocated.toFixed(2)}</Td>
                          <Td numeric>
                            <Badge tone={d.delta > 0 ? 'ok' : d.delta < 0 ? 'warn' : 'neutral'}>
                              {d.delta >= 0 ? `+$${d.delta.toFixed(2)}` : `-$${Math.abs(d.delta).toFixed(2)}`}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            )}
          </div>
        )}
      </DataState>
    </AppShell>
  );
}
