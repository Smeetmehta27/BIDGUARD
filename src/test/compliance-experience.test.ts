import { describe, it, expect } from 'vitest';
import { validateTechnicalExperience } from '../domain/validation/compliance-engine.ts';
import { analyzeCorrigendumDiff } from '../services/corrigendum-service.ts';
import type {
  ExperienceCriteriaConfig,
  ProjectExperience,
  RequirementWithVersion,
} from '../types/index.ts';

describe('Deterministic Technical Experience Validation & MPCB Corrigendum 2 Regression', () => {
  // Official MPCB Original RFP Criteria (2025_MPCB_1176492_1, Page 29):
  // 1 project >= ₹8 Cr OR 2 projects each >= ₹5 Cr OR 3 projects each >= ₹4 Cr; 7-year look-back
  const mpcbOriginalReq: RequirementWithVersion = {
    id: 'req-exp',
    tenderId: 'tnd-mpcb-2025',
    category: 'TECHNICAL_EXPERIENCE',
    title: 'Technical Experience: Similar Works (Original: 7 Years)',
    description:
      'Completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.',
    isMandatory: true,
    reviewStatus: 'APPROVED',
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01',
    activeVersion: {
      id: 'v1',
      requirementId: 'req-exp',
      tenderVersionId: 'tnd-v1',
      versionNumber: 1,
      ruleType: 'EXPERIENCE_ALTERNATIVE',
      criteriaConfig: {
        alternatives: [
          { id: 'alt-1', projectCount: 1, minValuePerProject: 80_000_000, description: '1 project >= INR 8 crore' },
          { id: 'alt-2', projectCount: 2, minValuePerProject: 50_000_000, description: '2 projects each >= INR 5 crore' },
          { id: 'alt-3', projectCount: 3, minValuePerProject: 40_000_000, description: '3 projects each >= INR 4 crore' },
        ],
        lookBackYears: 7,
        referenceDate: '2025-03-15',
      },
      sourcePage: 'RFP printed page 29',
      createdAt: '2025-01-01',
    },
  };

  // Official MPCB Amended Criteria (Corrigendum 2, Page 3 Table PQ4):
  // 1 project >= ₹6 Cr OR 2 projects each >= ₹4 Cr OR 3 projects each >= ₹3 Cr; 10-year look-back
  const mpcbAmendedReq: RequirementWithVersion = {
    ...mpcbOriginalReq,
    title: 'Technical Experience: Similar Works (Amended: 10 Years)',
    activeVersion: {
      id: 'v2',
      requirementId: 'req-exp',
      tenderVersionId: 'tnd-v2',
      versionNumber: 2,
      ruleType: 'EXPERIENCE_ALTERNATIVE',
      criteriaConfig: {
        alternatives: [
          { id: 'alt-1', projectCount: 1, minValuePerProject: 60_000_000, description: '1 project >= INR 6 crore' },
          { id: 'alt-2', projectCount: 2, minValuePerProject: 40_000_000, description: '2 projects each >= INR 4 crore' },
          { id: 'alt-3', projectCount: 3, minValuePerProject: 30_000_000, description: '3 projects each >= INR 3 crore' },
        ],
        lookBackYears: 10,
        referenceDate: '2025-03-15',
      },
      sourcePage: 'Corrigendum 2, Page 3 (Table PQ4)',
      createdAt: '2025-02-10',
    },
  };

  // Scenario A (Nila Demo Water Systems LLP):
  // Project 1: ₹6.3 crore, completion date 12 August 2018 (2018-08-12)
  // Project 2: ₹4.2 crore, completion date 5 June 2019 (2019-06-05)
  const nilaProjects: ProjectExperience[] = [
    {
      id: 'p1',
      companyId: 'nila',
      projectName: 'Project 1 (BG-DEMO-WO-001)',
      clientOrganization: 'Demo Municipal Water Authority',
      projectValue: 63_000_000, // ₹6.3 Cr
      currency: 'INR',
      completionDate: '2018-08-12',
      completionStatus: 'COMPLETED',
      workCategory: 'Water Monitoring',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
    },
    {
      id: 'p2',
      companyId: 'nila',
      projectName: 'Project 2 (BG-DEMO-WO-002)',
      clientOrganization: 'Demo State Water Directorate',
      projectValue: 42_000_000, // ₹4.2 Cr
      currency: 'INR',
      completionDate: '2019-06-05',
      completionStatus: 'COMPLETED',
      workCategory: 'Water Monitoring',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
    },
  ];

  it('Exact MPCB Regression: Scenario A FAILS under Original RFP (7-year look-back, 8/5/4 Cr) and checks all alternatives independently', () => {
    const result = validateTechnicalExperience(mpcbOriginalReq, nilaProjects, '2025-03-15');
    expect(result.status).toBe('FAIL');

    const details = result.calculationDetails as any;
    expect(details.lookBackYears).toBe(7);
    expect(details.cutoffDate).toBe('2018-03-15');
    expect(details.referenceDate).toBe('2025-03-15');
    // Both 2018-08-12 and 2019-06-05 are within [2018-03-15, 2025-03-15]
    expect(details.projectsWithinPeriod).toBe(2);

    // Check all 3 alternatives independently:
    const [alt1, alt2, alt3] = details.alternativeResults;
    // Alt 1: 1 project >= ₹8 Cr -> 0 qualifying (6.3 Cr < 8 Cr) -> false
    expect(alt1.requiredCount).toBe(1);
    expect(alt1.minValuePerProject).toBe(80_000_000);
    expect(alt1.qualifyingCount).toBe(0);
    expect(alt1.passed).toBe(false);

    // Alt 2: 2 projects each >= ₹5 Cr -> 1 qualifying (only 6.3 Cr; 4.2 Cr < 5 Cr) -> false
    expect(alt2.requiredCount).toBe(2);
    expect(alt2.minValuePerProject).toBe(50_000_000);
    expect(alt2.qualifyingCount).toBe(1);
    expect(alt2.passed).toBe(false);

    // Alt 3: 3 projects each >= ₹4 Cr -> 2 qualifying (6.3 Cr and 4.2 Cr, but needs 3) -> false
    expect(alt3.requiredCount).toBe(3);
    expect(alt3.minValuePerProject).toBe(40_000_000);
    expect(alt3.qualifyingCount).toBe(2);
    expect(alt3.passed).toBe(false);

    expect(result.explanation).toContain('Does not satisfy any experience alternatives');
    expect(result.explanation).toContain('1 project >= INR 8 crore: NOT SATISFIED (Found 0 of 1 required)');
    expect(result.explanation).toContain('2 projects each >= INR 5 crore: NOT SATISFIED (Found 1 of 2 required)');
    expect(result.explanation).toContain('3 projects each >= INR 4 crore: NOT SATISFIED (Found 2 of 3 required)');
  });

  it('Exact MPCB Regression: Scenario A PASSES under Corrigendum 2 (10-year look-back, 6/4/3 Cr) with 2 projects >= ₹4 Cr', () => {
    const result = validateTechnicalExperience(mpcbAmendedReq, nilaProjects, '2025-03-15');
    expect(result.status).toBe('PASS');

    const details = result.calculationDetails as any;
    expect(details.lookBackYears).toBe(10);
    expect(details.cutoffDate).toBe('2015-03-15');
    expect(details.referenceDate).toBe('2025-03-15');
    expect(details.projectsWithinPeriod).toBe(2);

    const [alt1, alt2, alt3] = details.alternativeResults;
    // Alt 1: 1 project >= ₹6 Cr -> 1 qualifying (Project 1 at ₹6.3 Cr) -> true
    expect(alt1.qualifyingCount).toBe(1);
    expect(alt1.passed).toBe(true);

    // Alt 2: 2 projects each >= ₹4 Cr -> 2 qualifying (Project 1 at ₹6.3 Cr and Project 2 at ₹4.2 Cr) -> true
    expect(alt2.qualifyingCount).toBe(2);
    expect(alt2.passed).toBe(true);

    // Alt 3: 3 projects each >= ₹3 Cr -> 2 qualifying (needs 3) -> false
    expect(alt3.qualifyingCount).toBe(2);
    expect(alt3.passed).toBe(false);

    expect(result.explanation).toContain('Satisfies experience requirement');
    expect(result.explanation).toContain('2 projects each >= INR 4 crore: SATISFIED (2 of 2 required qualifying project(s) found)');
  });

  it('Catches erroneous 7 -> 5 years amendment: analyzeCorrigendumDiff sets lookBackYears = 10 (not 5), and a 5-year look-back would FAIL Scenario A', () => {
    const corrigendumText =
      'Corrigendum 2 Table PQ4: The Bidder shall have experience in Similar works during last Ten (10) years as on last date of submission of bid: One (01) project costing at least ₹ 6.00 Crore OR Two (02) projects each costing at least ₹ 4.00 Crore OR Three (03) projects each costing at least ₹ 3.00 Crore.';
    const diff = analyzeCorrigendumDiff(mpcbOriginalReq, corrigendumText, 3);
    expect(diff).not.toBeNull();
    const suggested = diff!.suggestedCriteriaConfig as ExperienceCriteriaConfig;
    expect(suggested.lookBackYears).toBe(10);
    expect(suggested.lookBackYears).not.toBe(5);
    expect(suggested.alternatives.map((a) => a.minValuePerProject)).toEqual([
      60_000_000,
      40_000_000,
      30_000_000,
    ]);

    // Prove that if lookBackYears were erroneously set to 5 years (cutoff 2020-03-15),
    // Scenario A projects (2018-08-12 and 2019-06-05) would fall outside the window and FAIL:
    const wrongFiveYearReq: RequirementWithVersion = {
      ...mpcbAmendedReq,
      activeVersion: {
        ...mpcbAmendedReq.activeVersion!,
        criteriaConfig: {
          ...(mpcbAmendedReq.activeVersion!.criteriaConfig as ExperienceCriteriaConfig),
          lookBackYears: 5,
        },
      },
    };
    const wrongResult = validateTechnicalExperience(wrongFiveYearReq, nilaProjects, '2025-03-15');
    expect(wrongResult.status).toBe('FAIL');
    expect((wrongResult.calculationDetails as any).cutoffDate).toBe('2020-03-15');
    expect((wrongResult.calculationDetails as any).projectsWithinPeriod).toBe(0);
  });

  it('Catches erroneous minimum-experience-duration interpretation: recent project (0.5 years ago) PASSES recency window check', () => {
    // A project completed on 2024-09-15 is only 0.5 years old relative to 2025-03-15.
    // Because 7 years is a recency window [2018-03-15, 2025-03-15] and NOT a minimum duration of 7 years, it must PASS.
    const recentProject: ProjectExperience[] = [
      {
        id: 'recent-1',
        companyId: 'nila',
        projectName: 'Recent High-Value Turnkey RTWQMS Project',
        clientOrganization: 'State Water Board',
        projectValue: 85_000_000, // ₹8.5 Cr >= ₹8.0 Cr
        currency: 'INR',
        completionDate: '2024-09-15', // 6 months before 2025-03-15
        completionStatus: 'COMPLETED',
        workCategory: 'Water Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateTechnicalExperience(mpcbOriginalReq, recentProject, '2025-03-15');
    expect(result.status).toBe('PASS');
    expect((result.calculationDetails as any).projectsWithinPeriod).toBe(1);
  });

  it('Requires manual review (NEEDS_REVIEW) when qualification depends on an ONGOING or missing-completion-date project', () => {
    const ongoingProjects: ProjectExperience[] = [
      {
        id: 'ongoing-1',
        companyId: 'nila',
        projectName: 'Ongoing River Telemetry Network',
        clientOrganization: 'State PCB',
        projectValue: 90_000_000, // ₹9.0 Cr
        currency: 'INR',
        startDate: '2023-04-01',
        completionDate: '',
        completionStatus: 'ONGOING',
        workCategory: 'Water Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateTechnicalExperience(mpcbOriginalReq, ongoingProjects, '2025-03-15');
    expect(result.status).toBe('NEEDS_REVIEW');
    expect(result.explanation).toContain('Manual review required');
  });

  it('should reject projects completed prior to cutoffDate (outside the look-back period)', () => {
    const oldProjects: ProjectExperience[] = [
      {
        id: 'old-1',
        companyId: 'nila',
        projectName: 'Very Old Project',
        clientOrganization: 'Old Client',
        projectValue: 90_000_000, // ₹9 Cr (exceeds ₹8 Cr)
        currency: 'INR',
        completionDate: '2010-01-01', // Before 2018-03-15 cutoff
        completionStatus: 'COMPLETED',
        workCategory: 'Water Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateTechnicalExperience(mpcbOriginalReq, oldProjects, '2025-03-15');
    expect(result.status).toBe('FAIL');
  });

  it("Edge Case 3: Experience provenance separation — evidenceDocumentIds contains ONLY valid EvidenceDocument IDs and NEVER ProjectExperience IDs", () => {
    const projectsWithDocs: ProjectExperience[] = [
      {
        id: "proj-nila-1",
        companyId: "nila",
        projectName: "Project 1 (BG-DEMO-WO-001)",
        clientOrganization: "Demo Municipal Water Authority",
        projectValue: 63_000_000,
        currency: "INR",
        completionDate: "2018-08-12",
        completionStatus: "COMPLETED",
        workCategory: "Water Monitoring",
        workOrderDocId: "evi-nila-wo1",
        completionCertDocId: "evi-nila-cc1",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "proj-nila-2",
        companyId: "nila",
        projectName: "Project 2 (BG-DEMO-WO-002)",
        clientOrganization: "Demo State Water Directorate",
        projectValue: 42_000_000,
        currency: "INR",
        completionDate: "2019-06-05",
        completionStatus: "COMPLETED",
        workCategory: "Water Monitoring",
        workOrderDocId: "evi-nila-wo2",
        completionCertDocId: "evi-nila-cc2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];

    const passRes = validateTechnicalExperience(mpcbAmendedReq, projectsWithDocs, "2025-03-15");
    expect(passRes.status).toBe("PASS");

    // 1. No ProjectExperience ID may appear in evidenceDocumentIds
    expect(passRes.evidenceDocumentIds).not.toContain("proj-nila-1");
    expect(passRes.evidenceDocumentIds).not.toContain("proj-nila-2");

    // 2. Work-order and completion-certificate EvidenceDocument IDs are retained
    expect(passRes.evidenceDocumentIds).toEqual([
      "evi-nila-wo1",
      "evi-nila-cc1",
      "evi-nila-wo2",
      "evi-nila-cc2",
    ]);

    // 3. ProjectExperience IDs are stored separately on projectExperienceIds and calculationDetails.projectExperienceIds
    expect(passRes.projectExperienceIds).toEqual(["proj-nila-1", "proj-nila-2"]);
    expect((passRes.calculationDetails as any).projectExperienceIds).toEqual([
      "proj-nila-1",
      "proj-nila-2",
    ]);

    // Also verify when projects have no linked EvidenceDocument IDs: evidenceDocumentIds is empty (not [p.id])
    const failRes = validateTechnicalExperience(mpcbOriginalReq, nilaProjects, "2025-03-15");
    expect(failRes.evidenceDocumentIds).toEqual([]);
    expect(failRes.evidenceDocumentIds).not.toContain("p1");
    expect(failRes.evidenceDocumentIds).not.toContain("p2");
    expect(failRes.projectExperienceIds).toEqual(["p1", "p2"]);
  });
});
