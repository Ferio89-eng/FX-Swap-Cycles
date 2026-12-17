import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Info, Loader2, X } from 'lucide-react';
import { CycleSearchResult, SwapCycle } from '../types/swap';
import { formatNumberIt } from '../utils/swapParser';
import { CycleGraph } from './CycleGraph';

interface CyclesRankingProps {
  searchResult: CycleSearchResult;
  isSearching: boolean;
  searchError: string | null;
  canCalculate: boolean;
  hasPairs: boolean;
  pendingSpecCount: number;
  thresholdRaw: string;
  onThresholdChange: (value: string) => void;
  maxLength: number;
  onMaxLengthChange: (value: number) => void;
  selectedIds: ReadonlySet<string>;
  onToggleSelected: (id: string) => void;
  onSelectedIdsChange: (ids: Set<string>) => void;
}

const PAGE_SIZE = 25;

export function cycleMatchesCurrencyFilter(cycle: SwapCycle, rawFilter: string): boolean {
  const curr = rawFilter.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (!curr) return true;
  if (curr.length >= 3) {
    return cycle.currencies.some((c) => c.toUpperCase() === curr);
  }
  return cycle.currencies.some((c) => c.toUpperCase().includes(curr));
}

export const CyclesRanking: React.FC<CyclesRankingProps> = ({
  searchResult,
  isSearching,
  searchError,
  canCalculate,
  hasPairs,
  pendingSpecCount,
  thresholdRaw,
  onThresholdChange,
  maxLength,
  onMaxLengthChange,
  selectedIds,
  onToggleSelected,
  onSelectedIdsChange,
}) => {
  const [lengthFilter, setLengthFilter] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('');
  const [excludeCurrencyFilter, setExcludeCurrencyFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const availableLengths = useMemo(() => {
    const set = new Set<number>();
    for (const c of searchResult.cycles) {
      set.add(c.length);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [searchResult.cycles]);

  const filteredCycles = useMemo(() => {
    const lenNum = lengthFilter === 'all' ? null : Number(lengthFilter);
    const hasInclude = currencyFilter.replace(/[^A-Za-z]/g, '').length > 0;
    const hasExclude = excludeCurrencyFilter.replace(/[^A-Za-z]/g, '').length > 0;

    return searchResult.cycles.filter((cycle) => {
      if (lenNum !== null && cycle.length !== lenNum) {
        return false;
      }
      if (hasInclude && !cycleMatchesCurrencyFilter(cycle, currencyFilter)) {
        return false;
      }
      if (hasExclude && cycleMatchesCurrencyFilter(cycle, excludeCurrencyFilter)) {
        return false;
      }
      return true;
    });
  }, [searchResult.cycles, lengthFilter, currencyFilter, excludeCurrencyFilter]);

  const summaryStats = useMemo(() => {
    if (filteredCycles.length === 0) {
      return {
        count: 0,
        maxWeight: null as number | null,
        maxNodes: null as number | null,
        minNodes: null as number | null,
      };
    }

    let maxWeight = -Infinity;
    let maxNodes = -Infinity;
    let minNodes = Infinity;

    for (const cycle of filteredCycles) {
      if (cycle.totalWeight > maxWeight) maxWeight = cycle.totalWeight;
      if (cycle.length > maxNodes) maxNodes = cycle.length;
      if (cycle.length < minNodes) minNodes = cycle.length;
    }

    return {
      count: filteredCycles.length,
      maxWeight,
      maxNodes,
      minNodes,
    };
  }, [filteredCycles]);

  const totalPages = Math.max(1, Math.ceil(filteredCycles.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [lengthFilter, currencyFilter, excludeCurrencyFilter, searchResult.cycles]);

  const showResults = canCalculate && hasPairs && !isSearching && !searchError;
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCycles.slice(start, start + PAGE_SIZE);
  }, [filteredCycles, safePage]);

  const filteredIds = useMemo(() => filteredCycles.map((cycle) => cycle.id), [filteredCycles]);
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));

  const selectAllFiltered = () => {
    const next = new Set(selectedIds);
    for (const id of filteredIds) next.add(id);
    onSelectedIdsChange(next);
  };

  const clearFiltered = () => {
    const drop = new Set(filteredIds);
    onSelectedIdsChange(new Set([...selectedIds].filter((id) => !drop.has(id))));
  };

  return (
    <section
      id="classifica"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            03. Classifica cicli positivi
          </h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {isSearching ? (
              <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Ricerca cicli in corso...
              </span>
            ) : (
              <>
                <span>
                  <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {filteredCycles.length.toLocaleString('it-IT')}
                  </strong>{' '}
                  cicli visualizzati
                </span>
                {filteredCycles.length !== searchResult.cycles.length && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      su{' '}
                      <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {searchResult.cycles.length.toLocaleString('it-IT')}
                      </strong>{' '}
                      trovati
                    </span>
                  </>
                )}
                {canCalculate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{searchResult.elapsedMs} ms</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Soglia (punti):</span>
            <input
              type="text"
              inputMode="decimal"
              value={thresholdRaw}
              onChange={(e) => onThresholdChange(e.target.value)}
              placeholder="0"
              className="w-24 text-right font-mono tabular-nums px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Lunghezza max:</span>
            <select
              value={String(maxLength)}
              onChange={(e) => onMaxLengthChange(Number(e.target.value))}
              aria-label="Lunghezza massima del ciclo"
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              {[3, 4, 5, 6].map((len) => (
                <option key={len} value={String(len)}>
                  {len} valute
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">N. valute:</span>
            <select
              value={lengthFilter}
              onChange={(e) => {
                setLengthFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="all">Tutte</option>
              {availableLengths.map((len) => (
                <option key={len} value={String(len)}>
                  {len} valute
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <label htmlFor="currency-filter-input" className="whitespace-nowrap">
              Contiene valuta:
            </label>
            <div className="relative flex items-center">
              <input
                id="currency-filter-input"
                type="text"
                value={currencyFilter}
                onChange={(e) => {
                  setCurrencyFilter(e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase());
                  setPage(1);
                }}
                placeholder="es. CHF"
                maxLength={3}
                className="w-24 font-mono uppercase pl-2.5 pr-6 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {currencyFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrencyFilter('');
                    setPage(1);
                  }}
                  aria-label="Cancella filtro valuta"
                  title="Cancella filtro valuta"
                  className="absolute right-1.5 p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <label htmlFor="exclude-currency-filter-input" className="whitespace-nowrap">
              Non contiene valuta:
            </label>
            <div className="relative flex items-center">
              <input
                id="exclude-currency-filter-input"
                type="text"
                value={excludeCurrencyFilter}
                onChange={(e) => {
                  setExcludeCurrencyFilter(e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase());
                  setPage(1);
                }}
                placeholder="es. USD"
                maxLength={3}
                className="w-24 font-mono uppercase pl-2.5 pr-6 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {excludeCurrencyFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setExcludeCurrencyFilter('');
                    setPage(1);
                  }}
                  aria-label="Cancella filtro esclusione valuta"
                  title="Cancella filtro esclusione valuta"
                  className="absolute right-1.5 p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-xs dark:shadow-none flex flex-col justify-between gap-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Numero di cicli positivi trovati
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {showResults
                ? summaryStats.count.toLocaleString('it-IT')
                : '—'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-xs dark:shadow-none flex flex-col justify-between gap-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Punti massimi
            </span>
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                showResults && summaryStats.maxWeight !== null
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {showResults && summaryStats.maxWeight !== null
                ? `${summaryStats.maxWeight >= 0 ? '+' : ''}${formatNumberIt(summaryStats.maxWeight, 2, 4)}`
                : '—'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-xs dark:shadow-none flex flex-col justify-between gap-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Nodi nel ciclo positivo più lungo
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {showResults && summaryStats.maxNodes !== null
                ? summaryStats.maxNodes
                : '—'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-xs dark:shadow-none flex flex-col justify-between gap-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Nodi del ciclo positivo più corto
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {showResults && summaryStats.minNodes !== null
                ? summaryStats.minNodes
                : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
        <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
        <p>
          La classifica somma i punti swap di ogni gamba e si ferma a 6 valute. Spunta i cicli da convertire in valuta di deposito nella sezione sotto.
          {pendingSpecCount > 0 && (
            <> {pendingSpecCount} coppie con specifica da confermare sono escluse.</>
          )}
        </p>
      </div>

      {showResults && filteredCycles.length > 0 && (
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={selectAllFiltered}
            disabled={allFilteredSelected}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Seleziona visibili ({filteredIds.length.toLocaleString('it-IT')})
          </button>
          <button
            type="button"
            onClick={clearFiltered}
            disabled={!filteredIds.some((id) => selectedIds.has(id))}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Deseleziona visibili
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {selectedIds.size.toLocaleString('it-IT')} selezionati
          </span>
        </div>
      )}

      {searchError && (
        <div className="mx-5 mt-4 p-3 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 text-xs text-red-800 dark:text-red-200">
          <strong>Ricerca interrotta:</strong> {searchError}
        </div>
      )}

      {searchResult.isPartial && canCalculate && (
        <div className="mx-5 mt-4 p-3 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong>Ricerca parziale:</strong> il tempo limite è scaduto mentre si enumeravano i cicli da{' '}
            {Math.min(searchResult.maxLengthApplied, searchResult.highestCompleteLength + 1)} valute.
            {searchResult.highestCompleteLength >= 2
              ? ` Fino a ${searchResult.highestCompleteLength} valute l’elenco è completo.`
              : ' Nessuna lunghezza è stata completata.'}{' '}
            I cicli mostrati sono quelli con più punti trovati entro il tempo, non necessariamente i migliori in assoluto.
          </div>
        </div>
      )}

      {!searchResult.isPartial && searchResult.truncatedToTopK && canCalculate && (
        <div className="mx-5 mt-4 p-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-300">
          Ricerca completa fino a {searchResult.maxLengthApplied} valute. In elenco ci sono i {searchResult.topK} cicli con più punti; gli altri sopra soglia non sono mostrati.
        </div>
      )}

      {!hasPairs ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Inserisci almeno una coppia nella tabella superiore per calcolare i cicli semplici con somma punti positiva.
        </div>
      ) : !canCalculate ? (
        <div className="p-8 text-center text-xs text-slate-600 dark:text-slate-300">
          Nessuna coppia utilizzabile. Le righe con errori e i simboli in conflitto restano fuori; le specifiche ancora da confermare anche.
        </div>
      ) : filteredCycles.length === 0 && !isSearching ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Nessun ciclo con somma punti sopra la soglia.
        </div>
      ) : (
        <>
          <div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center whitespace-nowrap">
                    <span className="sr-only">Seleziona</span>
                  </th>
                  <th className="py-2.5 px-3 w-10 text-right whitespace-nowrap">#</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Grafo lineare</th>
                  <th className="py-2.5 px-3 w-14 text-right whitespace-nowrap">Valute</th>
                  <th className="py-2.5 px-3 w-28 text-right whitespace-nowrap">Punti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {pageRows.map((cycle) => {
                  const rank = searchResult.cycles.findIndex((item) => item.id === cycle.id) + 1;
                  const selected = selectedIds.has(cycle.id);

                  return (
                    <tr
                      key={cycle.id}
                      onClick={() => onToggleSelected(cycle.id)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-blue-50/80 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center align-middle" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => onToggleSelected(cycle.id)}
                          aria-label={`Seleziona ciclo ${rank}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-blue-600 accent-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 align-middle">
                        {rank}
                      </td>
                      <td className="py-2.5 px-3 align-middle">
                        <CycleGraph cycle={cycle} unitLabel="punti" />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 align-middle">
                        {cycle.length}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap align-middle">
                        +{formatNumberIt(cycle.totalWeight, 2, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Pagina <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{safePage}</strong> di{' '}
                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Precedente
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                >
                  Successiva
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
