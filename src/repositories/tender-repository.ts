import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import type { Tender, TenderVersion } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export const tenderRepository = {
  async getAll(workspaceId = DEFAULT_WORKSPACE_ID): Promise<Tender[]> {
    return db.tenders.where('workspaceId').equals(workspaceId).reverse().sortBy('createdAt');
  },

  async getById(id: string): Promise<Tender | undefined> {
    return db.tenders.get(id);
  },

  async create(data: {
    workspaceId?: string;
    companyId?: string;
    tenderId: string;
    title: string;
    issuingOrganization: string;
    description?: string;
    estimatedValue?: number;
    submissionDeadline?: string;
    referenceDate?: string;
  }): Promise<{ tender: Tender; initialVersion: TenderVersion }> {
    const now = new Date().toISOString();
    const tenderDbId = 'tnd-' + Math.random().toString(36).substring(2, 10);
    const versionId = 'ver-' + Math.random().toString(36).substring(2, 10);

    const initialVersion: TenderVersion = {
      id: versionId,
      tenderId: tenderDbId,
      versionNumber: 1,
      versionType: 'ORIGINAL_RFP',
      title: 'Original RFP',
      issuanceDate: now.split('T')[0],
      sourceDocumentIds: [],
      createdAt: now,
    };

    const newTender: Tender = {
      id: tenderDbId,
      workspaceId: data.workspaceId || DEFAULT_WORKSPACE_ID,
      companyId: data.companyId,
      tenderId: data.tenderId,
      title: data.title,
      issuingOrganization: data.issuingOrganization,
      description: data.description,
      estimatedValue: data.estimatedValue,
      submissionDeadline: data.submissionDeadline,
      referenceDate: data.referenceDate || data.submissionDeadline,
      status: 'DRAFT',
      currentVersionId: versionId,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.tenders, db.tenderVersions], async () => {
      await db.tenderVersions.add(initialVersion);
      await db.tenders.add(newTender);
    });

    await logAuditEvent({
      workspaceId: newTender.workspaceId,
      eventType: 'TENDER_CREATED',
      entityType: 'Tender',
      entityId: tenderDbId,
      details: `Created tender: ${newTender.tenderId} - ${newTender.title}`,
    });

    return { tender: newTender, initialVersion };
  },

  async update(id: string, updates: Partial<Tender>): Promise<void> {
    const existing = await db.tenders.get(id);
    if (!existing) return;
    await db.tenders.update(id, { ...updates, updatedAt: new Date().toISOString() });
    await logAuditEvent({
      workspaceId: existing.workspaceId,
      eventType: 'TENDER_UPDATED',
      entityType: 'Tender',
      entityId: id,
      details: `Updated tender ${existing.tenderId}: ${updates.title || existing.title}`,
    });
  },

  async getVersions(tenderId: string): Promise<TenderVersion[]> {
    return db.tenderVersions.where('tenderId').equals(tenderId).sortBy('versionNumber');
  },

  async addVersion(data: {
    tenderId: string;
    versionType: 'CORRIGENDUM' | 'ADDENDUM';
    title: string;
    issuanceDate?: string;
    notes?: string;
    sourceDocumentIds?: string[];
  }): Promise<TenderVersion> {
    const tender = await db.tenders.get(data.tenderId);
    if (!tender) throw new Error('Tender not found');

    const existingVersions = await db.tenderVersions.where('tenderId').equals(data.tenderId).toArray();
    const nextVersionNum = existingVersions.length + 1;
    const versionId = 'ver-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();

    const newVersion: TenderVersion = {
      id: versionId,
      tenderId: data.tenderId,
      versionNumber: nextVersionNum,
      versionType: data.versionType,
      title: data.title,
      issuanceDate: data.issuanceDate,
      notes: data.notes,
      sourceDocumentIds: data.sourceDocumentIds || [],
      createdAt: now,
    };

    await db.transaction('rw', [db.tenders, db.tenderVersions], async () => {
      await db.tenderVersions.add(newVersion);
      await db.tenders.update(data.tenderId, {
        currentVersionId: versionId,
        updatedAt: now,
      });
    });

    await logAuditEvent({
      workspaceId: tender.workspaceId,
      eventType: 'CORRIGENDUM_UPLOADED',
      entityType: 'TenderVersion',
      entityId: versionId,
      details: `Added ${data.versionType} v${nextVersionNum}: ${data.title} to ${tender.tenderId}`,
    });

    return newVersion;
  },

  async delete(id: string): Promise<void> {
    const tender = await db.tenders.get(id);
    if (!tender) return;
    await db.transaction(
      'rw',
      [
        db.tenders,
        db.tenderVersions,
        db.sourceDocuments,
        db.extractedPages,
        db.requirements,
        db.requirementVersions,
        db.evidenceMappings,
        db.validationRuns,
        db.validationResults,
      ],
      async () => {
        await db.tenders.delete(id);
        await db.tenderVersions.where('tenderId').equals(id).delete();
        const docs = await db.sourceDocuments.where('tenderId').equals(id).toArray();
        for (const doc of docs) {
          await db.extractedPages.where('sourceDocumentId').equals(doc.id).delete();
        }
        await db.sourceDocuments.where('tenderId').equals(id).delete();
        const reqs = await db.requirements.where('tenderId').equals(id).toArray();
        for (const req of reqs) {
          await db.requirementVersions.where('requirementId').equals(req.id).delete();
        }
        await db.requirements.where('tenderId').equals(id).delete();
        await db.evidenceMappings.where('tenderId').equals(id).delete();
        const runs = await db.validationRuns.where('tenderId').equals(id).toArray();
        for (const r of runs) {
          await db.validationResults.where('validationRunId').equals(r.id).delete();
        }
        await db.validationRuns.where('tenderId').equals(id).delete();
      }
    );
  },
};

