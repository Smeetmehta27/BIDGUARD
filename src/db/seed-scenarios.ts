import { db, DEFAULT_WORKSPACE_ID } from './database.ts';
import { logAuditEvent } from '../services/audit-service.ts';
import type {
  Company,
  EvidenceDocument,
  ProjectExperience,
  Requirement,
  RequirementVersion,
  Tender,
  TenderVersion,
} from '../types/index.ts';

/**
 * Seeds the complete MPCB RT-WQMS tender, Corrigendum 2,
 * and Synthetic Scenarios A (Nila Demo Water Systems LLP) and B (Kaveri Demo Instrumentation LLP)
 * adhering strictly to the benchmark specifications in test-data/ground-truth/ground_truth_annotations.json
 * and the synthetic PDFs in test-data/synthetic/.
 */
export async function seedBenchmarkScenarios(): Promise<{
  tenderId: string;
  nilaCompanyId: string;
  kaveriCompanyId: string;
}> {
  const now = new Date().toISOString();
  const mpcbTenderDbId = 'tnd-mpcb-2025';
  const mpcbVer1Id = 'ver-mpcb-original';
  const mpcbVer2Id = 'ver-mpcb-corrigendum2';

  // 1. Create or update MPCB Tender & Versions
  const mpcbOriginalVersion: TenderVersion = {
    id: mpcbVer1Id,
    tenderId: mpcbTenderDbId,
    versionNumber: 1,
    versionType: 'ORIGINAL_RFP',
    title: 'Original RFP (2025_MPCB_1176492_1)',
    issuanceDate: '2025-01-15',
    notes: 'Baseline RFP for Supply, Testing, Commissioning and Maintenance of RTWQMS in Maharashtra',
    sourceDocumentIds: [],
    createdAt: now,
  };

  const mpcbCorrigendumVersion: TenderVersion = {
    id: mpcbVer2Id,
    tenderId: mpcbTenderDbId,
    versionNumber: 2,
    versionType: 'CORRIGENDUM',
    title: 'Corrigendum 2 (Tender ID: 2025_MPCB_1176492_1)',
    issuanceDate: '2025-02-10',
    notes: 'Revised clause PQ4: Relaxed project experience thresholds (₹8/5/4 Cr → ₹6/4/3 Cr) and extended look-back window from 7 to 10 years',
    sourceDocumentIds: [],
    createdAt: now,
  };

  const mpcbTender: Tender = {
    id: mpcbTenderDbId,
    workspaceId: DEFAULT_WORKSPACE_ID,
    tenderId: '2025_MPCB_1176492_1',
    title: 'Supply, Testing, Commissioning and Maintenance of Real-Time Water Quality Monitoring Stations (RTWQMS)',
    issuingOrganization: 'Maharashtra Pollution Control Board (MPCB)',
    description:
      'Procurement for Real-Time Water Quality Monitoring Stations across Maharashtra. Reference: MPCB/JD (WPC)/ RTWQMS/ 2025-26.',
    estimatedValue: 150_000_000, // 15 Crore
    submissionDeadline: '2025-03-15T15:00:00Z',
    referenceDate: '2025-03-15',
    status: 'IN_REVIEW',
    currentVersionId: mpcbVer1Id, // Starts at Original RFP
    createdAt: now,
    updatedAt: now,
  };

  // 2. MPCB Baseline Requirements
  const mpcbRequirements: Array<{ req: Requirement; ver: RequirementVersion }> = [
    {
      req: {
        id: 'req-mpcb-pan',
        tenderId: mpcbTenderDbId,
        category: 'MANDATORY_DOCUMENT',
        title: 'Valid PAN Card Copy',
        description: 'Submission of valid PAN card copy issued by Income Tax Department.',
        isMandatory: true,
        sourcePageNumber: 28,
        sourceSnippet: 'Valid PAN card (RFP printed page 28)',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-pan-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-pan-v1',
        requirementId: 'req-mpcb-pan',
        tenderVersionId: mpcbVer1Id,
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'PAN', allowExpired: false },
        sourcePage: 'RFP printed page 28',
        createdAt: now,
      },
    },
    {
      req: {
        id: 'req-mpcb-gst',
        tenderId: mpcbTenderDbId,
        category: 'MANDATORY_DOCUMENT',
        title: 'Valid GST Registration Certificate',
        description: 'Valid GST certificate with GST number in the name of the bidding firm.',
        isMandatory: true,
        sourcePageNumber: 28,
        sourceSnippet: 'Valid GST certificate with GST number (RFP printed page 28)',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-gst-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-gst-v1',
        requirementId: 'req-mpcb-gst',
        tenderVersionId: mpcbVer1Id,
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'GST_CERTIFICATE', allowExpired: false },
        sourcePage: 'RFP printed page 28',
        createdAt: now,
      },
    },
    {
      req: {
        id: 'req-mpcb-turnover',
        tenderId: mpcbTenderDbId,
        category: 'FINANCIAL_TURNOVER',
        title: 'Average Annual Turnover (Min ₹3.00 Crore)',
        description:
          'Average annual turnover not less than INR 3.00 crore for FY 2021-22, FY 2022-23 and FY 2023-24, certified by statutory auditor.',
        isMandatory: true,
        sourcePageNumber: 28,
        sourceSnippet: 'Average annual turnover not less than INR 3.00 crore for FY 2021-22, FY 2022-23 and FY 2023-24',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-turnover-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-turnover-v1',
        requirementId: 'req-mpcb-turnover',
        tenderVersionId: mpcbVer1Id,
        versionNumber: 1,
        ruleType: 'TURNOVER_THRESHOLD',
        criteriaConfig: {
          thresholdAmount: 30_000_000, // 3.00 Cr
          requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
          currency: 'INR',
          operator: '>=',
        },
        sourcePage: 'RFP printed page 28',
        createdAt: now,
      },
    },
    {
      req: {
        id: 'req-mpcb-networth',
        tenderId: mpcbTenderDbId,
        category: 'FINANCIAL_NETWORTH',
        title: 'Positive Net Worth in Last 3 Audited FYs',
        description:
          'Positive net worth for each of the last three audited financial years: FY 2021-22, FY 2022-23 and FY 2023-24.',
        isMandatory: true,
        sourcePageNumber: 29,
        sourceSnippet: 'Positive net worth for each of the last three audited financial years',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-networth-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-networth-v1',
        requirementId: 'req-mpcb-networth',
        tenderVersionId: mpcbVer1Id,
        versionNumber: 1,
        ruleType: 'NET_WORTH_POSITIVE',
        criteriaConfig: {
          requirePositiveAllYears: true,
          requiredYears: ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'],
        },
        sourcePage: 'RFP printed page 29',
        createdAt: now,
      },
    },
    {
      req: {
        id: 'req-mpcb-experience',
        tenderId: mpcbTenderDbId,
        category: 'TECHNICAL_EXPERIENCE',
        title: 'Technical Experience: Similar Works (Original: 7 Years)',
        description:
          'Completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.',
        isMandatory: true,
        sourcePageNumber: 29,
        sourceSnippet: 'Similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-experience-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-experience-v1',
        requirementId: 'req-mpcb-experience',
        tenderVersionId: mpcbVer1Id,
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
        createdAt: now,
      },
    },
    {
      req: {
        id: 'req-mpcb-blacklist',
        tenderId: mpcbTenderDbId,
        category: 'DECLARATION',
        title: 'Non-Blacklisting / Debarment Declaration',
        description: 'Annexure 10 declaration on stamp paper certifying not blacklisted or debarred.',
        isMandatory: true,
        sourcePageNumber: 103,
        sourceSnippet: 'Declaration of not being blacklisted/debarred (Annexure 10)',
        reviewStatus: 'APPROVED',
        activeVersionId: 'reqver-mpcb-blacklist-v1',
        createdAt: now,
        updatedAt: now,
      },
      ver: {
        id: 'reqver-mpcb-blacklist-v1',
        requirementId: 'req-mpcb-blacklist',
        tenderVersionId: mpcbVer1Id,
        versionNumber: 1,
        ruleType: 'DOCUMENT_PRESENCE',
        criteriaConfig: { documentCategory: 'NON_BLACKLISTING', allowExpired: false },
        sourcePage: 'RFP printed page 103',
        createdAt: now,
      },
    },
  ];

  // 3. Scenario A: Nila Demo Water Systems LLP
  const nilaCompanyId = 'comp-nila-demo';
  const nilaCompany: Company = {
    id: nilaCompanyId,
    workspaceId: DEFAULT_WORKSPACE_ID,
    name: 'Nila Demo Water Systems LLP',
    legalName: 'Nila Demo Water Systems LLP',
    businessType: 'LLP',
    pan: 'TEST-PAN-NOT-VALID',
    gstin: 'TEST-GSTIN-NOT-VALID',
    registeredAddress: 'Demo Industrial Estate, Test City, India',
    incorporationDate: '2016-04-14',
    contactEmail: 'bids@nilawatersystems.demo',
    contactPhone: '+91 22 5550 1234',
    description: 'Specialist provider of automated river and industrial water quality monitoring systems.',
    createdAt: now,
    updatedAt: now,
  };

  const nilaEvidence: EvidenceDocument[] = [
    {
      id: 'evi-nila-pan',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '02_PAN_Placeholder_SYNTHETIC.pdf',
      category: 'PAN',
      description: 'Permanent Account Number Card copy (Nila Demo Water Systems LLP)',
      sha256Hash: 'e3429ce20b10954dc947f91e6d9484fcb30937dc8a416a70316759f43623d6b2',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-gst',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '03_GST_Registration_Placeholder_SYNTHETIC.pdf',
      category: 'GST_CERTIFICATE',
      description: 'GST Registration Certificate (Nila Demo Water Systems LLP)',
      sha256Hash: '7d8be642c7dd910afe520c2a3e530c6323e26b952f22603ceaec9976d777491b',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2021-22',
      financialValue: 35_000_000, // ₹3.50 Cr
      description: 'Statutory CA Turnover Certificate FY 2021-22: ₹3.50 Crore',
      sha256Hash: 'd9070579200a420a079b7c4529704ca25fb10884cfe6587dfb044596c9a6cee2',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2022-23',
      financialValue: 41_000_000, // ₹4.10 Cr
      description: 'Statutory CA Turnover Certificate FY 2022-23: ₹4.10 Crore',
      sha256Hash: 'd9070579200a420a079b7c4529704ca25fb10884cfe6587dfb044596c9a6cee3',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2023-24',
      financialValue: 38_000_000, // ₹3.80 Cr (Average = ₹3.80 Cr)
      description: 'Statutory CA Turnover Certificate FY 2023-24: ₹3.80 Crore',
      sha256Hash: 'd9070579200a420a079b7c4529704ca25fb10884cfe6587dfb044596c9a6cee4',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2021-22',
      financialValue: 12_000_000, // +₹1.20 Cr (per 12_Net_Worth_Certificate_SYNTHETIC.pdf)
      description: 'Audited Net Worth FY 2021-22: ₹1.20 Crore (Positive)',
      sha256Hash: 'fb4a3f6acf780921958f8a4950d8a1f283ccc696053fd31696a57fdd315f1c45',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2022-23',
      financialValue: 14_500_000, // +₹1.45 Cr (per 12_Net_Worth_Certificate_SYNTHETIC.pdf)
      description: 'Audited Net Worth FY 2022-23: ₹1.45 Crore (Positive)',
      sha256Hash: 'fb4a3f6acf780921958f8a4950d8a1f283ccc696053fd31696a57fdd315f1c46',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2023-24',
      financialValue: 16_200_000, // +₹1.62 Cr (per 12_Net_Worth_Certificate_SYNTHETIC.pdf)
      description: 'Audited Net Worth FY 2023-24: ₹1.62 Crore (Positive)',
      sha256Hash: 'fb4a3f6acf780921958f8a4950d8a1f283ccc696053fd31696a57fdd315f1c47',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-blacklist',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '11_Non_Blacklisting_Declaration_SYNTHETIC.pdf',
      category: 'NON_BLACKLISTING',
      description: 'Non-blacklisting declaration Annexure 10 on non-judicial stamp paper',
      sha256Hash: 'd876ffb6da3a1f601bd15248bb0c232b20ad21b7e27f108d1a958b5ab52d7810',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const nilaProjects: ProjectExperience[] = [
    {
      id: 'proj-nila-1',
      companyId: nilaCompanyId,
      projectName: 'Supply, installation and commissioning of RTWQMS and integrated software (BG-DEMO-WO-001)',
      clientOrganization: 'Demo Municipal Water Authority',
      projectValue: 63_000_000, // ₹6.30 Crore
      currency: 'INR',
      startDate: '2017-09-01',
      completionDate: '2018-08-12', // 12 August 2018 (per ground_truth_annotations.json)
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      workOrderDocId: 'evi-nila-wo1',
      completionCertDocId: 'evi-nila-cc1',
      description: 'Supply, installation, testing, commissioning, O&M of water-quality monitoring stations, telemetry and integrated software dashboard.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'proj-nila-2',
      companyId: nilaCompanyId,
      projectName: 'Installation, testing, commissioning and maintenance of river monitoring stations (BG-DEMO-WO-002)',
      clientOrganization: 'Demo State Water Directorate',
      projectValue: 42_000_000, // ₹4.20 Crore
      currency: 'INR',
      startDate: '2018-05-10',
      completionDate: '2019-06-05', // 5 June 2019 (per ground_truth_annotations.json)
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      workOrderDocId: 'evi-nila-wo2',
      completionCertDocId: 'evi-nila-cc2',
      description: 'Supply and field integration of five real-time surface-water monitoring sites, telemetry and software integration.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 4. Scenario B: Kaveri Demo Instrumentation LLP
  const kaveriCompanyId = 'comp-kaveri-demo';
  const kaveriCompany: Company = {
    id: kaveriCompanyId,
    workspaceId: DEFAULT_WORKSPACE_ID,
    name: 'Kaveri Demo Instrumentation LLP',
    legalName: 'Kaveri Demo Instrumentation LLP',
    businessType: 'LLP',
    pan: 'TEST-PAN-FAIL-NOT-VALID',
    gstin: 'TEST-GSTIN-FAIL-NOT-VALID',
    registeredAddress: 'Unit 18, Peenya Industrial Area, Bengaluru, Karnataka 560058',
    incorporationDate: '2019-02-02',
    contactEmail: 'contact@kaveri-demo.in',
    contactPhone: '+91 80 4433 2211',
    description: 'Synthetic entity used for negative eligibility testing and financial discrepancy verification.',
    createdAt: now,
    updatedAt: now,
  };

  const kaveriEvidence: EvidenceDocument[] = [
    {
      id: 'evi-kaveri-pan',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '01_Company_Profile_SYNTHETIC.pdf',
      category: 'PAN',
      description: 'Kaveri Demo Instrumentation LLP identity & PAN profile',
      sha256Hash: '6b5802a197d3434fd8954ca64190d73daff44673864a58334ecc3254bcbeb5c5',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-ca-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2021-22',
      financialValue: 24_000_000, // ₹2.40 Cr
      description: 'CA Turnover Certificate FY 2021-22: ₹2.40 Crore',
      sha256Hash: '2066d3d0820d225cf53485f4a2add7aef143ca9e79361798d5a0d9c0f982dc29',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-ca-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2022-23',
      financialValue: 22_000_000, // ₹2.20 Cr
      description: 'CA Turnover Certificate FY 2022-23: ₹2.20 Crore',
      sha256Hash: '2066d3d0820d225cf53485f4a2add7aef143ca9e79361798d5a0d9c0f982dc30',
      createdAt: now,
      updatedAt: now,
    },
    // CONFLICT: CA Certificate reports ₹2.60 Cr for FY 2023-24
    {
      id: 'evi-kaveri-ca-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2023-24',
      financialValue: 26_000_000, // ₹2.60 Cr
      description: 'CA Turnover Certificate FY 2023-24 (Reports ₹2.60 Cr)',
      sha256Hash: '2066d3d0820d225cf53485f4a2add7aef143ca9e79361798d5a0d9c0f982dc31',
      createdAt: now,
      updatedAt: now,
    },
    // CONFLICT: Audited Financial Summary reports ₹2.10 Cr for FY 2023-24
    {
      id: 'evi-kaveri-audited-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_Summary_FY23-24_SYNTHETIC.pdf',
      category: 'AUDITED_FINANCIALS',
      financialMetric: 'TURNOVER',
      financialYear: 'FY 2023-24',
      financialValue: 21_000_000, // ₹2.10 Cr — MISMATCH WITH CA CERTIFICATE (₹2.60 Cr)!
      description: 'Audited Financial Summary FY 2023-24 (Reports ₹2.10 Cr)',
      sha256Hash: '207eeb0a75f925534503e63ba1c1d6070028193d894b4fe2aa4892ac1d72565e',
      createdAt: now,
      updatedAt: now,
    },
    // Negative net worth per 03_Audited_Financial_Summary_MISMATCH_SYNTHETIC.pdf
    {
      id: 'evi-kaveri-networth-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY21-22_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2021-22',
      financialValue: -2_000_000, // -₹0.20 Cr (Negative Net Worth in FY 2021-22 per synthetic PDF)
      description: 'Audited Financial Summary FY 2021-22 (Negative Net Worth: -₹0.20 Cr)',
      sha256Hash: '207eeb0a75f925534503e63ba1c1d6070028193d894b4fe2aa4892ac1d72565f',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-networth-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY22-23_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2022-23',
      financialValue: 1_000_000, // +₹0.10 Cr
      description: 'Audited Financial Summary FY 2022-23 (+₹0.10 Cr)',
      sha256Hash: '207eeb0a75f925534503e63ba1c1d6070028193d894b4fe2aa4892ac1d725660',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-networth-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY23-24_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialMetric: 'NET_WORTH',
      financialYear: 'FY 2023-24',
      financialValue: 2_000_000, // +₹0.20 Cr
      description: 'Audited Financial Summary FY 2023-24 (+₹0.20 Cr)',
      sha256Hash: '207eeb0a75f925534503e63ba1c1d6070028193d894b4fe2aa4892ac1d725661',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-blacklist',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '06_Non_Blacklisting_Declaration_SYNTHETIC.pdf',
      category: 'NON_BLACKLISTING',
      description: 'Declaration of Non-Blacklisting (Kaveri Demo Instrumentation LLP)',
      sha256Hash: '44b71a188803c1fb41d237d62d83e2ca84940c8f77dcdae234e4d5ec427a12e3',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Kaveri only has 1 project of ₹3.50 Cr (fails both original and amended criteria)
  const kaveriProjects: ProjectExperience[] = [
    {
      id: 'proj-kaveri-1',
      companyId: kaveriCompanyId,
      projectName: 'Supply and installation of basic water monitoring equipment (BG-FAIL-WO-001)',
      clientOrganization: 'Demo District Water Office',
      projectValue: 35_000_000, // ₹3.50 Crore
      currency: 'INR',
      startDate: '2021-04-11',
      completionDate: '2022-09-30',
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      description: 'Limited supply and installation only; single project at ₹3.50 Cr is below both original and revised thresholds.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 5. Commit all benchmark records transactionally
  await db.transaction(
    'rw',
    [
      db.tenders,
      db.tenderVersions,
      db.requirements,
      db.requirementVersions,
      db.companies,
      db.evidenceDocuments,
      db.projectExperiences,
    ],
    async () => {
      // Upsert tender & versions
      await db.tenders.put(mpcbTender);
      await db.tenderVersions.put(mpcbOriginalVersion);
      await db.tenderVersions.put(mpcbCorrigendumVersion);

      // Upsert requirements
      for (const item of mpcbRequirements) {
        await db.requirements.put(item.req);
        await db.requirementVersions.put(item.ver);
      }

      // Upsert companies & evidence
      await db.companies.put(nilaCompany);
      await db.evidenceDocuments.bulkPut(nilaEvidence);
      await db.projectExperiences.bulkPut(nilaProjects);

      await db.companies.put(kaveriCompany);
      await db.evidenceDocuments.bulkPut(kaveriEvidence);
      await db.projectExperiences.bulkPut(kaveriProjects);
    }
  );

  await logAuditEvent({
    eventType: 'WORKSPACE_RESET',
    entityType: 'Seed',
    entityId: mpcbTenderDbId,
    details: 'Seeded MPCB RT-WQMS benchmark tender with Nila Demo Water Systems LLP (Scenario A) and Kaveri Demo Instrumentation LLP (Scenario B)',
  });

  return {
    tenderId: mpcbTenderDbId,
    nilaCompanyId,
    kaveriCompanyId,
  };
}

/**
 * Maps evidence for Scenario A (Nila Demo Water Systems LLP) to MPCB tender requirements.
 */
export async function mapScenarioAEvidence(tenderId: string, companyId: string): Promise<void> {
  const reqs = await db.requirements.where('tenderId').equals(tenderId).toArray();
  const docs = await db.evidenceDocuments.where('companyId').equals(companyId).toArray();

  const mappingsToCreate: Array<{ reqId: string; docId: string }> = [];

  for (const r of reqs) {
    if (r.id === 'req-mpcb-pan') {
      const panDoc = docs.find((d) => d.category === 'PAN');
      if (panDoc) mappingsToCreate.push({ reqId: r.id, docId: panDoc.id });
    } else if (r.id === 'req-mpcb-gst') {
      const gstDoc = docs.find((d) => d.category === 'GST_CERTIFICATE');
      if (gstDoc) mappingsToCreate.push({ reqId: r.id, docId: gstDoc.id });
    } else if (r.id === 'req-mpcb-turnover') {
      const caDocs = docs.filter((d) => d.category === 'CA_TURNOVER_CERTIFICATE');
      caDocs.forEach((d) => mappingsToCreate.push({ reqId: r.id, docId: d.id }));
    } else if (r.id === 'req-mpcb-networth') {
      const nwDocs = docs.filter((d) => d.category === 'NET_WORTH_CERTIFICATE');
      nwDocs.forEach((d) => mappingsToCreate.push({ reqId: r.id, docId: d.id }));
    } else if (r.id === 'req-mpcb-blacklist') {
      const blDoc = docs.find((d) => d.category === 'NON_BLACKLISTING');
      if (blDoc) mappingsToCreate.push({ reqId: r.id, docId: blDoc.id });
    }
  }

  const now = new Date().toISOString();
  await db.transaction('rw', [db.evidenceMappings], async () => {
    for (const m of mappingsToCreate) {
      const id = `map-nila-${m.reqId}-${m.docId}`;
      await db.evidenceMappings.put({
        id,
        requirementId: m.reqId,
        evidenceDocumentId: m.docId,
        tenderId,
        mappedAt: now,
      });
    }
  });
}

/**
 * Maps evidence for Scenario B (Kaveri Demo Instrumentation LLP) to MPCB tender requirements.
 */
export async function mapScenarioBEvidence(tenderId: string, companyId: string): Promise<void> {
  const reqs = await db.requirements.where('tenderId').equals(tenderId).toArray();
  const docs = await db.evidenceDocuments.where('companyId').equals(companyId).toArray();

  const mappingsToCreate: Array<{ reqId: string; docId: string }> = [];

  for (const r of reqs) {
    if (r.id === 'req-mpcb-pan') {
      const panDoc = docs.find((d) => d.category === 'PAN');
      if (panDoc) mappingsToCreate.push({ reqId: r.id, docId: panDoc.id });
    } else if (r.id === 'req-mpcb-turnover') {
      // Maps both CA Certificate (₹2.60 Cr) and Audited Financials (₹2.10 Cr) for FY 2023-24 to trigger conflict!
      const turnoverDocs = docs.filter(
        (d) => d.category === 'CA_TURNOVER_CERTIFICATE' || d.category === 'AUDITED_FINANCIALS'
      );
      turnoverDocs.forEach((d) => mappingsToCreate.push({ reqId: r.id, docId: d.id }));
    } else if (r.id === 'req-mpcb-networth') {
      const nwDocs = docs.filter((d) => d.category === 'NET_WORTH_CERTIFICATE');
      nwDocs.forEach((d) => mappingsToCreate.push({ reqId: r.id, docId: d.id }));
    } else if (r.id === 'req-mpcb-blacklist') {
      const blDoc = docs.find((d) => d.category === 'NON_BLACKLISTING');
      if (blDoc) mappingsToCreate.push({ reqId: r.id, docId: blDoc.id });
    }
  }

  const now = new Date().toISOString();
  await db.transaction('rw', [db.evidenceMappings], async () => {
    for (const m of mappingsToCreate) {
      const id = `map-kaveri-${m.reqId}-${m.docId}`;
      await db.evidenceMappings.put({
        id,
        requirementId: m.reqId,
        evidenceDocumentId: m.docId,
        tenderId,
        mappedAt: now,
      });
    }
  });
}
