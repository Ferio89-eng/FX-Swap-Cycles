import { BaseSide, TradeDirection } from '../types/cycle';

export const MARKET_WATCH_PAIRS: readonly string[] = [
  'GBPUSD',
  'GBPJPY',
  'USDJPY',
  'EURUSD',
  'EURJPY',
  'USDCAD',
  'EURCAD',
  'USDCHF',
  'EURCHF',
  'AUDUSD',
  'EURGBP',
  'EURAUD',
  'GBPCHF',
  'CADJPY',
  'AUDNZD',
  'AUDCAD',
  'AUDCHF',
  'AUDJPY',
  'CHFJPY',
  'EURNZD',
  'CADCHF',
  'NZDJPY',
  'USDSGD',
  'NZDUSD',
  'EURSGD',
  'EURHUF',
  'EURMXN',
  'EURNOK',
  'EURPLN',
  'EURSEK',
  'EURTRY',
  'GBPAUD',
  'GBPCAD',
  'GBPNZD',
  'NZDCAD',
  'NZDCHF',
  'SGDJPY',
  'TRYJPY',
  'USDMXN',
  'USDNOK',
  'USDPLN',
  'USDSEK',
  'USDTRY',
  'USDZAR',
  'USDBRL',
  'USDCNH',
  'USDRUB',
  'USDHUF',
  'USDHKD',
] as const;

const MARKET_WATCH_SET = new Set<string>(MARKET_WATCH_PAIRS);

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

const MARKET_WATCH_CURRENCIES = new Set<string>(
  MARKET_WATCH_PAIRS.flatMap((pair) => [pair.slice(0, 3), pair.slice(3)])
);

/** Codice valuta ISO di tre lettere, ad esempio USD. */
export function isThreeLetterCurrencyCode(raw: string): boolean {
  return CURRENCY_CODE_PATTERN.test(raw.trim().toUpperCase());
}

/** Valuta che compare in almeno una coppia del Market Watch. */
export function isMarketWatchCurrency(raw: string): boolean {
  const code = raw.trim().toUpperCase();
  return isThreeLetterCurrencyCode(code) && MARKET_WATCH_CURRENCIES.has(code);
}

export interface MarketWatchResolution {
  symbol: string;
  baseCurrency: string;
  quoteCurrency: string;
  baseSide: BaseSide;
  direction: TradeDirection;
}

/**
 * Risolve la coppia valutaria fissa dal Market Watch per l'arco (from -> to).
 * Accetta solo codici di tre lettere:
 * - se `${from}${to}` è nel Market Watch: coppia = `${from}${to}`, base = from, direzione = long
 * - se `${to}${from}` è nel Market Watch: coppia = `${to}${from}`, base = to, direzione = short
 * - altrimenti: null
 */
export function resolveMarketWatchEdge(
  fromRaw: string,
  toRaw: string
): MarketWatchResolution | null {
  const from = fromRaw.trim().toUpperCase();
  const to = toRaw.trim().toUpperCase();

  if (!isThreeLetterCurrencyCode(from) || !isThreeLetterCurrencyCode(to) || from === to) {
    return null;
  }

  const direct = `${from}${to}`;
  if (MARKET_WATCH_SET.has(direct)) {
    return {
      symbol: direct,
      baseCurrency: from,
      quoteCurrency: to,
      baseSide: 'from',
      direction: 'long',
    };
  }

  const inverse = `${to}${from}`;
  if (MARKET_WATCH_SET.has(inverse)) {
    return {
      symbol: inverse,
      baseCurrency: to,
      quoteCurrency: from,
      baseSide: 'to',
      direction: 'short',
    };
  }

  return null;
}
