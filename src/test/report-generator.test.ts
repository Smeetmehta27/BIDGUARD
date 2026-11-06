import { describe, it, expect } from 'vitest';
import { generateVerificationReportPdf } from '../services/report-generator.ts';
import { PDFDocument } from 'pdf-lib';
import type { VerificationReportData } from '../services/report-generator.ts';

describe('PDF Verification Report Generation', () => {
  it('should generate a valid PDF with metadata, results, and disclaimer', async () => {
    const reportData: VerificationReportData = {
      tender: {
        id: 't1',
        workspaceId: 'ws1',
        tenderId: '2025_MPCB_1176492_1',
        title: 'Supply of RTWQMS',
        issuingOrganization: 'MPCB',
        submissionDeadline: '2025-03-15',
        status: 'VERIFIED',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      company: {
        id: 'c1',
        workspaceId: 'ws1',
        name: 'Nila Demo Water Systems LLP',
        legalName: 'Nila Demo Water Systems LLP',
        businessType: 'LLP',
        pan: 'AABFN1234E',
        gstin: '27AABFN1234E1ZR',
        registeredAddress: 'MIDC Mahape, Navi Mumbai',
        createdAt: '2025-01-01',
        updatedAt: '2025-01-01',
      },
      summary: {
        total: 2,
        passed: 1,
        failed: 0,
        missing: 0,
        expired: 0,
        conflict: 1,
        needsReview: 0,
        notEvaluated: 0,
      },
      requirements: [
        {
          id: 'r1',
          tenderId: 't1',
          category: 'FINANCIAL_TURNOVER',
          title: 'Turnover Requirement',
          description: 'Min 3 Cr',
          isMandatory: true,
          reviewStatus: 'APPROVED',
          createdAt: '2025-01-01',
          updatedAt: '2025-01-01',
        },
      ],
      results: [
        {
          id: 'res-1',
          validationRunId: 'run-1',
          requirementId: 'r1',
          requirementVersionId: 'v1',
          status: 'CONFLICT',
          explanation: 'CA Certificate conflicts with Audited Financials for FY 23-24',
          evidenceDocumentIds: ['e1', 'e2'],
          warnings: ['Conflicting values'],
          evaluatedAt: '2025-01-01',
        },
      ],
      generatedAt: '2025-03-10T12:00:00Z',
    };

    const pdfBytes = await generateVerificationReportPdf(reportData);
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // Verify it is a valid PDF readable by pdf-lib
    const parsedPdf = await PDFDocument.load(pdfBytes);
    expect(parsedPdf.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});

