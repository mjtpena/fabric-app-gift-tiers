import { AppShell } from '@x10/shared/runtime';
import { Callout, Card, PageHeader, Section } from '@x10/shared/ui';

import {
  DEFAULT_NO_REPEAT_YEARS,
  MAX_STRATEGIC,
  MAX_TENURE_YEARS,
  OVER_ALLOCATION_TOLERANCE_PCT,
  SCORE_WEIGHTS,
} from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        <PageHeader title="About Gift Tiers" />

        <Card className="p-5 space-y-3 text-sm text-fg">
          <p>
            <strong>Gift Tiers</strong> scores clients on revenue, strategic value, and tenure, assigns gifting tiers,
            allocates the programme budget to the exact cent with minimum, maximum, and policy-cap clamps, removes
            do-not-gift clients, and prevents repeat gifts across years.
          </p>
        </Card>

        <Section title="Allocation rules &amp; thresholds">
          <Card className="p-5 text-sm space-y-2 text-fg">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Client score:</strong> {SCORE_WEIGHTS.revenue * 100}% revenue percentile +{' '}
                {SCORE_WEIGHTS.strategic * 100}% strategic value (out of {MAX_STRATEGIC}) +{' '}
                {SCORE_WEIGHTS.tenure * 100}% tenure (capped at {MAX_TENURE_YEARS} years).
              </li>
              <li>
                <strong>Water-filling &amp; largest remainder:</strong> budget is distributed proportionally by tier
                weight, clamped to <code>[minPerClient, maxPerClient]</code> and any client <code>policyCap</code>,
                redistributing excluded shares until <code>&Sigma; allocated === budget</code> to the exact cent.
              </li>
              <li>
                <strong>No repeat:</strong> any pick matching a prior-year gift within {DEFAULT_NO_REPEAT_YEARS} years
                (case-insensitive) is blocked and names the year it was last sent.
              </li>
              <li>
                <strong>Utilisation:</strong> picks exceeding a client&apos;s allocation by more than{' '}
                {OVER_ALLOCATION_TOLERANCE_PCT * 100}% require programme owner approval.
              </li>
            </ul>
          </Card>
        </Section>

        <Callout tone="info" title="Policy guidance">
          This application supports corporate gifting allocation and anti-repeat checks; it is not legal, tax, or
          anti-bribery compliance advice.
        </Callout>
      </div>
    </AppShell>
  );
}
