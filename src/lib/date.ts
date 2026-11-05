/**
 * Date formatting and calculation helpers for tender compliance look-backs and validity.
 */

export function formatDate(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return isoString;
  }
}

/**
 * Checks if a completion date is within lookBackYears relative to a reference date.
 * If referenceDate is not provided, defaults to current date.
 */
export function isWithinLookBackPeriod(
  completionDateIso: string,
  lookBackYears: number,
  referenceDateIso?: string
): { isWithin: boolean; diffYears: number; cutoffDateIso: string } {
  const refDate = referenceDateIso ? new Date(referenceDateIso) : new Date();
  const compDate = new Date(completionDateIso);

  const cutoffDate = new Date(refDate);
  cutoffDate.setFullYear(refDate.getFullYear() - lookBackYears);

  const isWithin = compDate >= cutoffDate && compDate <= refDate;
  const diffTime = Math.abs(refDate.getTime() - compDate.getTime());
  const diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25);

  return {
    isWithin,
    diffYears: Number(diffYears.toFixed(2)),
    cutoffDateIso: cutoffDate.toISOString().split('T')[0],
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
  const expiry = new Date(expiryDateIso);
  const ref = referenceDateIso ? new Date(referenceDateIso) : new Date();

  const diffMs = expiry.getTime() - ref.getTime();
  const daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return {
    isExpired: daysRemaining < 0,
    daysRemaining,
  };
}
