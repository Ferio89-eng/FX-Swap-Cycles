import { CustomCycleLeg, PairRow } from '../types/swap';
import { createRowId, specFieldsForSymbol } from './swapParser';

export function buildVerifica1Rows(): PairRow[] {
  const data = [
    { symbol: 'NZDCHF', long: '2.19', short: '-5.20' },
    { symbol: 'NZDUSD', long: '-3.17', short: '0.60' },
    { symbol: 'USDSEK', long: '33.37', short: '-89.18' },
    { symbol: 'SEKJPY', long: '-0.71', short: '-0.73' },
    { symbol: 'NOKJPY', long: '0.70', short: '-1.78' },
    { symbol: 'EURNOK', long: '-84.14', short: '15.74' },
    { symbol: 'EURCHF', long: '3.61', short: '-9.70' },
  ];

  return data.map((d) => {
    const spec = specFieldsForSymbol(d.symbol);
    return {
      id: createRowId(),
      symbolRaw: d.symbol,
      swapLong: d.long,
      swapShort: d.short,
      digits: spec.digits,
      digitsCustom: false,
      contractSize: spec.contractSize,
      contractCustom: false,
      specNeedsConfirmation: spec.specNeedsConfirmation,
      specConfirmed: spec.specConfirmed,
      price: '',
    };
  });
}

export function buildVerifica2Data(): {
  rows: PairRow[];
  legs: CustomCycleLeg[];
  l1: string;
} {
  const rows: PairRow[] = [
    {
      id: createRowId(),
      symbolRaw: 'NZDCHF',
      swapLong: '2.19',
      swapShort: '-5.20',
      digits: '5',
      digitsCustom: true,
      contractSize: '100000',
      contractCustom: true,
      specNeedsConfirmation: false,
      specConfirmed: true,
      price: '0.46575',
    },
    {
      id: createRowId(),
      symbolRaw: 'NZDUSD',
      swapLong: '-3.17',
      swapShort: '0.60',
      digits: '5',
      digitsCustom: true,
      contractSize: '100000',
      contractCustom: true,
      specNeedsConfirmation: false,
      specConfirmed: true,
      price: '0.58068',
    },
    {
      id: createRowId(),
      symbolRaw: 'USDJPY',
      swapLong: '3.92',
      swapShort: '-17.42',
      digits: '3',
      digitsCustom: true,
      contractSize: '100000',
      contractCustom: true,
      specNeedsConfirmation: false,
      specConfirmed: true,
      price: '160.859',
    },
    {
      id: createRowId(),
      symbolRaw: 'CHFJPY',
      swapLong: '-11.78',
      swapShort: '2.46',
      digits: '3',
      digitsCustom: true,
      contractSize: '100000',
      contractCustom: true,
      specNeedsConfirmation: false,
      specConfirmed: true,
      price: '187.894',
    },
  ];

  const legs: CustomCycleLeg[] = [
    {
      id: createRowId(),
      pairId: rows[0].id,
      pairSymbol: 'NZDCHF',
      base: 'NZD',
      quote: 'CHF',
      from: 'CHF',
      to: 'NZD',
      direction: 'short',
      swapPoints: '-5.20',
      digits: '5',
      contractSize: '100000',
      price: '0.46575',
    },
    {
      id: createRowId(),
      pairId: rows[1].id,
      pairSymbol: 'NZDUSD',
      base: 'NZD',
      quote: 'USD',
      from: 'NZD',
      to: 'USD',
      direction: 'long',
      swapPoints: '-3.17',
      digits: '5',
      contractSize: '100000',
      price: '0.58068',
    },
    {
      id: createRowId(),
      pairId: rows[2].id,
      pairSymbol: 'USDJPY',
      base: 'USD',
      quote: 'JPY',
      from: 'USD',
      to: 'JPY',
      direction: 'long',
      swapPoints: '3.92',
      digits: '3',
      contractSize: '100000',
      price: '160.859',
    },
    {
      id: createRowId(),
      pairId: rows[3].id,
      pairSymbol: 'CHFJPY',
      base: 'CHF',
      quote: 'JPY',
      from: 'JPY',
      to: 'CHF',
      direction: 'short',
      swapPoints: '2.46',
      digits: '3',
      contractSize: '100000',
      price: '187.894',
    },
  ];

  return { rows, legs, l1: '1' };
}
