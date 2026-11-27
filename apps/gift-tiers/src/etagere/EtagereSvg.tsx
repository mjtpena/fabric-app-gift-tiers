import { useMemo } from 'react';

import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { Client, GiftHistory, Tier } from '../model';
import type { ScoredClient } from '../domain/rules';

export type EtagereLens = 'tier' | 'utilisation' | 'clamps' | 'repeats' | 'owner';

interface EtagereSvgProps {
  tiers: Tier[];
  clients: Client[];
  scores: Map<string, ScoredClient>;
  allocations: Map<string, number>;
  clampedIds: Set<string>;
  historyByClient: Map<string, GiftHistory[]>;
  utilByClient: Map<string, { pickedTotal: number; utilisationPct: number; overByMoreThan10Pct: boolean }>;
  lens: EtagereLens;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function EtagereSvg({
  tiers,
  clients,
  scores,
  allocations,
  clampedIds,
  historyByClient,
  utilByClient,
  lens,
  selectedId,
  onSelect,
}: EtagereSvgProps) {
  const reduced = useReducedMotion();
  const colors = useThemeColors();

  const palette = useMemo(() => {
    const isDark = colors.dark;
    return {
      bgTop: isDark ? '#0f1722' : '#f4f7fa',
      bgBottom: isDark ? '#162232' : '#e6eef5',
      brassLight: isDark ? '#e4c47a' : '#d8b263',
      brassMid: isDark ? '#b89242' : '#b28735',
      brassDark: isDark ? '#7a5e25' : '#7b5c1e',
      marbleTop: isDark ? '#2a384a' : '#fcfdfe',
      marbleEdge: isDark ? '#1c2736' : '#d5e0ea',
      marbleVein: isDark ? 'rgba(180,210,240,0.12)' : 'rgba(110,140,170,0.16)',
      tokenUnpicked: isDark ? '#2b4059' : '#b8d0e4',
      tokenPicked: isDark ? '#5894c4' : '#3a7cb0',
      tokenRibbon: isDark ? '#e6c880' : '#c6993d',
      amber: isDark ? '#f0a830' : '#c97a16',
      ink: isDark ? '#e8f0f8' : '#132233',
      muted: isDark ? '#8ba2ba' : '#53687e',
    };
  }, [colors]);

  const sortedTiers = useMemo(() => [...tiers].sort((a, b) => b.minScore - a.minScore), [tiers]);

  // Group eligible clients onto their tier shelves
  const shelves = useMemo(() => {
    return sortedTiers.map((tier, idx) => {
      const items = clients
        .filter((c) => !c.doNotGift && scores.get(c.id)?.tierId === tier.id)
        .sort((a, b) => (allocations.get(b.id) ?? 0) - (allocations.get(a.id) ?? 0));
      return { tier, idx, items };
    });
  }, [sortedTiers, clients, scores, allocations]);

  const maxAlloc = useMemo(() => {
    let m = 1500;
    for (const v of allocations.values()) if (v > m) m = v;
    return m;
  }, [allocations]);

  const W = 1040;
  const H = 600;
  const cx = W / 2;
  const tierCount = Math.max(shelves.length, 1);
  const topY = 108;
  const bottomY = 528;
  const stepY = tierCount > 1 ? (bottomY - topY) / (tierCount - 1) : 0;

  return (
    <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 select-none">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-full max-h-[680px]"
        role="img"
        aria-label={`Parisian brass and marble étagère displaying ${clients.filter((c) => !c.doNotGift).length} clients across ${shelves.length} gifting tiers`}
        data-testid="etagere-svg"
      >
        <defs>
          <linearGradient id="etagere-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.bgTop} />
            <stop offset="100%" stopColor={palette.bgBottom} />
          </linearGradient>
          <linearGradient id="brass-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={palette.brassDark} />
            <stop offset="35%" stopColor={palette.brassLight} />
            <stop offset="65%" stopColor={palette.brassMid} />
            <stop offset="100%" stopColor={palette.brassDark} />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width={W} height={H} rx="14" fill="url(#etagere-bg)" />

        {/* Turned brass central spindle & finial crown */}
        <g>
          <rect x={cx - 5} y="46" width="10" height={bottomY - 12} rx="2" fill="url(#brass-grad)" />
          <circle cx={cx} cy="36" r="11" fill="url(#brass-grad)" />
          <ellipse cx={cx} cy="52" rx="14" ry="4" fill="url(#brass-grad)" />
          {/* Pedestal foot */}
          <path
            d={`M ${cx - 88} ${bottomY + 34} Q ${cx - 52} ${bottomY + 12} ${cx - 12} ${bottomY + 12} L ${cx + 12} ${bottomY + 12} Q ${cx + 52} ${bottomY + 12} ${cx + 88} ${bottomY + 34} Z`}
            fill="url(#brass-grad)"
          />
          <rect x={cx - 98} y={bottomY + 34} width="196" height="8" rx="3" fill={palette.brassDark} />
        </g>

        {/* Tiered marble trays stepping wider from top to bottom */}
        {shelves.map(({ tier, idx, items }) => {
          const y = topY + idx * stepY;
          const trayW = 340 + (idx / Math.max(1, tierCount - 1)) * 540;
          const leftX = cx - trayW / 2;
          const rightX = cx + trayW / 2;

          // Distribute wrapped gift tokens across the marble tray
          const usableW = trayW - 56;
          const n = Math.max(items.length, 1);
          const slotW = usableW / n;

          return (
            <g key={tier.id}>
              {/* Brass collar around spindle */}
              <ellipse cx={cx} cy={y + 12} rx="16" ry="5" fill="url(#brass-grad)" />

              {/* Marble tray surface & bevel */}
              <rect
                x={leftX}
                y={y}
                width={trayW}
                height="10"
                rx="4"
                fill={palette.marbleTop}
                stroke={palette.marbleEdge}
                strokeWidth="1.2"
              />
              <rect x={leftX + 6} y={y + 9} width={trayW - 12} height="4" rx="2" fill={palette.marbleEdge} />
              {/* Subtle brass rim */}
              <line x1={leftX + 4} y1={y + 1} x2={rightX - 4} y2={y + 1} stroke={palette.brassMid} strokeWidth="1" opacity="0.65" />

              {/* Tier label on left edge */}
              <text
                x={leftX - 12}
                y={y + 7}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill={palette.ink}
              >
                {tier.tierName}
              </text>
              <text
                x={rightX + 12}
                y={y + 7}
                textAnchor="start"
                fontSize="10"
                fontFamily="var(--font-mono, monospace)"
                fill={palette.muted}
              >
                ≥{tier.minScore} ({items.length})
              </text>

              {/* Wrapped gift tokens standing on the marble tray */}
              {items.map((c, ci) => {
                const alloc = allocations.get(c.id) ?? 0;
                const util = utilByClient.get(c.id);
                const picked = (util?.pickedTotal ?? 0) > 0;
                const over = util?.overByMoreThan10Pct ?? false;
                const clamped = clampedIds.has(c.id);
                const histCount = historyByClient.get(c.id)?.length ?? 0;
                const isSelected = selectedId === c.id;

                // Size proportional to clamped allocation
                const sizeFactor = Math.max(0.35, Math.min(1, Math.sqrt(alloc / maxAlloc)));
                const tokW = Math.max(14, Math.min(slotW - 6, 14 + sizeFactor * 26));
                const tokH = Math.max(16, 16 + sizeFactor * 34);
                const tx = leftX + 28 + ci * slotW + (slotW - tokW) / 2;
                const ty = y - tokH;

                let dimmed = false;
                if (lens === 'utilisation' && picked) dimmed = true;
                if (lens === 'clamps' && !clamped) dimmed = true;
                if (lens === 'repeats' && !over) dimmed = true;
                if (isSelected) dimmed = false;

                return (
                  <g
                    key={c.id}
                    opacity={dimmed ? 0.25 : 1}
                    style={{
                      cursor: 'pointer',
                      transition: reduced ? undefined : 'opacity 180ms ease',
                    }}
                    onClick={() => onSelect(c.id)}
                    data-testid={`client-token-${c.id}`}
                    data-allocated={alloc.toFixed(2)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${c.name}: $${alloc.toFixed(2)} allocated, ${tier.tierName} tier${over ? ', over allocation' : ''}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(c.id);
                      }
                    }}
                  >
                    {/* Over-allocation / alert amber halo */}
                    {(over || isSelected) && (
                      <rect
                        x={tx - 3}
                        y={ty - 3}
                        width={tokW + 6}
                        height={tokH + 5}
                        rx="4"
                        fill="none"
                        stroke={over ? palette.amber : palette.brassLight}
                        strokeWidth="2"
                      />
                    )}

                    {/* Gift box body */}
                    <rect
                      x={tx}
                      y={ty}
                      width={tokW}
                      height={tokH}
                      rx="2.5"
                      fill={picked ? palette.tokenPicked : palette.tokenUnpicked}
                      stroke={palette.marbleEdge}
                      strokeWidth="0.8"
                    />

                    {/* Vertical & horizontal ribbon */}
                    <rect
                      x={tx + tokW / 2 - 1.5}
                      y={ty}
                      width="3"
                      height={tokH}
                      fill={over ? palette.amber : palette.tokenRibbon}
                      opacity={picked ? 0.95 : 0.55}
                    />
                    <rect
                      x={tx}
                      y={ty + tokH * 0.36}
                      width={tokW}
                      height="2.5"
                      fill={over ? palette.amber : palette.tokenRibbon}
                      opacity={picked ? 0.95 : 0.55}
                    />

                    {/* Tiny bow crown */}
                    <path
                      d={`M ${tx + tokW / 2} ${ty} C ${tx + tokW / 2 - 5} ${ty - 6} ${tx + tokW / 2 - 8} ${ty - 2} ${tx + tokW / 2} ${ty} C ${tx + tokW / 2 + 5} ${ty - 6} ${tx + tokW / 2 + 8} ${ty - 2} ${tx + tokW / 2} ${ty}`}
                      fill="none"
                      stroke={palette.tokenRibbon}
                      strokeWidth="1.2"
                    />

                    {/* Tiny hanging ribbon tag beneath tray edge for prior-year history */}
                    {histCount > 0 && (
                      <line
                        x1={tx + tokW / 2}
                        y1={y + 13}
                        x2={tx + tokW / 2}
                        y2={y + 13 + Math.min(12, histCount * 4)}
                        stroke={palette.brassMid}
                        strokeWidth="1.2"
                        opacity="0.7"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
