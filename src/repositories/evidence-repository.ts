import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import type { EvidenceDocument } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export const evidenceRepository = {
  async getAll(workspaceId = DEFAULT_WORKSPACE_ID): Promise<EvidenceDocument[]> {
    return db.evidenceDocuments.where('workspaceId').equals(workspaceId).reverse().sortBy('createdAt');
  },

  async getByCompany(companyId: string): Promise<EvidenceDocument[]> {
    return db.evidenceDocuments.where('companyId').equals(companyId).sortBy('category');
  },

  async getById(id: string): Promise<EvidenceDocument | undefined> {
    return db.evidenceDocuments.get(id);
  },

  async getByIds(ids: string[]): Promise<EvidenceDocument[]> {
    return db.evidenceDocuments.where('id').anyOf(ids).toArray();
  },

  async create(data: Omit<EvidenceDocument, 'id' | 'createdAt' | 'updatedAt'>): Promise<EvidenceDocument> {
    const id = 'evi-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();
    const newDoc: EvidenceDocument = {
      ...data,
      id,
      workspaceId: data.workspaceId || DEFAULT_WORKSPACE_ID,
      createdAt: now,
      updatedAt: now,
    };

    await db.evidenceDocuments.add(newDoc);

    await logAuditEvent({
      workspaceId: newDoc.workspaceId,
      eventType: 'EVIDENCE_UPLOADED',
      entityType: 'EvidenceDocument',
      entityId: id,
      details: `Added evidence document: ${newDoc.filename} (${newDoc.category}, FY: ${newDoc.financialYear || 'N/A'})`,
    });

    return newDoc;
  },

  async update(id: string, updates: Partial<EvidenceDocument>): Promise<void> {
    const existing = await db.evidenceDocuments.get(id);
    if (!existing) return;
    await db.evidenceDocuments.update(id, { ...updates, updatedAt: new Date().toISOString() });
    await logAuditEvent({
      workspaceId: existing.workspaceId,
      eventType: 'EVIDENCE_UPDATED',
      entityType: 'EvidenceDocument',
      entityId: id,
      details: `Updated evidence document: ${existing.filename}`,
    });
  },

  async delete(id: string): Promise<void> {
    const existing = await db.evidenceDocuments.get(id);
    if (!existing) return;
    await db.transaction('rw', [db.evidenceDocuments, db.evidenceMappings], async () => {
      await db.evidenceDocuments.delete(id);
      await db.evidenceMappings.where('evidenceDocumentId').equals(id).delete();
    });
    await logAuditEvent({
      workspaceId: existing.workspaceId,
      eventType: 'EVIDENCE_DELETED',
      entityType: 'EvidenceDocument',
      entityId: id,
      details: `Deleted evidence document: ${existing.filename}`,
    });
  },
};

