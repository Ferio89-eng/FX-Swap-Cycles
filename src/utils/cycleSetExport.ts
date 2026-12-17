import { SwapCycle } from '../types/swap';

/** Allineato al tetto di ricerca: l'EA ha sei input fissi. */
export const SET_MAX_LEGS = 6;
export const SET_MAGIC_NUMBER = 704070;
export const SET_MAX_SLIPPAGE = 5;

function brokerSymbol(symbol: string, addRSuffix: boolean): string {
  const base = symbol.replace(/\.r$/i, '').replace(/[^A-Za-z0-9]/g, '');
  return addRSuffix && base ? `${base}.r` : base;
}

export interface CycleSetLegInput {
  symbol: string;
  directionLabel: 'long' | 'short';
  directionCode: 0 | 1;
}

export function cycleSetLegInputs(cycle: SwapCycle, addRSuffix = false): CycleSetLegInput[] {
  return cycle.edges.slice(0, SET_MAX_LEGS).map((edge) => ({
    symbol: brokerSymbol(edge.pairSymbol, addRSuffix),
    directionLabel: edge.direction,
    directionCode: edge.direction === 'short' ? 1 : 0,
  }));
}

/**
 * Un ciclo, senza lotti e senza prezzi.
 * Direzione: 0 = long (buy), 1 = short (sell).
 * Gli slot oltre NumeroGambe restano vuoti, così un .set più corto non lascia
 * nel terminale i simboli del file caricato prima.
 */
export function buildCycleSetContent(cycle: SwapCycle, addRSuffix = false): string {
  const legCount = Math.min(cycle.edges.length, SET_MAX_LEGS);
  const lines: string[] = [
    '; FX Swap Cycles. Un ciclo. I lotti li calcola l\'EA sui prezzi del terminale.',
    '; Direzione: 0 = long (buy), 1 = short (sell).',
    `; Percorso: ${cycle.currencies.join('>')}${cycle.currencies.length > 0 ? `>${cycle.currencies[0]}` : ''}`,
    `; Carry di classifica, 1 lotto per gamba: ${cycle.totalWeight} ${cycle.depositCurrency}`,
    `NumeroGambe=${legCount}`,
    `MagicNumber=${SET_MAGIC_NUMBER}`,
    `MassimoSlippage=${SET_MAX_SLIPPAGE}`,
  ];

  for (let i = 0; i < SET_MAX_LEGS; i++) {
    const legNum = i + 1;
    const edge = i < legCount ? cycle.edges[i] : null;
    const symbol = edge ? brokerSymbol(edge.pairSymbol, addRSuffix) : '';
    const directionCode = edge && edge.direction === 'short' ? 1 : 0;
    lines.push(`Simbolo${legNum}=${symbol}`);
    lines.push(`Direzione${legNum}=${directionCode}`);
  }

  return lines.join('\r\n');
}

export function buildCycleSetFilename(cycle: SwapCycle, rank: number): string {
  const pathSlug = cycle.currencies.join('-').replace(/[^A-Za-z0-9_-]/g, '');
  return `ciclo_${rank}_${pathSlug}.set`;
}

export function downloadCycleSetFile(cycle: SwapCycle, rank: number, addRSuffix = false): void {
  const content = buildCycleSetContent(cycle, addRSuffix);
  const filename = buildCycleSetFilename(cycle, rank);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
