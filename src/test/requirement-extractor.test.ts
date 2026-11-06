import { describe, it, expect } from 'vitest';
import {
  extractCandidateRequirements,
  parseExperienceAlternatives,
} from '../services/requirement-extractor.ts';
import type { ExtractedPage } from '../types/index.ts';

describe('Deterministic Requirement Intelligence Extraction', () => {
  it('should extract turnover, net worth, experience alternatives, PAN, and GST from tender text', () => {
    const pages: ExtractedPage[] = [
      {
        id: 'p-28',
        sourceDocumentId: 'doc-1',
        pageNumber: 28,
        text: 'The bidder must submit a valid copy of PAN card and valid GST registration certificate. Average annual turnover not less than INR 3.00 crore for FY 2021-22, FY 2022-23 and FY 2023-24 certified by statutory auditor.',
        wordCount: 35,
        hasText: true,
        createdAt: '2025-01-01',
      },
      {
        id: 'p-29',
        sourceDocumentId: 'doc-1',
        pageNumber: 29,
        text: 'The bidder must have positive net worth for each of the last three audited financial years FY 2021-22, FY 2022-23 and FY 2023-24. Bidder must have completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.',
        wordCount: 45,
        hasText: true,
        createdAt: '2025-01-01',
      },
      {
        id: 'p-103',
        sourceDocumentId: 'doc-1',
        pageNumber: 103,
        text: 'Annexure 10: The bidder shall submit an undertaking that the firm is not blacklisted or debarred by any government organization.',
        wordCount: 20,
        hasText: true,
        createdAt: '2025-01-01',
      },
    ];

    const candidates = extractCandidateRequirements(pages);

    expect(candidates.length).toBeGreaterThanOrEqual(6);

    const turnover = candidates.find((c) => c.category === 'FINANCIAL_TURNOVER');
    expect(turnover).toBeDefined();
    expect(turnover?.criteriaConfig).toMatchObject({
      thresholdAmount: 30000000,
    });

    const netWorth = candidates.find((c) => c.category === 'FINANCIAL_NETWORTH');
    expect(netWorth).toBeDefined();

    const exp = candidates.find((c) => c.category === 'TECHNICAL_EXPERIENCE');
    expect(exp).toBeDefined();
    const expConfig = exp?.criteriaConfig as any;
    expect(expConfig.alternatives.length).toBe(3);
    expect(expConfig.lookBackYears).toBe(7);

    const pan = candidates.find((c) => c.title.includes('PAN'));
    expect(pan).toBeDefined();

    const gst = candidates.find((c) => c.title.includes('GST'));
    expect(gst).toBeDefined();

    const blacklist = candidates.find((c) => c.category === 'DECLARATION');
    expect(blacklist).toBeDefined();
  });

  it('should accurately parse official MPCB RFP Page 29 and Corrigendum 2 Page 3 Table PQ4 wording', () => {
    const officialRfpPage29Text = `PQ 4 Project Experience 1:
The Bidder shall have experience in "*Similar works" during last Seven (07) years as on last date of submission of bid as per following details: -
One (01) project with "Similar works" costing at least ₹ 8.00 Crore.
OR
Two (02) projects with "Similar works" each costing at least ₹ 5.00 Crore.
OR
Three (03) projects with "Similar works" each costing at least ₹ 4.00 Crore.`;

    const parsedOriginal = parseExperienceAlternatives(officialRfpPage29Text);
    expect(parsedOriginal.lookBackYears).toBe(7);
    expect(parsedOriginal.alternatives).toHaveLength(3);
    expect(parsedOriginal.alternatives.map((a) => ({ count: a.projectCount, min: a.minValuePerProject }))).toEqual([
      { count: 1, min: 80_000_000 },
      { count: 2, min: 50_000_000 },
      { count: 3, min: 40_000_000 },
    ]);

    const officialCorrigendum2Page3Text = `PQ4 Project Experience 1:
The Bidder shall have experience in "*Similar works" during last Ten (10) years as on last date of submission of bid as per following details: -
One (01) project with "Similar works" costing at least ₹ 6.00 Crore.
OR
Two (02) projects with "Similar works" each costing at least ₹ 4.00 Crore.
OR
Three (03) projects with "Similar works" each costing at least ₹ 3.00 Crore.`;

    const parsedAmended = parseExperienceAlternatives(officialCorrigendum2Page3Text);
    expect(parsedAmended.lookBackYears).toBe(10);
    expect(parsedAmended.alternatives).toHaveLength(3);
    expect(parsedAmended.alternatives.map((a) => ({ count: a.projectCount, min: a.minValuePerProject }))).toEqual([
      { count: 1, min: 60_000_000 },
      { count: 2, min: 40_000_000 },
      { count: 3, min: 30_000_000 },
    ]);
  });
});
