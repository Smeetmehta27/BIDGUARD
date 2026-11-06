import { describe, it, expect } from 'vitest';
import { parseIndianCurrency, formatIndianCurrency, CRORE, LAKH } from '../lib/currency.ts';

describe('Indian Currency Normalization', () => {
  it('should parse crores accurately', () => {
    expect(parseIndianCurrency('INR 3.00 crore')).toBe(3 * CRORE);
    expect(parseIndianCurrency('₹ 3.5 Crore')).toBe(3.5 * CRORE);
    expect(parseIndianCurrency('3.8 cr')).toBe(3.8 * CRORE);
    expect(parseIndianCurrency('6.3 Crores')).toBe(6.3 * CRORE);
  });

  it('should parse lakhs accurately', () => {
    expect(parseIndianCurrency('₹ 50 Lakh')).toBe(50 * LAKH);
    expect(parseIndianCurrency('INR 15.5 Lakhs')).toBe(15.5 * LAKH);
    expect(parseIndianCurrency('40 lacs')).toBe(40 * LAKH);
  });

  it('should parse comma-separated numbers and raw amounts', () => {
    expect(parseIndianCurrency('3,50,00,000')).toBe(35000000);
    expect(parseIndianCurrency('50,00,000')).toBe(5000000);
    expect(parseIndianCurrency(42000000)).toBe(42000000);
  });

  it('should format values with Indian compact and full representation', () => {
    expect(formatIndianCurrency(38000000)).toBe('₹3.80 Cr');
    expect(formatIndianCurrency(5000000)).toBe('₹50 Lakh');
    expect(formatIndianCurrency(150000, { compact: false, symbol: true })).toBe('₹1,50,000');
  });
});

