import { describe, it, expect } from 'vitest';
import { extractCandidateRequirements } from '../services/requirement-extractor.ts';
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

    const pan = candidates.find((c) => c.title.includes('PAN'));
    expect(pan).toBeDefined();

    const gst = candidates.find((c) => c.title.includes('GST'));
    expect(gst).toBeDefined();

    const blacklist = candidates.find((c) => c.category === 'DECLARATION');
    expect(blacklist).toBeDefined();
  });
});
