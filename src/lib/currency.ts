/**
 * Indian currency parsing and normalization utilities.
 * Handles Crores, Lakhs, Thousands and raw Rupees with deterministic precision.
 */

export const CRORE = 10_000_000;
export const LAKH = 100_000;
export const THOUSAND = 1_000;

/**
 * Normalizes any Indian currency string or number to an exact number of Rupees.
 * Examples:
 * - "3.5 crore" -> 35000000
 * - "₹ 50 Lakh" -> 5000000
 * - "INR 8 Cr" -> 80000000
 * - "₹ 1,50,000" -> 150000
 * - 35000000 -> 35000000
 */
export function parseIndianCurrency(input: string | number): number {
  if (typeof input === 'number') {
    return isNaN(input) ? 0 : input;
  }
  if (!input || typeof input !== 'string') {
    return 0;
  }

  const cleaned = input
    .replace(/[₹,]/g, '')
    .replace(/\b(INR|Rs\.?|Rupees)\b/gi, '')
    .trim();

  // Check for Crore
  const croreMatch = cleaned.match(/([\d.]+)\s*(?:cr(?:ore)?s?)\b/i);
  if (croreMatch) {
    const val = parseFloat(croreMatch[1]);
    return Math.round(val * CRORE);
  }

  // Check for Lakh
  const lakhMatch = cleaned.match(/([\d.]+)\s*(?:lakh?s?|lacs?)\b/i);
  if (lakhMatch) {
    const val = parseFloat(lakhMatch[1]);
    return Math.round(val * LAKH);
  }

  // Check for Thousand / K
  const thousandMatch = cleaned.match(/([\d.]+)\s*(?:thousand|k)\b/i);
  if (thousandMatch) {
    const val = parseFloat(thousandMatch[1]);
    return Math.round(val * THOUSAND);
  }

  // Raw number with potential decimals
  const rawNum = parseFloat(cleaned);
  return isNaN(rawNum) ? 0 : Math.round(rawNum);
}

/**
 * Formats a Rupee amount into standard Indian localized string.
 * Example: 38000000 -> "₹3.80 Cr" (or full if in lakhs/raw)
 */
export function formatIndianCurrency(
  rupees: number,
  options: { compact?: boolean; symbol?: boolean } = { compact: true, symbol: true }
): string {
  if (rupees === undefined || rupees === null || isNaN(rupees)) {
    return options.symbol ? '₹0' : 'INR 0';
  }

  const sign = rupees < 0 ? '-' : '';
  const abs = Math.abs(rupees);
  const prefix = options.symbol !== false ? '₹' : 'INR ';

  if (options.compact) {
    if (abs >= CRORE) {
      const crVal = abs / CRORE;
      const formatted = crVal % 1 === 0 ? crVal.toFixed(0) : crVal.toFixed(2);
      return `${sign}${prefix}${formatted} Cr`;
    }
    if (abs >= LAKH) {
      const lVal = abs / LAKH;
      const formatted = lVal % 1 === 0 ? lVal.toFixed(0) : lVal.toFixed(2);
      return `${sign}${prefix}${formatted} Lakh`;
    }
  }

  // Standard Indian comma grouping: 1,23,45,678
  const parts = Math.round(abs).toString().split('');
  let result = '';
  let count = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    result = parts[i] + result;
    count++;
    if (i > 0) {
      if (count === 3 || (count > 3 && (count - 3) % 2 === 0)) {
        result = ',' + result;
      }
    }
  }

  return `${sign}${prefix}${result}`;
}

