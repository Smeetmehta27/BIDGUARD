import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import type { ExtractedPage, SourceDocument } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export const documentRepository = {
  async getById(id: string): Promise<SourceDocument | undefined> {
    return db.sourceDocuments.get(id);
  },

  async getByTender(tenderId: string): Promise<SourceDocument[]> {
    return db.sourceDocuments.where('tenderId').equals(tenderId).toArray();
  },

  async getByTenderVersion(versionId: string): Promise<SourceDocument[]> {
    return db.sourceDocuments.where('tenderVersionId').equals(versionId).toArray();
  },

  async create(data: Omit<SourceDocument, 'id' | 'createdAt'>): Promise<SourceDocument> {
    const id = 'doc-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();
    const newDoc: SourceDocument = {
      ...data,
      id,
      workspaceId: data.workspaceId || DEFAULT_WORKSPACE_ID,
      createdAt: now,
    };
    await db.sourceDocuments.add(newDoc);

    await logAuditEvent({
      workspaceId: newDoc.workspaceId,
      eventType: 'DOCUMENT_UPLOADED',
      entityType: 'SourceDocument',
      entityId: id,
      details: `Uploaded source document: ${newDoc.filename} (${newDoc.mimeType}, ${newDoc.pageCount} pages)`,
    });

    return newDoc;
  },

  async updateStatus(
    id: string,
    status: SourceDocument['extractionStatus'],
    error?: string,
    pageCount?: number
  ): Promise<void> {
    const updates: Partial<SourceDocument> = { extractionStatus: status };
    if (error !== undefined) updates.extractionError = error;
    if (pageCount !== undefined) updates.pageCount = pageCount;
    await db.sourceDocuments.update(id, updates);
  },

  async saveExtractedPages(pages: Array<Omit<ExtractedPage, 'id' | 'createdAt'>>): Promise<void> {
    const now = new Date().toISOString();
    const records: ExtractedPage[] = pages.map((p) => ({
      ...p,
      id: 'page-' + Math.random().toString(36).substring(2, 10) + '-' + p.pageNumber,
      createdAt: now,
    }));

    await db.extractedPages.bulkAdd(records);
  },

  async getPages(sourceDocumentId: string): Promise<ExtractedPage[]> {
    return db.extractedPages
      .where('sourceDocumentId')
      .equals(sourceDocumentId)
      .sortBy('pageNumber');
  },

  async delete(id: string): Promise<void> {
    await db.transaction('rw', [db.sourceDocuments, db.extractedPages], async () => {
      await db.sourceDocuments.delete(id);
      await db.extractedPages.where('sourceDocumentId').equals(id).delete();
    });
  },
};

