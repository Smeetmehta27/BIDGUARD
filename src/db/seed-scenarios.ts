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
 * and Synthetic Scenarios A (Nila Demo) and B (Kaveri Demo)
 * adhering strictly to the benchmark specifications in test-data/ground-truth/ground_truth_annotations.json.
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
    notes: 'Revised clause PQ4: Relaxed project experience thresholds and extended look-back window from 7 to 10 years',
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
    legalName: 'Nila Demo Water Systems Limited Liability Partnership',
    businessType: 'LLP',
    pan: 'AABFN1234E',
    gstin: '27AABFN1234E1ZR',
    registeredAddress: 'Plot 42, Electronics Zone, MIDC Mahape, Navi Mumbai, Maharashtra 400710',
    incorporationDate: '2016-04-10',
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
      description: 'Permanent Account Number Card copy',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-gst',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '03_GST_Registration_Placeholder_SYNTHETIC.pdf',
      category: 'GST_CERTIFICATE',
      description: 'GST Registration Certificate',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b856',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2021-22',
      financialValue: 35_000_000, // 3.5 Cr
      description: 'Statutory CA Turnover Certificate FY 2021-22: ₹3.50 Crore',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b857',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2022-23',
      financialValue: 41_000_000, // 4.1 Cr
      description: 'Statutory CA Turnover Certificate FY 2022-23: ₹4.10 Crore',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b858',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-turnover-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '05_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2023-24',
      financialValue: 38_000_000, // 3.8 Cr (Average = 3.8 Cr)
      description: 'Statutory CA Turnover Certificate FY 2023-24: ₹3.80 Crore',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b859',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2021-22',
      financialValue: 12_500_000, // +1.25 Cr
      description: 'Audited Net Worth FY 2021-22 (Positive)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b860',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2022-23',
      financialValue: 16_800_000, // +1.68 Cr
      description: 'Audited Net Worth FY 2022-23 (Positive)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b861',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-nila-networth-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: nilaCompanyId,
      filename: '12_Net_Worth_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2023-24',
      financialValue: 21_000_000, // +2.10 Cr
      description: 'Audited Net Worth FY 2023-24 (Positive)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b862',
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
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b863',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const nilaProjects: ProjectExperience[] = [
    {
      id: 'proj-nila-1',
      companyId: nilaCompanyId,
      projectName: 'Continuous Ganga Basin Water Quality Monitoring Stations',
      clientOrganization: 'National Mission for Clean Ganga (NMCG)',
      projectValue: 63_000_000, // ₹6.3 Crore
      currency: 'INR',
      startDate: '2017-09-01',
      completionDate: '2018-08-12', // 12 August 2018
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      workOrderDocId: 'evi-nila-wo1',
      completionCertDocId: 'evi-nila-cc1',
      description: 'Turnkey installation of 8 automated river water monitoring stations with telemetry.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'proj-nila-2',
      companyId: nilaCompanyId,
      projectName: 'Krishna River Basin Industrial Effluent Monitoring Network',
      clientOrganization: 'Karnataka State Pollution Control Board',
      projectValue: 42_000_000, // ₹4.2 Crore
      currency: 'INR',
      startDate: '2018-05-10',
      completionDate: '2019-06-05', // 5 June 2019
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      workOrderDocId: 'evi-nila-wo2',
      completionCertDocId: 'evi-nila-cc2',
      description: 'Supply and commissioning of real-time multi-parameter water testing buoys.',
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
    legalName: 'Kaveri Demo Instrumentation Limited Liability Partnership',
    businessType: 'LLP',
    pan: 'AAKFK5678G',
    gstin: '29AAKFK5678G1Z5',
    registeredAddress: 'Unit 18, Peenya Industrial Area, Bengaluru, Karnataka 560058',
    incorporationDate: '2019-02-15',
    contactEmail: 'contact@kaveri-demo.in',
    contactPhone: '+91 80 4433 2211',
    description: 'Supplier of water sensory equipment and telemetry instruments.',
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
      description: 'Kaveri PAN document',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b870',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-ca-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY21-22_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2021-22',
      financialValue: 24_000_000, // ₹2.4 Cr
      description: 'CA Certificate FY 2021-22',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b871',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-ca-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY22-23_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2022-23',
      financialValue: 22_000_000, // ₹2.2 Cr
      description: 'CA Certificate FY 2022-23',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b872',
      createdAt: now,
      updatedAt: now,
    },
    // CONFLICT: CA Certificate reports ₹2.6 Cr for FY 2023-24
    {
      id: 'evi-kaveri-ca-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '02_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf',
      category: 'CA_TURNOVER_CERTIFICATE',
      financialYear: 'FY 2023-24',
      financialValue: 26_000_000, // ₹2.6 Cr
      description: 'CA Turnover Certificate FY 2023-24 (Reports ₹2.60 Cr)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b873',
      createdAt: now,
      updatedAt: now,
    },
    // CONFLICT: Audited Financial Summary reports ₹2.1 Cr for FY 2023-24
    {
      id: 'evi-kaveri-audited-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_Summary_FY23-24_SYNTHETIC.pdf',
      category: 'AUDITED_FINANCIALS',
      financialYear: 'FY 2023-24',
      financialValue: 21_000_000, // ₹2.1 Cr - MISMATCH WITH CA CERTIFICATE!
      description: 'Audited Balance Sheet FY 2023-24 (Reports ₹2.10 Cr)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b874',
      createdAt: now,
      updatedAt: now,
    },
    // Negative net worth in one year
    {
      id: 'evi-kaveri-networth-2223',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY22-23_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2022-23',
      financialValue: -1_500_000, // Negative Net Worth: -₹15 Lakh
      description: 'Financial Summary FY 2022-23 (Negative Net Worth)',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b875',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-networth-2324',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY23-24_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2023-24',
      financialValue: 4_500_000, // +₹45 Lakh
      description: 'Financial Summary FY 2023-24',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b876',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-networth-2122',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '03_Audited_Financial_NetWorth_FY21-22_SYNTHETIC.pdf',
      category: 'NET_WORTH_CERTIFICATE',
      financialYear: 'FY 2021-22',
      financialValue: 2_000_000, // +₹20 Lakh
      description: 'Financial Summary FY 2021-22',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b877',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'evi-kaveri-blacklist',
      workspaceId: DEFAULT_WORKSPACE_ID,
      companyId: kaveriCompanyId,
      filename: '06_Non_Blacklisting_Declaration_SYNTHETIC.pdf',
      category: 'NON_BLACKLISTING',
      description: 'Declaration of Non-Blacklisting',
      sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b878',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Kaveri only has 1 project of ₹3.5 Cr (fails both original and amended criteria)
  const kaveriProjects: ProjectExperience[] = [
    {
      id: 'proj-kaveri-1',
      companyId: kaveriCompanyId,
      projectName: 'Cauvery River Sensor Grid',
      clientOrganization: 'Tamil Nadu Pollution Control Board',
      projectValue: 35_000_000, // ₹3.5 Crore
      currency: 'INR',
      startDate: '2020-01-10',
      completionDate: '2021-03-20',
      completionStatus: 'COMPLETED',
      workCategory: 'Water Quality Monitoring',
      description: 'Installation of sensor nodes along the river basin.',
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
    details: 'Seeded MPCB RT-WQMS benchmark tender with Nila Demo (Scenario A) and Kaveri Demo (Scenario B)',
  });

  return {
    tenderId: mpcbTenderDbId,
    nilaCompanyId,
    kaveriCompanyId,
  };
}

/**
 * Maps evidence for Scenario A (Nila Demo) to MPCB tender requirements.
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
 * Maps evidence for Scenario B (Kaveri Demo) to MPCB tender requirements.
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
      // Maps both CA Certificate and Audited Financials for FY 23-24 to trigger conflict!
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
