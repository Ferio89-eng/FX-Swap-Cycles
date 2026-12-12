export type BaseSide = 'from' | 'to';
export type TradeDirection = 'long' | 'short';

export interface CycleEdgeInput {
  id: string;
  from: string;
  to: string;
  baseSide: BaseSide;
  direction: TradeDirection;
  price: string;
  contractSize: string;
}

export interface RowValidationError {
  rowIndex: number;
  fields: Partial<Record<'from' | 'to' | 'baseSide' | 'direction' | 'price' | 'contractSize', boolean>>;
  messages: string[];
}

export interface ValidationResult {
  isValid: boolean;
  globalErrors: string[];
  lot1Error: string | null;
  lotStepError: string | null;
  rowErrors: Record<string, RowValidationError>;
}

export interface EdgeCalculation {
  index: number;
  id: string;
  from: string;
  to: string;
  baseCurrency: string;
  quoteCurrency: string;
  baseSide: BaseSide;
  direction: TradeDirection;
  pairLabel: string;
  price: number;
  contractSize: number;
  alpha: number; // unità di valuta di partenza comprate da 1 lotto
  beta: number;  // unità di valuta di arrivo vendute da 1 lotto
  multiplier: number; // m_i = beta_i / alpha_i (P su long, 1/P su short)
  exactLot: number;
  roundedLot: number | null; // uguale a L_1 per il primo arco, arrotondato al passo per L_2..L_N
}

export interface CurrencyBalanceRow {
  currency: string;
  isFirstCurrency: boolean;
  bought: number;
  sold: number;
  balance: number; // bought - sold
}

export interface CycleCalculationOutput {
  edges: EdgeCalculation[];
  productM: number;
  relativeDeviation: number;
  isClosed: boolean; // |productM - 1| <= 1e-9
  firstCurrency: string;
  firstCurrencyResidual: number; // bought - sold sulla prima valuta con lotti esatti
  exactBalances: CurrencyBalanceRow[];
  roundedBalances: CurrencyBalanceRow[] | null;
  lotStepUsed: number | null;
  lotStepDecimals: number;
}
