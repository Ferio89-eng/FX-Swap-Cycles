import React from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import {
  isMarketWatchCurrency,
  isThreeLetterCurrencyCode,
  resolveMarketWatchEdge,
} from '../data/marketWatch';
import { CycleEdgeInput, ValidationResult } from '../types/cycle';
import { normalizeCurrencyCode } from '../utils/cycleCalculator';

interface EdgesTableProps {
  edges: CycleEdgeInput[];
  lot1: string;
  lotStep: string;
  validation: ValidationResult;
  onChangeLot1: (value: string) => void;
  onChangeLotStep: (value: string) => void;
  onUpdateEdge: (id: string, patch: Partial<CycleEdgeInput>) => void;
  onAddEdge: () => void;
  onRemoveEdge: (id: string) => void;
}

export const EdgesTable: React.FC<EdgesTableProps> = ({
  edges,
  lot1,
  lotStep,
  validation,
  onChangeLot1,
  onChangeLotStep,
  onUpdateEdge,
  onAddEdge,
  onRemoveEdge,
}) => {
  const isAtMaxEdges = edges.length >= 50;

  return (
    <section id="configurazione" className="space-y-6">
      {/* Parametri globali */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 transition-colors">
        <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Parametri globali del calcolo
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Imposta il lotto iniziale del primo arco. Il passo lotto è facoltativo e serve solo per la colonna arrotondata.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            Archi inseriti: {edges.length} / 50
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="global-l1"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Lotto del primo arco
            </label>
            <input
              id="global-l1"
              type="text"
              inputMode="decimal"
              value={lot1}
              onChange={(e) => onChangeLot1(e.target.value)}
              placeholder="es. 1"
              className={`w-full h-11 px-3.5 rounded-lg border font-mono text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                validation.lot1Error
                  ? 'border-red-400 dark:border-red-500/80 bg-red-50/40 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600 placeholder:text-slate-400 dark:placeholder:text-slate-500'
              }`}
            />
            {validation.lot1Error ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validation.lot1Error}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Deve essere maggiore di zero. Resta invariato anche nella simulazione con passo arrotondato.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="global-lot-step"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Passo lotto <span className="text-slate-400 dark:text-slate-500 font-normal">(facoltativo)</span>
            </label>
            <input
              id="global-lot-step"
              type="text"
              inputMode="decimal"
              value={lotStep}
              onChange={(e) => onChangeLotStep(e.target.value)}
              placeholder="es. 0,01 (lascia vuoto per soli valori esatti)"
              className={`w-full h-11 px-3.5 rounded-lg border font-mono text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                validation.lotStepError
                  ? 'border-red-400 dark:border-red-500/80 bg-red-50/40 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600 placeholder:text-slate-400 dark:placeholder:text-slate-500'
              }`}
            />
            {validation.lotStepError ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700 dark:text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validation.lotStepError}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Incremento minimo accettato dal broker (es. 0,01). Non modifica il calcolo esatto: arrotonda L₂…Lₙ e ricalcola i saldi.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Avvisi globali su N */}
      {validation.globalErrors.length > 0 && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl px-5 py-4 text-sm text-red-800 dark:text-red-200 space-y-1"
        >
          {validation.globalErrors.map((err, idx) => (
            <p key={idx} className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{err}</span>
            </p>
          ))}
        </div>
      )}

      {/* Tabella archi del ciclo */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Archi del ciclo
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Ogni valuta è un codice di 3 lettere presente nel Market Watch. L’arrivo dell’ultimo arco deve tornare alla partenza del primo.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddEdge}
            disabled={isAtMaxEdges}
            title={isAtMaxEdges ? 'Limite massimo di 50 archi raggiunto' : 'Aggiungi un nuovo arco al ciclo'}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              isAtMaxEdges
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
                : 'bg-blue-700 dark:bg-blue-600 text-white hover:bg-blue-800 dark:hover:bg-blue-500 cursor-pointer'
            }`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAtMaxEdges ? 'Limite 50 archi raggiunto' : 'Aggiungi arco'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-600 dark:text-slate-300">
                <th className="py-3 pl-6 pr-3 w-14">Arco</th>
                <th className="py-3 px-3 w-36">Partenza</th>
                <th className="py-3 px-3 w-36">Arrivo</th>
                <th className="py-3 px-3 w-44">Coppia valutaria</th>
                <th className="py-3 px-3 w-32">Direzione</th>
                <th className="py-3 px-3 w-48">Prezzo (Bid su Short - Ask su Long)</th>
                <th className="py-3 pl-3 pr-6 w-16 text-right">Rimuovi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {edges.map((edge, idx) => {
                const rowError = validation.rowErrors[edge.id];
                const hasError = Boolean(rowError);
                const fromNorm = normalizeCurrencyCode(edge.from);
                const toNorm = normalizeCurrencyCode(edge.to);
                const fromReady =
                  isThreeLetterCurrencyCode(fromNorm) && isMarketWatchCurrency(fromNorm);
                const toReady = isThreeLetterCurrencyCode(toNorm) && isMarketWatchCurrency(toNorm);
                const resolved =
                  fromReady && toReady ? resolveMarketWatchEdge(fromNorm, toNorm) : null;
                const missingPair = Boolean(
                  fromReady && toReady && fromNorm !== toNorm && !resolved
                );

                return (
                  <React.Fragment key={edge.id}>
                    <tr
                      className={
                        hasError
                          ? 'bg-red-50/40 dark:bg-red-950/25'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors'
                      }
                    >
                      <td className="py-3 pl-6 pr-3 align-middle">
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {idx + 1}
                        </span>
                      </td>

                      {/* Valuta partenza */}
                      <td className="py-3 px-3 align-middle">
                        <div
                          className={`h-10 px-3 rounded-lg border flex items-center justify-between gap-2 text-sm font-mono transition-colors focus-within:ring-2 focus-within:ring-blue-600 ${
                            rowError?.fields.from
                              ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="text"
                            value={edge.from}
                            onChange={(e) => onUpdateEdge(edge.id, { from: e.target.value })}
                            aria-label={`Valuta di partenza arco ${idx + 1}`}
                            placeholder="es. CHF"
                            className="w-full min-w-0 bg-transparent border-0 p-0 font-mono text-sm font-semibold uppercase text-inherit focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal"
                          />
                          {resolved && (
                            <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                              {resolved.baseSide === 'from' ? 'base' : 'quotata'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Valuta arrivo */}
                      <td className="py-3 px-3 align-middle">
                        <div
                          className={`h-10 px-3 rounded-lg border flex items-center justify-between gap-2 text-sm font-mono transition-colors focus-within:ring-2 focus-within:ring-blue-600 ${
                            rowError?.fields.to
                              ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="text"
                            value={edge.to}
                            onChange={(e) => onUpdateEdge(edge.id, { to: e.target.value })}
                            aria-label={`Valuta di arrivo arco ${idx + 1}`}
                            placeholder="es. NZD"
                            className="w-full min-w-0 bg-transparent border-0 p-0 font-mono text-sm font-semibold uppercase text-inherit focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal"
                          />
                          {resolved && (
                            <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                              {resolved.baseSide === 'to' ? 'base' : 'quotata'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Coppia valutaria fissa dal Market Watch */}
                      <td className="py-3 px-3 align-middle">
                        <div
                          className={`h-10 px-3 rounded-lg border flex items-center justify-between text-sm font-mono whitespace-nowrap ${
                            missingPair
                              ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100'
                          }`}
                          title={
                            resolved
                              ? `Coppia fissa Market Watch (${resolved.symbol}) · base ${resolved.baseCurrency}`
                              : missingPair
                              ? 'Coppia assente dal Market Watch'
                              : 'In attesa di valute valide'
                          }
                        >
                          {resolved ? (
                            <>
                              <span className="font-semibold">{resolved.symbol}</span>
                              <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                                base {resolved.baseCurrency}
                              </span>
                            </>
                          ) : missingPair ? (
                            <span className="text-xs font-sans">Non in Market Watch</span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </div>
                      </td>

                      {/* Direzione derivata automaticamente dal Market Watch */}
                      <td className="py-3 px-3 align-middle">
                        <div
                          className={`h-10 px-3 rounded-lg border flex items-center justify-between text-sm font-mono whitespace-nowrap ${
                            missingPair
                              ? 'border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {resolved ? (
                            <span className="font-semibold">
                              {resolved.direction === 'long' ? 'Long' : 'Short'}
                            </span>
                          ) : (
                            <span className={missingPair ? 'text-xs font-sans' : 'text-slate-400 dark:text-slate-500'}>
                              —
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Prezzo P */}
                      <td className="py-3 px-3 align-middle">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={edge.price}
                          onChange={(e) => onUpdateEdge(edge.id, { price: e.target.value })}
                          aria-label={`Prezzo P arco ${idx + 1}`}
                          placeholder="es. 0,46575"
                          className={`w-full h-10 px-3 rounded-lg border font-mono text-sm tabular-nums text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            rowError?.fields.price
                              ? 'border-red-400 dark:border-red-500/80 bg-white dark:bg-slate-950 text-red-900 dark:text-red-200'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600 placeholder:text-slate-400 dark:placeholder:text-slate-500'
                          }`}
                        />
                      </td>

                      {/* Rimuovi */}
                      <td className="py-3 pl-3 pr-6 align-middle text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveEdge(edge.id)}
                          disabled={edges.length <= 1}
                          aria-label={`Rimuovi arco ${idx + 1}`}
                          title={edges.length <= 1 ? 'Almeno una riga presente' : `Rimuovi arco ${idx + 1}`}
                          className={`inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            edges.length <= 1
                              ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                              : 'text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer'
                          }`}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>

                    {rowError && (
                      <tr className="bg-red-50/70 dark:bg-red-950/35">
                        <td colSpan={7} className="px-6 py-2.5">
                          <div className="space-y-1">
                            {rowError.messages.map((msg, mIdx) => (
                              <p
                                key={mIdx}
                                className="flex items-start gap-2 text-xs text-red-800 dark:text-red-200 leading-relaxed"
                              >
                                <AlertCircle
                                  className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-600 dark:text-red-400"
                                  aria-hidden="true"
                                />
                                <span>
                                  <strong className="font-semibold">Arco {idx + 1}:</strong> {msg}
                                </span>
                              </p>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
