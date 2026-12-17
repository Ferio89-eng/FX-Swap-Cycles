import { CycleEdge, SwapCycle } from '../types/swap';
import { toDepositUnits } from './swapValue';

function roundWeight(w: number): number {
  return Math.round(w * 1e10) / 1e10;
}

/** Carry a 1 lotto per gamba, in valuta di deposito. Null se manca un cambio. */
export function scoreCycleInDeposit(
  cycle: SwapCycle,
  depositCurrency: string,
  rates: Record<string, number>
): SwapCycle | null {
  const deposit = depositCurrency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(deposit)) return null;

  let total = 0;
  const edges: CycleEdge[] = [];
  for (const edge of cycle.edges) {
    const weight = toDepositUnits(edge.weightQuote, edge.quote, deposit, rates);
    if (weight === null) return null;
    const rounded = roundWeight(weight);
    total += rounded;
    edges.push({ ...edge, weight: rounded });
  }

  return {
    ...cycle,
    edges,
    totalWeight: roundWeight(total),
    depositCurrency: deposit,
  };
}

export function quoteCurrenciesOf(cycles: SwapCycle[], depositCurrency: string): string[] {
  const deposit = depositCurrency.trim().toUpperCase();
  const quotes = new Set<string>();
  for (const cycle of cycles) {
    for (const edge of cycle.edges) {
      if (edge.quote !== deposit) quotes.add(edge.quote);
    }
  }
  return Array.from(quotes).sort((a, b) => a.localeCompare(b));
}
