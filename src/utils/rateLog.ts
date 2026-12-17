import { parseLocaleNumber } from './swapParser';

export interface ParsedFxPrice {
  symbol: string;
  base: string;
  quote: string;
  bid: number;
  ask: number;
  mid: number;
}

export interface RateLogRead {
  prices: ParsedFxPrice[];
  /** 1 unità di valuta = questo numero di unità di deposito. */
  rates: Record<string, number>;
  filled: string[];
  missing: string[];
  error: string | null;
}

const RATE_LINE =
  /Cambio\s+([A-Za-z][A-Za-z0-9._]*)\s*(?:\|\s*)?bid\s+([+-]?[0-9]+(?:[.,][0-9]+)?)\s*(?:\|\s*)?ask\s+([+-]?[0-9]+(?:[.,][0-9]+)?)/i;

export function splitFxSymbol(raw: string): { base: string; quote: string } | null {
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/^([A-Z]{3})([A-Z]{3})/);
  if (!match) return null;
  return { base: match[1], quote: match[2] };
}

/** L'ultima riga di uno stesso simbolo sostituisce le precedenti. */
export function parseRateLogPrices(text: string): ParsedFxPrice[] {
  const bySymbol = new Map<string, ParsedFxPrice>();
  for (const line of text.split(/\r?\n/)) {
    const match = RATE_LINE.exec(line);
    if (!match) continue;
    const bid = parseLocaleNumber(match[2]);
    const ask = parseLocaleNumber(match[3]);
    if (bid === null || ask === null || bid <= 0 || ask <= 0) continue;
    const pair = splitFxSymbol(match[1]);
    if (!pair) continue;
    const symbol = match[1].toUpperCase();
    bySymbol.set(symbol, {
      symbol,
      base: pair.base,
      quote: pair.quote,
      bid,
      ask,
      mid: (bid + ask) / 2,
    });
  }
  return Array.from(bySymbol.values());
}

export function formatRateInput(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '';
  return rate.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}

/**
 * Ricava, per le valute richieste, quante unità di deposito vale 1 unità di quella valuta.
 * Una coppia che tocca il deposito basta. Altrimenti si attraversa una valuta già nota
 * (per esempio EURUSD e poi USDJPY).
 */
export function ratesFromPriceLog(text: string, deposit: string, needed: string[]): RateLogRead {
  const dep = deposit.trim().toUpperCase();
  const wanted = needed.map((quote) => quote.trim().toUpperCase()).filter((quote) => quote !== dep);
  const prices = parseRateLogPrices(text);

  if (!/^[A-Z]{3}$/.test(dep)) {
    return {
      prices,
      rates: {},
      filled: [],
      missing: wanted,
      error: 'Indica prima una valuta di deposito di 3 lettere.',
    };
  }
  if (prices.length === 0) {
    return {
      prices,
      rates: {},
      filled: [],
      missing: wanted,
      error: 'Nessuna riga utilizzabile. Il file deve contenere righe «Cambio SIMBOLO | bid NUMERO | ask NUMERO».',
    };
  }

  const known = new Map<string, number>();
  known.set(dep, 1);

  const ordered = [...prices].sort((a, b) => {
    const aDirect = a.base === dep || a.quote === dep ? 0 : 1;
    const bDirect = b.base === dep || b.quote === dep ? 0 : 1;
    return aDirect - bDirect;
  });

  const apply = (price: ParsedFxPrice) => {
    if (!(price.mid > 0)) return false;
    if (known.has(price.base) && !known.has(price.quote)) {
      known.set(price.quote, known.get(price.base)! / price.mid);
      return true;
    }
    if (known.has(price.quote) && !known.has(price.base)) {
      known.set(price.base, known.get(price.quote)! * price.mid);
      return true;
    }
    return false;
  };

  let progressed = true;
  let guard = 0;
  while (progressed && guard <= ordered.length + 1) {
    progressed = false;
    guard += 1;
    for (const price of ordered) {
      if (apply(price)) progressed = true;
    }
  }

  const rates: Record<string, number> = {};
  const filled: string[] = [];
  const missing: string[] = [];
  for (const quote of wanted) {
    const rate = known.get(quote);
    if (rate !== undefined && rate > 0 && Number.isFinite(rate)) {
      rates[quote] = rate;
      filled.push(quote);
    } else {
      missing.push(quote);
    }
  }

  return { prices, rates, filled, missing, error: null };
}
