import React, { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, XCircle } from 'lucide-react';
import { CurrencyBalanceRow, CycleCalculationOutput } from '../types/cycle';
import {
  formatCurrencyAmount,
  formatExactLot,
  formatItalianNumber,
  formatMultiplier,
  formatPriceOrSize,
  formatRoundedLot,
} from '../utils/numberFormat';

interface ResultsSectionProps {
  calculation: CycleCalculationOutput | null;
}

function describeBalance(row: CurrencyBalanceRow): string {
  if (row.balance === 0) {
    return 'Saldo nullo (0)';
  }
  const absFormatted = formatItalianNumber(Math.abs(row.balance), 2, 2);
  if (row.balance < 0) {
    return `${absFormatted} ${row.currency} venduti in più rispetto a quelli comprati`;
  }
  return `${absFormatted} ${row.currency} comprati in più rispetto a quelli venduti`;
}

export const ResultsSection: React.FC<ResultsSectionProps> = ({ calculation }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLot = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1500);
    } catch {
      // Clipboard API non disponibile in contesto non sicuro: ignora silenziosamente
    }
  };

  if (!calculation) {
    return (
      <section
        id="lotti"
        className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/60 rounded-xl p-6 transition-colors"
      >
        <div className="flex items-start gap-3">
          <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Calcolo sospeso: vincoli non soddisfatti
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Correggi gli errori evidenziati sulle righe o nei parametri globali per eseguire il calcolo dei lotti e dei saldi per valuta.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const hasRounded = calculation.lotStepUsed !== null && calculation.roundedBalances !== null;
  const firstResidualAbs2 = formatItalianNumber(Math.abs(calculation.firstCurrencyResidual), 2, 2);
  const firstResidualAbsFull = formatCurrencyAmount(Math.abs(calculation.firstCurrencyResidual));

  return (
    <div className="space-y-8">
      {/* Diagnosi chiusura ciclo */}
      <section
        aria-label="Diagnosi di chiusura del ciclo"
        className={`border rounded-xl p-6 transition-colors ${
          calculation.isClosed
            ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
            : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="flex items-start gap-3.5 max-w-3xl">
            {calculation.isClosed ? (
              <CheckCircle2
                className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {calculation.isClosed ? 'Ciclo chiuso' : 'Ciclo non chiuso'}
                </h2>
                <span className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  ∏ mᵢ = {formatExactLot(calculation.productM)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  · |∏ mᵢ − 1| = {calculation.relativeDeviation.toExponential(3)}
                </span>
              </div>

              {calculation.isClosed ? (
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Il prodotto dei cambi di percorrenza m₁ · m₂ · … · mₙ è uguale a 1 entro la tolleranza relativa di 10⁻⁹. Tutti i saldi delle valute si azzerano esattamente con i lotti calcolati.
                </p>
              ) : (
                <div className="space-y-2 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  <p>
                    Il prodotto dei cambi di percorrenza vale{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMultiplier(calculation.productM)}
                    </span>{' '}
                    (diverso da 1 oltre la tolleranza relativa di 10⁻⁹). I lotti della catena azzerano ogni valuta tranne la prima ({calculation.firstCurrency}), che mantiene un saldo residuo di{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrencyAmount(calculation.firstCurrencyResidual)} {calculation.firstCurrency}
                    </span>{' '}
                    ({firstResidualAbs2} {calculation.firstCurrency}{' '}
                    {calculation.firstCurrencyResidual < 0
                      ? 'venduti in più rispetto a quelli comprati'
                      : 'comprati in più rispetto a quelli venduti'}
                    ; valore esatto: {firstResidualAbsFull} {calculation.firstCurrency}).
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-slate-50">
                    L&apos;unica soluzione con tutti i saldi a zero è quella con tutti i lotti a zero.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 shrink-0 bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-lg p-4 min-w-[260px]">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Prodotto ∏ mᵢ</div>
              <div className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {formatItalianNumber(calculation.productM, 5, 8)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Residuo su {calculation.firstCurrency}
              </div>
              <div className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {formatItalianNumber(calculation.firstCurrencyResidual, 2, 2)} {calculation.firstCurrency}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tabella lotti esatti (e arrotondati se passo lotto presente) */}
      <section
        id="lotti"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Lotti calcolati
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              L₁ è il valore inserito; ciascun lotto successivo è calcolato in precisione piena con Lᵢ₊₁ = Lᵢ · βᵢ / αᵢ₊₁.
            </p>
          </div>
          {hasRounded && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
              Passo lotto: {formatPriceOrSize(calculation.lotStepUsed!)} · L₁ resta invariato
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-600 dark:text-slate-300">
                <th className="py-3 pl-6 pr-3">Arco</th>
                <th className="py-3 px-3">Percorso</th>
                <th className="py-3 px-3">Coppia e direzione</th>
                <th className="py-3 px-3 text-right">Prezzo P</th>
                <th className="py-3 px-3 text-right">αᵢ (comprate / 1 lotto)</th>
                <th className="py-3 px-3 text-right">βᵢ (vendute / 1 lotto)</th>
                <th className="py-3 px-3 text-right">Cambio mᵢ</th>
                <th className={`py-3 px-3 text-right ${hasRounded ? '' : 'pr-6'}`}>
                  Lotto esatto Lᵢ
                </th>
                {hasRounded && (
                  <th className="py-3 pl-3 pr-6 text-right">
                    Lotto arrotondato (passo {formatPriceOrSize(calculation.lotStepUsed!)})
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {calculation.edges.map((edge) => {
                const isCopied = copiedId === edge.id;
                const roundedCopyValue =
                  edge.roundedLot === null
                    ? ''
                    : edge.index === 0
                    ? edge.roundedLot.toString()
                    : edge.roundedLot.toFixed(calculation.lotStepDecimals);

                return (
                  <tr
                    key={edge.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pl-6 pr-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {edge.index + 1}
                    </td>
                    <td className="py-3 px-3 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {edge.from} → {edge.to}
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span className="font-mono">{edge.pairLabel}</span>
                      <span className="text-slate-400 dark:text-slate-500 mx-1.5">·</span>
                      <span>{edge.direction === 'long' ? 'Long' : 'Short'}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatPriceOrSize(edge.price)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatPriceOrSize(edge.alpha)}{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400">{edge.from}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatPriceOrSize(edge.beta)}{' '}
                      <span className="text-xs text-slate-500 dark:text-slate-400">{edge.to}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatMultiplier(edge.multiplier)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 ${
                        hasRounded ? '' : 'pr-6'
                      }`}
                    >
                      {formatExactLot(edge.exactLot)}
                    </td>
                    {hasRounded && (
                      <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums font-semibold text-blue-800 dark:text-blue-400 whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {edge.index === 0 ? (
                            <span title="L₁ resta il valore inserito">
                              {formatPriceOrSize(edge.roundedLot!)}
                              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                                (fisso)
                              </span>
                            </span>
                          ) : (
                            <span>
                              {formatRoundedLot(edge.roundedLot!, calculation.lotStepDecimals)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyLot(edge.id, roundedCopyValue)}
                            aria-label={`Copia lotto arrotondato arco ${edge.index + 1}`}
                            title="Copia lotto arrotondato"
                            className="inline-flex items-center justify-center w-7 h-7 rounded text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            {isCopied ? (
                              <Check
                                className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Saldi per valuta con lotti esatti */}
      <section
        id="saldi"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Saldi per valuta (lotti esatti)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Unità comprate, unità vendute e saldo netto per ciascuna valuta usando i lotti esatti in precisione piena.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-600 dark:text-slate-300">
                <th className="py-3 pl-6 pr-3">Valuta</th>
                <th className="py-3 px-3 text-right">Unità comprate</th>
                <th className="py-3 px-3 text-right">Unità vendute</th>
                <th className="py-3 px-3 text-right">Saldo netto (comprate − vendute)</th>
                <th className="py-3 pl-3 pr-6">Esposizione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {calculation.exactBalances.map((row) => {
                const isZero = row.balance === 0;
                return (
                  <tr
                    key={row.currency}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pl-6 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.currency}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCurrencyAmount(row.bought)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCurrencyAmount(row.sold)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                        isZero
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : row.balance < 0
                          ? 'text-amber-800 dark:text-amber-400'
                          : 'text-blue-800 dark:text-blue-400'
                      }`}
                    >
                      {formatCurrencyAmount(row.balance)}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-slate-700 dark:text-slate-300">
                      {describeBalance(row)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Saldi per valuta con lotti arrotondati */}
      {hasRounded && calculation.roundedBalances && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Saldi per valuta (lotti arrotondati al passo {formatPriceOrSize(calculation.lotStepUsed!)})
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Ricalcolo delle unità comprate, vendute e dei saldi netti utilizzando L₁ invariato e L₂…Lₙ arrotondati al passo più vicino.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <th className="py-3 pl-6 pr-3">Valuta</th>
                  <th className="py-3 px-3 text-right">Unità comprate</th>
                  <th className="py-3 px-3 text-right">Unità vendute</th>
                  <th className="py-3 px-3 text-right">Saldo netto (comprate − vendute)</th>
                  <th className="py-3 pl-3 pr-6">Esposizione</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {calculation.roundedBalances.map((row) => {
                  const isZero = row.balance === 0;
                  return (
                    <tr
                      key={row.currency}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pl-6 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {row.currency}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrencyAmount(row.bought)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrencyAmount(row.sold)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                          isZero
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.balance < 0
                            ? 'text-amber-800 dark:text-amber-400'
                            : 'text-blue-800 dark:text-blue-400'
                        }`}
                      >
                        {formatCurrencyAmount(row.balance)}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-slate-700 dark:text-slate-300">
                        {describeBalance(row)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
