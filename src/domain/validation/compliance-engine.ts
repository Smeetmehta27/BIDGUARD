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
 * Validates financial annual turnover criteria.
 * - Detects cross-document conflicting values for the same FY.
 * - Detects missing financial years.
 * - Computes exact average annual turnover across required years.
 * - Compares with threshold amount.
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
  const relevantDocs = evidenceDocs.filter((e) =>
    ['CA_TURNOVER_CERTIFICATE', 'AUDITED_FINANCIALS', 'ITR_ACKNOWLEDGEMENT'].includes(e.category) ||
    e.financialValue !== undefined
  );

  if (relevantDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No supporting financial evidence mapped. Requires CA turnover certificate or audited financials for ${requiredYears.join(', ')}.`,
      evidenceDocumentIds: [],
      warnings: ['Mandatory financial evidence missing'],
    };
  }

  // 1. Group reported values by financial year
  const valuesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>> = {};

  for (const doc of relevantDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      const fy = doc.financialYear.trim();
      if (!valuesByYear[fy]) valuesByYear[fy] = [];
      valuesByYear[fy].push({ value: doc.financialValue, doc });
    }
  }

  // 2. Cross-Document Conflict Check
  const conflicts: Array<{ fy: string; values: Array<{ docName: string; value: number }> }> = [];

  for (const [fy, entries] of Object.entries(valuesByYear)) {
    if (entries.length > 1) {
      // Check if values differ by more than INR 1,000 (allowing negligible rounding)
      const firstVal = entries[0].value;
      const hasMismatch = entries.some((e) => Math.abs(e.value - firstVal) > 1000);
      if (hasMismatch) {
        conflicts.push({
          fy,
          values: entries.map((e) => ({
            docName: e.doc.filename,
            value: e.value,
          })),
        });
      }
    }
  }

  if (conflicts.length > 0) {
    const conflictDescriptions = conflicts.map(
      (c) =>
        `Conflict in ${c.fy}: ` +
        c.values.map((v) => `${v.docName} reports ${formatIndianCurrency(v.value)}`).join(' vs ')
    );

    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'CONFLICT',
      explanation: `Conflicting financial values detected across supporting documents: ${conflictDescriptions.join('; ')}. Manual review required.`,
      evidenceDocumentIds: relevantDocs.map((e) => e.id),
      calculationDetails: {
        type: 'FINANCIAL_TURNOVER_CONFLICT',
        conflicts,
      },
      warnings: ['Conflicting financial values found across multiple documents for the same financial year.'],
    };
  }

  // 3. Missing Years Check
  const missingYears = requiredYears.filter((fy) => !valuesByYear[fy] || valuesByYear[fy].length === 0);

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
        presentYears: Object.keys(valuesByYear),
      },
      warnings: [`Missing required financial years: ${missingYears.join(', ')}`],
    };
  }

  // 4. Calculate Average Turnover
  let sum = 0;
  const yearlyBreakdown: Record<string, number> = {};

  for (const fy of requiredYears) {
    const val = valuesByYear[fy][0].value;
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
 */
export function validatePositiveNetWorth(
  requirement: RequirementWithVersion,
  evidenceDocs: EvidenceDocument[]
): Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'> {
  const config = requirement.activeVersion?.criteriaConfig as NetWorthCriteriaConfig;
  const reqVersionId = requirement.activeVersion?.id || 'v1';
  const requiredYears = config?.requiredYears || ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'];

  const relevantDocs = evidenceDocs.filter(
    (e) =>
      e.category === 'NET_WORTH_CERTIFICATE' ||
      e.category === 'AUDITED_FINANCIALS' ||
      (e.financialYear && e.financialValue !== undefined)
  );

  if (relevantDocs.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No net worth certificate or audited financial statements mapped for ${requiredYears.join(', ')}.`,
      evidenceDocumentIds: [],
      warnings: ['Net worth certificate missing'],
    };
  }

  const valuesByYear: Record<string, number> = {};
  for (const doc of relevantDocs) {
    if (doc.financialYear && doc.financialValue !== undefined) {
      valuesByYear[doc.financialYear.trim()] = doc.financialValue;
    }
  }

  const missingYears = requiredYears.filter((fy) => valuesByYear[fy] === undefined);
  if (missingYears.length > 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `Net worth data missing for required financial year(s): ${missingYears.join(', ')}.`,
      evidenceDocumentIds: relevantDocs.map((e) => e.id),
      calculationDetails: { type: 'NET_WORTH_INCOMPLETE', missingYears, presentYears: Object.keys(valuesByYear) },
      warnings: [`Missing net worth for ${missingYears.join(', ')}`],
    };
  }

  // Check positivity (> 0 in all required years)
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
 * and look-back period from reference date.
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
      warnings: ['Criteria configuration missing alternatives'],
    };
  }

  const lookBackYears = config.lookBackYears || 7;
  const effectiveRefDate = config.referenceDate || referenceDateIso || new Date().toISOString();

  if (projects.length === 0) {
    return {
      requirementId: requirement.id,
      requirementVersionId: reqVersionId,
      status: 'MISSING',
      explanation: `No qualifying project experience records or completion certificates mapped.`,
      evidenceDocumentIds: [],
      warnings: ['No project experience records mapped'],
    };
  }

  // Filter projects by look-back period
  const evaluatedProjects = projects.map((p) => {
    const { isWithin, diffYears, cutoffDateIso } = isWithinLookBackPeriod(
      p.completionDate,
      lookBackYears,
      effectiveRefDate
    );
    return {
      project: p,
      isWithinPeriod: isWithin,
      diffYears,
      cutoffDateIso,
    };
  });

  const validProjects = evaluatedProjects
    .filter((ep) => ep.isWithinPeriod && ep.project.completionStatus === 'COMPLETED')
    .map((ep) => ep.project);

  // Evaluate each alternative independently
  const alternativeResults = config.alternatives.map((alt) => {
    const qualifyingProjects = validProjects.filter((p) => p.projectValue >= alt.minValuePerProject);
    const passed = qualifyingProjects.length >= alt.projectCount;
    return {
      alternativeId: alt.id,
      requiredCount: alt.projectCount,
      minValuePerProject: alt.minValuePerProject,
      qualifyingCount: qualifyingProjects.length,
      qualifyingProjects: qualifyingProjects.map((qp) => ({
        name: qp.projectName,
        value: qp.projectValue,
        completionDate: qp.completionDate,
      })),
      passed,
      description:
        alt.description ||
        `${alt.projectCount} project(s) >= ${formatIndianCurrency(alt.minValuePerProject)}`,
    };
  });

  const passingAlternative = alternativeResults.find((ar) => ar.passed);
  const overallPassed = !!passingAlternative;

  const altExplanations = alternativeResults
    .map(
      (ar) =>
        `• ${ar.description}: ${
          ar.passed
            ? `SATISFIED (${ar.qualifyingCount} qualifying project(s) found)`
            : `NOT SATISFIED (Found ${ar.qualifyingCount} of ${ar.requiredCount} required)`
        }`
    )
    .join('\n');

  const explanation = overallPassed
    ? `Satisfies experience requirement under alternative: "${passingAlternative.description}". Within the ${lookBackYears}-year look-back window, bidder has ${passingAlternative.qualifyingCount} qualifying completed projects.\nAlternative breakdown:\n${altExplanations}`
    : `Does not satisfy any experience alternatives within the ${lookBackYears}-year look-back window.\nAlternative breakdown:\n${altExplanations}`;

  return {
    requirementId: requirement.id,
    requirementVersionId: reqVersionId,
    status: overallPassed ? 'PASS' : 'FAIL',
    explanation,
    evidenceDocumentIds: projects.map((p) => p.workOrderDocId || p.completionCertDocId || p.id).filter(Boolean) as string[],
    calculationDetails: {
      type: 'EXPERIENCE_ALTERNATIVE_EVALUATION',
      lookBackYears,
      referenceDate: effectiveRefDate,
      totalProjectsEvaluated: projects.length,
      projectsWithinPeriod: validProjects.length,
      alternativeResults,
      passed: overallPassed,
    },
    warnings: overallPassed ? [] : ['Shortfall in qualifying similar project experience'],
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
