import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Upload } from 'lucide-react';
import { SwapCycle } from '../types/swap';
import { formatNumberIt, parseLocaleNumber } from '../utils/swapParser';
import { compareCycles } from '../utils/cycleFinder';
import { quoteCurrenciesOf, scoreCycleInDeposit } from '../utils/depositScore';
import { downloadCycleSetFile } from '../utils/cycleSetExport';
import { formatRateInput, ratesFromPriceLog } from '../utils/rateLog';
import { CycleGraph } from './CycleGraph';

interface DepositRankingProps {
  selectedCycles: SwapCycle[];
  depositCurrency: string;
  onDepositCurrencyChange: (value: string) => void;
  conversionRates: Record<string, string>;
  onConversionRateChange: (quoteCurrency: string, value: string) => void;
}

const PAGE_SIZE = 25;

export const DepositRanking: React.FC<DepositRankingProps> = ({
  selectedCycles,
  depositCurrency,
  onDepositCurrencyChange,
  conversionRates,
  onConversionRateChange,
}) => {
  const [addRSuffix, setAddRSuffix] = useState(false);
  const [page, setPage] = useState(1);
  const [rateFileMessage, setRateFileMessage] = useState<string | null>(null);
  const [rateFileError, setRateFileError] = useState<string | null>(null);
  const rateFileRef = useRef<HTMLInputElement | null>(null);
  const depCurr = depositCurrency.trim().toUpperCase();
  const depositReady = /^[A-Z]{3}$/.test(depCurr);

  const neededQuotes = useMemo(
    () => (depositReady ? quoteCurrenciesOf(selectedCycles, depCurr) : []),
    [selectedCycles, depCurr, depositReady]
  );

  const rates = useMemo(() => {
    const parsed: Record<string, number> = {};
    for (const quote of neededQuotes) {
      const n = parseLocaleNumber(conversionRates[quote] ?? '');
      if (n !== null && n > 0) parsed[quote] = n;
    }
    return parsed;
  }, [neededQuotes, conversionRates]);

  const missingQuotes = neededQuotes.filter((quote) => rates[quote] === undefined);

  const scored = useMemo(() => {
    if (!depositReady) return { positive: [] as SwapCycle[], nonPositive: 0, waiting: selectedCycles.length };
    let nonPositive = 0;
    let waiting = 0;
    const positive: SwapCycle[] = [];
    for (const cycle of selectedCycles) {
      const next = scoreCycleInDeposit(cycle, depCurr, rates);
      if (!next) {
        waiting += 1;
        continue;
      }
      if (next.totalWeight > 0) positive.push(next);
      else nonPositive += 1;
    }
    positive.sort(compareCycles);
    return { positive, nonPositive, waiting };
  }, [selectedCycles, depCurr, rates, depositReady]);

  useEffect(() => {
    setPage(1);
  }, [scored.positive, depCurr]);

  const handleRateFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = ratesFromPriceLog(text, depCurr, neededQuotes);
      if (result.error) {
        setRateFileError(result.error);
        setRateFileMessage(null);
        return;
      }
      for (const quote of result.filled) {
        onConversionRateChange(quote, formatRateInput(result.rates[quote]));
      }
      setRateFileError(null);
      const filledText =
        result.filled.length > 0
          ? `Letti i cambi di ${result.filled.join(', ')}.`
          : 'Nessuna valuta della selezione è ricavabile da questo file.';
      const missingText = result.missing.length > 0 ? ` Mancano: ${result.missing.join(', ')}.` : '';
      setRateFileMessage(`${filledText}${missingText}`);
    } catch {
      setRateFileError('Impossibile leggere il file selezionato.');
      setRateFileMessage(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(scored.positive.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = scored.positive.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section
      id="classifica-swap"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            04. Classifica cicli a swap positivo
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {selectedCycles.length.toLocaleString('it-IT')}
            </strong>{' '}
            {selectedCycles.length === 1 ? 'ciclo selezionato' : 'cicli selezionati'}
            {depositReady && (
              <>
                {' '}
                ·{' '}
                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {scored.positive.length.toLocaleString('it-IT')}
                </strong>{' '}
                sopra zero in {depCurr}
              </>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <span className="whitespace-nowrap">Deposito:</span>
            <input
              type="text"
              value={depositCurrency}
              onChange={(e) => onDepositCurrencyChange(e.target.value.toUpperCase())}
              placeholder="EUR"
              maxLength={3}
              aria-label="Valuta di deposito"
              className="w-16 font-mono uppercase text-center px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={addRSuffix}
              onChange={(e) => setAddRSuffix(e.target.checked)}
              aria-label="Aggiungi il suffisso .r ai simboli nel file .set"
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-blue-600 accent-blue-600 cursor-pointer"
            />
            Suffisso .r
          </label>
        </div>
      </div>

      <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
        Carry a 1 lotto per gamba: punti × 10^(−cifre) × K, poi il cambio verso {depositReady ? depCurr : 'la valuta di deposito'}. Entra solo un ciclo selezionato sopra, con tutti i cambi delle sue quotate, e con carry sopra zero. Il .set contiene simboli e versi: i lotti li calcola l’EA.
      </div>

      {selectedCycles.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Seleziona uno o più cicli nella classifica in punti.
        </div>
      ) : !depositReady ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Indica una valuta di deposito di 3 lettere.
        </div>
      ) : (
        <>
          {neededQuotes.length > 0 && (
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Cambi delle valute usate nei cicli selezionati: 1 unità =
                </div>
                <div>
                  <input
                    ref={rateFileRef}
                    type="file"
                    accept=".txt,.log,text/plain"
                    className="hidden"
                    aria-label="File log dei tassi di cambio"
                    onChange={handleRateFile}
                  />
                  <button
                    type="button"
                    onClick={() => rateFileRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Carica log tassi
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                File scritto dall’EA TassiCambio: righe «Cambio SIMBOLO | bid NUMERO | ask NUMERO». Il tasso è il prezzo medio, portato nella valuta di deposito.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {neededQuotes.map((quote) => (
                  <label key={quote} className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-mono whitespace-nowrap">1 {quote} =</span>
                    <span className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={conversionRates[quote] ?? ''}
                        onChange={(e) => onConversionRateChange(quote, e.target.value)}
                        placeholder="tasso"
                        aria-label={`Cambio ${quote} verso ${depCurr}`}
                        className="w-24 text-right font-mono tabular-nums px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                      />
                      <span className="font-mono text-slate-500">{depCurr}</span>
                    </span>
                  </label>
                ))}
              </div>
              {rateFileError && (
                <p className="text-xs text-red-700 dark:text-red-300">{rateFileError}</p>
              )}
              {rateFileMessage && (
                <p className="text-xs text-slate-700 dark:text-slate-200">{rateFileMessage}</p>
              )}
            </div>
          )}

          {(scored.waiting > 0 || scored.nonPositive > 0) && (
            <div className="mx-5 mt-4 p-3 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 text-xs text-amber-900 dark:text-amber-200">
              {scored.waiting > 0 && (
                <p>
                  {scored.waiting.toLocaleString('it-IT')}{' '}
                  {scored.waiting === 1 ? 'ciclo in attesa del cambio' : 'cicli in attesa del cambio'}
                  {missingQuotes.length > 0 ? `: ${missingQuotes.join(', ')}` : ''}.
                </p>
              )}
              {scored.nonPositive > 0 && (
                <p>
                  {scored.nonPositive.toLocaleString('it-IT')}{' '}
                  {scored.nonPositive === 1
                    ? 'ciclo selezionato ha carry a zero o sotto con questi cambi.'
                    : 'cicli selezionati hanno carry a zero o sotto con questi cambi.'}
                </p>
              )}
            </div>
          )}

          {scored.positive.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {scored.waiting > 0
                ? 'Inserisci i cambi mancanti per calcolare il carry in valuta di deposito.'
                : `Con questi cambi nessun ciclo selezionato ha carry sopra zero in ${depCurr}.`}
            </div>
          ) : (
            <>
              <div>
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-right whitespace-nowrap">#</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Grafo lineare</th>
                      <th className="py-2.5 px-3 w-14 text-right whitespace-nowrap">Valute</th>
                      <th className="py-2.5 px-3 w-16 text-right whitespace-nowrap">Punti</th>
                      <th className="py-2.5 px-3 w-32 text-right whitespace-nowrap">Carry</th>
                      <th className="py-2.5 px-3 w-16 text-center whitespace-nowrap">.set</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {pageRows.map((cycle, idx) => {
                      const rank = (safePage - 1) * PAGE_SIZE + idx + 1;
                      return (
                        <tr key={cycle.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 align-middle">
                            {rank}
                          </td>
                          <td className="py-2.5 px-3 align-middle">
                            <CycleGraph cycle={cycle} unitLabel={depCurr} />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 align-middle">
                            {cycle.length}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 align-middle">
                            {formatNumberIt(cycle.totalWeightPoints, 2, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap align-middle">
                            +{formatNumberIt(cycle.totalWeight, 2, 4)} {depCurr}
                          </td>
                          <td className="py-2.5 px-3 text-center align-middle">
                            <button
                              type="button"
                              onClick={() => downloadCycleSetFile(cycle, rank, addRSuffix)}
                              aria-label={`Scarica .set del ciclo ${rank}`}
                              title="Scarica .set"
                              className="inline-flex items-center justify-center p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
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
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Precedente
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                    >
                      Successiva
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
};
