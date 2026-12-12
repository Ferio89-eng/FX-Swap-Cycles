import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { CycleDiagram } from './components/CycleDiagram';
import { EdgesTable } from './components/EdgesTable';
import { ResultsSection } from './components/ResultsSection';
import { CycleEdgeInput } from './types/cycle';
import {
  calculateCurrencyCycle,
  normalizeCurrencyCode,
  validateCycleInputs,
} from './utils/cycleCalculator';

const THEME_STORAGE_KEY = 'ciclo-valute-theme';
type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // localStorage non disponibile
  }
  return 'light';
}

let nextEdgeUid = 100;
function createEdgeId(): string {
  nextEdgeUid += 1;
  return `edge-${nextEdgeUid}`;
}

function getVerificationPreset(): {
  edges: CycleEdgeInput[];
  lot1: string;
  lotStep: string;
} {
  return {
    lot1: '1',
    lotStep: '0,01',
    edges: [
      {
        id: createEdgeId(),
        from: 'CHF',
        to: 'NZD',
        baseSide: 'to',
        direction: 'short',
        price: '0,46575',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: 'NZD',
        to: 'USD',
        baseSide: 'from',
        direction: 'long',
        price: '0,58068',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: 'USD',
        to: 'JPY',
        baseSide: 'from',
        direction: 'long',
        price: '160,859',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: 'JPY',
        to: 'CHF',
        baseSide: 'to',
        direction: 'short',
        price: '187,894',
        contractSize: '100000',
      },
    ],
  };
}

function getClosedCyclePreset(): {
  edges: CycleEdgeInput[];
  lot1: string;
  lotStep: string;
} {
  return {
    lot1: '1',
    lotStep: '0,01',
    edges: [
      {
        id: createEdgeId(),
        from: 'EUR',
        to: 'USD',
        baseSide: 'from',
        direction: 'long',
        price: '1,20',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: 'USD',
        to: 'GBP',
        baseSide: 'to',
        direction: 'short',
        price: '1,50',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: 'GBP',
        to: 'EUR',
        baseSide: 'to',
        direction: 'short',
        price: '0,80',
        contractSize: '100000',
      },
    ],
  };
}

function getEmptyPreset(): {
  edges: CycleEdgeInput[];
  lot1: string;
  lotStep: string;
} {
  return {
    lot1: '1',
    lotStep: '',
    edges: [
      {
        id: createEdgeId(),
        from: '',
        to: '',
        baseSide: 'from',
        direction: 'long',
        price: '',
        contractSize: '100000',
      },
      {
        id: createEdgeId(),
        from: '',
        to: '',
        baseSide: 'from',
        direction: 'long',
        price: '',
        contractSize: '100000',
      },
    ],
  };
}

export default function App() {
  const initial = useMemo(() => getVerificationPreset(), []);
  const [edges, setEdges] = useState<CycleEdgeInput[]>(initial.edges);
  const [lot1, setLot1] = useState<string>(initial.lot1);
  const [lotStep, setLotStep] = useState<string>(initial.lotStep);
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // localStorage non disponibile
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const validation = useMemo(
    () => validateCycleInputs(edges, lot1, lotStep),
    [edges, lot1, lotStep]
  );

  const calculation = useMemo(
    () => calculateCurrencyCycle(edges, lot1, lotStep),
    [edges, lot1, lotStep]
  );

  const handleUpdateEdge = (id: string, patch: Partial<CycleEdgeInput>) => {
    setEdges((prev) => prev.map((edge) => (edge.id === id ? { ...edge, ...patch } : edge)));
  };

  const handleAddEdge = () => {
    if (edges.length >= 50) return;
    const lastEdge = edges[edges.length - 1];
    const suggestedFrom = lastEdge ? normalizeCurrencyCode(lastEdge.to) : '';
    const firstFrom = edges[0] ? normalizeCurrencyCode(edges[0].from) : '';

    setEdges((prev) => [
      ...prev,
      {
        id: createEdgeId(),
        from: suggestedFrom,
        to: firstFrom,
        baseSide: 'from',
        direction: 'long',
        price: '',
        contractSize: lastEdge?.contractSize || '100000',
      },
    ]);
  };

  const handleRemoveEdge = (id: string) => {
    if (edges.length <= 1) return;
    setEdges((prev) => prev.filter((edge) => edge.id !== id));
  };

  const applyPreset = (preset: { edges: CycleEdgeInput[]; lot1: string; lotStep: string }) => {
    setEdges(preset.edges);
    setLot1(preset.lot1);
    setLotStep(preset.lotStep);
  };

  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar: contratto a 3 zone su una sola riga */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            FX Cycle Lots
          </a>

          <nav
            aria-label="Sezioni della pagina"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#configurazione"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Configurazione
            </a>
            <a
              href="#diagramma"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Diagramma
            </a>
            <a
              href="#lotti"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Lotti
            </a>
            <a
              href="#saldi"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Saldi
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              className="inline-flex items-center justify-center w-10 h-10 text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-[1320px] mx-auto px-6 py-10 space-y-10">
        {/* Intestazione e barra rapida */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
              Calcolatore dei lotti per cicli valutari
            </h1>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Determina la sequenza di lotti che azzera l&apos;esposizione lungo un ciclo di N valute distinte (da 2 a 50 archi), verifica il prodotto dei cambi di percorrenza e confronta i saldi esatti con quelli arrotondati al passo broker.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => applyPreset(getVerificationPreset())}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Caso CHF → NZD → USD → JPY
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getClosedCyclePreset())}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Esempio ciclo chiuso
            </button>
            <button
              type="button"
              onClick={() => applyPreset(getEmptyPreset())}
              className="px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Svuota righe
            </button>
          </div>
        </div>

        {/* Input archi e parametri globali */}
        <EdgesTable
          edges={edges}
          lot1={lot1}
          lotStep={lotStep}
          validation={validation}
          onChangeLot1={setLot1}
          onChangeLotStep={setLotStep}
          onUpdateEdge={handleUpdateEdge}
          onAddEdge={handleAddEdge}
          onRemoveEdge={handleRemoveEdge}
        />

        {/* Visualizzazione ciclo */}
        <section id="diagramma">
          <CycleDiagram edges={edges} validation={validation} isDark={isDark} />
        </section>

        {/* Risultati: diagnosi, tabella lotti e saldi per valuta */}
        <ResultsSection calculation={calculation} />
      </main>
    </div>
  );
}
