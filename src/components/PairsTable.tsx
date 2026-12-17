import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Search, AlertTriangle, RotateCcw } from 'lucide-react';
import { PairRow, PairsValidationResult } from '../types/swap';
import { normalizeSymbol } from '../utils/swapParser';

interface PairsTableProps {
  rows: PairRow[];
  validation: PairsValidationResult;
  selectedCyclePairIds: Set<string> | null;
  onAddRow: () => void;
  onUpdateRow: (id: string, patch: Partial<PairRow>) => void;
  onNormalizeRowSymbol: (id: string) => void;
  onRemoveRow: (id: string) => void;
  onDeduplicateIdentical: () => void;
  onConfirmSpecs: (ids: string[]) => void;
  onClearAll: () => void;
}

export const PairsTable: React.FC<PairsTableProps> = ({
  rows,
  validation,
  selectedCyclePairIds,
  onAddRow,
  onUpdateRow,
  onNormalizeRowSymbol,
  onRemoveRow,
  onDeduplicateIdentical,
  onConfirmSpecs,
  onClearAll,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySelectedCycle, setOnlySelectedCycle] = useState(false);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    return rows.filter((row) => {
      if (onlySelectedCycle && selectedCyclePairIds && !selectedCyclePairIds.has(row.id)) {
        return false;
      }
      if (!q) return true;
      const norm = normalizeSymbol(row.symbolRaw);
      return (
        row.symbolRaw.toUpperCase().includes(q) ||
        norm.cleaned.includes(q) ||
        norm.base.includes(q) ||
        norm.quote.includes(q)
      );
    });
  }, [rows, searchQuery, onlySelectedCycle, selectedCyclePairIds]);

  const errorCount = Object.keys(validation.rowErrors).length;

  return (
    <section
      id="coppie"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            02. Coppie e parametri swap
          </h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{rows.length}</strong> righe
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{validation.validPairs.length}</strong> valide
            </span>
            {errorCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-700 dark:text-red-400 font-medium">
                  {errorCount} con avvisi
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca simbolo o valuta..."
              aria-label="Cerca simbolo o valuta"
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 w-44 sm:w-52"
            />
          </div>

          {selectedCyclePairIds && selectedCyclePairIds.size > 0 && (
            <button
              type="button"
              onClick={() => setOnlySelectedCycle((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlySelectedCycle
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-200'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              Solo cicli scelti ({selectedCyclePairIds.size})
            </button>
          )}

          {validation.identicalDuplicates.length > 0 && (
            <button
              type="button"
              onClick={onDeduplicateIdentical}
              className="px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Unisci duplicati identici ({validation.identicalDuplicates.length})
            </button>
          )}

          {rows.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Svuota
            </button>
          )}

          <button
            type="button"
            onClick={onAddRow}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Aggiungi coppia
          </button>
        </div>
      </div>

      {validation.conflicts.length > 0 && (
        <div className="mx-5 mt-4 p-3.5 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 text-xs text-red-900 dark:text-red-200 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
            <span>
              Conflitto su questi simboli: sono esclusi dal calcolo. Le altre coppie restano utilizzabili.
            </span>
          </div>
          <ul className="list-disc pl-6 space-y-0.5 font-mono">
            {validation.conflicts.map((c) => (
              <li key={c.symbol}>
                {c.symbol}:{' '}
                {c.entries
                  .map(
                    (e) =>
                      `"${e.rawSymbol}" (long ${e.swapLong ?? '?'}, short ${e.swapShort ?? '?'}, cifre ${e.digits ?? '?'}, K ${e.contractSize ?? '?'})`
                  )
                  .join(' vs ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      {validation.pendingSpecs.length > 0 && (
        <div className="mx-5 mt-4 p-3.5 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 text-xs text-amber-950 dark:text-amber-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {validation.pendingSpecs.length} coppie hanno cifre o contratto stimati (metalli o esotiche) e restano fuori dal calcolo finché non li confermi.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onConfirmSpecs(validation.pendingSpecs.map((item) => item.rowId))}
              className="px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-md hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer whitespace-nowrap"
            >
              Conferma tutte le stime
            </button>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Nessuna coppia inserita. Aggiungi una riga manualmente oppure importa un log nella sezione superiore.
          </p>
          <button
            type="button"
            onClick={onAddRow}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Inserisci prima coppia
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-2.5 px-3 whitespace-nowrap">Simbolo (6 lettere)</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Base / Quotata</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Swap Long (punti)</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Swap Short (punti)</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Cifre</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Contratto K</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    Nessuna coppia corrisponde ai filtri correnti.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const errors = validation.rowErrors[row.id];
                  const warnings = validation.rowWarnings[row.id];
                  const hasError = Boolean(errors && errors.length > 0);
                  const hasWarning = Boolean(warnings && warnings.length > 0);
                  const norm = normalizeSymbol(row.symbolRaw);

                  return (
                    <React.Fragment key={row.id}>
                      <tr
                        className={`transition-colors ${
                          hasError
                            ? 'bg-red-50/60 dark:bg-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/50'
                            : hasWarning
                              ? 'bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <td className="py-1.5 px-3">
                          <input
                            type="text"
                            value={row.symbolRaw}
                            onChange={(e) => onUpdateRow(row.id, { symbolRaw: e.target.value })}
                            onBlur={() => onNormalizeRowSymbol(row.id)}
                            placeholder="es. EURUSD"
                            aria-label="Simbolo coppia"
                            className={`w-28 font-mono uppercase px-2 py-1 rounded border text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                              hasError
                                ? 'border-red-300 dark:border-red-700 focus:border-red-500 focus:ring-red-500/15'
                                : 'border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:ring-blue-600/15'
                            }`}
                          />
                        </td>
                        <td className="py-1.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {norm.isValid ? `${norm.base} / ${norm.quote}` : '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.swapLong}
                            onChange={(e) => onUpdateRow(row.id, { swapLong: e.target.value })}
                            placeholder="0.00"
                            aria-label="Swap Long"
                            className="w-24 text-right font-mono tabular-nums px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.swapShort}
                            onChange={(e) => onUpdateRow(row.id, { swapShort: e.target.value })}
                            placeholder="0.00"
                            aria-label="Swap Short"
                            className="w-24 text-right font-mono tabular-nums px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.digits}
                            onChange={(e) =>
                              onUpdateRow(row.id, {
                                digits: e.target.value,
                                digitsCustom: true,
                                specConfirmed: true,
                              })
                            }
                            aria-label="Cifre del prezzo"
                            className="w-16 text-right font-mono tabular-nums px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.contractSize}
                            onChange={(e) =>
                              onUpdateRow(row.id, {
                                contractSize: e.target.value,
                                contractCustom: true,
                                specConfirmed: true,
                              })
                            }
                            aria-label="Dimensione del contratto"
                            className="w-24 text-right font-mono tabular-nums px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right whitespace-nowrap">
                          {row.specNeedsConfirmation && !row.specConfirmed && (
                            <button
                              type="button"
                              onClick={() => onConfirmSpecs([row.id])}
                              className="mr-1 px-2 py-1 text-[11px] font-semibold text-amber-950 dark:text-amber-100 bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-700 rounded cursor-pointer"
                            >
                              Conferma
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveRow(row.id)}
                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                            title="Rimuovi riga"
                            aria-label={`Rimuovi ${row.symbolRaw || 'riga'}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                      {hasError && (
                        <tr className="bg-red-50/70 dark:bg-red-950/40">
                          <td colSpan={7} className="px-3 pb-2 pt-0.5 text-[11px] text-red-800 dark:text-red-200">
                            {errors!.join(' ')}
                          </td>
                        </tr>
                      )}
                      {!hasError && hasWarning && (
                        <tr className="bg-amber-50/70 dark:bg-amber-950/30">
                          <td colSpan={7} className="px-3 pb-2 pt-0.5 text-[11px] text-amber-900 dark:text-amber-200">
                            {warnings!.join(' ')}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
