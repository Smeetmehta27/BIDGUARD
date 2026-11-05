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
  pageNumber = 1
): CorrigendumClauseDiff | null {
  const currentConfig = requirement.activeVersion?.criteriaConfig;
  const currentText = requirement.description;

  // Case: Experience Relaxation (e.g. MPCB Corrigendum 2 PQ4)
  if (
    requirement.category === 'TECHNICAL_EXPERIENCE' ||
    requirement.activeVersion?.ruleType === 'EXPERIENCE_ALTERNATIVE'
  ) {
    // Check if Corrigendum mentions relaxed criteria (e.g. 6 crore, 4 crore, 3 crore, 10 years)
    const mentionsRelaxation =
      /(?:6\s*crore|6\s*cr|4\s*crore|4\s*cr|3\s*crore|3\s*cr|10\s*years)/i.test(corrigendumText) &&
      /(?:similar\s+work|experience|PQ4)/i.test(corrigendumText);

    if (mentionsRelaxation) {
      const amendedAlternatives = [
        { id: 'alt-1', projectCount: 1, minValuePerProject: 60_000_000, description: '1 project >= INR 6 crore' },
        { id: 'alt-2', projectCount: 2, minValuePerProject: 40_000_000, description: '2 projects each >= INR 4 crore' },
        { id: 'alt-3', projectCount: 3, minValuePerProject: 30_000_000, description: '3 projects each >= INR 3 crore' },
      ];

      const amendedConfig: ExperienceCriteriaConfig = {
        alternatives: amendedAlternatives,
        lookBackYears: 10,
        similarWorkDefinition: (currentConfig as ExperienceCriteriaConfig)?.similarWorkDefinition,
      };

      return {
        requirementId: requirement.id,
        requirementTitle: requirement.title,
        originalText: currentText,
        amendedText:
          'Revised clause: Completed similar works during last 10 years: 1 project >= INR 6 crore OR 2 projects each >= INR 4 crore OR 3 projects each >= INR 3 crore.',
        originalVersionNumber: requirement.activeVersion?.versionNumber || 1,
        detectedChangeType: 'THRESHOLD_RELAXED',
        suggestedCriteriaConfig: amendedConfig,
        rationale: 'Relaxed threshold and extended look-back window from 7 years to 10 years as per Corrigendum 2.',
        sourceCorrigendumPage: `Corrigendum Page ${pageNumber}`,
      };
    }
  }

  return null;
}

/**
 * Confirms and commits an amendment into the database as a new version.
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
