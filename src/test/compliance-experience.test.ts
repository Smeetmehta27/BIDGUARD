import { describe, it, expect } from 'vitest';
import { validateTechnicalExperience } from '../domain/validation/compliance-engine.ts';
import type { ProjectExperience, RequirementWithVersion } from '../types/index.ts';

describe('Deterministic Technical Experience Validation', () => {
  // MPCB Original Criteria:
  // 1 project >= ₹8 Cr OR 2 projects >= ₹5 Cr OR 3 projects >= ₹4 Cr; 7-year look-back
  const mpcbOriginalReq: RequirementWithVersion = {
    id: 'req-exp',
    tenderId: 'tnd-1',
    category: 'TECHNICAL_EXPERIENCE',
    title: 'Similar Work Experience (7 Years)',
    description: '1 project >= 8 Cr OR 2 projects >= 5 Cr OR 3 projects >= 4 Cr',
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
          { id: 'alt-1', projectCount: 1, minValuePerProject: 80000000, description: '1 project >= INR 8 crore' },
          { id: 'alt-2', projectCount: 2, minValuePerProject: 50000000, description: '2 projects each >= INR 5 crore' },
          { id: 'alt-3', projectCount: 3, minValuePerProject: 40000000, description: '3 projects each >= INR 4 crore' },
        ],
        lookBackYears: 7,
        referenceDate: '2025-03-15',
      },
      createdAt: '2025-01-01',
    },
  };

  // MPCB Amended Criteria (Corrigendum 2):
  // 1 project >= ₹6 Cr OR 2 projects >= ₹4 Cr OR 3 projects >= ₹3 Cr; 10-year look-back
  const mpcbAmendedReq: RequirementWithVersion = {
    ...mpcbOriginalReq,
    activeVersion: {
      id: 'v2',
      requirementId: 'req-exp',
      tenderVersionId: 'tnd-v2',
      versionNumber: 2,
      ruleType: 'EXPERIENCE_ALTERNATIVE',
      criteriaConfig: {
        alternatives: [
          { id: 'alt-1', projectCount: 1, minValuePerProject: 60000000, description: '1 project >= INR 6 crore' },
          { id: 'alt-2', projectCount: 2, minValuePerProject: 40000000, description: '2 projects each >= INR 4 crore' },
          { id: 'alt-3', projectCount: 3, minValuePerProject: 30000000, description: '3 projects each >= INR 3 crore' },
        ],
        lookBackYears: 10,
        referenceDate: '2025-03-15',
      },
      createdAt: '2025-02-10',
    },
  };

  // Nila Projects:
  // Project 1: ₹6.3 Cr (2018-08-12)
  // Project 2: ₹4.2 Cr (2019-06-05)
  const nilaProjects: ProjectExperience[] = [
    {
      id: 'p1',
      companyId: 'nila',
      projectName: 'Project 1',
      clientOrganization: 'NMCG',
      projectValue: 63000000, // 6.3 Cr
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
      projectName: 'Project 2',
      clientOrganization: 'KSPCB',
      projectValue: 42000000, // 4.2 Cr
      currency: 'INR',
      completionDate: '2019-06-05',
      completionStatus: 'COMPLETED',
      workCategory: 'Water Monitoring',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
    },
  ];

  it('should FAIL under original criteria because neither is >= 8Cr and not two are >= 5Cr', () => {
    const result = validateTechnicalExperience(mpcbOriginalReq, nilaProjects, '2025-03-15');
    expect(result.status).toBe('FAIL');
    expect(result.explanation).toContain('Does not satisfy any experience alternatives');
  });

  it('should PASS under amended criteria with relaxed thresholds', () => {
    const result = validateTechnicalExperience(mpcbAmendedReq, nilaProjects, '2025-03-15');
    expect(result.status).toBe('PASS');
    expect(result.explanation).toContain('Satisfies experience requirement');
    expect(result.explanation).toContain('2 projects each >= INR 4 crore: SATISFIED');
  });

  it('should reject projects outside the look-back period', () => {
    const oldProjects: ProjectExperience[] = [
      {
        id: 'old-1',
        companyId: 'nila',
        projectName: 'Very Old Project',
        clientOrganization: 'Old Client',
        projectValue: 90000000, // 9 Cr (exceeds 8 Cr)
        currency: 'INR',
        completionDate: '2010-01-01', // 15 years ago, outside 7-year window!
        completionStatus: 'COMPLETED',
        workCategory: 'Water Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateTechnicalExperience(mpcbOriginalReq, oldProjects, '2025-03-15');
    expect(result.status).toBe('FAIL');
  });
});
