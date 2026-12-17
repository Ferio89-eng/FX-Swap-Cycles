import React from 'react';
import { SwapCycle } from '../types/swap';
import { formatNumberIt } from '../utils/swapParser';

interface CycleGraphProps {
  cycle: SwapCycle;
  unitLabel: string;
}

export const CycleGraph: React.FC<CycleGraphProps> = ({ cycle, unitLabel }) => {
  const startCurrency = cycle.currencies[0];

  return (
    <div className="flex items-center flex-wrap gap-y-2 py-0.5">
      <span className="px-1.5 py-0.5 rounded border border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/50 font-mono text-[10px] font-semibold text-blue-900 dark:text-blue-100 shrink-0 leading-tight">
        {startCurrency}
      </span>
      {cycle.edges.map((edge, edgeIdx) => {
        const isLast = edgeIdx === cycle.edges.length - 1;
        const weightStr = `${edge.weight >= 0 ? '+' : ''}${formatNumberIt(edge.weight, 2, 2)}`;
        const weightColor =
          edge.weight > 0
            ? 'text-emerald-700 dark:text-emerald-400'
            : edge.weight < 0
              ? 'text-red-700 dark:text-red-400'
              : 'text-slate-600 dark:text-slate-400';

        return (
          <React.Fragment key={`${edge.pairSymbol}-${edgeIdx}`}>
            <div
              className="flex flex-col items-center justify-center px-1 min-w-[46px] shrink-0"
              title={`${edge.pairSymbol} · ${edge.direction.toUpperCase()} · ${weightStr} ${unitLabel}`}
            >
              <span
                className={`font-mono tabular-nums text-[10px] font-semibold leading-none mb-0.5 whitespace-nowrap ${weightColor}`}
              >
                {weightStr}
              </span>
              <div className="w-full flex items-center">
                <div className="h-[1px] flex-1 bg-slate-400 dark:bg-slate-500" />
                <svg
                  width="5"
                  height="6"
                  viewBox="0 0 7 8"
                  aria-hidden="true"
                  className="text-slate-500 dark:text-slate-400 shrink-0 fill-current"
                >
                  <path d="M0 0L7 4L0 8Z" />
                </svg>
              </div>
              <span
                className={`font-mono text-[9px] font-semibold tracking-wide leading-none mt-0.5 whitespace-nowrap ${
                  edge.direction === 'long'
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {edge.direction.toUpperCase()}
              </span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold shrink-0 leading-tight ${
                isLast
                  ? 'border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {edge.to}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};
