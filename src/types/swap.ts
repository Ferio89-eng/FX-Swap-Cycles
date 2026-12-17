export type TradeDirection = 'long' | 'short';

export interface PairRow {
  id: string;
  symbolRaw: string;
  swapLong: string;
  swapShort: string;
  digits: string;
  digitsCustom: boolean;
  contractSize: string; // K
  contractCustom: boolean;
  /** Stima da confermare (metalli ed esotiche con cifre/contratto non standard). */
  specNeedsConfirmation: boolean;
  specConfirmed: boolean;
  price: string; // P
}

export interface NormalizedPair {
  id: string;
  symbol: string; // 6 uppercase letters
  base: string; // 3 letters
  quote: string; // 3 letters
  swapLong: number;
  swapShort: number;
  digits: number;
  contractSize: number; // K
  price: number | null; // P (optional for ranking)
}

export interface RowValidationError {
  rowId: string;
  symbol: string;
  reasons: string[];
}

export interface SymbolConflict {
  symbol: string;
  entries: Array<{
    rowId: string;
    rawSymbol: string;
    swapLong: number | null;
    swapShort: number | null;
    digits: number | null;
    contractSize: number | null;
    price: number | null;
  }>;
}

export interface PendingSpec {
  rowId: string;
  symbol: string;
  digits: number;
  contractSize: number;
}

export interface PairsValidationResult {
  validPairs: NormalizedPair[];
  rowErrors: Record<string, string[]>;
  rowWarnings: Record<string, string[]>;
  conflicts: SymbolConflict[];
  identicalDuplicates: Array<{ symbol: string; rowIds: string[] }>;
  pendingSpecs: PendingSpec[];
  canCalculateCycles: boolean;
}

export interface LogParseEntry {
  rawSymbol: string;
  normalizedSymbol: string;
  swapLong: number;
  swapShort: number;
  lineNumber: number;
}

export interface LogParseResult {
  uniqueRows: PairRow[];
  totalMatchedLines: number;
  ignoredLines: number;
  mergedDuplicatesCount: number;
  conflicts: Array<{
    symbol: string;
    variants: Array<{ rawSymbol: string; swapLong: number; swapShort: number; lineNumber: number }>;
  }>;
}

export interface CycleEdge {
  pairId: string;
  pairSymbol: string;
  base: string;
  quote: string;
  from: string;
  to: string;
  direction: TradeDirection;
  /** Swap in punti del broker, sulla direzione percorsa. */
  weightPoints: number;
  /** Punti × 10^(−cifre) × K: valuta quotata per 1 lotto. */
  weightQuote: number;
  /** weightQuote convertito nella valuta di deposito, per 1 lotto. */
  weight: number;
}

export interface SwapCycle {
  id: string;
  currencies: string[]; // starts with alphabetically smallest currency
  edges: CycleEdge[];
  /** Somma, in valuta di deposito, del carry a 1 lotto su ogni gamba. */
  totalWeight: number;
  /** Somma dei punti, conservata solo come dettaglio. */
  totalWeightPoints: number;
  length: number;
  depositCurrency: string;
}

export interface CycleSearchResult {
  cycles: SwapCycle[];
  isPartial: boolean;
  partialReason: 'timeout' | null;
  elapsedMs: number;
  /** Cicli sopra soglia incontrati. Se la ricerca è parziale è un limite inferiore. */
  totalFound: number;
  truncatedToTopK: boolean;
  topK: number;
  maxLengthApplied: number;
  /** Ultima lunghezza di ciclo esplorata per intero. 0 se nessuna. */
  highestCompleteLength: number;
  excludedQuotes: string[];
  includedPairCount: number;
  excludedPairCount: number;
  depositCurrency: string;
}

export interface CustomCycleLeg {
  id: string;
  pairId?: string;
  pairSymbol: string;
  base: string;
  quote: string;
  from: string;
  to: string;
  direction: TradeDirection;
  swapPoints: string;
  digits: string;
  contractSize: string; // K
  price: string; // P
}

export interface LegCalculationResult {
  legIndex: number;
  from: string;
  to: string;
  pairSymbol: string;
  base: string;
  quote: string;
  direction: TradeDirection;
  swapPoints: number;
  digits: number;
  contractSize: number;
  price: number;
  alpha: number; // units of 'from' bought by 1 lot
  beta: number; // units of 'to' sold by 1 lot
  m: number; // traversal exchange rate (P on long, 1/P on short)
  lotsExact: number;
  lotsRounded: number | null;
  boughtUnits: number;
  soldUnits: number;
  boughtUnitsRounded: number | null;
  soldUnitsRounded: number | null;
  swapInQuote: number;
  swapInQuoteRounded: number | null;
  errors: string[];
}

export interface CurrencyBalance {
  currency: string;
  bought: number;
  sold: number;
  net: number; // bought - sold
}

export interface QuoteSwapSummary {
  quoteCurrency: string;
  totalSwapInQuote: number;
  totalSwapInQuoteRounded: number | null;
  conversionRate: number | null;
  convertedValue: number | null;
  convertedValueRounded: number | null;
}

export interface LotCalculationResult {
  isValid: boolean;
  l1Error: string | null;
  legErrors: Record<number, string[]>;
  legs: LegCalculationResult[];
  balances: CurrencyBalance[];
  balancesRounded: CurrencyBalance[] | null;
  traversalProduct: number;
  closesAllCurrencies: boolean; // |M - 1| <= 1e-9
  firstCurrency: string;
  firstCurrencyBalance: CurrencyBalance | null;
  firstCurrencyBalanceRounded: CurrencyBalance | null;
  quoteSummaries: QuoteSwapSummary[];
  totalConvertedSwap: number | null;
  totalConvertedSwapRounded: number | null;
  missingConversionCurrencies: string[];
}
