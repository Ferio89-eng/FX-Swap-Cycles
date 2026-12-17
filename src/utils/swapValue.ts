export function quoteUnitsPerLot(points: number, digits: number, contractSize: number): number {
  return points * Math.pow(10, -digits) * contractSize;
}

export function toDepositUnits(
  quoteUnits: number,
  quote: string,
  deposit: string,
  rates: Record<string, number>
): number | null {
  if (quote === deposit) return quoteUnits;
  const rate = rates[quote];
  if (rate === undefined || !(rate > 0) || !Number.isFinite(rate)) return null;
  return quoteUnits * rate;
}
