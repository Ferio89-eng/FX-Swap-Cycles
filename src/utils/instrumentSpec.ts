export interface InstrumentSpec {
  digits: number;
  contractSize: number;
  needsConfirmation: boolean;
}

const METAL_SPECS: Record<string, { digits: number; contractSize: number }> = {
  XAU: { digits: 2, contractSize: 100 },
  XAG: { digits: 3, contractSize: 5000 },
  XPT: { digits: 2, contractSize: 100 },
  XPD: { digits: 2, contractSize: 100 },
};

const QUOTE_DIGITS: Record<string, number> = {
  JPY: 3,
  HUF: 3,
  THB: 3,
};

/** Quotate il cui numero di cifre cambia spesso da broker a broker. */
const CONFIRM_QUOTES = new Set(['HUF', 'THB', 'CZK', 'RUB']);

const FX_CONTRACT_SIZE = 100_000;

export function inferInstrumentSpec(base: string, quote: string): InstrumentSpec {
  const b = base.trim().toUpperCase();
  const q = quote.trim().toUpperCase();
  const metal = METAL_SPECS[b];
  if (metal) {
    return {
      digits: metal.digits,
      contractSize: metal.contractSize,
      needsConfirmation: true,
    };
  }

  return {
    digits: QUOTE_DIGITS[q] ?? 5,
    contractSize: FX_CONTRACT_SIZE,
    needsConfirmation: CONFIRM_QUOTES.has(q),
  };
}
