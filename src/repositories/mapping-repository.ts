import { db } from '../db/database.ts';
import type { EvidenceMapping } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export const mappingRepository = {
  async getByTender(tenderId: string): Promise<EvidenceMapping[]> {
    return db.evidenceMappings.where('tenderId').equals(tenderId).toArray();
  },

  async getByRequirement(requirementId: string): Promise<EvidenceMapping[]> {
    return db.evidenceMappings.where('requirementId').equals(requirementId).toArray();
  },

  async getByEvidence(evidenceDocumentId: string): Promise<EvidenceMapping[]> {
    return db.evidenceMappings.where('evidenceDocumentId').equals(evidenceDocumentId).toArray();
  },

  async mapEvidence(data: {
    requirementId: string;
    evidenceDocumentId: string;
    tenderId: string;
    notes?: string;
  }): Promise<EvidenceMapping> {
    const existing = await db.evidenceMappings
      .where('[requirementId+evidenceDocumentId]')
      .equals([data.requirementId, data.evidenceDocumentId])
      .first();

    if (existing) {
      if (data.notes !== undefined && data.notes !== existing.notes) {
        await db.evidenceMappings.update(existing.id, { notes: data.notes });
        return { ...existing, notes: data.notes };
      }
      return existing;
    }

    const id = 'map-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();
    const mapping: EvidenceMapping = {
      id,
      requirementId: data.requirementId,
      evidenceDocumentId: data.evidenceDocumentId,
      tenderId: data.tenderId,
      notes: data.notes,
      mappedAt: now,
    };

    await db.evidenceMappings.add(mapping);

    await logAuditEvent({
      eventType: 'EVIDENCE_MAPPED',
      entityType: 'EvidenceMapping',
      entityId: id,
      details: `Mapped evidence ${data.evidenceDocumentId} to requirement ${data.requirementId}`,
    });

    return mapping;
  },

  async unmapEvidence(requirementId: string, evidenceDocumentId: string): Promise<void> {
    const existing = await db.evidenceMappings
      .where('[requirementId+evidenceDocumentId]')
      .equals([requirementId, evidenceDocumentId])
      .first();

    if (existing) {
      await db.evidenceMappings.delete(existing.id);
      await logAuditEvent({
        eventType: 'EVIDENCE_UNMAPPED',
        entityType: 'EvidenceMapping',
        entityId: existing.id,
        details: `Unmapped evidence ${evidenceDocumentId} from requirement ${requirementId}`,
      });
    }
  },

  async setMappingsForRequirement(
    requirementId: string,
    tenderId: string,
    evidenceDocumentIds: string[]
  ): Promise<void> {
    const existing = await db.evidenceMappings.where('requirementId').equals(requirementId).toArray();
    const existingDocIds = new Set(existing.map((e) => e.evidenceDocumentId));
    const newDocIds = new Set(evidenceDocumentIds);

    // Remove unmapped
    for (const em of existing) {
      if (!newDocIds.has(em.evidenceDocumentId)) {
        await db.evidenceMappings.delete(em.id);
      }
    }

    // Add newly mapped
    for (const docId of evidenceDocumentIds) {
      if (!existingDocIds.has(docId)) {
        await this.mapEvidence({
          requirementId,
          evidenceDocumentId: docId,
          tenderId,
        });
      }
    }
  },
};

