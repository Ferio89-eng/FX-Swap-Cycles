import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  CycleSearchResult,
  LogParseResult,
  PairRow,
} from './types/swap';
import {
  createRowId,
  mergeImportedRows,
  normalizeSymbol,
  parseLocaleNumber,
  specFieldsForSymbol,
  validatePairs,
} from './utils/swapParser';
import { createEmptyCycleSearchResult, DEFAULT_TOP_K, findPositiveCycles } from './utils/cycleFinder';
import { LogImportSection } from './components/LogImportSection';
import { PairsTable } from './components/PairsTable';
import { CyclesRanking } from './components/CyclesRanking';
import { DepositRanking } from './components/DepositRanking';

const EMPTY_SEARCH_RESULT: CycleSearchResult = createEmptyCycleSearchResult();
const SEARCH_DEBOUNCE_MS = 250;

function createEmptyRow(): PairRow {
  return {
    id: createRowId(),
    symbolRaw: '',
    swapLong: '',
    swapShort: '',
    digits: '5',
    digitsCustom: false,
    contractSize: '100000',
    contractCustom: false,
    specNeedsConfirmation: false,
    specConfirmed: true,
    price: '',
  };
}

function applySymbolSpec(row: PairRow, symbolRaw: string): PairRow {
  const norm = normalizeSymbol(symbolRaw);
  if (!norm.isValid) return row;
  const spec = specFieldsForSymbol(symbolRaw);
  const next: PairRow = { ...row, symbolRaw };
  if (!next.digitsCustom) next.digits = spec.digits;
  if (!next.contractCustom) next.contractSize = spec.contractSize;
  next.specNeedsConfirmation = spec.specNeedsConfirmation;
  if (!spec.specNeedsConfirmation) next.specConfirmed = true;
  else if (!next.digitsCustom && !next.contractCustom) next.specConfirmed = false;
  return next;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('swap-analyzer-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignora errori di storage
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const [rows, setRows] = useState<PairRow[]>([]);
  const [thresholdRaw, setThresholdRaw] = useState<string>('0');
  const [maxLength, setMaxLength] = useState<number>(6);
  const [depositCurrency, setDepositCurrency] = useState<string>('EUR');
  const [conversionRates, setConversionRates] = useState<Record<string, string>>({});
  const [searchResult, setSearchResult] = useState<CycleSearchResult>(EMPTY_SEARCH_RESULT);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);

  const validation = useMemo(() => validatePairs(rows), [rows]);

  const parsedThreshold = useMemo(() => {
    const n = parseLocaleNumber(thresholdRaw);
    return n !== null && n > 0 ? n : 0;
  }, [thresholdRaw]);

  const searchSignature = useMemo(() => {
    const pairsKey = validation.validPairs
      .map((p) =>
        [p.symbol, p.base, p.quote, p.swapLong, p.swapShort, p.digits, p.contractSize].join(':')
      )
      .join('|');
    return [pairsKey, parsedThreshold, maxLength].join('#');
  }, [validation.validPairs, parsedThreshold, maxLength]);

  const searchPayloadRef = useRef({
    pairs: validation.validPairs,
    threshold: parsedThreshold,
    maxLength,
    canCalculate: validation.canCalculateCycles,
  });
  searchPayloadRef.current = {
    pairs: validation.validPairs,
    threshold: parsedThreshold,
    maxLength,
    canCalculate: validation.canCalculateCycles,
  };

  useEffect(() => {
    const payload = searchPayloadRef.current;
    requestIdRef.current += 1;
    const reqId = requestIdRef.current;

    if (!payload.canCalculate) {
      workerRef.current?.terminate();
      workerRef.current = null;
      setSearchResult(EMPTY_SEARCH_RESULT);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const request = {
      pairs: payload.pairs,
      threshold: payload.threshold,
      timeLimitMs: 1950,
      maxLength: Math.min(6, payload.maxLength),
      topK: DEFAULT_TOP_K,
      depositCurrency: '',
      conversionRates: {},
    };

    const timer = window.setTimeout(() => {
      if (requestIdRef.current !== reqId) return;
      workerRef.current?.terminate();
      setIsSearching(true);
      setSearchError(null);

      let worker: Worker | null = null;
      try {
        worker = new Worker(new URL('./utils/cycleWorker.ts', import.meta.url), { type: 'module' });
      } catch {
        worker = null;
      }

      if (!worker) {
        try {
          const result = findPositiveCycles(request);
          if (requestIdRef.current === reqId) {
            setSearchResult(result);
            setIsSearching(false);
          }
        } catch (err) {
          if (requestIdRef.current === reqId) {
            setSearchError(err instanceof Error ? err.message : 'Errore imprevisto nella ricerca cicli.');
            setSearchResult(EMPTY_SEARCH_RESULT);
            setIsSearching(false);
          }
        }
        return;
      }

      workerRef.current = worker;
      worker.onmessage = (
        event: MessageEvent<{ requestId: number; result?: CycleSearchResult; error?: string }>
      ) => {
        if (event.data.requestId !== requestIdRef.current) return;
        if (event.data.error || !event.data.result) {
          setSearchError(event.data.error || 'Errore imprevisto nella ricerca cicli.');
          setSearchResult(EMPTY_SEARCH_RESULT);
        } else {
          setSearchResult(event.data.result);
          setSearchError(null);
        }
        setIsSearching(false);
      };
      worker.onerror = () => {
        if (requestIdRef.current !== reqId) return;
        setSearchError('La ricerca cicli si è interrotta per un errore imprevisto.');
        setSearchResult(EMPTY_SEARCH_RESULT);
        setIsSearching(false);
      };
      worker.postMessage({ requestId: reqId, ...request });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [searchSignature]);

  useEffect(() => {
    const live = new Set(searchResult.cycles.map((cycle) => cycle.id));
    setSelectedIds((prev) => {
      const next = new Set([...prev].filter((id) => live.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [searchResult.cycles]);

  const handleAddRow = useCallback(() => {
    setRows((prev) => [createEmptyRow(), ...prev]);
    const el = document.getElementById('coppie');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleUpdateRow = useCallback((id: string, patch: Partial<PairRow>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next: PairRow = { ...row, ...patch };
        if (patch.symbolRaw !== undefined) return applySymbolSpec(next, patch.symbolRaw);
        return next;
      })
    );
  }, []);

  const handleNormalizeRowSymbol = useCallback((id: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const norm = normalizeSymbol(row.symbolRaw);
        if (!norm.isValid) return row;
        return applySymbolSpec({ ...row, symbolRaw: norm.cleaned }, norm.cleaned);
      })
    );
  }, []);

  const handleRemoveRow = useCallback((id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleDeduplicateIdentical = useCallback(() => {
    const drop = new Set<string>();
    for (const group of validation.identicalDuplicates) {
      for (const id of group.rowIds.slice(1)) drop.add(id);
    }
    setRows((prev) => prev.filter((row) => !drop.has(row.id)));
  }, [validation.identicalDuplicates]);

  const handleConfirmSpecs = useCallback((ids: string[]) => {
    const selected = new Set(ids);
    setRows((prev) => prev.map((row) => (selected.has(row.id) ? { ...row, specConfirmed: true } : row)));
  }, []);

  const handleClearAll = useCallback(() => {
    setRows([]);
  }, []);

  const handleImportLog = useCallback((result: LogParseResult, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      setRows(result.uniqueRows);
      return;
    }
    setRows((prev) => mergeImportedRows(prev, result.uniqueRows));
  }, []);

  const handleToggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectedCycles = useMemo(
    () => searchResult.cycles.filter((cycle) => selectedIds.has(cycle.id)),
    [searchResult.cycles, selectedIds]
  );

  const selectedCyclePairIds = useMemo(() => {
    if (selectedCycles.length === 0) return null;
    const ids = new Set<string>();
    for (const cycle of selectedCycles) {
      for (const edge of cycle.edges) ids.add(edge.pairId);
    }
    return ids;
  }, [selectedCycles]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col transition-colors">
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            FX Swap Cycles
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#log" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Log
            </a>
            <a href="#coppie" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Coppie
            </a>
            <a href="#classifica" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Classifica
            </a>
            <a href="#classifica-swap" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Swap
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              className="p-2 text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors shrink-0 cursor-pointer inline-flex items-center justify-center"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleAddRow}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Aggiungi coppia
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Ricerca cicli valutari a swap positivo
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
            Calcolo locale, cicli fino a 6 valute. La prima classifica somma i punti del log. Sui cicli selezionati, la seconda applica i cambi in valuta di deposito e scarica il file .set: i lotti li calcola l’EA.
          </p>
        </div>

        <LogImportSection onImportLog={handleImportLog} />

        <PairsTable
          rows={rows}
          validation={validation}
          selectedCyclePairIds={selectedCyclePairIds}
          onAddRow={handleAddRow}
          onUpdateRow={handleUpdateRow}
          onNormalizeRowSymbol={handleNormalizeRowSymbol}
          onRemoveRow={handleRemoveRow}
          onDeduplicateIdentical={handleDeduplicateIdentical}
          onConfirmSpecs={handleConfirmSpecs}
          onClearAll={handleClearAll}
        />

        <CyclesRanking
          searchResult={searchResult}
          isSearching={isSearching}
          searchError={searchError}
          canCalculate={validation.canCalculateCycles}
          hasPairs={rows.length > 0}
          pendingSpecCount={validation.pendingSpecs.length}
          thresholdRaw={thresholdRaw}
          onThresholdChange={setThresholdRaw}
          maxLength={maxLength}
          onMaxLengthChange={setMaxLength}
          selectedIds={selectedIds}
          onToggleSelected={handleToggleSelected}
          onSelectedIdsChange={setSelectedIds}
        />

        <DepositRanking
          selectedCycles={selectedCycles}
          depositCurrency={depositCurrency}
          onDepositCurrencyChange={setDepositCurrency}
          conversionRates={conversionRates}
          onConversionRateChange={(quote, value) =>
            setConversionRates((prev) => ({ ...prev, [quote]: value }))
          }
        />
      </main>
    </div>
  );
}
