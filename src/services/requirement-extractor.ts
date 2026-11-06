import { parseIndianCurrency } from '../lib/currency.ts';
import type {
  CriteriaConfig,
  ExperienceAlternative,
  ExtractedPage,
  RequirementCategory,
  RequirementRuleType,
} from '../types/index.ts';

export interface CandidateRequirement {
  title: string;
  description: string;
  category: RequirementCategory;
  isMandatory: boolean;
  sourcePageNumber: number;
  sourceSnippet: string;
  ruleType: RequirementRuleType;
  criteriaConfig: CriteriaConfig;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

/**
 * Extracts candidate financial years like "FY 2021-22", "2022-23", "FY 2023-24"
 */
function extractFinancialYears(text: string): string[] {
  const matches = text.match(/\b(?:FY\s*)?(20\d{2}[-–]\d{2,4})\b/gi);
  if (!matches) return [];
  const years = Array.from(
    new Set(
      matches.map((m) => {
        const cleaned = m.replace(/^FY\s*|\s+/gi, '').trim();
        return `FY ${cleaned}`;
      })
    )
  );
  return years;
}

/**
 * Parses alternative experience conditions such as:
 * - "1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore"
 * - Official MPCB RFP / Corrigendum 2 phrasing:
 *   "during last Seven (07) years ... One (01) project with 'Similar works' costing at least ₹ 8.00 Crore.
 *    OR Two (02) projects with 'Similar works' each costing at least ₹ 5.00 Crore.
 *    OR Three (03) projects with 'Similar works' each costing at least ₹ 4.00 Crore."
 */
export function parseExperienceAlternatives(
  text: string
): { alternatives: ExperienceAlternative[]; lookBackYears: number } {
  const alternatives: ExperienceAlternative[] = [];

  // Look-back years: supports "last 7 years", "last 10 years", "last Seven (07) years", "last Ten (10) years"
  let lookBackYears = 7;
  const lookBackParenMatch = text.match(
    /(?:last|past|preceding|during(?:\s+last)?)\s+(?:[A-Za-z]+\s*)?\(\s*(\d{1,2})\s*\)\s*years/i
  );
  const lookBackWordOrNumMatch = text.match(
    /(?:last|past|preceding|during(?:\s+last)?)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+years/i
  );

  if (lookBackParenMatch) {
    lookBackYears = parseInt(lookBackParenMatch[1], 10);
  } else if (lookBackWordOrNumMatch) {
    const token = lookBackWordOrNumMatch[1].toLowerCase();
    lookBackYears = WORD_NUMBERS[token] || parseInt(token, 10) || 7;
  }

  // Match alternatives including parenthetical counts "(01)" and intermediate "with Similar works costing at least"
  const altRegex =
    /\b(\d+|one|two|three)\s*(?:\(\s*0?\d+\s*\))?\s*(?:completed\s+)?(?:similar\s+)?(?:project|work|order|contract)s?(?:\s+with\s+[^0-9₹\n]{0,40}?)?\s*(?:each\s*)?(?:costing\s+)?(?:of\s+value\s+)?(?:of|>=|not\s+less\s+than|valued\s+at|at\s+least|worth)?\s*(?:INR|Rs\.?|₹)?\s*([\d.]+\s*(?:crore|cr|lakh|lac)s?)/gi;

  let m: RegExpExecArray | null;
  let idx = 1;
  while ((m = altRegex.exec(text)) !== null) {
    const countStr = m[1].toLowerCase();
    const count = WORD_NUMBERS[countStr] || parseInt(countStr, 10);
    const amountVal = parseIndianCurrency(m[2]);

    if (count && amountVal > 0) {
      alternatives.push({
        id: `alt-${idx++}`,
        projectCount: count,
        minValuePerProject: amountVal,
        description: `${count} project(s) each >= ${m[2].trim()}`,
      });
    }
  }

  // Fallback single project if no multi-alternative structure matched
  if (alternatives.length === 0) {
    const valMatch = text.match(
      /(?:valued at|minimum|at least|not less than|costing at least)\s*(?:INR|Rs\.?|₹)?\s*([\d.]+\s*(?:crore|cr|lakh|lac)s?)/i
    );
    const fallbackVal = valMatch ? parseIndianCurrency(valMatch[1]) : 0;
    alternatives.push({
      id: 'alt-1',
      projectCount: 1,
      minValuePerProject: fallbackVal,
      description: fallbackVal > 0 ? `1 project >= ${valMatch![1]}` : 'Qualifying similar work experience',
    });
  }

  return { alternatives, lookBackYears };
}

/**
 * Deterministic requirement intelligence engine.
 * Scans page text against Indian tender procurement patterns.
 */
export function extractCandidateRequirements(
  pages: ExtractedPage[]
): CandidateRequirement[] {
  const candidates: CandidateRequirement[] = [];
  const seenSignatures = new Set<string>();

  for (const page of pages) {
    const text = page.text;
    if (!text || text.length < 20) continue;

    // 1. TURNOVER REQUIREMENTS
    const turnoverMatch = text.match(
      /(?:average\s+annual\s+(?:financial\s+)?turnover|annual\s+turnover|minimum\s+turnover)[\s\S]{0,250}?(?:INR|Rs\.?|₹)\s*([\d.]+\s*(?:crore|cr|lakh|lac)s?|\d+(?:,\d+)+)/i
    );
    if (turnoverMatch) {
      const snippet = turnoverMatch[0].replace(/\s+/g, ' ').trim();
      const rawAmount = turnoverMatch[1];
      const thresholdAmount = parseIndianCurrency(rawAmount);
      const extractedYears = extractFinancialYears(
        text.slice(Math.max(0, turnoverMatch.index! - 100), turnoverMatch.index! + 350)
      );
      const requiredYears =
        extractedYears.length > 0 ? extractedYears : ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'];

      const sig = `turnover-${thresholdAmount}-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: `Annual Turnover Requirement (Min ${rawAmount})`,
          description: `Average annual turnover shall not be less than ${rawAmount} for the specified financial years (${requiredYears.join(', ')}).`,
          category: 'FINANCIAL_TURNOVER',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: snippet,
          ruleType: 'TURNOVER_THRESHOLD',
          criteriaConfig: {
            thresholdAmount,
            requiredYears,
            currency: 'INR',
            operator: '>=',
          },
          confidence: 'HIGH',
        });
      }
    }

    // 2. NET WORTH REQUIREMENTS
    const netWorthMatch = text.match(
      /(?:positive\s+net\s+worth|net\s+worth\s+shall\s+be\s+positive|net\s+worth\s+should\s+be\s+positive)[\s\S]{0,200}/i
    );
    if (netWorthMatch) {
      const snippet = netWorthMatch[0].replace(/\s+/g, ' ').trim();
      const extractedYears = extractFinancialYears(
        text.slice(Math.max(0, netWorthMatch.index! - 100), netWorthMatch.index! + 250)
      );
      const requiredYears =
        extractedYears.length > 0 ? extractedYears : ['FY 2021-22', 'FY 2022-23', 'FY 2023-24'];

      const sig = `networth-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: 'Positive Net Worth Requirement',
          description: `Bidder must have positive net worth for each of the last three audited financial years (${requiredYears.join(', ')}).`,
          category: 'FINANCIAL_NETWORTH',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: snippet,
          ruleType: 'NET_WORTH_POSITIVE',
          criteriaConfig: {
            requirePositiveAllYears: true,
            requiredYears,
          },
          confidence: 'HIGH',
        });
      }
    }

    // 3. TECHNICAL EXPERIENCE / SIMILAR WORK
    const expMatch = text.match(
      /(?:Project\s+Experience\s*1|similar\s+works?|work\s+experience|completed\s+projects?|satisfactorily\s+completed)[\s\S]{0,450}?(?:last\s+(?:[A-Za-z]+\s*\(\s*\d+\s*\)|\d+)\s+years|\d+\s+project|One\s*\(\s*0?1\s*\)\s*project)/i
    );
    if (expMatch) {
      const contextText = text.slice(Math.max(0, expMatch.index! - 50), expMatch.index! + 600);
      const { alternatives, lookBackYears } = parseExperienceAlternatives(contextText);

      const sig = `experience-${lookBackYears}-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        const altSummary = alternatives.map((a) => a.description).join(' OR ');
        candidates.push({
          title: `Similar Work Experience (${lookBackYears} Years)`,
          description: `Bidder must have completed similar works during last ${lookBackYears} years satisfying: ${altSummary}.`,
          category: 'TECHNICAL_EXPERIENCE',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: expMatch[0].replace(/\s+/g, ' ').trim(),
          ruleType: 'EXPERIENCE_ALTERNATIVE',
          criteriaConfig: {
            alternatives,
            lookBackYears,
          },
          confidence: 'HIGH',
        });
      }
    }

    // 4. PAN CARD
    if (/\b(?:PAN\s+card|valid\s+PAN|copy\s+of\s+(?:valid\s+)?PAN)\b/i.test(text)) {
      const match = text.match(/[^.\n]{0,50}\b(?:PAN\s+card|valid\s+PAN|copy\s+of\s+(?:valid\s+)?PAN)\b[^.\n]{0,50}/i);
      const sig = `pan-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: 'Valid PAN Card',
          description: 'Bidder must submit a valid copy of Permanent Account Number (PAN) card.',
          category: 'MANDATORY_DOCUMENT',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: match ? match[0].trim() : 'PAN card requirement',
          ruleType: 'DOCUMENT_PRESENCE',
          criteriaConfig: {
            documentCategory: 'PAN',
            allowExpired: false,
          },
          confidence: 'HIGH',
        });
      }
    }

    // 5. GST REGISTRATION
    if (/\b(?:GST\s+registration|GSTIN|valid\s+GST|GST\s+certificate)\b/i.test(text)) {
      const match = text.match(/[^.\n]{0,50}\b(?:GST\s+registration|GSTIN|valid\s+GST|GST\s+certificate)\b[^.\n]{0,50}/i);
      const sig = `gst-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: 'Valid GST Registration Certificate',
          description: 'Bidder must submit a valid GST registration certificate.',
          category: 'MANDATORY_DOCUMENT',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: match ? match[0].trim() : 'GST registration requirement',
          ruleType: 'DOCUMENT_PRESENCE',
          criteriaConfig: {
            documentCategory: 'GST_CERTIFICATE',
            allowExpired: false,
          },
          confidence: 'HIGH',
        });
      }
    }

    // 6. NON-BLACKLISTING DECLARATION
    if (/\b(?:not\s+blacklisted|not\s+being\s+blacklisted|debarred|blacklisting|Annexure\s+10)\b/i.test(text)) {
      const match = text.match(/[^.\n]{0,60}\b(?:not\s+blacklisted|not\s+being\s+blacklisted|debarred|blacklisting)\b[^.\n]{0,60}/i);
      const sig = `blacklist-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: 'Non-Blacklisting Declaration',
          description: 'Declaration on non-judicial stamp paper or bidder letterhead stating that the firm is not blacklisted or debarred by any Govt/PSU.',
          category: 'DECLARATION',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: match ? match[0].trim() : 'Non-blacklisting declaration',
          ruleType: 'DOCUMENT_PRESENCE',
          criteriaConfig: {
            documentCategory: 'NON_BLACKLISTING',
            allowExpired: false,
          },
          confidence: 'HIGH',
        });
      }
    }

    // 7. BANK SOLVENCY CERTIFICATE
    if (/\b(?:solvency\s+certificate|bank\s+solvency)\b/i.test(text)) {
      const match = text.match(/[^.\n]{0,60}\b(?:solvency\s+certificate|bank\s+solvency)\b[^.\n]{0,60}/i);
      const sig = `solvency-${page.pageNumber}`;
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        candidates.push({
          title: 'Bank Solvency Certificate',
          description: 'Solvency certificate from a scheduled commercial bank.',
          category: 'SOLVENCY',
          isMandatory: true,
          sourcePageNumber: page.pageNumber,
          sourceSnippet: match ? match[0].trim() : 'Bank solvency certificate',
          ruleType: 'DOCUMENT_PRESENCE',
          criteriaConfig: {
            documentCategory: 'SOLVENCY_CERTIFICATE',
            allowExpired: false,
          },
          confidence: 'HIGH',
        });
      }
    }
  }

  return candidates;
}
