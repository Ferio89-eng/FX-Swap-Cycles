import React, { useRef, useState } from 'react';
import { FileText, Upload, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { LogParseResult } from '../types/swap';
import { parseSwapLog } from '../utils/swapParser';

interface LogImportSectionProps {
  onImportLog: (result: LogParseResult, mode: 'replace' | 'merge') => void;
}

export const LogImportSection: React.FC<LogImportSectionProps> = ({
  onImportLog,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [logText, setLogText] = useState('');
  const [lastSummary, setLastSummary] = useState<LogParseResult | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyzeAndImport = (textToParse: string, mode: 'replace' | 'merge') => {
    setFileError(null);
    const parsed = parseSwapLog(textToParse);
    setLastSummary(parsed);
    if (parsed.uniqueRows.length > 0) {
      onImportLog(parsed, mode);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    try {
      const content = await file.text();
      setLogText(content);
      handleAnalyzeAndImport(content, 'replace');
    } catch {
      setFileError('Impossibile leggere il file selezionato.');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadAttachedLog = async () => {
    setLoadingSample(true);
    setFileError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}assets/aistudio/Log_swap_3_c1891201.txt`);
      if (!res.ok) {
        throw new Error('File allegato non trovato.');
      }
      const content = await res.text();
      setLogText(content);
      handleAnalyzeAndImport(content, 'replace');
    } catch {
      setFileError('Impossibile caricare il log allegato locale.');
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <section
      id="log"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            01. Importazione log swap (facoltativo)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Formato riga: SIMBOLO | long NUMERO | short NUMERO | in punti
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadAttachedLog}
            disabled={loadingSample}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {loadingSample ? 'Caricamento...' : 'Carica log allegato'}
          </button>
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={isOpen ? 'Comprimi area log' : 'Espandi area log'}
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-9">
              <label htmlFor="log-textarea" className="sr-only">
                Incolla qui le righe del log swap
              </label>
              <textarea
                id="log-textarea"
                rows={4}
                value={logText}
                onChange={(e) => setLogText(e.target.value)}
                placeholder="Incolla qui il testo del log (es. 2026.12.16 22:46:32.642 LeggiSwap CADCHF.r,H1: EURUSD.r | long -7.75 | short 1.79 | in punti)..."
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="lg:col-span-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleAnalyzeAndImport(logText, 'replace')}
                disabled={!logText.trim()}
                className="w-full px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <FileText className="w-3.5 h-3.5" />
                Crea coppie dal log
              </button>

              <button
                type="button"
                onClick={() => handleAnalyzeAndImport(logText, 'merge')}
                disabled={!logText.trim()}
                className="w-full px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Aggiungi / aggiorna tabella
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.log,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                Carica file .txt / .log
              </button>
            </div>
          </div>

          {fileError && (
            <div className="flex items-start gap-2.5 p-3 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 text-xs text-red-800 dark:text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{fileError}</span>
            </div>
          )}

          {lastSummary && (
            <div className="space-y-2">
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 p-3 rounded-md border text-xs ${
                  lastSummary.totalMatchedLines === 0
                    ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300'
                }`}
              >
                {lastSummary.totalMatchedLines > 0 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                )}
                <span>
                  Righe valide lette: <strong className="font-mono tabular-nums">{lastSummary.totalMatchedLines}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
                <span>
                  Righe ignorate: <strong className="font-mono tabular-nums">{lastSummary.ignoredLines}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
                <span>
                  Duplicati identici uniti: <strong className="font-mono tabular-nums">{lastSummary.mergedDuplicatesCount}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
                <span>
                  Righe importate: <strong className="font-mono tabular-nums">{lastSummary.uniqueRows.length}</strong>
                </span>
              </div>

              {lastSummary.conflicts.length > 0 && (
                <div className="p-3 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 text-xs text-red-900 dark:text-red-200 space-y-1">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
                    <span>
                      Conflitti rilevati nel log ({lastSummary.conflicts.length}): i seguenti simboli compaiono con swap diversi.
                    </span>
                  </div>
                  <ul className="list-disc pl-6 space-y-0.5 font-mono">
                    {lastSummary.conflicts.map((c) => (
                      <li key={c.symbol}>
                        {c.symbol}:{' '}
                        {c.variants
                          .map((v) => `riga ${v.lineNumber} (${v.rawSymbol}: long ${v.swapLong}, short ${v.swapShort})`)
                          .join(' vs ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
