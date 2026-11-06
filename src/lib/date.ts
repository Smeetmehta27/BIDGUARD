/**
 * Date formatting and calculation helpers for tender compliance look-backs and validity.
 */

export function formatDate(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return isoString;
  }
}

/**
 * Parses an ISO or YYYY-MM-DD date string into a UTC midnight timestamp and YYYY-MM-DD string.
 */
function parseUtcDate(dateIso?: string): { time: number; year: number; month: number; day: number; iso: string } | null {
  if (!dateIso || typeof dateIso !== 'string') return null;
  const trimmed = dateIso.trim();
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);
    const time = Date.UTC(year, month - 1, day);
    return {
      time,
      year,
      month,
      day,
      iso: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return null;
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const time = Date.UTC(year, month - 1, day);
  return {
    time,
    year,
    month,
    day,
    iso: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

/**
 * Checks if a qualifying completion date falls within the look-back recency window
 * relative to a tender reference date:
 *   cutoffDate = referenceDate minus lookBackYears
 *   qualifies temporally iff cutoffDate <= completionDate <= referenceDate
 *
 * Note: The look-back period is a recency window, NOT a minimum duration of experience.
 */
export function isWithinLookBackPeriod(
  completionDateIso?: string,
  lookBackYears = 7,
  referenceDateIso?: string
): { isWithin: boolean; diffYears: number; cutoffDateIso: string; referenceDateIso: string; isValidDate: boolean } {
  const refParsed = parseUtcDate(referenceDateIso) || parseUtcDate(new Date().toISOString())!;
  const cutoffYear = refParsed.year - lookBackYears;
  const cutoffTime = Date.UTC(cutoffYear, refParsed.month - 1, refParsed.day);
  const cutoffDate = new Date(cutoffTime);
  const cutoffDateIso = cutoffDate.toISOString().split('T')[0];

  const compParsed = parseUtcDate(completionDateIso);
  if (!compParsed) {
    return {
      isWithin: false,
      diffYears: NaN,
      cutoffDateIso,
      referenceDateIso: refParsed.iso,
      isValidDate: false,
    };
  }

  const isWithin = compParsed.time >= cutoffTime && compParsed.time <= refParsed.time;
  const diffTime = refParsed.time - compParsed.time;
  const diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25);

  return {
    isWithin,
    diffYears: Number(diffYears.toFixed(2)),
    cutoffDateIso,
    referenceDateIso: refParsed.iso,
    isValidDate: true,
  };
}

/**
 * Checks if an evidence document is expired relative to a deadline date.
 */
export function isDocumentExpired(
  expiryDateIso?: string,
  referenceDateIso?: string
): { isExpired: boolean; daysRemaining: number } {
  if (!expiryDateIso) {
    return { isExpired: false, daysRemaining: Infinity };
  }
  const expiry = parseUtcDate(expiryDateIso);
  const ref = parseUtcDate(referenceDateIso) || parseUtcDate(new Date().toISOString())!;
  if (!expiry) {
    return { isExpired: false, daysRemaining: Infinity };
  }

  const diffMs = expiry.time - ref.time;
  const daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return {
    isExpired: daysRemaining < 0,
    daysRemaining,
  };
}
