import {
  LogParseResult,
  NormalizedPair,
  PairRow,
  PairsValidationResult,
  PendingSpec,
  SymbolConflict,
} from '../types/swap';
import { inferInstrumentSpec } from './instrumentSpec';

export function normalizeSymbol(raw: string): {
  cleaned: string;
  base: string;
  quote: string;
  isValid: boolean;
  error?: string;
} {
  let s = raw.trim();
  if (!s) {
    return { cleaned: '', base: '', quote: '', isValid: false, error: 'Simbolo vuoto.' };
  }

  // Rimuove suffisso finale ".r" oppure "m"
  if (s.toLowerCase().endsWith('.r')) {
    s = s.slice(0, -2);
  } else if (s.length === 7 && (s.endsWith('m') || s.endsWith('M'))) {
    s = s.slice(0, -1);
  }

  const cleaned = s.toUpperCase();
  if (!/^[A-Z]{6}$/.test(cleaned)) {
    return {
      cleaned,
      base: cleaned.slice(0, 3),
      quote: cleaned.slice(3, 6),
      isValid: false,
      error: 'Il simbolo deve contenere esattamente 6 lettere (3 base + 3 quotata, dopo eventuale suffisso .r o m).',
    };
  }

  const base = cleaned.slice(0, 3);
  const quote = cleaned.slice(3, 6);
  if (base === quote) {
    return {
      cleaned,
      base,
      quote,
      isValid: false,
      error: 'Valuta base e valuta quotata non possono coincidere.',
    };
  }

  return { cleaned, base, quote, isValid: true };
}

export function defaultDigitsForQuote(quote: string): number {
  const q = quote.trim().toUpperCase();
  return inferInstrumentSpec('XXX', q).digits;
}

export function specFieldsForSymbol(raw: string): Pick<
  PairRow,
  'digits' | 'contractSize' | 'specNeedsConfirmation' | 'specConfirmed'
> {
  const norm = normalizeSymbol(raw);
  if (!norm.isValid) {
    return {
      digits: '5',
      contractSize: '100000',
      specNeedsConfirmation: false,
      specConfirmed: true,
    };
  }
  const spec = inferInstrumentSpec(norm.base, norm.quote);
  return {
    digits: String(spec.digits),
    contractSize: String(spec.contractSize),
    specNeedsConfirmation: spec.needsConfirmation,
    specConfirmed: !spec.needsConfirmation,
  };
}

export function parseContractSize(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, '');
  if (!/^[+]?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function contractSizeError(raw: string): string {
  if (/[.,]/.test(raw)) {
    return 'Scrivi la dimensione del contratto senza separatori delle migliaia, per esempio 100000.';
  }
  return 'La dimensione del contratto K deve essere un intero maggiore di zero, senza separatori.';
}

function sameAmount(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a === b;
  return Math.abs(a - b) <= 1e-9;
}

export function parseLocaleNumber(raw: string): number | null {
  let s = raw.trim().replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, '');
  if (!s) return null;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    s = s.replace(',', '.');
  }

  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) {
    return null;
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function formatNumberIt(value: number, minDecimals = 2, maxDecimals = 2): string {
  return value.toLocaleString('it-IT', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  });
}

export function createRowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `row_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function parseSwapLog(text: string): LogParseResult {
  const lines = text.split(/\r?\n/);
  const pattern = /([^\s|]+)\s*\|\s*long\s+([+\-\u2212\u2013\u2014]?\d+(?:[.,]\d+)?)\s*\|\s*short\s+([+\-\u2212\u2013\u2014]?\d+(?:[.,]\d+)?)\s*\|\s*in\s+punti\b/i;

  let totalMatchedLines = 0;
  let ignoredLines = 0;
  let mergedDuplicatesCount = 0;

  interface BucketItem {
    rawSymbol: string;
    normalizedSymbol: string;
    base: string;
    quote: string;
    swapLong: number;
    swapShort: number;
    lineNumber: number;
  }

  const bySymbol = new Map<string, BucketItem[]>();

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      ignoredLines += 1;
      return;
    }

    const match = trimmed.match(pattern);
    if (!match) {
      ignoredLines += 1;
      return;
    }

    const rawSymbol = match[1];
    const swapLong = parseLocaleNumber(match[2]);
    const swapShort = parseLocaleNumber(match[3]);
    if (swapLong === null || swapShort === null) {
      ignoredLines += 1;
      return;
    }

    totalMatchedLines += 1;
    const norm = normalizeSymbol(rawSymbol);
    const key = norm.isValid ? norm.cleaned : rawSymbol.trim().toUpperCase();

    const item: BucketItem = {
      rawSymbol,
      normalizedSymbol: key,
      base: norm.base,
      quote: norm.quote,
      swapLong,
      swapShort,
      lineNumber: idx + 1,
    };

    const existing = bySymbol.get(key) ?? [];
    // Controlla se esiste già una voce con gli stessi swap
    const identical = existing.find(
      (e) =>
        Math.abs(e.swapLong - item.swapLong) <= 1e-12 &&
        Math.abs(e.swapShort - item.swapShort) <= 1e-12
    );

    if (identical) {
      mergedDuplicatesCount += 1;
    } else {
      existing.push(item);
      bySymbol.set(key, existing);
    }
  });

  const uniqueRows: PairRow[] = [];
  const conflicts: LogParseResult['conflicts'] = [];

  for (const [symbol, variants] of bySymbol.entries()) {
    if (variants.length > 1) {
      conflicts.push({
        symbol,
        variants: variants.map((v) => ({
          rawSymbol: v.rawSymbol,
          swapLong: v.swapLong,
          swapShort: v.swapShort,
          lineNumber: v.lineNumber,
        })),
      });
    }

    for (const v of variants) {
      const spec = specFieldsForSymbol(v.normalizedSymbol);
      uniqueRows.push({
        id: createRowId(),
        symbolRaw: v.normalizedSymbol,
        swapLong: String(v.swapLong),
        swapShort: String(v.swapShort),
        digits: spec.digits,
        digitsCustom: false,
        contractSize: spec.contractSize,
        contractCustom: false,
        specNeedsConfirmation: spec.specNeedsConfirmation,
        specConfirmed: spec.specConfirmed,
        price: '',
      });
    }
  }

  return {
    uniqueRows,
    totalMatchedLines,
    ignoredLines,
    mergedDuplicatesCount,
    conflicts,
  };
}

export function validatePairs(rows: PairRow[]): PairsValidationResult {
  const rowErrors: Record<string, string[]> = {};
  const parsedRows: Array<{
    row: PairRow;
    symbol: string;
    base: string;
    quote: string;
    swapLong: number | null;
    swapShort: number | null;
    digits: number | null;
    contractSize: number | null;
    price: number | null;
    hasRowError: boolean;
  }> = [];

  for (const row of rows) {
    const reasons: string[] = [];
    const norm = normalizeSymbol(row.symbolRaw);
    if (!norm.isValid) {
      reasons.push(norm.error || 'Simbolo non valido.');
    }

    const swapLong = parseLocaleNumber(row.swapLong);
    if (swapLong === null) {
      reasons.push('Swap long non valido.');
    }

    const swapShort = parseLocaleNumber(row.swapShort);
    if (swapShort === null) {
      reasons.push('Swap short non valido.');
    }

    const digitsNum = parseLocaleNumber(row.digits);
    let digits: number | null = null;
    if (digitsNum === null || !Number.isInteger(digitsNum) || digitsNum <= 0) {
      reasons.push('Le cifre del prezzo devono essere un intero maggiore di zero.');
    } else {
      digits = digitsNum;
    }

    const kNum = parseContractSize(row.contractSize);
    let contractSize: number | null = null;
    if (kNum === null) {
      reasons.push(contractSizeError(row.contractSize));
    } else {
      contractSize = kNum;
    }

    let price: number | null = null;
    if (row.price.trim() !== '') {
      const pNum = parseLocaleNumber(row.price);
      if (pNum === null || pNum <= 0) {
        reasons.push('Il prezzo P, se inserito, deve essere maggiore di zero.');
      } else {
        price = pNum;
      }
    }

    if (reasons.length > 0) {
      rowErrors[row.id] = reasons;
    }

    parsedRows.push({
      row,
      symbol: norm.isValid ? norm.cleaned : row.symbolRaw.trim().toUpperCase(),
      base: norm.base,
      quote: norm.quote,
      swapLong,
      swapShort,
      digits,
      contractSize,
      price,
      hasRowError: reasons.length > 0,
    });
  }

  // Raggruppa per simbolo normalizzato per rilevare duplicati e conflitti di swap
  const bySymbol = new Map<string, typeof parsedRows>();
  for (const item of parsedRows) {
    if (!item.symbol) continue;
    const list = bySymbol.get(item.symbol) ?? [];
    list.push(item);
    bySymbol.set(item.symbol, list);
  }

  const conflicts: SymbolConflict[] = [];
  const identicalDuplicates: Array<{ symbol: string; rowIds: string[] }> = [];
  const conflictingSymbols = new Set<string>();
  const keptRowIds = new Set<string>();

  for (const [symbol, group] of bySymbol.entries()) {
    if (group.length === 1) {
      keptRowIds.add(group[0].row.id);
      continue;
    }

    const first = group[0];
    const hasDivergence = group.some((item) => {
      return (
        !sameAmount(first.swapLong, item.swapLong) ||
        !sameAmount(first.swapShort, item.swapShort) ||
        !sameAmount(first.digits, item.digits) ||
        !sameAmount(first.contractSize, item.contractSize) ||
        !sameAmount(first.price, item.price)
      );
    });

    if (hasDivergence) {
      conflictingSymbols.add(symbol);
      conflicts.push({
        symbol,
        entries: group.map((g) => ({
          rowId: g.row.id,
          rawSymbol: g.row.symbolRaw,
          swapLong: g.swapLong,
          swapShort: g.swapShort,
          digits: g.digits,
          contractSize: g.contractSize,
          price: g.price,
        })),
      });
      for (const item of group) {
        const prev = rowErrors[item.row.id] ?? [];
        rowErrors[item.row.id] = [
          ...prev,
          `Conflitto su ${symbol}: swap, cifre, contratto o prezzo delle righe duplicate non coincidono.`,
        ];
      }
    } else {
      keptRowIds.add(first.row.id);
      identicalDuplicates.push({
        symbol,
        rowIds: group.map((g) => g.row.id),
      });
    }
  }

  const validPairs: NormalizedPair[] = [];
  const rowWarnings: Record<string, string[]> = {};
  const pendingSpecs: PendingSpec[] = [];

  for (const item of parsedRows) {
    const pendingSpec =
      item.row.specNeedsConfirmation &&
      !item.row.specConfirmed &&
      !item.hasRowError &&
      !conflictingSymbols.has(item.symbol);

    if (pendingSpec && item.digits !== null && item.contractSize !== null) {
      pendingSpecs.push({
        rowId: item.row.id,
        symbol: item.symbol,
        digits: item.digits,
        contractSize: item.contractSize,
      });
      rowWarnings[item.row.id] = [
        `Cifre ${item.digits} e contratto ${item.contractSize} sono una stima. Conferma per includere ${item.symbol} nel calcolo.`,
      ];
    }

    if (
      !item.hasRowError &&
      !pendingSpec &&
      !conflictingSymbols.has(item.symbol) &&
      keptRowIds.has(item.row.id) &&
      item.swapLong !== null &&
      item.swapShort !== null &&
      item.digits !== null &&
      item.contractSize !== null
    ) {
      validPairs.push({
        id: item.row.id,
        symbol: item.symbol,
        base: item.base,
        quote: item.quote,
        swapLong: item.swapLong,
        swapShort: item.swapShort,
        digits: item.digits,
        contractSize: item.contractSize,
        price: item.price,
      });
    }
  }

  return {
    validPairs,
    rowErrors,
    rowWarnings,
    conflicts,
    identicalDuplicates,
    pendingSpecs,
    canCalculateCycles: validPairs.length > 0,
  };
}

export function mergeImportedRows(prev: PairRow[], incoming: PairRow[]): PairRow[] {
  const incomingBySymbol = new Map<string, PairRow[]>();
  const passthrough: PairRow[] = [];

  for (const row of incoming) {
    const norm = normalizeSymbol(row.symbolRaw);
    if (!norm.isValid) {
      passthrough.push(row);
      continue;
    }
    const list = incomingBySymbol.get(norm.cleaned) ?? [];
    list.push(row);
    incomingBySymbol.set(norm.cleaned, list);
  }

  const copy = [...prev];
  const indexBySymbol = new Map<string, number[]>();
  copy.forEach((row, idx) => {
    const norm = normalizeSymbol(row.symbolRaw);
    if (!norm.isValid) return;
    const list = indexBySymbol.get(norm.cleaned) ?? [];
    list.push(idx);
    indexBySymbol.set(norm.cleaned, list);
  });

  const append = (row: PairRow) => {
    copy.push(row);
  };

  for (const [symbol, variants] of incomingBySymbol) {
    if (variants.length > 1) {
      for (const variant of variants) append(variant);
      continue;
    }

    const incomingRow = variants[0];
    const existingIdxs = indexBySymbol.get(symbol) ?? [];
    if (existingIdxs.length !== 1) {
      append(incomingRow);
      continue;
    }

    const existing = copy[existingIdxs[0]];
    const existingLong = parseLocaleNumber(existing.swapLong);
    const existingShort = parseLocaleNumber(existing.swapShort);
    const incomingLong = parseLocaleNumber(incomingRow.swapLong);
    const incomingShort = parseLocaleNumber(incomingRow.swapShort);
    const sameSwaps = sameAmount(existingLong, incomingLong) && sameAmount(existingShort, incomingShort);

    const existingDigits = parseLocaleNumber(existing.digits);
    const incomingDigits = parseLocaleNumber(incomingRow.digits);
    const existingK = parseContractSize(existing.contractSize);
    const incomingK = parseContractSize(incomingRow.contractSize);
    const existingPrice = existing.price.trim() ? parseLocaleNumber(existing.price) : null;
    const incomingPrice = incomingRow.price.trim() ? parseLocaleNumber(incomingRow.price) : null;

    const digitsDiverge = existing.digitsCustom && !sameAmount(existingDigits, incomingDigits);
    const contractDiverge = existing.contractCustom && !sameAmount(existingK, incomingK);
    const priceDiverge =
      existing.price.trim() !== '' &&
      incomingRow.price.trim() !== '' &&
      !sameAmount(existingPrice, incomingPrice);

    if (!sameSwaps || digitsDiverge || contractDiverge || priceDiverge) {
      append(incomingRow);
      continue;
    }

    const spec = specFieldsForSymbol(incomingRow.symbolRaw);
    copy[existingIdxs[0]] = {
      ...existing,
      swapLong: incomingRow.swapLong,
      swapShort: incomingRow.swapShort,
      digits: existing.digitsCustom ? existing.digits : spec.digits,
      contractSize: existing.contractCustom ? existing.contractSize : spec.contractSize,
      specNeedsConfirmation: existing.digitsCustom || existing.contractCustom
        ? existing.specNeedsConfirmation
        : spec.specNeedsConfirmation,
      specConfirmed:
        existing.digitsCustom || existing.contractCustom
          ? existing.specConfirmed
          : spec.specConfirmed,
    };
  }

  for (const row of passthrough) append(row);
  return copy;
}
