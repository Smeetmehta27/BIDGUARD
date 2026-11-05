import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { computeSHA256 } from '../lib/crypto.ts';

// Configure pdfjs worker for Vite
if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    // Fallback if URL constructor behaves differently in specific bundlers
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }
}

export interface ExtractedPageResult {
  pageNumber: number;
  text: string;
  wordCount: number;
  hasText: boolean;
}

export interface DocumentProcessingResult {
  sha256Hash: string;
  pageCount: number;
  pages: ExtractedPageResult[];
  isLikelyScanned: boolean;
  totalWords: number;
  extractionError?: string;
}

export type ProgressCallback = (currentPage: number, totalPages: number) => void;

/**
 * Extracts text from a PDF buffer page by page.
 * Releases page resources after each page to keep memory usage low on 8GB machines.
 */
export async function processPdfDocument(
  arrayBuffer: ArrayBuffer,
  onProgress?: ProgressCallback
): Promise<DocumentProcessingResult> {
  const sha256Hash = await computeSHA256(arrayBuffer);

  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useWorkerFetch: false,
      useSystemFonts: true,
    });

    const pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;
    const pages: ExtractedPageResult[] = [];
    let totalWords = 0;
    let pagesWithText = 0;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      if (onProgress) {
        onProgress(pageNum, totalPages);
      }

      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Combine text items preserving reasonable spacing
      const pageStrings: string[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          pageStrings.push(item.str);
        }
      }

      const pageText = pageStrings.join(' ').replace(/\s+/g, ' ').trim();
      const words = pageText ? pageText.split(/\s+/).filter(Boolean) : [];
      const wordCount = words.length;
      const hasText = wordCount > 3;

      if (hasText) {
        pagesWithText++;
        totalWords += wordCount;
      }

      pages.push({
        pageNumber: pageNum,
        text: pageText,
        wordCount,
        hasText,
      });

      // Cleanup page resources to avoid memory leaks
      page.cleanup();
    }

    // Cleanup document resources
    await pdfDoc.cleanup();
    await loadingTask.destroy();

    // If total extractable text across all pages is under 20 words for a multi-page doc, likely scanned
    const isLikelyScanned = totalPages > 0 && pagesWithText === 0;

    return {
      sha256Hash,
      pageCount: totalPages,
      pages,
      isLikelyScanned,
      totalWords,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      sha256Hash,
      pageCount: 0,
      pages: [],
      isLikelyScanned: false,
      totalWords: 0,
      extractionError: errorMsg,
    };
  }
}

/**
 * Extracts text from a Microsoft Word .docx file using mammoth.
 */
export async function processDocxDocument(
  arrayBuffer: ArrayBuffer
): Promise<DocumentProcessingResult> {
  const sha256Hash = await computeSHA256(arrayBuffer);

  try {
    const result = await mammoth.extractRawText({ arrayBuffer });
    const fullText = result.value.replace(/\r\n/g, '\n').trim();
    const words = fullText ? fullText.split(/\s+/).filter(Boolean) : [];

    return {
      sha256Hash,
      pageCount: 1,
      pages: [
        {
          pageNumber: 1,
          text: fullText,
          wordCount: words.length,
          hasText: words.length > 0,
        },
      ],
      isLikelyScanned: false,
      totalWords: words.length,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      sha256Hash,
      pageCount: 0,
      pages: [],
      isLikelyScanned: false,
      totalWords: 0,
      extractionError: errorMsg,
    };
  }
}

/**
 * Extracts text and structured data from an Excel/CSV spreadsheet using SheetJS.
 */
export async function processSpreadsheetDocument(
  arrayBuffer: ArrayBuffer
): Promise<DocumentProcessingResult> {
  const sha256Hash = await computeSHA256(arrayBuffer);

  try {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const pages: ExtractedPageResult[] = [];
    let totalWords = 0;

    workbook.SheetNames.forEach((sheetName, index) => {
      const sheet = workbook.Sheets[sheetName];
      const sheetText = XLSX.utils.sheet_to_txt(sheet);
      const cleaned = sheetText.replace(/\s+/g, ' ').trim();
      const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
      totalWords += words.length;

      pages.push({
        pageNumber: index + 1,
        text: `[Sheet: ${sheetName}]\n` + cleaned,
        wordCount: words.length,
        hasText: words.length > 0,
      });
    });

    return {
      sha256Hash,
      pageCount: workbook.SheetNames.length,
      pages,
      isLikelyScanned: false,
      totalWords,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      sha256Hash,
      pageCount: 0,
      pages: [],
      isLikelyScanned: false,
      totalWords: 0,
      extractionError: errorMsg,
    };
  }
}

/**
 * Main dispatcher to process an uploaded File or Blob based on its type or extension.
 */
export async function processDocumentFile(
  file: File | Blob,
  filename: string,
  onProgress?: ProgressCallback
): Promise<DocumentProcessingResult> {
  const arrayBuffer = await file.arrayBuffer();
  const lowerName = filename.toLowerCase();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    return processPdfDocument(arrayBuffer, onProgress);
  }
  if (
    lowerName.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return processDocxDocument(arrayBuffer);
  }
  if (
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv') ||
    file.type.includes('sheet') ||
    file.type.includes('excel') ||
    file.type === 'text/csv'
  ) {
    return processSpreadsheetDocument(arrayBuffer);
  }

  // Fallback as plain text
  try {
    const text = new TextDecoder().decode(arrayBuffer);
    const words = text ? text.split(/\s+/).filter(Boolean) : [];
    const sha256Hash = await computeSHA256(arrayBuffer);
    return {
      sha256Hash,
      pageCount: 1,
      pages: [
        {
          pageNumber: 1,
          text,
          wordCount: words.length,
          hasText: words.length > 0,
        },
      ],
      isLikelyScanned: false,
      totalWords: words.length,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    const sha256Hash = await computeSHA256(arrayBuffer);
    return {
      sha256Hash,
      pageCount: 0,
      pages: [],
      isLikelyScanned: false,
      totalWords: 0,
      extractionError: 'Unsupported document format: ' + errorMsg,
    };
  }
}
