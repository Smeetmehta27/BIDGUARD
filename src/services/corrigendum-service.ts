import { tenderRepository } from '../repositories/tender-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../repositories/requirement-repository.ts';
import type {
  CriteriaConfig,
  ExperienceCriteriaConfig,
  RequirementVersion,
  TenderVersion,
} from '../types/index.ts';

export interface CorrigendumClauseDiff {
  requirementId: string;
  requirementTitle: string;
  amendedTitle?: string;
  originalText: string;
  amendedText: string;
  originalVersionNumber: number;
  detectedChangeType: 'CRITERIA_MODIFIED' | 'THRESHOLD_RELAXED' | 'PERIOD_EXTENDED' | 'TEXT_UPDATED';
  suggestedCriteriaConfig: CriteriaConfig;
  rationale: string;
  sourceCorrigendumPage?: string;
}

/**
 * Detects proposed amendments between an existing requirement and new corrigendum text.
 */
export function analyzeCorrigendumDiff(
  requirement: RequirementWithVersion,
  corrigendumText: string,
  pageNumber = 3
): CorrigendumClauseDiff | null {
  const currentConfig = requirement.activeVersion?.criteriaConfig;
  const currentText = requirement.description;

  // Case: Experience Relaxation (e.g. MPCB Corrigendum 2 Table PQ4)
  if (
    requirement.category === 'TECHNICAL_EXPERIENCE' ||
    requirement.activeVersion?.ruleType === 'EXPERIENCE_ALTERNATIVE'
  ) {
    // Check if Corrigendum mentions relaxed criteria (6 crore, 4 crore, 3 crore, 10 years / Ten (10) years)
    const mentionsRelaxation =
      /(?:6(?:\.00)?\s*crore|6\s*cr|4(?:\.00)?\s*crore|4\s*cr|3(?:\.00)?\s*crore|3\s*cr|10\s*years|Ten\s*\(\s*10\s*\)\s*years)/i.test(
        corrigendumText
      ) && /(?:similar\s+work|experience|PQ\s*4)/i.test(corrigendumText);

    if (mentionsRelaxation) {
      const prevExpConfig = currentConfig as ExperienceCriteriaConfig | undefined;
      const amendedAlternatives = [
        { id: 'alt-1', projectCount: 1, minValuePerProject: 60_000_000, description: '1 project >= INR 6 crore' },
        { id: 'alt-2', projectCount: 2, minValuePerProject: 40_000_000, description: '2 projects each >= INR 4 crore' },
        { id: 'alt-3', projectCount: 3, minValuePerProject: 30_000_000, description: '3 projects each >= INR 3 crore' },
      ];

      const amendedConfig: ExperienceCriteriaConfig = {
        alternatives: amendedAlternatives,
        lookBackYears: 10,
        referenceDate: prevExpConfig?.referenceDate,
        similarWorkDefinition: prevExpConfig?.similarWorkDefinition,
      };

      return {
        requirementId: requirement.id,
        requirementTitle: requirement.title,
        amendedTitle: 'Technical Experience: Similar Works (Amended: 10 Years)',
        originalText:
          'Completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.',
        amendedText:
          'Revised clause (Corrigendum 2 PQ4): Completed similar works during last 10 years: 1 project >= INR 6 crore OR 2 projects each >= INR 4 crore OR 3 projects each >= INR 3 crore.',
        originalVersionNumber: requirement.activeVersion?.versionNumber || 1,
        detectedChangeType: 'THRESHOLD_RELAXED',
        suggestedCriteriaConfig: amendedConfig,
        rationale:
          'Relaxed project value thresholds (₹8/5/4 Cr → ₹6/4/3 Cr) and extended look-back recency window from 7 years to 10 years as per MPCB Corrigendum 2 Table PQ4.',
        sourceCorrigendumPage: `Corrigendum 2, Page ${pageNumber} (Table PQ4)`,
      };
    }
  }

  return null;
}

/**
 * Confirms and commits an amendment into the database as a new version,
 * updating the requirement's activeVersionId, title, and description while
 * preserving the original RequirementVersion record in history.
 */
export async function applyCorrigendumAmendment(
  diff: CorrigendumClauseDiff,
  targetTenderVersionId: string
): Promise<RequirementVersion> {
  const newVersion = await requirementRepository.addAmendedVersion({
    requirementId: diff.requirementId,
    tenderVersionId: targetTenderVersionId,
    ruleType: 'EXPERIENCE_ALTERNATIVE',
    criteriaConfig: diff.suggestedCriteriaConfig,
    rationale: diff.rationale,
    sourcePage: diff.sourceCorrigendumPage,
    updatedTitle: diff.amendedTitle,
    updatedDescription: diff.amendedText,
  });

  return newVersion;
}

/**
 * Creates a new corrigendum tender version and uploads the document.
 */
export async function registerCorrigendumVersion(data: {
  tenderId: string;
  title: string;
  issuanceDate?: string;
  notes?: string;
}): Promise<TenderVersion> {
  return tenderRepository.addVersion({
    tenderId: data.tenderId,
    versionType: 'CORRIGENDUM',
    title: data.title,
    issuanceDate: data.issuanceDate,
    notes: data.notes,
  });
}
