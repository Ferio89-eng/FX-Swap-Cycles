import {
  isMarketWatchCurrency,
  isThreeLetterCurrencyCode,
  resolveMarketWatchEdge,
} from '../data/marketWatch';
import {
  CurrencyBalanceRow,
  CycleCalculationOutput,
  CycleEdgeInput,
  EdgeCalculation,
  RowValidationError,
  ValidationResult,
} from '../types/cycle';
import {
  getStepDecimalPlaces,
  parseDecimalInput,
  roundToStep,
} from './numberFormat';

const CYCLE_CLOSURE_REL_TOL = 1e-9;
const FIXED_CONTRACT_SIZE = 100000;

export function normalizeCurrencyCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function currencyCodeError(code: string, role: 'partenza' | 'arrivo'): string | null {
  if (!code) {
    return null;
  }
  if (!isThreeLetterCurrencyCode(code)) {
    return `La valuta di ${role} deve essere un codice di 3 lettere (es. USD). Valore inserito: "${code}".`;
  }
  if (!isMarketWatchCurrency(code)) {
    return `La valuta di ${role} "${code}" non compare in nessuna coppia del Market Watch.`;
  }
  return null;
}

export function validateCycleInputs(
  edges: CycleEdgeInput[],
  lot1Raw: string,
  lotStepRaw: string
): ValidationResult {
  const globalErrors: string[] = [];
  const rowErrors: Record<string, RowValidationError> = {};

  const addRowError = (
    edge: CycleEdgeInput,
    rowIndex: number,
    field: keyof RowValidationError['fields'],
    message: string
  ) => {
    if (!rowErrors[edge.id]) {
      rowErrors[edge.id] = { rowIndex, fields: {}, messages: [] };
    }
    rowErrors[edge.id].fields[field] = true;
    if (!rowErrors[edge.id].messages.includes(message)) {
      rowErrors[edge.id].messages.push(message);
    }
  };

  if (edges.length < 2 || edges.length > 50) {
    globalErrors.push(
      `Il ciclo deve avere un numero N di archi (e valute distinte) compreso tra 2 e 50 (attualmente N = ${edges.length}).`
    );
  }

  const lot1Parsed = parseDecimalInput(lot1Raw);
  let lot1Error: string | null = null;
  if (lot1Parsed === null) {
    lot1Error = 'Inserisci il lotto iniziale L₁ (maggiore di zero).';
  } else if (Number.isNaN(lot1Parsed) || lot1Parsed <= 0) {
    lot1Error = 'Il lotto iniziale L₁ deve essere un numero maggiore di zero.';
  }

  const lotStepParsed = parseDecimalInput(lotStepRaw);
  let lotStepError: string | null = null;
  if (lotStepParsed !== null && (Number.isNaN(lotStepParsed) || lotStepParsed <= 0)) {
    lotStepError = 'Il passo lotto, se compilato, deve essere maggiore di zero (es. 0,01).';
  }

  const normalizedStarts = edges.map((e) => normalizeCurrencyCode(e.from));
  const normalizedEnds = edges.map((e) => normalizeCurrencyCode(e.to));

  const startCounts = new Map<string, number[]>();
  const endCounts = new Map<string, number[]>();

  normalizedStarts.forEach((code, idx) => {
    if (code) {
      const list = startCounts.get(code) ?? [];
      list.push(idx);
      startCounts.set(code, list);
    }
  });

  normalizedEnds.forEach((code, idx) => {
    if (code) {
      const list = endCounts.get(code) ?? [];
      list.push(idx);
      endCounts.set(code, list);
    }
  });

  edges.forEach((edge, i) => {
    const start = normalizedStarts[i];
    const end = normalizedEnds[i];

    const startCodeError = currencyCodeError(start, 'partenza');
    const endCodeError = currencyCodeError(end, 'arrivo');

    if (!start) {
      addRowError(edge, i, 'from', 'Inserisci il codice della valuta di partenza.');
    } else if (startCodeError) {
      addRowError(edge, i, 'from', startCodeError);
    }
    if (!end) {
      addRowError(edge, i, 'to', 'Inserisci il codice della valuta di arrivo.');
    } else if (endCodeError) {
      addRowError(edge, i, 'to', endCodeError);
    }

    if (start && end && start === end) {
      addRowError(
        edge,
        i,
        'to',
        `La valuta di partenza e la valuta di arrivo non possono coincidere (${start}).`
      );
    }

    if (start) {
      const dupIndices = startCounts.get(start) ?? [];
      if (dupIndices.length > 1) {
        addRowError(
          edge,
          i,
          'from',
          `La valuta "${start}" compare più volte come partenza nel ciclo: tutte le N valute devono essere distinte.`
        );
      }
    }

    if (end) {
      const dupEndIndices = endCounts.get(end) ?? [];
      if (dupEndIndices.length > 1) {
        addRowError(
          edge,
          i,
          'to',
          `La valuta "${end}" compare più volte come arrivo nel ciclo: tutte le N valute devono essere distinte.`
        );
      }
    }

    // Continuità della catena: arrivo dell'arco i == partenza dell'arco i+1 (ultimo -> primo)
    if (edges.length >= 2 && start && end) {
      const nextIdx = (i + 1) % edges.length;
      const nextStart = normalizedStarts[nextIdx];
      if (nextStart && end !== nextStart) {
        if (i < edges.length - 1) {
          addRowError(
            edge,
            i,
            'to',
            `La valuta di arrivo (${end}) deve coincidere con la valuta di partenza dell'arco ${i + 2} (${nextStart}).`
          );
        } else {
          addRowError(
            edge,
            i,
            'to',
            `La valuta di arrivo dell'ultimo arco (${end}) deve coincidere con la valuta di partenza del primo arco (${nextStart}).`
          );
        }
      }
    }

    // Coppia solo se entrambi i codici sono valute di 3 lettere del Market Watch.
    // Spezzoni come US + DJPY non vengono più letti come USDJPY.
    if (!startCodeError && !endCodeError && start && end && start !== end) {
      const resolved = resolveMarketWatchEdge(start, end);
      if (!resolved) {
        addRowError(
          edge,
          i,
          'baseSide',
          `Coppia non presente nel Market Watch: né ${start}${end} né ${end}${start} figurano nell'elenco disponibile.`
        );
      }
    }

    // Prezzo P > 0
    const priceParsed = parseDecimalInput(edge.price);
    if (priceParsed === null) {
      addRowError(edge, i, 'price', 'Inserisci il prezzo P (maggiore di zero).');
    } else if (Number.isNaN(priceParsed) || priceParsed <= 0) {
      addRowError(edge, i, 'price', 'Il prezzo P deve essere un numero maggiore di zero.');
    }
  });

  const hasRowErrors = Object.keys(rowErrors).length > 0;
  const isValid =
    globalErrors.length === 0 &&
    lot1Error === null &&
    lotStepError === null &&
    !hasRowErrors;

  return {
    isValid,
    globalErrors,
    lot1Error,
    lotStepError,
    rowErrors,
  };
}

export function calculateCurrencyCycle(
  edges: CycleEdgeInput[],
  lot1Raw: string,
  lotStepRaw: string
): CycleCalculationOutput | null {
  const validation = validateCycleInputs(edges, lot1Raw, lotStepRaw);
  if (!validation.isValid) {
    return null;
  }

  const lot1 = parseDecimalInput(lot1Raw)!;
  const lotStepParsed = parseDecimalInput(lotStepRaw);
  const hasLotStep = lotStepParsed !== null && lotStepParsed > 0;
  const stepDecimals = hasLotStep ? getStepDecimalPlaces(lotStepParsed!) : 0;

  // Passo 1: calcola alpha_i, beta_i, m_i per ogni arco in base alla coppia fissa del Market Watch
  const baseParams = edges.map((edge, idx) => {
    const from = normalizeCurrencyCode(edge.from);
    const to = normalizeCurrencyCode(edge.to);
    const resolved = resolveMarketWatchEdge(from, to)!;
    const price = parseDecimalInput(edge.price)!;
    const contractSize = FIXED_CONTRACT_SIZE;

    const isLongBaseFrom = resolved.baseSide === 'from' && resolved.direction === 'long';
    const alpha = isLongBaseFrom ? contractSize : contractSize * price;
    const beta = isLongBaseFrom ? contractSize * price : contractSize;
    const multiplier = isLongBaseFrom ? price : 1 / price;

    return {
      index: idx,
      id: edge.id,
      from,
      to,
      baseCurrency: resolved.baseCurrency,
      quoteCurrency: resolved.quoteCurrency,
      baseSide: resolved.baseSide,
      direction: resolved.direction,
      pairLabel: resolved.symbol,
      price,
      contractSize,
      alpha,
      beta,
      multiplier,
    };
  });

  // Passo 2: catena dei lotti L_{i+1} = L_i * beta_i / alpha_{i+1}
  const exactLots: number[] = new Array(edges.length);
  exactLots[0] = lot1;
  for (let i = 0; i < edges.length - 1; i++) {
    exactLots[i + 1] = (exactLots[i] * baseParams[i].beta) / baseParams[i + 1].alpha;
  }

  // Lotti arrotondati: L_1 resta il valore inserito; L_2..L_N arrotondati al passo più vicino
  const roundedLots: number[] | null = hasLotStep
    ? exactLots.map((lot, idx) => (idx === 0 ? lot1 : roundToStep(lot, lotStepParsed!)))
    : null;

  const calculatedEdges: EdgeCalculation[] = baseParams.map((item, idx) => ({
    ...item,
    exactLot: exactLots[idx],
    roundedLot: roundedLots ? roundedLots[idx] : null,
  }));

  // Passo 3: prodotto m_1 * m_2 * ... * m_N e verifica chiusura ciclo (tolleranza relativa 1e-9)
  let productM = 1;
  for (const item of calculatedEdges) {
    productM *= item.multiplier;
  }
  const relativeDeviation = Math.abs(productM - 1);
  const isClosed = relativeDeviation <= CYCLE_CLOSURE_REL_TOL;

  // Passo 4: saldi per valuta con lotti esatti
  const n = calculatedEdges.length;
  const exactBalances: CurrencyBalanceRow[] = calculatedEdges.map((edge, i) => {
    const prevEdge = calculatedEdges[(i - 1 + n) % n];
    const bought = edge.exactLot * edge.alpha;
    const sold = prevEdge.exactLot * prevEdge.beta;
    let balance = bought - sold;

    if (i > 0) {
      const scale = Math.max(bought, sold, 1);
      if (Math.abs(balance) <= 1e-11 * scale) {
        balance = 0;
      }
    } else if (isClosed) {
      balance = 0;
    }

    return {
      currency: edge.from,
      isFirstCurrency: i === 0,
      bought,
      sold,
      balance,
    };
  });

  // Passo 5: saldi per valuta con lotti arrotondati (se passo lotto compilato)
  const roundedBalances: CurrencyBalanceRow[] | null = roundedLots
    ? calculatedEdges.map((edge, i) => {
        const prevIdx = (i - 1 + n) % n;
        const prevEdge = calculatedEdges[prevIdx];
        const bought = roundedLots[i] * edge.alpha;
        const sold = roundedLots[prevIdx] * prevEdge.beta;
        let balance = bought - sold;
        const scale = Math.max(bought, sold, 1);
        if (Math.abs(balance) <= 1e-12 * scale) {
          balance = 0;
        }
        return {
          currency: edge.from,
          isFirstCurrency: i === 0,
          bought,
          sold,
          balance,
        };
      })
    : null;

  return {
    edges: calculatedEdges,
    productM,
    relativeDeviation,
    isClosed,
    firstCurrency: calculatedEdges[0].from,
    firstCurrencyResidual: exactBalances[0].balance,
    exactBalances,
    roundedBalances,
    lotStepUsed: hasLotStep ? lotStepParsed! : null,
    lotStepDecimals: stepDecimals,
  };
}
