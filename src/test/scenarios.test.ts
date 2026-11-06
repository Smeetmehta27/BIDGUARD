import { describe, it, expect } from 'vitest';
import { evaluateCompliance } from '../domain/validation/compliance-engine.ts';
import type {
  EvidenceDocument,
  ProjectExperience,
  RequirementWithVersion,
} from '../types/index.ts';

describe('End-to-End Benchmark Scenarios (MPCB RT-WQMS Ground Truth)', () => {
  // MPCB Baseline Requirements (Tender ID: 2025_MPCB_1176492_1)
  const baselineRequirements: RequirementWithVersion[] = [
    {
      id: 'req-pan',
      tenderId: 'mpcb-tender',
      category: 'MANDATORY_DOCUMENT',
      title: 'Valid PAN Card',
      description: 'Submission of valid PAN card copy',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-pan',
        requirementId: 'req-pan',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'PAN', allowExpired: false },
        sourcePage: 'RFP printed page 28',
        createdAt: '2025-01-01',
      },
    },
    {
      id: 'req-gst',
      tenderId: 'mpcb-tender',
      category: 'MANDATORY_DOCUMENT',
      title: 'Valid GST Certificate',
      description: 'Submission of valid GST registration certificate',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-gst',
        requirementId: 'req-gst',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'GST_CERTIFICATE', allowExpired: false },
        sourcePage: 'RFP printed page 28',
        createdAt: '2025-01-01',
      },
    },
    {
      id: 'req-turnover',
      tenderId: 'mpcb-tender',
      category: 'FINANCIAL_TURNOVER',
      title: 'Average Annual Turnover (Min ₹3.00 Cr)',
      description: 'Average annual turnover not less than INR 3.00 crore for FY 2021-22, FY 2022-23 and FY 2023-24',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-to',
        requirementId: 'req-turnover',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'TURNOVER_THRESHOLD',
        criteriaConfig: {
          thresholdAmount: 30000000, // ₹3.00 Cr
          requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
          currency: 'INR',
          operator: '>=',
        },
        sourcePage: 'RFP printed page 28',
        createdAt: '2025-01-01',
      },
    },
    {
      id: 'req-networth',
      tenderId: 'mpcb-tender',
      category: 'FINANCIAL_NETWORTH',
      title: 'Positive Net Worth in Last 3 Audited FYs',
      description: 'Positive net worth for each of the last three audited financial years: FY 21-22, 22-23, 23-24',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-nw',
        requirementId: 'req-networth',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'NET_WORTH_POSITIVE',
        criteriaConfig: {
          requirePositiveAllYears: true,
          requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
        },
        sourcePage: 'RFP printed page 29',
        createdAt: '2025-01-01',
      },
    },
    {
      id: 'req-experience',
      tenderId: 'mpcb-tender',
      category: 'TECHNICAL_EXPERIENCE',
      title: 'Technical Experience: Similar Works (Original: 7 Years)',
      description: '1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore (7 Years)',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-exp-orig',
        requirementId: 'req-experience',
        tenderVersionId: 'v1',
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
        sourcePage: 'RFP printed page 29',
        createdAt: '2025-01-01',
      },
    },
    {
      id: 'req-blacklist',
      tenderId: 'mpcb-tender',
      category: 'DECLARATION',
      title: 'Non-Blacklisting Declaration',
      description: 'Annexure 10 declaration on stamp paper certifying not blacklisted or debarred',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-bl',
        requirementId: 'req-blacklist',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'NON_BLACKLISTING', allowExpired: false },
        sourcePage: 'RFP printed page 103',
        createdAt: '2025-01-01',
      },
    },
  ];

  it('Scenario A: Nila Demo Water Systems LLP - FAILS under Original RFP (7-year look-back, 8/5/4 Cr), PASSES after Corrigendum 2 (10-year look-back, 6/4/3 Cr)', () => {
    // Nila Evidence: Turnover 3.5, 4.1, 3.8 Cr (Avg: 3.8 Cr); Net worth: +1.20 Cr, +1.45 Cr, +1.62 Cr
    const nilaEvidenceByReq: Record<string, EvidenceDocument[]> = {
      'req-pan': [
        {
          id: 'nila-pan',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '02_PAN_Placeholder_SYNTHETIC.pdf',
          category: 'PAN',
          sha256Hash: 'h-pan',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      'req-gst': [
        {
          id: 'nila-gst',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '03_GST_Registration_Placeholder_SYNTHETIC.pdf',
          category: 'GST_CERTIFICATE',
          sha256Hash: 'h-gst',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      'req-turnover': [
        {
          id: 'nila-to-2122',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '05_CA_Turnover_FY21-22.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2021-22',
          financialValue: 35000000, // 3.5 Cr
          sha256Hash: 'h-to1',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'nila-to-2223',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '05_CA_Turnover_FY22-23.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2022-23',
          financialValue: 41000000, // 4.1 Cr
          sha256Hash: 'h-to2',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'nila-to-2324',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '05_CA_Turnover_FY23-24.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2023-24',
          financialValue: 38000000, // 3.8 Cr (Average = 3.8 Cr)
          sha256Hash: 'h-to3',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      'req-networth': [
        {
          id: 'nila-nw-2122',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '12_NetWorth_FY21-22.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2021-22',
          financialValue: 12000000, // +1.20 Cr
          sha256Hash: 'h-nw1',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'nila-nw-2223',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '12_NetWorth_FY22-23.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2022-23',
          financialValue: 14500000, // +1.45 Cr
          sha256Hash: 'h-nw2',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'nila-nw-2324',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '12_NetWorth_FY23-24.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2023-24',
          financialValue: 16200000, // +1.62 Cr
          sha256Hash: 'h-nw3',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      'req-blacklist': [
        {
          id: 'nila-bl',
          workspaceId: 'ws',
          companyId: 'nila',
          filename: '11_Non_Blacklisting_Declaration_SYNTHETIC.pdf',
          category: 'NON_BLACKLISTING',
          sha256Hash: 'h-bl',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
    };

    // Nila Projects: ₹6.3 Cr (2018-08-12) & ₹4.2 Cr (2019-06-05)
    const nilaProjects: ProjectExperience[] = [
      {
        id: 'p1',
        companyId: 'nila',
        projectName: 'Ganga Basin Stations',
        clientOrganization: 'Demo Municipal Water Authority',
        projectValue: 63000000, // 6.3 Cr
        currency: 'INR',
        completionDate: '2018-08-12',
        completionStatus: 'COMPLETED',
        workCategory: 'Water Quality Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'p2',
        companyId: 'nila',
        projectName: 'Krishna River Network',
        clientOrganization: 'Demo State Water Directorate',
        projectValue: 42000000, // 4.2 Cr
        currency: 'INR',
        completionDate: '2019-06-05',
        completionStatus: 'COMPLETED',
        workCategory: 'Water Quality Monitoring',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    // --- PHASE 1: EVALUATION UNDER ORIGINAL RFP ---
    const run1 = evaluateCompliance({
      requirements: baselineRequirements,
      mappedEvidenceByRequirement: nilaEvidenceByReq,
      companyProjects: nilaProjects,
      referenceDateIso: '2025-03-15',
    });

    // Turnover: 3.8 Cr average >= 3.0 Cr -> PASS
    const toRes1 = run1.results.find((r) => r.requirementId === 'req-turnover');
    expect(toRes1?.status).toBe('PASS');
    expect(toRes1?.calculationDetails?.averageTurnover).toBe(38000000);

    // Net worth: Positive all 3 years -> PASS
    const nwRes1 = run1.results.find((r) => r.requirementId === 'req-networth');
    expect(nwRes1?.status).toBe('PASS');

    // Experience under Original: FAILS (neither is >= 8Cr, not two >= 5Cr, not three >= 4Cr)
    const expRes1 = run1.results.find((r) => r.requirementId === 'req-experience');
    expect(expRes1?.status).toBe('FAIL');
    expect(expRes1?.calculationDetails?.cutoffDate).toBe('2018-03-15');
    expect(run1.summary.passed).toBe(5);
    expect(run1.summary.failed).toBe(1); // Fails on experience only

    // --- PHASE 2: EVALUATION UNDER CORRIGENDUM 2 ---
    // Corrigendum 2 relaxes to: 1 project >= 6 Cr OR 2 projects >= 4 Cr OR 3 projects >= 3 Cr; 10 years
    const requirementsWithCorrigendum2 = baselineRequirements.map((r) => {
      if (r.id === 'req-experience') {
        return {
          ...r,
          title: 'Technical Experience: Similar Works (Amended: 10 Years)',
          activeVersion: {
            id: 'ver-exp-corrigendum2',
            requirementId: 'req-experience',
            tenderVersionId: 'v2',
            versionNumber: 2,
            ruleType: 'EXPERIENCE_ALTERNATIVE' as const,
            criteriaConfig: {
              alternatives: [
                { id: 'alt-1', projectCount: 1, minValuePerProject: 60000000, description: '1 project >= INR 6 crore' },
                { id: 'alt-2', projectCount: 2, minValuePerProject: 40000000, description: '2 projects each >= INR 4 crore' },
                { id: 'alt-3', projectCount: 3, minValuePerProject: 30000000, description: '3 projects each >= INR 3 crore' },
              ],
              lookBackYears: 10,
              referenceDate: '2025-03-15',
            },
            sourcePage: 'Corrigendum 2, Page 3 (Table PQ4)',
            createdAt: '2025-02-10',
          },
        };
      }
      return r;
    });

    const run2 = evaluateCompliance({
      requirements: requirementsWithCorrigendum2,
      mappedEvidenceByRequirement: nilaEvidenceByReq,
      companyProjects: nilaProjects,
      referenceDateIso: '2025-03-15',
    });

    const expRes2 = run2.results.find((r) => r.requirementId === 'req-experience');
    expect(expRes2?.status).toBe('PASS');
    expect(expRes2?.calculationDetails?.cutoffDate).toBe('2015-03-15');
    expect(expRes2?.explanation).toContain('2 projects each >= INR 4 crore');
    expect(run2.summary.passed).toBe(6);
    expect(run2.summary.failed).toBe(0); // All 6 pass after Corrigendum 2!
  });

  it('Scenario B: Kaveri Demo Instrumentation LLP - DETECTS CONFLICT (CA ₹2.6 Cr vs Audited ₹2.1 Cr) and FAILS on net worth and experience', () => {
    const kaveriEvidenceByReq: Record<string, EvidenceDocument[]> = {
      'req-pan': [
        {
          id: 'k-pan',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '01_Company_Profile_SYNTHETIC.pdf',
          category: 'PAN',
          sha256Hash: 'hk-pan',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      // CONFLICT in FY 2023-24: CA Certificate = ₹2.6 Cr vs Audited Summary = ₹2.1 Cr
      'req-turnover': [
        {
          id: 'k-to-ca-2122',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '02_CA_Turnover_FY21-22.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2021-22',
          financialValue: 24000000, // ₹2.4 Cr
          sha256Hash: 'hk-to1',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'k-to-ca-2223',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '02_CA_Turnover_FY22-23.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2022-23',
          financialValue: 22000000, // ₹2.2 Cr
          sha256Hash: 'hk-to2',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'k-to-ca-2324',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '02_CA_Turnover_Certificate_FY23-24.pdf',
          category: 'CA_TURNOVER_CERTIFICATE',
          financialYear: 'FY 2023-24',
          financialValue: 26000000, // ₹2.6 Cr
          sha256Hash: 'hk-to3',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'k-to-audited-2324',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '03_Audited_Financial_Summary_FY23-24.pdf',
          category: 'AUDITED_FINANCIALS',
          financialYear: 'FY 2023-24',
          financialValue: 21000000, // ₹2.1 Cr (CONFLICT!)
          sha256Hash: 'hk-to4',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      // Negative net worth in FY 2021-22 (-₹0.20 Cr per 03_Audited_Financial_Summary_MISMATCH_SYNTHETIC.pdf)
      'req-networth': [
        {
          id: 'k-nw-2122',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '03_Audited_NW_FY21-22.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2021-22',
          financialValue: -2000000, // -₹0.20 Cr (Negative!)
          sha256Hash: 'hk-nw1',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'k-nw-2223',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '03_Audited_NW_FY22-23.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2022-23',
          financialValue: 1000000, // +₹0.10 Cr
          sha256Hash: 'hk-nw2',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
        {
          id: 'k-nw-2324',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '03_Audited_NW_FY23-24.pdf',
          category: 'NET_WORTH_CERTIFICATE',
          financialYear: 'FY 2023-24',
          financialValue: 2000000, // +₹0.20 Cr
          sha256Hash: 'hk-nw3',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      'req-blacklist': [
        {
          id: 'k-bl',
          workspaceId: 'ws',
          companyId: 'kaveri',
          filename: '06_Non_Blacklisting_Declaration_SYNTHETIC.pdf',
          category: 'NON_BLACKLISTING',
          sha256Hash: 'hk-bl',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
    };

    // Kaveri only has 1 project of ₹3.5 Cr
    const kaveriProjects: ProjectExperience[] = [
      {
        id: 'kp1',
        companyId: 'kaveri',
        projectName: 'Supply and installation of basic water monitoring equipment',
        clientOrganization: 'Demo District Water Office',
        projectValue: 35000000, // ₹3.5 Cr
        currency: 'INR',
        completionDate: '2022-09-30',
        completionStatus: 'COMPLETED',
        workCategory: 'Sensors',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const run = evaluateCompliance({
      requirements: baselineRequirements,
      mappedEvidenceByRequirement: kaveriEvidenceByReq,
      companyProjects: kaveriProjects,
      referenceDateIso: '2025-03-15',
    });

    // 1. Turnover: CONFLICT detected with both source filenames and exact values (₹2.60 Cr vs ₹2.10 Cr)!
    const toRes = run.results.find((r) => r.requirementId === 'req-turnover');
    expect(toRes?.status).toBe('CONFLICT');
    expect(toRes?.explanation).toContain('Conflicting financial values detected');
    expect(toRes?.explanation).toContain('02_CA_Turnover_Certificate_FY23-24.pdf');
    expect(toRes?.explanation).toContain('03_Audited_Financial_Summary_FY23-24.pdf');

    // 2. Net worth: Non-positive year detected!
    const nwRes = run.results.find((r) => r.requirementId === 'req-networth');
    expect(nwRes?.status).toBe('FAIL');
    expect(nwRes?.explanation).toContain('Net worth is not positive');

    // 3. Experience: Shortfall!
    const expRes = run.results.find((r) => r.requirementId === 'req-experience');
    expect(expRes?.status).toBe('FAIL');

    // Summary counts: 2 Pass (PAN, Blacklist), 2 Fail (Net Worth, Experience), 1 Missing (GST), 1 Conflict (Turnover)
    expect(run.summary.passed).toBe(2);
    expect(run.summary.conflict).toBe(1);
    expect(run.summary.failed).toBe(2);
    expect(run.summary.missing).toBe(1);
  });
});
