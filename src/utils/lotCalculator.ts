import {
  CurrencyBalance,
  CustomCycleLeg,
  LegCalculationResult,
  LotCalculationResult,
  QuoteSwapSummary,
} from '../types/swap';
import { parseContractSize, parseLocaleNumber } from './swapParser';

export function roundToLotStep(lots: number, step: number): number {
  if (!Number.isFinite(lots) || !Number.isFinite(step) || step <= 0) {
    return lots;
  }
  const rounded = Math.round(lots / step) * step;
  // Evita artefatti float tipo 0.30000000000000004
  return Number(rounded.toPrecision(12));
}

export function formatLotsExact(lots: number, minDecimals = 8): string {
  return lots.toLocaleString('it-IT', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: Math.max(minDecimals, 10),
  });
}

export function calculateCycleLots(
  legsInput: CustomCycleLeg[],
  l1Raw: string,
  lotStepRaw: string,
  depositCurrency: string,
  conversionRatesRaw: Record<string, string>
): LotCalculationResult {
  const legErrors: Record<number, string[]> = {};

  const l1Parsed = parseLocaleNumber(l1Raw);
  let l1Error: string | null = null;
  if (l1Parsed === null || l1Parsed <= 0) {
    l1Error = 'Il primo lotto L1 deve essere maggiore di zero.';
  }

  const lotStepParsed = lotStepRaw.trim() === '' ? null : parseLocaleNumber(lotStepRaw);
  const validLotStep = lotStepParsed !== null && lotStepParsed > 0 ? lotStepParsed : null;

  interface ValidatedLeg {
    index: number;
    leg: CustomCycleLeg;
    swapPoints: number;
    digits: number;
    contractSize: number;
    price: number;
    alpha: number;
    beta: number;
    m: number;
  }

  const validatedLegs: ValidatedLeg[] = [];
  let hasAnyLegError = false;
  const continuityByIndex: Record<number, string[]> = {};

  if (legsInput.length > 0) {
    for (let i = 1; i < legsInput.length; i++) {
      const prevTo = legsInput[i - 1].to.trim().toUpperCase();
      const from = legsInput[i].from.trim().toUpperCase();
      if (prevTo !== from) {
        continuityByIndex[i] = [
          `La gamba entra in ${from || '—'}, mentre la precedente esce verso ${prevTo || '—'}.`,
        ];
      }
    }
    const lastTo = legsInput[legsInput.length - 1].to.trim().toUpperCase();
    const firstFrom = legsInput[0].from.trim().toUpperCase();
    if (lastTo !== firstFrom) {
      const idx = legsInput.length - 1;
      continuityByIndex[idx] = [
        ...(continuityByIndex[idx] ?? []),
        `Il ciclo non torna su ${firstFrom || '—'}: l'ultima gamba esce verso ${lastTo || '—'}.`,
      ];
    }
  }

  legsInput.forEach((leg, index) => {
    const errs: string[] = [...(continuityByIndex[index] ?? [])];

    const price = parseLocaleNumber(leg.price);
    if (price === null || price <= 0) {
      errs.push('Il prezzo P deve essere maggiore di zero.');
    }

    const contractSize = parseContractSize(leg.contractSize);
    if (contractSize === null) {
      errs.push(
        /[.,]/.test(leg.contractSize)
          ? 'Scrivi la dimensione del contratto senza separatori delle migliaia, per esempio 100000.'
          : 'La dimensione del contratto K deve essere un intero maggiore di zero, senza separatori.'
      );
    }

    const digits = parseLocaleNumber(leg.digits);
    if (digits === null || !Number.isInteger(digits) || digits <= 0) {
      errs.push('Le cifre del prezzo devono essere un intero maggiore di zero.');
    }

    const swapPoints = parseLocaleNumber(leg.swapPoints);
    if (swapPoints === null) {
      errs.push('Lo swap in punti non è valido.');
    }

    // Controllo corrispondenza verso / arco
    const base = leg.base.trim().toUpperCase();
    const quote = leg.quote.trim().toUpperCase();
    const from = leg.from.trim().toUpperCase();
    const to = leg.to.trim().toUpperCase();

    if (from === base && to === quote) {
      if (leg.direction !== 'long') {
        errs.push(
          `Verso non coerente con l'arco: da base (${base}) verso quotata (${quote}) deve essere long.`
        );
      }
    } else if (from === quote && to === base) {
      if (leg.direction !== 'short') {
        errs.push(
          `Verso non coerente con l'arco: da quotata (${quote}) verso base (${base}) deve essere short.`
        );
      }
    } else {
      errs.push(
        `Coppia ${leg.pairSymbol} (${base}/${quote}) non compatibile con l'arco ${from} → ${to}.`
      );
    }

    if (errs.length > 0) {
      legErrors[index] = errs;
      hasAnyLegError = true;
    } else {
      const p = price!;
      const k = contractSize!;
      const alpha = leg.direction === 'long' ? k : k * p;
      const beta = leg.direction === 'long' ? k * p : k;
      const m = leg.direction === 'long' ? p : 1 / p;

      validatedLegs.push({
        index,
        leg,
        swapPoints: swapPoints!,
        digits: digits!,
        contractSize: k,
        price: p,
        alpha,
        beta,
        m,
      });
    }
  });

  const firstCurrency = legsInput.length > 0 ? legsInput[0].from : '';

  if (l1Error !== null || hasAnyLegError || validatedLegs.length === 0) {
    return {
      isValid: false,
      l1Error,
      legErrors,
      legs: [],
      balances: [],
      traversalProduct: 0,
      closesAllCurrencies: false,
      firstCurrency,
      firstCurrencyBalance: null,
      firstCurrencyBalanceRounded: null,
      quoteSummaries: [],
      totalConvertedSwap: null,
      totalConvertedSwapRounded: null,
      missingConversionCurrencies: [],
      balancesRounded: null,
    };
  }

  const L1 = l1Parsed!;
  const legsResult: LegCalculationResult[] = [];
  const balanceMap = new Map<string, { bought: number; sold: number }>();
  const orderedCurrencies: string[] = [];

  const ensureCurrency = (c: string) => {
    if (!balanceMap.has(c)) {
      balanceMap.set(c, { bought: 0, sold: 0 });
      orderedCurrencies.push(c);
    }
    return balanceMap.get(c)!;
  };

  let currentLot = L1;
  let currentRounded: number | null =
    validLotStep !== null ? roundToLotStep(L1, validLotStep) : null;
  let traversalProduct = 1;
  const roundedMap = validLotStep !== null ? new Map<string, { bought: number; sold: number }>() : null;

  const ensureRounded = (c: string) => {
    if (!roundedMap) return null;
    if (!roundedMap.has(c)) roundedMap.set(c, { bought: 0, sold: 0 });
    return roundedMap.get(c)!;
  };

  for (let i = 0; i < validatedLegs.length; i++) {
    const v = validatedLegs[i];
    if (i > 0) {
      const prev = legsResult[i - 1];
      currentLot = (prev.lotsExact * prev.beta) / v.alpha;
      if (validLotStep !== null && prev.lotsRounded !== null) {
        currentRounded = roundToLotStep((prev.lotsRounded * prev.beta) / v.alpha, validLotStep);
      }
    }

    const boughtUnits = currentLot * v.alpha;
    const soldUnits = currentLot * v.beta;
    const swapInQuote = v.swapPoints * Math.pow(10, -v.digits) * v.contractSize * currentLot;
    const lotsRounded = currentRounded;
    const boughtUnitsRounded = lotsRounded !== null ? lotsRounded * v.alpha : null;
    const soldUnitsRounded = lotsRounded !== null ? lotsRounded * v.beta : null;
    const swapInQuoteRounded =
      lotsRounded !== null
        ? v.swapPoints * Math.pow(10, -v.digits) * v.contractSize * lotsRounded
        : null;

    traversalProduct *= v.m;

    const fromBal = ensureCurrency(v.leg.from);
    fromBal.bought += boughtUnits;
    const toBal = ensureCurrency(v.leg.to);
    toBal.sold += soldUnits;

    if (boughtUnitsRounded !== null && soldUnitsRounded !== null) {
      const fromR = ensureRounded(v.leg.from);
      const toR = ensureRounded(v.leg.to);
      if (fromR && toR) {
        fromR.bought += boughtUnitsRounded;
        toR.sold += soldUnitsRounded;
      }
    }

    legsResult.push({
      legIndex: i,
      from: v.leg.from,
      to: v.leg.to,
      pairSymbol: v.leg.pairSymbol,
      base: v.leg.base,
      quote: v.leg.quote,
      direction: v.leg.direction,
      swapPoints: v.swapPoints,
      digits: v.digits,
      contractSize: v.contractSize,
      price: v.price,
      alpha: v.alpha,
      beta: v.beta,
      m: v.m,
      lotsExact: currentLot,
      lotsRounded,
      boughtUnits,
      soldUnits,
      boughtUnitsRounded,
      soldUnitsRounded,
      swapInQuote,
      swapInQuoteRounded,
      errors: [],
    });
  }

  const closesAllCurrencies = Math.abs(traversalProduct - 1) <= 1e-9;

  const balances: CurrencyBalance[] = orderedCurrencies.map((currency) => {
    const entry = balanceMap.get(currency)!;
    // Per le valute intermedie l'azzeramento è garantito dalla formula esatta;
    // eventuali residui sotto 1e-9 rispetto al volume sono solo arrotondamento IEEE-754.
    const rawNet = entry.bought - entry.sold;
    const scale = Math.max(1, entry.bought, entry.sold);
    const isIntermediate = currency !== firstCurrency;
    const net = isIntermediate && Math.abs(rawNet) <= scale * 1e-12 ? 0 : rawNet;
    return {
      currency,
      bought: entry.bought,
      sold: entry.sold,
      net,
    };
  });

  const firstCurrencyBalance =
    balances.find((b) => b.currency === firstCurrency) ?? null;

  const balancesRounded: CurrencyBalance[] | null = roundedMap
    ? orderedCurrencies.map((currency) => {
        const entry = roundedMap.get(currency) ?? { bought: 0, sold: 0 };
        return {
          currency,
          bought: entry.bought,
          sold: entry.sold,
          net: entry.bought - entry.sold,
        };
      })
    : null;
  const firstCurrencyBalanceRounded =
    balancesRounded?.find((b) => b.currency === firstCurrency) ?? null;

  const quoteMap = new Map<string, { exact: number; rounded: number | null }>();
  for (const leg of legsResult) {
    const prev = quoteMap.get(leg.quote) ?? { exact: 0, rounded: leg.swapInQuoteRounded === null ? null : 0 };
    prev.exact += leg.swapInQuote;
    if (prev.rounded !== null && leg.swapInQuoteRounded !== null) {
      prev.rounded += leg.swapInQuoteRounded;
    } else {
      prev.rounded = null;
    }
    quoteMap.set(leg.quote, prev);
  }

  const depCurr = depositCurrency.trim().toUpperCase();
  const quoteSummaries: QuoteSwapSummary[] = [];
  const missingConversionCurrencies: string[] = [];
  let convertedSum = 0;
  let convertedSumRounded = 0;
  let allHaveRates = depCurr.length > 0;
  let allRoundedConvertible = depCurr.length > 0;

  for (const [quoteCurrency, bucket] of quoteMap.entries()) {
    const totalSwapInQuote = bucket.exact;
    let conversionRate: number | null = null;
    if (depCurr) {
      if (quoteCurrency === depCurr) {
        conversionRate = 1;
      } else {
        const rateRaw = conversionRatesRaw[quoteCurrency] ?? '';
        const parsedRate = parseLocaleNumber(rateRaw);
        if (parsedRate !== null && parsedRate > 0) {
          conversionRate = parsedRate;
        }
      }
    }

    const convertedValue =
      conversionRate !== null ? totalSwapInQuote * conversionRate : null;
    const convertedValueRounded =
      conversionRate !== null && bucket.rounded !== null ? bucket.rounded * conversionRate : null;

    if (depCurr && conversionRate === null) {
      allHaveRates = false;
      allRoundedConvertible = false;
      missingConversionCurrencies.push(quoteCurrency);
    } else if (convertedValue !== null) {
      convertedSum += convertedValue;
      if (convertedValueRounded !== null) convertedSumRounded += convertedValueRounded;
      else allRoundedConvertible = false;
    }

    quoteSummaries.push({
      quoteCurrency,
      totalSwapInQuote,
      totalSwapInQuoteRounded: bucket.rounded,
      conversionRate,
      convertedValue,
      convertedValueRounded,
    });
  }

  return {
    isValid: true,
    l1Error: null,
    legErrors: {},
    legs: legsResult,
    balances,
    balancesRounded,
    traversalProduct,
    closesAllCurrencies,
    firstCurrency,
    firstCurrencyBalance,
    firstCurrencyBalanceRounded,
    quoteSummaries,
    totalConvertedSwap: depCurr && allHaveRates ? convertedSum : null,
    totalConvertedSwapRounded:
      depCurr && allHaveRates && allRoundedConvertible ? convertedSumRounded : null,
    missingConversionCurrencies,
  };
}
