import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import type {
  Company,
  EvidenceDocument,
  ProjectExperience,
  RequirementWithVersion,
  Tender,
  ValidationResult,
  ValidationSummary,
} from '../types/index.ts';
import { formatDate } from '../lib/date.ts';

export interface VerificationReportData {
  tender: Tender;
  company?: Company;
  summary: ValidationSummary;
  requirements: RequirementWithVersion[];
  results: ValidationResult[];
  evidenceDocuments?: EvidenceDocument[];
  projects?: ProjectExperience[];
  generatedAt: string;
}

/**
 * Normalizes Unicode symbols (such as Indian Rupee ₹, bullets •, arrows →, and dashes —)
 * into WinAnsi-safe ASCII equivalents so StandardFonts.Helvetica in pdf-lib never throws
 * encoding errors on Indian procurement clauses or currency strings.
 */
function sanitizePdfText(input: string): string {
  return (input || "")
    .replace(/₹\s*/g, "INR ")
    .replace(/[•·]/g, "-")
    .replace(/[—–]/g, "-")
    .replace(/→/g, "->")
    .replace(/[“”]/g, "\"")
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

export async function generateVerificationReportPdf(
  data: VerificationReportData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  function checkPageSpace(requiredSpace: number) {
    if (y - requiredSpace < margin + 40) {
      // Draw footer on current page
      drawFooter(currentPage);
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  }

  function drawFooter(page: typeof currentPage) {
    page.drawText(
      'BIDGUARD Tender Compliance Platform — Confidential Pre-Submission Report',
      {
        x: margin,
        y: margin,
        size: 8,
        font: fontRegular,
        color: rgb(0.5, 0.5, 0.5),
      }
    );
  }

  // 1. Header Banner
  currentPage.drawRectangle({
    x: margin,
    y: y - 45,
    width: contentWidth,
    height: 45,
    color: rgb(0.09, 0.16, 0.28), // Navy slate
  });

  currentPage.drawText('BIDGUARD', {
    x: margin + 15,
    y: y - 25,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  currentPage.drawText('TENDER COMPLIANCE & EVIDENCE VERIFICATION REPORT', {
    x: margin + 15,
    y: y - 38,
    size: 9,
    font: fontRegular,
    color: rgb(0.8, 0.85, 0.95),
  });

  y -= 65;

  // 2. Metadata Grid
  currentPage.drawText('Tender Details', {
    x: margin,
    y,
    size: 11,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 15;

  const t = data.tender;
  const tenderMeta = [
    `Tender ID: ${t.tenderId}`,
    `Title: ${t.title}`,
    `Issuer: ${t.issuingOrganization}`,
    `Submission Deadline: ${formatDate(t.submissionDeadline)}`,
    `Verification Date: ${formatDate(data.generatedAt)}`,
  ];

  for (const line of tenderMeta) {
    currentPage.drawText(sanitizePdfText(line), {
      x: margin + 5,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.2, 0.2, 0.2),
    });
    y -= 13;
  }

  if (data.company) {
    y -= 5;
    currentPage.drawText('Bidder / Company Profile', {
      x: margin,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });
    y -= 15;

    const c = data.company;
    const companyMeta = [
      `Legal Name: ${c.legalName || c.name} (${c.businessType})`,
      `PAN: ${c.pan || 'N/A'}  |  GSTIN: ${c.gstin || 'N/A'}`,
      `Registered Address: ${c.registeredAddress || 'N/A'}`,
    ];
    for (const line of companyMeta) {
      currentPage.drawText(sanitizePdfText(line), {
        x: margin + 5,
        y,
        size: 9,
        font: fontRegular,
        color: rgb(0.2, 0.2, 0.2),
      });
      y -= 13;
    }
  }

  y -= 10;

  // 3. Executive Summary KPI Box
  checkPageSpace(60);
  currentPage.drawRectangle({
    x: margin,
    y: y - 50,
    width: contentWidth,
    height: 50,
    color: rgb(0.96, 0.97, 0.98),
    borderColor: rgb(0.85, 0.88, 0.92),
    borderWidth: 1,
  });

  const s = data.summary;
  const kpiItems = [
    { label: 'Total Reqs', val: s.total },
    { label: 'Passed', val: s.passed, color: rgb(0.05, 0.5, 0.2) },
    { label: 'Failed', val: s.failed, color: rgb(0.8, 0.1, 0.1) },
    { label: 'Missing', val: s.missing, color: rgb(0.85, 0.45, 0.05) },
    { label: 'Expired', val: s.expired, color: rgb(0.8, 0.2, 0.4) },
    { label: 'Conflicts', val: s.conflict, color: rgb(0.7, 0.05, 0.05) },
  ];

  const colWidth = contentWidth / kpiItems.length;
  kpiItems.forEach((kpi, idx) => {
    const colX = margin + idx * colWidth + 10;
    currentPage.drawText(String(kpi.val), {
      x: colX,
      y: y - 22,
      size: 14,
      font: fontBold,
      color: kpi.color || rgb(0.1, 0.1, 0.1),
    });
    currentPage.drawText(kpi.label, {
      x: colX,
      y: y - 38,
      size: 8,
      font: fontRegular,
      color: rgb(0.4, 0.4, 0.4),
    });
  });

  y -= 70;

  // 4. Requirement-wise Detailed Verification
  currentPage.drawText('Requirement-wise Verification Breakdown', {
    x: margin,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 15;

  const resultsByReqId = new Map(data.results.map((r) => [r.requirementId, r]));

  for (let i = 0; i < data.requirements.length; i++) {
    const req = data.requirements[i];
    const res = resultsByReqId.get(req.id);
    const status = res?.status || 'NOT_EVALUATED';

    checkPageSpace(75);

    // Status badge color
    let statusBg = rgb(0.9, 0.9, 0.9);
    let statusTextColor = rgb(0.2, 0.2, 0.2);
    if (status === 'PASS') {
      statusBg = rgb(0.88, 0.96, 0.9);
      statusTextColor = rgb(0.08, 0.5, 0.2);
    } else if (status === 'FAIL') {
      statusBg = rgb(0.98, 0.9, 0.9);
      statusTextColor = rgb(0.8, 0.1, 0.1);
    } else if (status === 'CONFLICT') {
      statusBg = rgb(0.98, 0.88, 0.88);
      statusTextColor = rgb(0.7, 0.05, 0.05);
    } else if (status === 'MISSING' || status === 'EXPIRED') {
      statusBg = rgb(0.99, 0.93, 0.85);
      statusTextColor = rgb(0.8, 0.4, 0.05);
    }

    // Card border
    currentPage.drawRectangle({
      x: margin,
      y: y - 60,
      width: contentWidth,
      height: 60,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.88, 0.9, 0.93),
      borderWidth: 1,
    });

    // Requirement Title
    const titleText = `${i + 1}. ${req.title.substring(0, 70)}`;
    currentPage.drawText(sanitizePdfText(titleText), {
      x: margin + 8,
      y: y - 16,
      size: 9.5,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });

    // Status Pill
    currentPage.drawRectangle({
      x: margin + contentWidth - 75,
      y: y - 20,
      width: 65,
      height: 14,
      color: statusBg,
    });
    currentPage.drawText(status, {
      x: margin + contentWidth - 70,
      y: y - 16,
      size: 8,
      font: fontBold,
      color: statusTextColor,
    });

    // Explanation / Source
    const expText = (res?.explanation || req.description || 'Pending evaluation')
      .replace(/\n/g, ' ')
      .substring(0, 160);

    currentPage.drawText(sanitizePdfText(expText), {
      x: margin + 8,
      y: y - 32,
      size: 8,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3),
    });

    // Provenance line (including EvidenceDocument filenames and ProjectExperience names)
    const srcPage = req.activeVersion?.sourcePage || (req.sourcePageNumber ? `Page ${req.sourcePageNumber}` : 'Tender Doc');
    const evNames = (res?.evidenceDocumentIds || [])
      .map((id) => data.evidenceDocuments?.find((d) => d.id === id)?.filename || id)
      .join(', ');
    const projNames = (res?.projectExperienceIds || [])
      .map((id) => data.projects?.find((p) => p.id === id)?.projectName || id)
      .join(', ');
    const provParts = [`Source: ${srcPage}`, `Category: ${req.category}`];
    if (evNames) provParts.push(`Evidence: ${evNames}`);
    if (projNames) provParts.push(`Projects: ${projNames}`);
    const provLine = provParts.join(' | ').substring(0, 115);

    currentPage.drawText(sanitizePdfText(provLine), {
      x: margin + 8,
      y: y - 48,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.5, 0.5, 0.5),
    });

    y -= 70;
  }

  // 5. Verification Methodology & Mandatory Disclaimer
  checkPageSpace(90);
  y -= 10;
  currentPage.drawRectangle({
    x: margin,
    y: y - 75,
    width: contentWidth,
    height: 75,
    color: rgb(0.97, 0.98, 0.99),
    borderColor: rgb(0.85, 0.88, 0.92),
    borderWidth: 1,
  });

  currentPage.drawText('VERIFICATION METHODOLOGY & IMPORTANT DISCLAIMER', {
    x: margin + 10,
    y: y - 16,
    size: 8.5,
    font: fontBold,
    color: rgb(0.2, 0.2, 0.2),
  });

  const disclaimer =
    'Generated by BIDGUARD as an assistive pre-submission verification report. ' +
    'Results depend on the information and documents provided and require appropriate human review. ' +
    'This report does not guarantee legal eligibility or successful tender qualification. ' +
    'All calculations, experience look-backs, and document integrity hashes were computed locally and deterministically.';

  // Word-wrap disclaimer
  const words = disclaimer.split(' ');
  let curLine = '';
  let lineY = y - 30;
  for (const w of words) {
    if ((curLine + w).length > 95) {
      currentPage.drawText(curLine, {
        x: margin + 10,
        y: lineY,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.4, 0.4, 0.4),
      });
      curLine = w + ' ';
      lineY -= 11;
    } else {
      curLine += w + ' ';
    }
  }
  if (curLine.trim()) {
    currentPage.drawText(curLine, {
      x: margin + 10,
      y: lineY,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.4, 0.4, 0.4),
    });
  }

  drawFooter(currentPage);

  return pdfDoc.save();
}

/**
 * Triggers a browser download of the generated PDF report.
 */
export function downloadPdfBlob(pdfBytes: Uint8Array, filename: string): void {
  const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

