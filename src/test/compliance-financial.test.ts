import { describe, it, expect } from 'vitest';
import {
  formatVerificationSummaryNotification,
  hasPairwiseFinancialConflict,
  validateFinancialTurnover,
  validatePositiveNetWorth,
} from '../domain/validation/compliance-engine.ts';
import { inferLegacyFinancialMetric } from '../db/database.ts';
import { defaultMetricForCategory } from '../features/evidence-vault/EvidenceVaultPage.tsx';
import type { EvidenceDocument, RequirementWithVersion } from '../types/index.ts';

describe('Deterministic Financial Compliance Validation & Metric Hardening', () => {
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
        thresholdAmount: 30_000_000, // ₹3.00 Cr
        requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
        currency: 'INR',
        operator: '>=',
      },
      createdAt: '2025-01-01',
    },
  };

  const baseNetWorthReq: RequirementWithVersion = {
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

  it('should PASS when average turnover meets or exceeds threshold', () => {
    const evidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 35_000_000, // 3.5 Cr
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
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2022-23',
        financialValue: 41_000_000, // 4.1 Cr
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
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 38_000_000, // 3.8 Cr
        sha256Hash: 'hash3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, evidence);
    expect(result.status).toBe('PASS');
    expect(result.calculationDetails?.averageTurnover).toBe(38_000_000);
  });

  it('should FAIL when average turnover is below threshold', () => {
    const evidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 24_000_000, // 2.4 Cr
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
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2022-23',
        financialValue: 22_000_000, // 2.2 Cr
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
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 26_000_000, // 2.6 Cr
        sha256Hash: 'hash3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, evidence);
    expect(result.status).toBe('FAIL');
    expect(result.calculationDetails?.averageTurnover).toBe(24_000_000);
  });

  it('Regression 1: A work order with financialValue must NOT satisfy a turnover requirement', () => {
    const workOrdersWithValues: EvidenceDocument[] = [
      {
        id: 'wo-1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'Work_Order_FY21-22.pdf',
        category: 'WORK_ORDER',
        financialMetric: 'CONTRACT_VALUE',
        financialYear: 'FY 2021-22',
        financialValue: 63_000_000, // ₹6.3 Cr contract value
        sha256Hash: 'h-wo1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'wo-2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'Work_Order_FY22-23.pdf',
        category: 'WORK_ORDER',
        financialYear: 'FY 2022-23',
        financialValue: 55_000_000, // Untyped work order with financialValue
        sha256Hash: 'h-wo2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'wo-3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'Completion_Certificate_FY23-24.pdf',
        category: 'COMPLETION_CERTIFICATE',
        financialYear: 'FY 2023-24',
        financialValue: 48_000_000,
        sha256Hash: 'h-wo3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, workOrdersWithValues);
    expect(result.status).toBe('MISSING');
    expect(result.evidenceDocumentIds).toHaveLength(0);
  });

  it('Regression 2: A net worth certificate must NOT be interpreted as turnover', () => {
    const netWorthDocsMappedToTurnover: EvidenceDocument[] = [
      {
        id: 'nw-1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Certificate_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: 40_000_000,
        sha256Hash: 'h-nw1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'nw-2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Certificate_FY22-23.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialYear: 'FY 2022-23',
        financialValue: 45_000_000,
        sha256Hash: 'h-nw2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'nw-3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'Audited_Net_Worth_Statement_FY23-24.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2023-24',
        financialValue: 50_000_000,
        sha256Hash: 'h-nw3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, netWorthDocsMappedToTurnover);
    expect(result.status).toBe('MISSING');
    expect(result.evidenceDocumentIds).toHaveLength(0);
  });

  it('Regression 3: A turnover certificate must NOT automatically satisfy a net worth requirement', () => {
    const turnoverDocsMappedToNetWorth: EvidenceDocument[] = [
      {
        id: 'to-1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '05_CA_Turnover_Certificate_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 35_000_000,
        sha256Hash: 'h-to1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'to-2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '05_CA_Turnover_Certificate_FY22-23.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialYear: 'FY 2022-23',
        financialValue: 41_000_000,
        sha256Hash: 'h-to2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'to-3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '03_Audited_Financial_Summary_Turnover_FY23-24.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 38_000_000,
        sha256Hash: 'h-to3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validatePositiveNetWorth(baseNetWorthReq, turnoverDocsMappedToNetWorth);
    expect(result.status).toBe('MISSING');
    expect(result.evidenceDocumentIds).toHaveLength(0);
  });

  it('Regression 4: Two different net worth values for the same FY must produce CONFLICT showing both values, both source documents, and the FY', () => {
    const conflictingNetWorthDocs: EvidenceDocument[] = [
      {
        id: 'nw-2122',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Certificate_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: 12_000_000, // +₹1.20 Cr
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'nw-2223',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Certificate_FY22-23.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2022-23',
        financialValue: 14_500_000, // +₹1.45 Cr
        sha256Hash: 'h2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'nw-2324-cert',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_CA_Net_Worth_Certificate_FY23-24.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2023-24',
        financialValue: 16_200_000, // +₹1.62 Cr
        sha256Hash: 'h3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'nw-2324-audited',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '06_Audited_Balance_Sheet_NetWorth_FY23-24.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2023-24',
        financialValue: -2_000_000, // -₹0.20 Cr (-₹20 L) — conflicts with ₹1.62 Cr!
        sha256Hash: 'h4',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validatePositiveNetWorth(baseNetWorthReq, conflictingNetWorthDocs);
    expect(result.status).toBe('CONFLICT');
    expect(result.explanation).toContain('FY 2023-24');
    expect(result.explanation).toContain('12_CA_Net_Worth_Certificate_FY23-24.pdf');
    expect(result.explanation).toContain('06_Audited_Balance_Sheet_NetWorth_FY23-24.pdf');
    expect(result.explanation).toContain('₹1.62 Cr');
    expect(result.explanation).toContain('-₹20 L');
  });

  it('Regression 5: Identical supporting values (or within INR 1,000 rounding tolerance) must NOT produce a false conflict', () => {
    const corroboratingTurnoverDocs: EvidenceDocument[] = [
      {
        id: 't1-ca',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '05_CA_Turnover_Certificate_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 35_000_000,
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 't1-aud',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '06_Audited_Financial_Summary_FY21-22.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 35_000_000, // Identical value
        sha256Hash: 'h2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 't2-ca',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '05_CA_Turnover_Certificate_FY22-23.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2022-23',
        financialValue: 41_000_000,
        sha256Hash: 'h3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 't3-ca',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '05_CA_Turnover_Certificate_FY23-24.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 38_000_000,
        sha256Hash: 'h4',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const toResult = validateFinancialTurnover(baseTurnoverReq, corroboratingTurnoverDocs);
    expect(toResult.status).toBe('PASS');

    const corroboratingNetWorthDocs: EvidenceDocument[] = [
      {
        id: 'n1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Cert_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: 12_000_000,
        sha256Hash: 'hn1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'n1-aud',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '06_Audited_Net_Worth_FY21-22.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: 12_000_500, // Within INR 1,000 rounding tolerance
        sha256Hash: 'hn1b',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'n2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Cert_FY22-23.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2022-23',
        financialValue: 14_500_000,
        sha256Hash: 'hn2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'n3',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '12_Net_Worth_Cert_FY23-24.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2023-24',
        financialValue: 16_200_000,
        sha256Hash: 'hn3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const nwResult = validatePositiveNetWorth(baseNetWorthReq, corroboratingNetWorthDocs);
    expect(nwResult.status).toBe('PASS');
  });

  it('Regression 6: Missing financial years must remain MISSING for both turnover and net worth', () => {
    const incompleteTurnover: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'CA_FY21-22.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2021-22',
        financialValue: 35_000_000,
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const toRes = validateFinancialTurnover(baseTurnoverReq, incompleteTurnover);
    expect(toRes.status).toBe('MISSING');
    expect(toRes.explanation).toContain('Missing turnover data for required financial year');

    const incompleteNetWorth: EvidenceDocument[] = [
      {
        id: 'nw1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'NW_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: 12_000_000,
        sha256Hash: 'hn1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const nwRes = validatePositiveNetWorth(baseNetWorthReq, incompleteNetWorth);
    expect(nwRes.status).toBe('MISSING');
    expect(nwRes.explanation).toContain('Net worth data missing for required financial year');
  });

  it('Regression 7: Detects CONFLICT when CA Certificate (₹2.60 Cr) conflicts with Audited Statement (₹2.10 Cr) in FY 2023-24', () => {
    const conflictingEvidence: EvidenceDocument[] = [
      {
        id: 'e1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '02_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf',
        category: 'CA_TURNOVER_CERTIFICATE',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 26_000_000, // ₹2.60 Cr
        sha256Hash: 'h1',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      {
        id: 'e2',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: '03_Audited_Financial_Summary_FY23-24_SYNTHETIC.pdf',
        category: 'AUDITED_FINANCIALS',
        financialMetric: 'TURNOVER',
        financialYear: 'FY 2023-24',
        financialValue: 21_000_000, // ₹2.10 Cr
        sha256Hash: 'h2',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validateFinancialTurnover(baseTurnoverReq, conflictingEvidence);
    expect(result.status).toBe('CONFLICT');
    expect(result.explanation).toContain('Conflicting financial values detected');
    expect(result.explanation).toContain('02_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf');
    expect(result.explanation).toContain('03_Audited_Financial_Summary_FY23-24_SYNTHETIC.pdf');
    expect(result.explanation).toContain('₹2.60 Cr');
    expect(result.explanation).toContain('₹2.10 Cr');
  });

  it('should validate positive net worth and detect negative net worth', () => {
    const failingEvidence: EvidenceDocument[] = [
      {
        id: 'n1',
        workspaceId: 'ws-1',
        companyId: 'c1',
        filename: 'NW_FY21-22.pdf',
        category: 'NET_WORTH_CERTIFICATE',
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2021-22',
        financialValue: -2_000_000, // -₹20 L (NEGATIVE!)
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
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2022-23',
        financialValue: 1_000_000, // +₹10 L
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
        financialMetric: 'NET_WORTH',
        financialYear: 'FY 2023-24',
        financialValue: 2_000_000, // +₹20 L
        sha256Hash: 'h3',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
    ];

    const result = validatePositiveNetWorth(baseNetWorthReq, failingEvidence);
    expect(result.status).toBe('FAIL');
    expect(result.explanation).toContain('Net worth is not positive');
  });

  it("Edge Case 1a: Three values where first-value comparison would miss a conflict (A=100,000, B=100,900, C=99,100) must produce CONFLICT for both turnover and net worth", () => {
    // Each of B (100,900) and C (99,100) is within INR 1,000 of A (100,000),
    // but |B - C| = 1,800 > INR 1,000 tolerance.
    const makeThreeDocYear = (
      category: "CA_TURNOVER_CERTIFICATE" | "NET_WORTH_CERTIFICATE",
      metric: "TURNOVER" | "NET_WORTH"
    ): EvidenceDocument[] => [
      {
        id: "doc-a-2122",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Doc_A_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 100_000,
        sha256Hash: "ha",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "doc-b-2122",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Doc_B_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 100_900,
        sha256Hash: "hb",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "doc-c-2122",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Doc_C_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 99_100,
        sha256Hash: "hc",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "doc-2223",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Doc_FY22-23.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2022-23",
        financialValue: 45_000_000,
        sha256Hash: "h2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "doc-2324",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Doc_FY23-24.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2023-24",
        financialValue: 48_000_000,
        sha256Hash: "h3",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];

    const toRes = validateFinancialTurnover(
      baseTurnoverReq,
      makeThreeDocYear("CA_TURNOVER_CERTIFICATE", "TURNOVER")
    );
    expect(toRes.status).toBe("CONFLICT");
    expect(toRes.explanation).toContain("FY 2021-22");
    expect(toRes.explanation).toContain("Doc_B_FY21-22.pdf");
    expect(toRes.explanation).toContain("Doc_C_FY21-22.pdf");

    const nwRes = validatePositiveNetWorth(
      baseNetWorthReq,
      makeThreeDocYear("NET_WORTH_CERTIFICATE", "NET_WORTH")
    );
    expect(nwRes.status).toBe("CONFLICT");
    expect(nwRes.explanation).toContain("FY 2021-22");
    expect(nwRes.explanation).toContain("Doc_B_FY21-22.pdf");
    expect(nwRes.explanation).toContain("Doc_C_FY21-22.pdf");
  });

  it("Edge Case 1b: Three corroborating values within the INR 1,000 tolerance (e.g. +400 and -400 around midpoint) must NOT conflict", () => {
    const makeCorroboratingThree = (
      category: "CA_TURNOVER_CERTIFICATE" | "NET_WORTH_CERTIFICATE",
      metric: "TURNOVER" | "NET_WORTH"
    ): EvidenceDocument[] => [
      {
        id: "c-a",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Cert_A_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 35_000_000,
        sha256Hash: "ca",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "c-b",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Cert_B_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 35_000_400,
        sha256Hash: "cb",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "c-c",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Cert_C_FY21-22.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2021-22",
        financialValue: 34_999_600, // Full spread = 35,000,400 - 34,999,600 = 800 <= 1,000
        sha256Hash: "cc",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "c-2223",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Cert_FY22-23.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2022-23",
        financialValue: 41_000_000,
        sha256Hash: "c2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "c-2324",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Cert_FY23-24.pdf",
        category,
        financialMetric: metric,
        financialYear: "FY 2023-24",
        financialValue: 38_000_000,
        sha256Hash: "c3",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];

    expect(
      validateFinancialTurnover(
        baseTurnoverReq,
        makeCorroboratingThree("CA_TURNOVER_CERTIFICATE", "TURNOVER")
      ).status
    ).toBe("PASS");

    expect(
      validatePositiveNetWorth(
        baseNetWorthReq,
        makeCorroboratingThree("NET_WORTH_CERTIFICATE", "NET_WORTH")
      ).status
    ).toBe("PASS");
  });

  it("Edge Case 1c: Negative net-worth values — detects conflict when negative values diverge > INR 1,000 and FAILS cleanly when negative values corroborate", () => {
    const conflictingNegativeNw: EvidenceDocument[] = [
      {
        id: "neg-1a",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "NW_Cert_FY21-22.pdf",
        category: "NET_WORTH_CERTIFICATE",
        financialMetric: "NET_WORTH",
        financialYear: "FY 2021-22",
        financialValue: -2_000_000,
        sha256Hash: "n1a",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "neg-1b",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Audited_NW_FY21-22.pdf",
        category: "AUDITED_FINANCIALS",
        financialMetric: "NET_WORTH",
        financialYear: "FY 2021-22",
        financialValue: -2_001_500, // Spread = 1,500 > 1,000
        sha256Hash: "n1b",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "neg-2",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "NW_FY22-23.pdf",
        category: "NET_WORTH_CERTIFICATE",
        financialMetric: "NET_WORTH",
        financialYear: "FY 2022-23",
        financialValue: 5_000_000,
        sha256Hash: "n2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "neg-3",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "NW_FY23-24.pdf",
        category: "NET_WORTH_CERTIFICATE",
        financialMetric: "NET_WORTH",
        financialYear: "FY 2023-24",
        financialValue: 8_000_000,
        sha256Hash: "n3",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];
    expect(validatePositiveNetWorth(baseNetWorthReq, conflictingNegativeNw).status).toBe("CONFLICT");

    // Corroborating negative values within INR 1,000 tolerance -> no conflict, deterministic FAIL for negative net worth
    const corroboratingNegativeNw: EvidenceDocument[] = [
      {
        ...conflictingNegativeNw[0],
        financialValue: -2_000_000,
      },
      {
        ...conflictingNegativeNw[1],
        financialValue: -2_000_500, // Spread = 500 <= 1,000
      },
      conflictingNegativeNw[2],
      conflictingNegativeNw[3],
    ];
    const failRes = validatePositiveNetWorth(baseNetWorthReq, corroboratingNegativeNw);
    expect(failRes.status).toBe("FAIL");
    expect(failRes.explanation).toContain("FY 2021-22");
  });

  it("Edge Case 1d: Exact tolerance boundary — spread of exactly INR 1,000 passes without conflict; spread of INR 1,001 triggers CONFLICT", () => {
    const dummyDoc = {
      id: "d1",
      workspaceId: "ws",
      companyId: "c1",
      filename: "f.pdf",
      category: "CA_TURNOVER_CERTIFICATE" as const,
      sha256Hash: "h",
      createdAt: "2025-01-01",
      updatedAt: "2025-01-01",
    };

    const boundary1000 = hasPairwiseFinancialConflict([
      { value: 30_000_000, doc: dummyDoc },
      { value: 30_001_000, doc: dummyDoc },
    ]);
    expect(boundary1000.hasConflict).toBe(false);
    expect(boundary1000.spreadInr).toBe(1000);

    const boundary1001 = hasPairwiseFinancialConflict([
      { value: 30_000_000, doc: dummyDoc },
      { value: 30_001_001, doc: dummyDoc },
    ]);
    expect(boundary1001.hasConflict).toBe(true);
    expect(boundary1001.spreadInr).toBe(1001);
  });

  it("Edge Case 1e: Multiple financial years — detects and reports conflicts across multiple financial years simultaneously", () => {
    const multiYearConflicts: EvidenceDocument[] = [
      {
        id: "fy21-a",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "CA_FY21-22.pdf",
        category: "CA_TURNOVER_CERTIFICATE",
        financialMetric: "TURNOVER",
        financialYear: "FY 2021-22",
        financialValue: 32_000_000,
        sha256Hash: "h1",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "fy21-b",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Audited_Turnover_FY21-22.pdf",
        category: "AUDITED_FINANCIALS",
        financialMetric: "TURNOVER",
        financialYear: "FY 2021-22",
        financialValue: 30_000_000, // Conflict in FY 2021-22
        sha256Hash: "h2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "fy22-a",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "CA_FY22-23.pdf",
        category: "CA_TURNOVER_CERTIFICATE",
        financialMetric: "TURNOVER",
        financialYear: "FY 2022-23",
        financialValue: 36_000_000, // Clean year
        sha256Hash: "h3",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "fy23-a",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "CA_FY23-24.pdf",
        category: "CA_TURNOVER_CERTIFICATE",
        financialMetric: "TURNOVER",
        financialYear: "FY 2023-24",
        financialValue: 40_000_000,
        sha256Hash: "h4",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "fy23-b",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "ITR_Turnover_FY23-24.pdf",
        category: "ITR_ACKNOWLEDGEMENT",
        financialMetric: "TURNOVER",
        financialYear: "FY 2023-24",
        financialValue: 38_500_000, // Conflict in FY 2023-24
        sha256Hash: "h5",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];

    const res = validateFinancialTurnover(baseTurnoverReq, multiYearConflicts);
    expect(res.status).toBe("CONFLICT");
    expect(res.explanation).toContain("FY 2021-22");
    expect(res.explanation).toContain("FY 2023-24");
    const conflictsList = (res.calculationDetails?.conflicts as Array<{ fy: string }>) || [];
    expect(conflictsList.map((c) => c.fy)).toEqual(["FY 2021-22", "FY 2023-24"]);
  });

  it("Edge Case 2: Audited Financials & ITR default classification is OTHER, and ambiguous legacy records are flagged NEEDS_REVIEW", () => {
    expect(defaultMetricForCategory("CA_TURNOVER_CERTIFICATE")).toBe("TURNOVER");
    expect(defaultMetricForCategory("NET_WORTH_CERTIFICATE")).toBe("NET_WORTH");
    expect(defaultMetricForCategory("WORK_ORDER")).toBe("CONTRACT_VALUE");
    expect(defaultMetricForCategory("COMPLETION_CERTIFICATE")).toBe("CONTRACT_VALUE");
    expect(defaultMetricForCategory("SOLVENCY_CERTIFICATE")).toBe("SOLVENCY");
    expect(defaultMetricForCategory("AUDITED_FINANCIALS")).toBe("OTHER");
    expect(defaultMetricForCategory("ITR_ACKNOWLEDGEMENT")).toBe("OTHER");

    // Generic legacy filename "Audited Financial Summary" without explicit metric must NOT be inferred as TURNOVER
    expect(
      inferLegacyFinancialMetric({
        category: "AUDITED_FINANCIALS",
        filename: "Audited_Financial_Summary_FY23-24.pdf",
        financialValue: 38_000_000,
      })
    ).toBeUndefined();

    // Generic ITR Acknowledgement without explicit turnover wording must NOT be inferred as TURNOVER
    expect(
      inferLegacyFinancialMetric({
        category: "ITR_ACKNOWLEDGEMENT",
        filename: "ITR_Acknowledgement_AY24-25.pdf",
        financialValue: 12_500_000,
      })
    ).toBeUndefined();

    // When mapped to turnover or net worth without explicit metric, ambiguous financial statements return NEEDS_REVIEW
    const ambiguousLegacyDocs: EvidenceDocument[] = [
      {
        id: "amb-1",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Audited_Financial_Summary_FY21-22.pdf",
        category: "AUDITED_FINANCIALS",
        financialYear: "FY 2021-22",
        financialValue: 35_000_000,
        sha256Hash: "a1",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "amb-2",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "Audited_Financial_Summary_FY22-23.pdf",
        category: "AUDITED_FINANCIALS",
        financialYear: "FY 2022-23",
        financialValue: 41_000_000,
        sha256Hash: "a2",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
      {
        id: "amb-3",
        workspaceId: "ws-1",
        companyId: "c1",
        filename: "ITR_Acknowledgement_FY23-24.pdf",
        category: "ITR_ACKNOWLEDGEMENT",
        financialYear: "FY 2023-24",
        financialValue: 38_000_000,
        sha256Hash: "a3",
        createdAt: "2025-01-01",
        updatedAt: "2025-01-01",
      },
    ];

    const toAmbRes = validateFinancialTurnover(baseTurnoverReq, ambiguousLegacyDocs);
    expect(toAmbRes.status).toBe("NEEDS_REVIEW");
    expect(toAmbRes.explanation).toContain("Ambiguous financial metric");

    const nwAmbRes = validatePositiveNetWorth(baseNetWorthReq, ambiguousLegacyDocs.slice(0, 2));
    expect(nwAmbRes.status).toBe("NEEDS_REVIEW");
    expect(nwAmbRes.explanation).toContain("Ambiguous financial metric");
  });

  it("Edge Case 4: formatVerificationSummaryNotification includes all 7 statuses and never reports clean pass when unresolved items exist", () => {
    const unresolvedSummary = {
      total: 6,
      passed: 4,
      failed: 0,
      conflict: 0,
      missing: 1,
      expired: 0,
      needsReview: 1,
      notEvaluated: 0,
    };
    const notif = formatVerificationSummaryNotification(unresolvedSummary);
    expect(notif.isCleanPass).toBe(false);
    expect(notif.title).toContain("attention required");
    expect(notif.message).toContain("4 Pass");
    expect(notif.message).toContain("0 Fail");
    expect(notif.message).toContain("0 Conflict");
    expect(notif.message).toContain("1 Missing");
    expect(notif.message).toContain("0 Expired");
    expect(notif.message).toContain("1 Needs Review");
    expect(notif.message).toContain("0 Not Evaluated");

    const cleanSummary = {
      total: 6,
      passed: 6,
      failed: 0,
      conflict: 0,
      missing: 0,
      expired: 0,
      needsReview: 0,
      notEvaluated: 0,
    };
    const cleanNotif = formatVerificationSummaryNotification(cleanSummary);
    expect(cleanNotif.isCleanPass).toBe(true);
    expect(cleanNotif.title).toContain("Verification passed (6/6 checks)");
  });
});
