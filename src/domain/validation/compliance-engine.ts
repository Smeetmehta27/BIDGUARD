import { formatIndianCurrency } from '../../lib/currency.ts';
import { isDocumentExpired, isWithinLookBackPeriod } from '../../lib/date.ts';
import type {
  DocumentCriteriaConfig,
  EvidenceDocument,
  ExperienceCriteriaConfig,
  FinancialCriteriaConfig,
  NetWorthCriteriaConfig,
  ProjectExperience,
  RequirementWithVersion,
  ValidationResult,
  ValidationSummary,
} from '../../types/index.ts';

/**
 * Documented rounding tolerance for cross-document financial comparisons (INR 1,000).
 * Values for the same financial year whose full range (max - min) is <= INR 1,000
 * are treated as corroborating (minor rounding differences), whereas any pair differing
 * by > INR 1,000 triggers a deterministic CONFLICT.
 */
export const FINANCIAL_ROUNDING_TOLERANCE_INR = 1000;

/**
 * Evaluates all pairs / full value range (maxValue - minValue) across supporting financial
 * entries for a single financial year.
 *
 * Why full-range / pairwise comparison is required:
 * Comparing only against entries[0] can miss a conflict when 3+ documents exist
 * (e.g. A = 100,000, B = 100,900, C = 99,100 -> |B - A| = 900 <= 1,000 and |C - A| = 900 <= 1,000,
 * but |B - C| = 1,800 > 1,000).
 */
export function hasPairwiseFinancialConflict(
  entries: Array<{ value: number; doc: EvidenceDocument }>,
  toleranceInr = FINANCIAL_ROUNDING_TOLERANCE_INR
): { hasConflict: boolean; minValue: number; maxValue: number; spreadInr: number } {
  if (entries.length <= 1) {
    const val = entries[0]?.value ?? 0;
    return { hasConflict: false, minValue: val, maxValue: val, spreadInr: 0 };
  }

  let minValue = entries[0].value;
  let maxValue = entries[0].value;
  let hasConflict = false;

  for (let i = 0; i < entries.length; i++) {
    const vi = entries[i].value;
    if (vi < minValue) minValue = vi;
    if (vi > maxValue) maxValue = vi;
    for (let j = i + 1; j < entries.length; j++) {
      if (Math.abs(vi - entries[j].value) > toleranceInr) {
        hasConflict = true;
      }
    }
  }

  const spreadInr = maxValue - minValue;
  if (spreadInr > toleranceInr) {
    hasConflict = true;
  }

  return { hasConflict, minValue, maxValue, spreadInr };
}

/**
 * Determines whether an EvidenceDocument is an unambiguously supported source of
 * annual financial turnover.
 *
 * Supported turnover evidence:
 * 1. CA_TURNOVER_CERTIFICATE (unless financialMetric is explicitly set to a non-turnover metric).
 * 2. AUDITED_FINANCIALS, only when its recorded value is unambiguously identified as turnover
 *    (via financialMetric === 'TURNOVER', or legacy filename/description explicitly stating turnover/gross receipts
 *    without mentioning net worth). Generic filenames such as "Audited Financial Summary" without
 *    financialMetric === 'TURNOVER' are NOT treated as unambiguous turnover.
 * 3. ITR_ACKNOWLEDGEMENT, only when its recorded value is unambiguously identified as turnover
 *    (via financialMetric === 'TURNOVER', or filename/description explicitly stating turnover/gross receipts
 *    without ambiguous tax/income terms).
 */
export function isSupportedTurnoverEvidence(doc: EvidenceDocument): boolean {
  if (doc.financialValue === undefined) return false;

  if (doc.financialMetric !== undefined) {
    if (doc.financialMetric !== 'TURNOVER') return false;
    return (
      doc.category === 'CA_TURNOVER_CERTIFICATE' ||
      doc.category === 'AUDITED_FINANCIALS' ||
      doc.category === 'ITR_ACKNOWLEDGEMENT'
    );
  }

  if (doc.category === 'CA_TURNOVER_CERTIFICATE') {
    return true;
  }

  const meta = `${doc.filename || ''} ${doc.description || ''}`;
  const mentionsTurnover = /\b(?:turnover|gross[\s_-]*receipts|sales[\s_-]*turnover)\b/i.test(meta);
  const mentionsNetWorth = /(?:net[\s_-]*worth|\bnw\b)/i.test(meta);

  if (doc.category === 'AUDITED_FINANCIALS') {
    return mentionsTurnover && !mentionsNetWorth;
  }

  if (doc.category === 'ITR_ACKNOWLEDGEMENT') {
    const mentionsAmbiguousItr = /\b(?:tax[\s_-]*paid|total[\s_-]*income|taxable[\s_-]*income|refund)\b/i.test(meta);
    return mentionsTurnover && !mentionsNetWorth && !mentionsAmbiguousItr;
  }

  return false;
}

/**
 * Determines whether an EvidenceDocument is an unambiguously supported source of
 * net worth.
 *
 * Supported net worth evidence:
 * 1. NET_WORTH_CERTIFICATE (unless financialMetric is explicitly set to a non-net-worth metric).
 * 2. AUDITED_FINANCIALS, only when its recorded metric is unambiguously identified as net worth
 *    (via financialMetric === 'NET_WORTH', or legacy filename/description explicitly identifying net worth
 *    without turnover).
 */
export function isSupportedNetWorthEvidence(doc: EvidenceDocument): boolean {
  if (doc.financialValue === undefined) return false;

  if (doc.financialMetric !== undefined) {
    if (doc.financialMetric !== 'NET_WORTH') return false;
    return (
      doc.category === 'NET_WORTH_CERTIFICATE' ||
      doc.category === 'AUDITED_FINANCIALS'
    );
  }

  if (doc.category === 'NET_WORTH_CERTIFICATE') {
    return true;
  }

  if (doc.category === 'AUDITED_FINANCIALS') {
    const meta = `${doc.filename || ''} ${doc.description || ''}`;
    const mentionsNetWorth = /(?:net[\s_-]*worth|\bnw\b)/i.test(meta);
    const mentionsTurnover = /\b(?:turnover|gross[\s_-]*receipts|sales[\s_-]*turnover)\b/i.test(meta);
    return mentionsNetWorth && !mentionsTurnover;
  }

  return false;
}

/**
 * Identifies financial statement or ITR records that carry a monetary value
 * but have an ambiguous metric classification (e.g. generic "Audited Financial Summary"
 * or "ITR Acknowledgement" where financialMetric is undefined or 'OTHER' and the metric
 * is not unambiguously stated).
 */
export function isAmbiguousFinancialStatement(doc: EvidenceDocument): boolean {
  if (doc.financialValue === undefined) return false;
  if (doc.category !== 'AUDITED_FINANCIALS' && doc.category !== 'ITR_ACKNOWLEDGEMENT') {
    return false;
  }
  if (isSupportedTurnoverEvidence(doc) || isSupportedNetWorthEvidence(doc)) {
    return false;
  }
  return doc.financialMetric === undefined || doc.financialMetric === 'OTHER';
}

/**
 * Validates financial annual turnover criteria.
 * - Filters strictly to supported turnover evidence (CA_TURNOVER_CERTIFICATE, or AUDITED_FINANCIALS / ITR_ACKNOWLEDGEMENT
 *   explicitly identified as turnover).
 * - Flags ambiguous legacy financial statements (e.g. generic "Audited Financial Summary" or untyped ITR)
 *   as NEEDS_REVIEW rather than automatically treating them as compliant turnover.
 * - Detects cross-document conflicting values for the same FY across all pairs / full range (> INR 1,000 tolerance).
 * - Detects missing financial years.
 * - Computes exact average annual turnover across required years.
 */
export function validateFinancialTurnover(
  requirement: RequirementWithVersion,
  evidenceDocs: EvidenceDocument[]
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const config = requirement.activeVersion?.criteriaConfig as FinancialCriteriaConfig;
  const reqVersionId = requirement.activeVersion?.id || 'v1';

  if (!config || !config.thresholdAmount) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'NEEDS_REVIEW',
      explanation: 'Turnover threshold is not configured for this requirement.',
      evidenceDocumentIds: evidenceDocs.map((e) => e.id),
      warnings: ['Configuration missing thresholdAmount'],
    };
  }

  const requiredYears = config.requiredYears || ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'];
  const relevantDocs = evidenceDocs.filter(isSupportedTurnoverEvidence);
  const ambiguousDocs = evidenceDocs.filter(isAmbiguousFinancialStatement);
  const candidateDocs = [...relevantDocs, ...ambiguousDocs];

  if (candidateDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No supporting financial turnover evidence mapped. Requires CA turnover certificate or audited financials explicitly recording turnover for ${requiredYears.join(', ')}.`,
      evidenceDocumentIds: [],
      warnings: ['Mandatory financial turnover evidence missing'],
    };
  }

  // 1. Group reported values by financial year across candidate turnover & financial statement records
  const candidateValuesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>> = {};
  for (const doc of candidateDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      const fy = doc.financialYear.trim();
      if (!candidateValuesByYear[fy]) candidateValuesByYear[fy] = [];
      candidateValuesByYear[fy].push({ value: doc.financialValue, doc });
    }
  }

  // 2. Pairwise / Full-Range Cross-Document Conflict Check (> INR 1,000 rounding tolerance)
  const conflicts: Array<{
    fy: string;
    minValue: number;
    maxValue: number;
    spreadInr: number;
    values: Array<{ docName: string; docId: string; value: number }>;
  }> = [];

  for (const [fy, entries] of Object.entries(candidateValuesByYear)) {
    if (entries.length > 1) {
      const check = hasPairwiseFinancialConflict(entries, FINANCIAL_ROUNDING_TOLERANCE_INR);
      if (check.hasConflict) {
        conflicts.push({
          fy,
          minValue: check.minValue,
          maxValue: check.maxValue,
          spreadInr: check.spreadInr,
          values: entries.map((e) => ({
            docName: e.doc.filename,
            docId: e.doc.id,
            value: e.value,
          })),
        });
      }
    }
  }

  if (conflicts.length > 0) {
    const conflictDescriptions = conflicts.map(
      (c) =>
        `Conflict in ${c.fy} (spread ${formatIndianCurrency(c.spreadInr)}): ` +
        c.values.map((v) => `${v.docName} reports ${formatIndianCurrency(v.value)}`).join(' vs ')
    );

    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'CONFLICT',
      explanation: `Conflicting financial values detected across supporting documents: ${conflictDescriptions.join('; ')}. Manual review required.`,
      evidenceDocumentIds: candidateDocs.map((e) => e.id),
      calculationDetails: {
        type: 'FINANCIAL_TURNOVER_CONFLICT',
        toleranceInr: FINANCIAL_ROUNDING_TOLERANCE_INR,
        conflicts,
      },
      warnings: ['Conflicting financial values found across multiple documents for the same financial year.'],
    };
  }

  // 3. Group unambiguously verified turnover records by financial year
  const verifiedValuesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>> = {};
  for (const doc of relevantDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      const fy = doc.financialYear.trim();
      if (!verifiedValuesByYear[fy]) verifiedValuesByYear[fy] = [];
      verifiedValuesByYear[fy].push({ value: doc.financialValue, doc });
    }
  }

  // 4. If any mapped financial statement / ITR record has an ambiguous metric, flag NEEDS_REVIEW
  // rather than automatically treating an untyped financial statement as compliant turnover.
  if (ambiguousDocs.length > 0) {
    const ambNames = ambiguousDocs.map((d) => `${d.filename} (${d.category})`).join(', ');
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'NEEDS_REVIEW',
      explanation: `Ambiguous financial metric in mapped supporting document(s): ${ambNames}. Specify whether the recorded monetary value represents annual turnover before relying on it for compliance.`,
      evidenceDocumentIds: candidateDocs.map((e) => e.id),
      calculationDetails: {
        type: 'FINANCIAL_TURNOVER_AMBIGUOUS_METRIC',
        ambiguousDocumentIds: ambiguousDocs.map((d) => d.id),
        ambiguousDocumentNames: ambiguousDocs.map((d) => d.filename),
      },
      warnings: [
        'One or more mapped financial statements or ITR documents do not explicitly identify their metric as annual turnover; manual review required.',
      ],
    };
  }

  // 5. Missing Years Check
  const missingYears = requiredYears.filter(
    (fy) => !verifiedValuesByYear[fy] || verifiedValuesByYear[fy].length === 0
  );

  if (missingYears.length > 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `Incomplete financial records. Missing turnover data for required financial year(s): ${missingYears.join(', ')}.`,
      evidenceDocumentIds: relevantDocs.map((e) => e.id),
      calculationDetails: {
        type: 'FINANCIAL_TURNOVER_INCOMPLETE',
        requiredYears,
        missingYears,
        presentYears: Object.keys(verifiedValuesByYear),
      },
      warnings: [`Missing required financial years: ${missingYears.join(', ')}`],
    };
  }

  // 6. Calculate Average Turnover
  let sum = 0;
  const yearlyBreakdown: Record<string, number> = {};

  for (const fy of requiredYears) {
    const val = verifiedValuesByYear[fy][0].value;
    yearlyBreakdown[fy] = val;
    sum += val;
  }

  const averageTurnover = Math.round(sum / requiredYears.length);
  const threshold = config.thresholdAmount;
  const passed = averageTurnover >= threshold;

  const thresholdFormatted = formatIndianCurrency(threshold);
  const avgFormatted = formatIndianCurrency(averageTurnover);
  const breakdownStr = requiredYears
    .map((fy) => `${fy}: ${formatIndianCurrency(yearlyBreakdown[fy])}`)
    .join(', ');

  const explanation = passed
    ? `Average annual turnover is ${avgFormatted} (${breakdownStr}; Average = ${avgFormatted}), which satisfies the tender minimum threshold of ${thresholdFormatted}.`
    : `Average annual turnover is ${avgFormatted} (${breakdownStr}; Average = ${avgFormatted}), which falls short of the required ${thresholdFormatted} threshold.`;

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: passed ? 'PASS' : 'FAIL',
    explanation,
    evidenceDocumentIds: relevantDocs.map((e) => e.id),
    calculationDetails: {
      type: 'FINANCIAL_TURNOVER_CALCULATION',
      threshold,
      averageTurnover,
      yearlyBreakdown,
      requiredYears,
      passed,
    },
    warnings: passed ? [] : [`Turnover shortfall of ${formatIndianCurrency(threshold - averageTurnover)}`],
  };
}

/**
 * Validates positive net worth condition across required audited financial years.
 * - Filters strictly to supported net worth evidence (NET_WORTH_CERTIFICATE, or AUDITED_FINANCIALS
 *   explicitly identified as net worth).
 * - Flags ambiguous legacy financial statements as NEEDS_REVIEW rather than treating them as compliant net worth.
 * - Detects cross-document conflicting net worth values for the same FY across all pairs / full range (> INR 1,000 tolerance)
 *   rather than silently selecting the last database record or comparing only against the first record.
 * - Detects missing required financial years.
 * - Verifies positive net worth (> 0) in every required financial year.
 */
export function validatePositiveNetWorth(
  requirement: RequirementWithVersion,
  evidenceDocs: EvidenceDocument[]
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const config = requirement.activeVersion?.criteriaConfig as NetWorthCriteriaConfig;
  const reqVersionId = requirement.activeVersion?.id || 'v1';
  const requiredYears = config?.requiredYears || ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'];

  const relevantDocs = evidenceDocs.filter(isSupportedNetWorthEvidence);
  const ambiguousDocs = evidenceDocs.filter(
    (d) => d.category === 'AUDITED_FINANCIALS' && isAmbiguousFinancialStatement(d)
  );
  const candidateDocs = [...relevantDocs, ...ambiguousDocs];

  if (candidateDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No net worth certificate or audited financial statements recording net worth mapped for ${requiredYears.join(', ')}.`,
      evidenceDocumentIds: [],
      warnings: ['Net worth certificate missing'],
    };
  }

  // 1. Group reported net worth values by financial year across candidate records
  const candidateEntriesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>> = {};
  for (const doc of candidateDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      const fy = doc.financialYear.trim();
      if (!candidateEntriesByYear[fy]) candidateEntriesByYear[fy] = [];
      candidateEntriesByYear[fy].push({ value: doc.financialValue, doc });
    }
  }

  // 2. Pairwise / Full-Range Cross-Document Conflict Check for Net Worth (> INR 1,000 tolerance)
  const conflicts: Array<{
    fy: string;
    minValue: number;
    maxValue: number;
    spreadInr: number;
    values: Array<{ docName: string; docId: string; value: number }>;
  }> = [];

  for (const [fy, entries] of Object.entries(candidateEntriesByYear)) {
    if (entries.length > 1) {
      const check = hasPairwiseFinancialConflict(entries, FINANCIAL_ROUNDING_TOLERANCE_INR);
      if (check.hasConflict) {
        conflicts.push({
          fy,
          minValue: check.minValue,
          maxValue: check.maxValue,
          spreadInr: check.spreadInr,
          values: entries.map((e) => ({
            docName: e.doc.filename,
            docId: e.doc.id,
            value: e.value,
          })),
        });
      }
    }
  }

  if (conflicts.length > 0) {
    const conflictDescriptions = conflicts.map(
      (c) =>
        `Conflict in ${c.fy} (spread ${formatIndianCurrency(c.spreadInr)}): ` +
        c.values.map((v) => `${v.docName} reports ${formatIndianCurrency(v.value)}`).join(' vs ')
    );

    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'CONFLICT',
      explanation: `Conflicting net worth values detected across supporting documents: ${conflictDescriptions.join('; ')}. Manual review required.`,
      evidenceDocumentIds: candidateDocs.map((e) => e.id),
      calculationDetails: {
        type: 'NET_WORTH_CONFLICT',
        toleranceInr: FINANCIAL_ROUNDING_TOLERANCE_INR,
        conflicts,
      },
      warnings: ['Conflicting net worth values found across multiple documents for the same financial year.'],
    };
  }

  // 3. If any mapped audited financial statement has an ambiguous metric, flag NEEDS_REVIEW
  if (ambiguousDocs.length > 0) {
    const ambNames = ambiguousDocs.map((d) => `${d.filename} (${d.category})`).join(', ');
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'NEEDS_REVIEW',
      explanation: `Ambiguous financial metric in mapped supporting document(s): ${ambNames}. Specify whether the recorded monetary value represents net worth before relying on it for compliance.`,
      evidenceDocumentIds: candidateDocs.map((e) => e.id),
      calculationDetails: {
        type: 'NET_WORTH_AMBIGUOUS_METRIC',
        ambiguousDocumentIds: ambiguousDocs.map((d) => d.id),
        ambiguousDocumentNames: ambiguousDocs.map((d) => d.filename),
      },
      warnings: [
        'One or more mapped financial statements do not explicitly identify their metric as net worth; manual review required.',
      ],
    };
  }

  const entriesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>> = {};
  for (const doc of relevantDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      const fy = doc.financialYear.trim();
      if (!entriesByYear[fy]) entriesByYear[fy] = [];
      entriesByYear[fy].push({ value: doc.financialValue, doc });
    }
  }

  // 4. Missing Years Check
  const missingYears = requiredYears.filter(
    (fy) => !entriesByYear[fy] || entriesByYear[fy].length === 0
  );
  if (missingYears.length > 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `Net worth data missing for required financial year(s): ${missingYears.join(', ')}.`,
      evidenceDocumentIds: relevantDocs.map((e) => e.id),
      calculationDetails: {
        type: 'NET_WORTH_INCOMPLETE',
        missingYears,
        presentYears: Object.keys(entriesByYear),
      },
      warnings: [`Missing net worth for ${missingYears.join(', ')}`],
    };
  }

  // 5. Check positivity (> 0 in all required years)
  const valuesByYear: Record<string, number> = {};
  for (const fy of requiredYears) {
    valuesByYear[fy] = entriesByYear[fy][0].value;
  }

  const nonPositiveYears = requiredYears.filter((fy) => valuesByYear[fy] <= 0);

  const breakdownStr = requiredYears
    .map((fy) => `${fy}: ${formatIndianCurrency(valuesByYear[fy])}`)
    .join(', ');

  if (nonPositiveYears.length > 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'FAIL',
      explanation: `Net worth is not positive in all required financial years. Non-positive year(s): ${nonPositiveYears
        .map((y) => `${y} (${formatIndianCurrency(valuesByYear[y])})`)
        .join(', ')}. Details: [${breakdownStr}].`,
      evidenceDocumentIds: relevantDocs.map((e) => e.id),
      calculationDetails: { type: 'NET_WORTH_NON_POSITIVE', valuesByYear, nonPositiveYears },
      warnings: [`Negative or zero net worth in ${nonPositiveYears.join(', ')}`],
    };
  }

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: 'PASS',
    explanation: `Net worth is positive for all required financial years (${breakdownStr}).`,
    evidenceDocumentIds: relevantDocs.map((e) => e.id),
    calculationDetails: { type: 'NET_WORTH_PASS', valuesByYear },
    warnings: [],
  };
}

/**
 * Validates Technical Experience & Similar Work with alternative OR conditions
 * and recency look-back window from reference date:
 *   cutoffDate = referenceDate minus lookBackYears
 *
 * Important domain semantics:
 * 1. The look-back period is a recency window ([cutoffDate, referenceDate]), NOT a minimum
 *    number of years of experience.
 * 2. Where completion date, commencement date, or ongoing project qualification is ambiguous,
 *    the evaluator requires manual review (NEEDS_REVIEW) rather than guessing.
 * 3. Provenance separation:
 *    - evidenceDocumentIds contains ONLY valid EvidenceDocument IDs (workOrderDocId, completionCertDocId).
 *    - ProjectExperience IDs are stored separately in projectExperienceIds and calculationDetails.projectExperienceIds.
 */
export function validateTechnicalExperience(
  requirement: RequirementWithVersion,
  projects: ProjectExperience[],
  referenceDateIso?: string
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const config = requirement.activeVersion?.criteriaConfig as ExperienceCriteriaConfig;
  const reqVersionId = requirement.activeVersion?.id || 'v1';

  if (!config || !config.alternatives || config.alternatives.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'NEEDS_REVIEW',
      explanation: 'Experience criteria alternatives are not configured.',
      evidenceDocumentIds: [],
      projectExperienceIds: [],
      warnings: ['Criteria configuration missing alternatives'],
    };
  }

  const lookBackYears = config.lookBackYears || 7;
  const effectiveRefDate = config.referenceDate || referenceDateIso || new Date().toISOString();
  const windowInfo = isWithinLookBackPeriod(effectiveRefDate, lookBackYears, effectiveRefDate);
  const cutoffDateIso = windowInfo.cutoffDateIso;
  const normalizedRefDateIso = windowInfo.referenceDateIso;

  if (projects.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No qualifying project experience records or completion certificates mapped.`,
      evidenceDocumentIds: [],
      projectExperienceIds: [],
      warnings: ['No project experience records mapped'],
    };
  }

  // Evaluate each project against the recency window [cutoffDateIso, normalizedRefDateIso]
  const evaluatedProjects = projects.map((p) => {
    const hasCompletionDate = Boolean(p.completionDate && p.completionDate.trim().length > 0);
    const completionCheck = isWithinLookBackPeriod(
      p.completionDate,
      lookBackYears,
      normalizedRefDateIso
    );
    const startCheck = p.startDate
      ? isWithinLookBackPeriod(p.startDate, lookBackYears, normalizedRefDateIso)
      : null;

    const isOngoing = p.completionStatus === 'ONGOING';
    const isMissingCompletionDate = !hasCompletionDate || !completionCheck.isValidDate;
    const isAmbiguousDateOrStatus =
      isOngoing ||
      isMissingCompletionDate;

    return {
      project: p,
      isWithinPeriod: hasCompletionDate && completionCheck.isValidDate && completionCheck.isWithin,
      isStartWithinPeriod: Boolean(startCheck?.isValidDate && startCheck.isWithin),
      isAmbiguousDateOrStatus,
      diffYears: completionCheck.diffYears,
      cutoffDateIso: completionCheck.cutoffDateIso,
    };
  });

  // Unambiguously completed projects within [cutoffDate, referenceDate]
  const validProjects = evaluatedProjects
    .filter((ep) => ep.isWithinPeriod && ep.project.completionStatus === 'COMPLETED')
    .map((ep) => ep.project);

  // Projects that are ongoing or only have commencement/ambiguous dates within the window
  const ambiguousCandidateProjects = evaluatedProjects
    .filter(
      (ep) =>
        ep.isAmbiguousDateOrStatus &&
        (ep.isWithinPeriod || ep.isStartWithinPeriod || !ep.project.completionDate)
    )
    .map((ep) => ep.project);

  // Evaluate each alternative independently using unambiguously completed projects
  const alternativeResults = config.alternatives.map((alt) => {
    const qualifyingProjects = validProjects.filter((p) => p.projectValue >= alt.minValuePerProject);
    const passed = qualifyingProjects.length >= alt.projectCount;
    return {
      alternativeId: alt.id,
      requiredCount: alt.projectCount,
      minValuePerProject: alt.minValuePerProject,
      qualifyingCount: qualifyingProjects.length,
      qualifyingProjects: qualifyingProjects.map((qp) => ({
        id: qp.id,
        name: qp.projectName,
        value: qp.projectValue,
        completionDate: qp.completionDate,
        workOrderDocId: qp.workOrderDocId,
        completionCertDocId: qp.completionCertDocId,
      })),
      passed,
      description:
        alt.description ||
        `${alt.projectCount} project(s) >= ${formatIndianCurrency(alt.minValuePerProject)}`,
    };
  });

  const passingAlternatives = alternativeResults.filter((ar) => ar.passed);
  const overallPassed = passingAlternatives.length > 0;

  // Check if an alternative would pass ONLY if ambiguous/ongoing/commencement-only projects were included
  const poolWithAmbiguous = [...validProjects, ...ambiguousCandidateProjects];
  const wouldPassWithAmbiguous =
    !overallPassed &&
    ambiguousCandidateProjects.length > 0 &&
    config.alternatives.some((alt) => {
      const count = poolWithAmbiguous.filter((p) => p.projectValue >= alt.minValuePerProject).length;
      return count >= alt.projectCount;
    });

  const altExplanations = alternativeResults
    .map(
      (ar) =>
        `• ${ar.description}: ${
          ar.passed
            ? `SATISFIED (${ar.qualifyingCount} of ${ar.requiredCount} required qualifying project(s) found)`
            : `NOT SATISFIED (Found ${ar.qualifyingCount} of ${ar.requiredCount} required)`
        }`
    )
    .join('\n');

  // Strictly EvidenceDocument IDs only (never ProjectExperience p.id!)
  const evidenceDocIds = Array.from(
    new Set(
      projects
        .flatMap((p) => [p.workOrderDocId, p.completionCertDocId])
        .filter((id): id is string => Boolean(id && id.trim().length > 0))
    )
  );
  const projectExperienceIds = projects.map((p) => p.id);

  if (wouldPassWithAmbiguous) {
    const ambiguousNames = ambiguousCandidateProjects
      .map(
        (p) =>
          `${p.projectName} (${formatIndianCurrency(p.projectValue)}, status: ${p.completionStatus}, completionDate: ${
            p.completionDate || 'missing — commencement date only'
          })`
      )
      .join('; ');

    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'NEEDS_REVIEW',
      explanation: `Manual review required: Experience qualification depends on ongoing or commencement-date-only project record(s) [${ambiguousNames}] within the ${lookBackYears}-year look-back window (${cutoffDateIso} to ${normalizedRefDateIso}). Verify client certificate / completion date eligibility against the tender clause.\nAlternative breakdown (completed projects only):\n${altExplanations}`,
      evidenceDocumentIds: evidenceDocIds,
      projectExperienceIds,
      calculationDetails: {
        type: 'EXPERIENCE_ALTERNATIVE_EVALUATION',
        lookBackYears,
        cutoffDate: cutoffDateIso,
        referenceDate: normalizedRefDateIso,
        totalProjectsEvaluated: projects.length,
        projectsWithinPeriod: validProjects.length,
        ambiguousProjectsCount: ambiguousCandidateProjects.length,
        projectExperienceIds,
        alternativeResults,
        passed: false,
        requiresManualReview: true,
      },
      warnings: [
        'One or more projects are ongoing or lack a certified completion date; manual review required per tender clause.',
      ],
    };
  }

  const passedSummaryDescriptions = passingAlternatives.map((pa) => `"${pa.description}"`).join(' and ');

  const explanation = overallPassed
    ? `Satisfies experience requirement under alternative: ${passedSummaryDescriptions}. Within the ${lookBackYears}-year look-back window (${cutoffDateIso} to ${normalizedRefDateIso}), bidder has ${validProjects.length} qualifying completed project(s).\nAlternative breakdown:\n${altExplanations}`
    : `Does not satisfy any experience alternatives within the ${lookBackYears}-year look-back window (${cutoffDateIso} to ${normalizedRefDateIso}).\nAlternative breakdown:\n${altExplanations}`;

  const warnings: string[] = overallPassed ? [] : ['Shortfall in qualifying similar project experience'];
  if (ambiguousCandidateProjects.length > 0) {
    warnings.push(
      `${ambiguousCandidateProjects.length} ongoing or incomplete-date project(s) excluded from automatic qualification.`
    );
  }

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: overallPassed ? 'PASS' : 'FAIL',
    explanation,
    evidenceDocumentIds: evidenceDocIds,
    projectExperienceIds,
    calculationDetails: {
      type: 'EXPERIENCE_ALTERNATIVE_EVALUATION',
      lookBackYears,
      cutoffDate: cutoffDateIso,
      referenceDate: normalizedRefDateIso,
      totalProjectsEvaluated: projects.length,
      projectsWithinPeriod: validProjects.length,
      projectExperienceIds,
      alternativeResults,
      passed: overallPassed,
    },
    warnings,
  };
}

/**
 * Validates mandatory document presence and document expiry.
 */
export function validateMandatoryDocument(
  requirement: RequirementWithVersion,
  evidenceDocs: EvidenceDocument[],
  referenceDateIso?: string
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const config = requirement.activeVersion?.criteriaConfig as DocumentCriteriaConfig;
  const reqVersionId = requirement.activeVersion?.id || 'v1';
  const expectedCategory = config?.documentCategory;

  const matchingDocs = evidenceDocs.filter((d) =>
    expectedCategory ? d.category === expectedCategory : true
  );

  if (matchingDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `Mandatory document not provided. Requires valid ${expectedCategory || requirement.title}.`,
      evidenceDocumentIds: [],
      warnings: [`Missing mandatory document: ${expectedCategory || requirement.title}`],
    };
  }

  // Check for document expiry
  const expiredDocs = matchingDocs.filter((d) => {
    if (!d.expiryDate) return false;
    const { isExpired } = isDocumentExpired(d.expiryDate, referenceDateIso);
    return isExpired;
  });

  if (expiredDocs.length > 0 && !config?.allowExpired) {
    const expiredNames = expiredDocs.map((d) => `${d.filename} (expired on ${d.expiryDate})`).join(', ');
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'EXPIRED',
      explanation: `Supporting document is expired: ${expiredNames}. Current valid certificate required.`,
      evidenceDocumentIds: matchingDocs.map((d) => d.id),
      warnings: [`Document expired: ${expiredNames}`],
    };
  }

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: 'PASS',
    explanation: `Valid document provided: ${matchingDocs.map((d) => d.filename).join(', ')}.`,
    evidenceDocumentIds: matchingDocs.map((d) => d.id),
    warnings: [],
  };
}

/**
 * Validates a general condition or declaration.
 */
export function validateGeneralCondition(
  requirement: RequirementWithVersion,
  evidenceDocs: EvidenceDocument[]
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const reqVersionId = requirement.activeVersion?.id || 'v1';

  if (evidenceDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: requirement.isMandatory ? 'MISSING' : 'NOT_EVALUATED',
      explanation: `No supporting document or declaration mapped for "${requirement.title}".`,
      evidenceDocumentIds: [],
      warnings: requirement.isMandatory ? ['Mandatory declaration missing'] : [],
    };
  }

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: 'PASS',
    explanation: `Verified through mapped declaration/evidence: ${evidenceDocs.map((d) => d.filename).join(', ')}.`,
    evidenceDocumentIds: evidenceDocs.map((d) => d.id),
    warnings: [],
  };
}

/**
 * Formats a complete, concise verification completion notification covering all 7 statuses:
 * Pass, Fail, Conflict, Missing, Expired, Needs Review, and Not Evaluated.
 * Never suggests a clean verification pass when unresolved items exist.
 */
export function formatVerificationSummaryNotification(summary: ValidationSummary): {
  title: string;
  message: string;
  isCleanPass: boolean;
} {
  const isCleanPass =
    summary.total > 0 &&
    summary.passed === summary.total &&
    summary.failed === 0 &&
    summary.conflict === 0 &&
    summary.missing === 0 &&
    summary.expired === 0 &&
    summary.needsReview === 0 &&
    summary.notEvaluated === 0;

  const breakdown = [
    `${summary.passed} Pass`,
    `${summary.failed} Fail`,
    `${summary.conflict} Conflict`,
    `${summary.missing} Missing`,
    `${summary.expired} Expired`,
    `${summary.needsReview} Needs Review`,
    `${summary.notEvaluated} Not Evaluated`,
  ].join(' • ');

  const title = isCleanPass
    ? `Verification passed (${summary.passed}/${summary.total} checks)`
    : `Verification complete — attention required (${summary.passed}/${summary.total} Pass)`;

  return {
    title,
    message: breakdown,
    isCleanPass,
  };
}

/**
 * Top-level deterministic compliance dispatcher.
 * Dispatches to individual rule evaluators and calculates summary.
 */
export function evaluateCompliance(params: {
  requirements: RequirementWithVersion[];
  mappedEvidenceByRequirement: Record<string, EvidenceDocument[]>;
  companyProjects: ProjectExperience[];
  referenceDateIso?: string;
}): {
  results: Array<Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'>>;
  summary: ValidationSummary;
} {
  const results: Array<Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'>> = [];
  const summary: ValidationSummary = {
    total: params.requirements.length,
    passed: 0,
    failed: 0,
    missing: 0,
    expired: 0,
    conflict: 0,
    needsReview: 0,
    notEvaluated: 0,
  };

  for (const req of params.requirements) {
    const evidence = params.mappedEvidenceByRequirement[req.id] || [];
    const ruleType = req.activeVersion?.ruleType;

    let result: Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'>;

    if (ruleType === 'TURNOVER_THRESHOLD') {
      result = validateFinancialTurnover(req, evidence);
    } else if (ruleType === 'NET_WORTH_POSITIVE') {
      result = validatePositiveNetWorth(req, evidence);
    } else if (ruleType === 'EXPERIENCE_ALTERNATIVE') {
      result = validateTechnicalExperience(req, params.companyProjects, params.referenceDateIso);
    } else if (ruleType === 'DOCUMENT_PRESENCE') {
      result = validateMandatoryDocument(req, evidence, params.referenceDateIso);
    } else {
      result = validateGeneralCondition(req, evidence);
    }

    results.push(result);

    // Update summary counts
    switch (result.status) {
      case 'PASS':
        summary.passed++;
        break;
      case 'FAIL':
        summary.failed++;
        break;
      case 'MISSING':
        summary.missing++;
        break;
      case 'EXPIRED':
        summary.expired++;
        break;
      case 'CONFLICT':
        summary.conflict++;
        break;
      case 'NEEDS_REVIEW':
        summary.needsReview++;
        break;
      case 'NOT_EVALUATED':
      default:
        summary.notEvaluated++;
        break;
    }
  }

  return { results, summary };
}
