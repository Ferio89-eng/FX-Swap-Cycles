/**
 * Parses a decimal number typed with either ',' or '.' as decimal separator.
 * Returns null if empty, or NaN if syntactically invalid.
 */
export function parseDecimalInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }

  // Allow spaces used cleanly only around value (already trimmed); reject inner whitespace
  if (/\s/.test(trimmed)) {
    return Number.NaN;
  }

  const commaCount = (trimmed.match(/,/g) ?? []).length;
  const dotCount = (trimmed.match(/\./g) ?? []).length;

  // Reject ambiguous inputs containing both separators or repeated separators
  if (commaCount + dotCount > 1) {
    return Number.NaN;
  }

  const normalized = trimmed.replace(',', '.');
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(normalized)) {
    return Number.NaN;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function getStepDecimalPlaces(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 2;
  const s = step.toString().toLowerCase();
  if (s.includes('e-')) {
    const [mantissa, exp] = s.split('e-');
    const expNum = Number.parseInt(exp, 10);
    const mantissaDecimals = mantissa.includes('.') ? mantissa.split('.')[1].length : 0;
    return Math.min(12, expNum + mantissaDecimals);
  }
  if (!s.includes('.')) return 0;
  return Math.min(12, s.split('.')[1].length);
}

export function roundToStep(value: number, step: number): number {
  const decimals = getStepDecimalPlaces(step);
  const k = Math.round(value / step + 1e-12);
  return Number((k * step).toFixed(decimals));
}

export function formatItalianNumber(
  value: number,
  minDecimals: number,
  maxDecimals: number
): string {
  const safeVal = Object.is(value, -0) ? 0 : value;
  return new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(safeVal);
}

export function formatExactLot(value: number): string {
  return formatItalianNumber(value, 8, 10);
}

export function formatRoundedLot(value: number, stepDecimals: number): string {
  const decimals = Math.max(2, stepDecimals);
  return formatItalianNumber(value, decimals, Math.max(decimals, 8));
}

export function formatMultiplier(value: number): string {
  return formatItalianNumber(value, 6, 8);
}

export function formatCurrencyAmount(value: number): string {
  return formatItalianNumber(value, 2, 6);
}

export function formatPriceOrSize(value: number): string {
  return formatItalianNumber(value, 0, 8);
}
