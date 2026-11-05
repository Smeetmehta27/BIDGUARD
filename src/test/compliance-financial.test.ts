import { describe, it, expect } from 'vitest';
import {
  validateFinancialTurnover,
  validatePositiveNetWorth,
} from '../domain/validation/compliance-engine.ts';
import type { EvidenceDocument, RequirementWithVersion } from '../types/index.ts';

describe('Deterministic Financial Compliance Validation', () => {
  const baseTurnoverReq: RequirementWithVersion = {
    id: 'req-turnover',
    tenderId: 'tnd-1',
    category: 'FINANCIAL_TURNOVER',
    title: 'Average Annual Turnover (Min ₹3.00 Cr)',
    description: 'Average annual turnover >= 3.00 Crore for FY 21-22, 22-23, 23-24',
    isMandatory: true,
    reviewStatus: 'APPROVED',
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01',
    activeVersion: {
      id: 'ver-1',
      requirementId: 'req-turnover',
      tenderVersionId: 'tnd-ver-1',
      versionNumber: 1,
      ruleType: 'TURNOVER_THRESHOLD',
      criteriaConfig: {
        thresholdAmount: 30000000, // 3.00 Cr
        requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
        currency: 'INR',
        operator: '>=',
      },
      createdAt: '2025-01-01',
    },
  };

  it('should PASS when average turnover meets or exceeds threshold', () => {
    const evidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2021-22',
        financialValue: 35000000, // 3.5 Cr
        sha256Hash: 'hash1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY22-23.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2022-23',
        financialValue: 41000000, // 4.1 Cr
        sha256Hash: 'hash2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY23-24.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2023-24',
        financialValue: 38000000, // 3.8 Cr
        sha256Hash: 'hash3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, evidence);
    expect(result.status).toBe('PASS');
    expect(result.calculationDetails?.averageTurnover).toBe(38000000); // (3.5 + 4.1 + 3.8)/3 = 3.8 Cr
  });

  it('should FAIL when average turnover is below threshold', () => {
    const evidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2021-22',
        financialValue: 24000000, // 2.4 Cr
        sha256Hash: 'hash1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY22-23.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2022-23',
        financialValue: 22000000, // 2.2 Cr
        sha256Hash: 'hash2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY23-24.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2023-24',
        financialValue: 26000000, // 2.6 Cr
        sha256Hash: 'hash3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, evidence);
    expect(result.status).toBe('FAIL');
    expect(result.calculationDetails?.averageTurnover).toBe(24000000); // 2.4 Cr < 3.0 Cr
  });

  it('should detect CONFLICT when CA Certificate conflicts with Audited Statement', () => {
    const conflictingEvidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_Certificate.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2023-24',
        financialValue: 26000000, // ₹2.6 Cr
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'Audited_Financials.pdf',
        category: 'AUDITED_FINANCIALS',
        financialYear: 'FY 2023-24',
        financialValue: 21000000, // ₹2.1 Cr
        sha256Hash: 'h2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, conflictingEvidence);
    expect(result.status).toBe('CONFLICT');
    expect(result.explanation).toContain('Conflicting financial values detected');
    expect(result.explanation).toContain('CA_Certificate.pdf');
    expect(result.explanation).toContain('Audited_Financials.pdf');
  });

  it('should return MISSING when a required financial year is missing', () => {
    const incompleteEvidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2021-22',
        financialValue: 35000000,
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      // Missing FY 22-23 and FY 23-24
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, incompleteEvidence);
    expect(result.status).toBe('MISSING');
    expect(result.explanation).toContain('Missing turnover data for required financial year');
  });

  it('should validate positive net worth and detect negative net worth', () => {
    const nwReq: RequirementWithVersion = {
      id: 'req-nw',
      tenderId: 'tnd-1',
      category: 'FINANCIAL_NETWORTH',
      title: 'Positive Net Worth',
      description: 'Positive net worth for FY 21-22, 22-23, 23-24',
      isMandatory: true,
      reviewStatus: 'APPROVED',
      createdAt: '2025-01-01',
      updatedAt: '2025-01-01',
      activeVersion: {
        id: 'ver-nw',
        requirementId: 'req-nw',
        tenderVersionId: 'v1',
        versionNumber: 1,
        ruleType: 'NET_WORTH_POSITIVE',
        criteriaConfig: {
          requirePositiveAllYears: true,
          requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
        },
        createdAt: '2025-01-01',
      },
    };

    const failingEvidence: EvidenceDocument[] = [
      {
        id: 'n1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'NW_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialYear: 'FY 2021-22',
        financialValue: 2000000, // +20L
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'n2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'NW_FY22-23.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialYear: 'FY 2022-23',
        financialValue: -1500000, // -15L (NEGATIVE!)
        sha256Hash: 'h2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'n3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'NW_FY23-24.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialYear: 'FY 2023-24',
        financialValue: 4500000, // +45L
        sha256Hash: 'h3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validatePositiveNetWorth(nwReq, failingEvidence);
    expect(result.status).toBe('FAIL');
    expect(result.explanation).toContain('Net worth is not positive');
  });
});
