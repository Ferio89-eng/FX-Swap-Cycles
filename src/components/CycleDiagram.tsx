import React from 'react';
import { resolveMarketWatchEdge } from '../data/marketWatch';
import { CycleEdgeInput, ValidationResult } from '../types/cycle';
import { normalizeCurrencyCode } from '../utils/cycleCalculator';

interface CycleDiagramProps {
  edges: CycleEdgeInput[];
  validation: ValidationResult;
  isDark?: boolean;
}

export const CycleDiagram: React.FC<CycleDiagramProps> = ({
  edges,
  validation,
  isDark = false,
}) => {
  const n = edges.length;

  if (n === 0) {
    return null;
  }

  // Per cicli compatti (N <= 12) disegniamo un grafo circolare SVG proporzionato
  if (n <= 12) {
    const width = 520;
    const height = 300;
    const cx = width / 2;
    const cy = height / 2;
    const rx = n <= 3 ? 115 : 155;
    const ry = n <= 3 ? 88 : 104;

    const nodes = edges.map((edge, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
        label: normalizeCurrencyCode(edge.from) || '—',
        edge,
        index: i,
      };
    });

    const arrowValidColor = isDark ? '#60a5fa' : '#1d4ed8';
    const arrowErrorColor = isDark ? '#f87171' : '#dc2626';
    const badgeFill = isDark ? '#0f172a' : '#ffffff';
    const badgeBorderValid = isDark ? '#334155' : '#e2e8f0';
    const badgeBorderError = isDark ? '#991b1b' : '#fecaca';
    const badgeTextValid = isDark ? '#cbd5e1' : '#334155';
    const badgeTextError = isDark ? '#fca5a5' : '#b91c1c';
    const firstNodeFill = isDark ? '#2563eb' : '#0f172a';
    const otherNodeFill = isDark ? '#1e293b' : '#ffffff';
    const otherNodeStroke = isDark ? '#475569' : '#cbd5e1';
    const otherNodeText = isDark ? '#f1f5f9' : '#0f172a';

    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Struttura del ciclo
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {n} {n === 1 ? 'arco' : 'archi'}
          </span>
        </div>
        <div className="w-full flex justify-center">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full max-w-[520px] h-auto"
            role="img"
            aria-label="Diagramma del ciclo delle valute"
          >
            <defs>
              <marker
                id="arrow-valid"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={arrowValidColor} />
              </marker>
              <marker
                id="arrow-error"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={arrowErrorColor} />
              </marker>
            </defs>

            {nodes.map((node, i) => {
              const next = nodes[(i + 1) % n];
              const edge = node.edge;
              const hasRowError = Boolean(validation.rowErrors[edge.id]);
              const endCode = normalizeCurrencyCode(edge.to);
              const nextStartCode = normalizeCurrencyCode(next.edge.from);
              const chainMatch = Boolean(endCode && nextStartCode && endCode === nextStartCode);

              const dx = next.x - node.x;
              const dy = next.y - node.y;
              const dist = Math.hypot(dx, dy) || 1;
              const nodeRadius = 24;
              const pad = nodeRadius + 5;

              const mx = (node.x + next.x) / 2;
              const my = (node.y + next.y) / 2;
              const nx = -dy / dist;
              const ny = dx / dist;
              const curveOffset = n === 2 ? 42 : 18;
              const ctrlX = mx + nx * curveOffset;
              const ctrlY = my + ny * curveOffset;

              const sx = node.x + (dx / dist) * pad;
              const sy = node.y + (dy / dist) * pad;
              const ex = next.x - (dx / dist) * (pad + 3);
              const ey = next.y - (dy / dist) * (pad + 3);

              const labelX = 0.25 * sx + 0.5 * ctrlX + 0.25 * ex;
              const labelY = 0.25 * sy + 0.5 * ctrlY + 0.25 * ey;

              const strokeColor = hasRowError || !chainMatch ? arrowErrorColor : arrowValidColor;
              const markerId = hasRowError || !chainMatch ? 'url(#arrow-error)' : 'url(#arrow-valid)';

              return (
                <g key={edge.id}>
                  <path
                    d={`M ${sx} ${sy} Q ${ctrlX} ${ctrlY} ${ex} ${ey}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.75"
                    strokeDasharray={chainMatch ? undefined : '4 3'}
                    markerEnd={markerId}
                  />
                  <rect
                    x={labelX - 24}
                    y={labelY - 10}
                    width="48"
                    height="20"
                    rx="4"
                    fill={badgeFill}
                    stroke={hasRowError ? badgeBorderError : badgeBorderValid}
                    strokeWidth="1"
                  />
                  <text
                    x={labelX}
                    y={labelY + 3.5}
                    textAnchor="middle"
                    className="font-mono text-[10px] font-medium"
                    fill={hasRowError ? badgeTextError : badgeTextValid}
                  >
                    {(() => {
                      const resolved = resolveMarketWatchEdge(edge.from, edge.to);
                      if (!resolved) return '—';
                      return resolved.direction === 'long' ? 'LONG' : 'SHORT';
                    })()}
                  </text>
                </g>
              );
            })}

            {nodes.map((node, i) => {
              const hasErr = Boolean(validation.rowErrors[node.edge.id]);
              const isFirst = i === 0;
              return (
                <g key={`node-${node.edge.id}`}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={24}
                    fill={isFirst ? firstNodeFill : otherNodeFill}
                    stroke={hasErr ? arrowErrorColor : isFirst ? firstNodeFill : otherNodeStroke}
                    strokeWidth={hasErr ? '2' : '1.5'}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    className="font-mono text-[12px] font-semibold"
                    fill={isFirst ? '#ffffff' : otherNodeText}
                  >
                    {node.label.slice(0, 6)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  // Per cicli estesi (13 <= N <= 50), catena lineare avvolgibile ad alta leggibilità
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 transition-colors">
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Catena delle valute
        </h3>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {n} archi
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs">
        {edges.map((edge, idx) => {
          const from = normalizeCurrencyCode(edge.from) || '—';
          const to = normalizeCurrencyCode(edge.to) || '—';
          const nextStart = normalizeCurrencyCode(edges[(idx + 1) % n].from);
          const broken = Boolean(to && nextStart && to !== nextStart);
          const rowErr = Boolean(validation.rowErrors[edge.id]);

          return (
            <div key={edge.id} className="flex items-center gap-1.5">
              <span
                className={`font-mono px-2 py-1 rounded border ${
                  idx === 0
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600 font-semibold'
                    : rowErr
                    ? 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {idx + 1}. {from} → {to} (
                {(() => {
                  const resolved = resolveMarketWatchEdge(edge.from, edge.to);
                  if (!resolved) return '—';
                  return resolved.direction === 'long' ? 'L' : 'S';
                })()}
                )
              </span>
              {idx < n - 1 && (
                <span className={broken ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-400 dark:text-slate-500'}>
                  {broken ? '≠' : '→'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
