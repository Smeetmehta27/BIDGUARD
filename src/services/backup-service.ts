import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import { logAuditEvent } from './audit-service.ts';

// Helper to serialize Blob to base64
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Helper to convert base64 data url back to Blob
async function base64ToBlob(base64: string): Promise<Blob> {
  const res = await fetch(base64);
  return res.blob();
}

export interface WorkspaceExportData {
  version: string;
  exportedAt: string;
  workspaceId: string;
  tables: {
    workspaces: unknown[];
    companies: unknown[];
    tenders: unknown[];
    tenderVersions: unknown[];
    sourceDocuments: unknown[];
    extractedPages: unknown[];
    requirements: unknown[];
    requirementVersions: unknown[];
    evidenceDocuments: unknown[];
    evidenceMappings: unknown[];
    projectExperiences: unknown[];
    validationRuns: unknown[];
    validationResults: unknown[];
    auditEvents: unknown[];
  };
}

export async function exportWorkspaceData(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<string> {
  const workspaces = await db.workspaces.where('id').equals(workspaceId).toArray();
  const companies = await db.companies.where('workspaceId').equals(workspaceId).toArray();
  const tenders = await db.tenders.where('workspaceId').equals(workspaceId).toArray();
  const tenderIds = tenders.map((t) => t.id);

  const tenderVersions = await db.tenderVersions.where('tenderId').anyOf(tenderIds).toArray();
  const sourceDocs = await db.sourceDocuments.where('workspaceId').equals(workspaceId).toArray();
  const sourceDocIds = sourceDocs.map((d) => d.id);

  const serializedSourceDocs = await Promise.all(
    sourceDocs.map(async (doc) => {
      let base64Blob: string | undefined;
      if (doc.fileBlob) {
        try {
          base64Blob = await blobToBase64(doc.fileBlob);
        } catch {
          base64Blob = undefined;
        }
      }
      return { ...doc, fileBlobBase64: base64Blob, fileBlob: undefined };
    })
  );

  const extractedPages = await db.extractedPages
    .where('sourceDocumentId')
    .anyOf(sourceDocIds)
    .toArray();

  const requirements = await db.requirements.where('tenderId').anyOf(tenderIds).toArray();
  const reqIds = requirements.map((r) => r.id);
  const requirementVersions = await db.requirementVersions
    .where('requirementId')
    .anyOf(reqIds)
    .toArray();

  const evidenceDocs = await db.evidenceDocuments
    .where('workspaceId')
    .equals(workspaceId)
    .toArray();

  const serializedEvidenceDocs = await Promise.all(
    evidenceDocs.map(async (doc) => {
      let base64Blob: string | undefined;
      if (doc.fileBlob) {
        try {
          base64Blob = await blobToBase64(doc.fileBlob);
        } catch {
          base64Blob = undefined;
        }
      }
      return { ...doc, fileBlobBase64: base64Blob, fileBlob: undefined };
    })
  );

  const evidenceMappings = await db.evidenceMappings
    .where('tenderId')
    .anyOf(tenderIds)
    .toArray();

  const compIds = companies.map((c) => c.id);
  const projectExperiences = await db.projectExperiences
    .where('companyId')
    .anyOf(compIds)
    .toArray();

  const validationRuns = await db.validationRuns
    .where('tenderId')
    .anyOf(tenderIds)
    .toArray();
  const runIds = validationRuns.map((r) => r.id);
  const validationResults = await db.validationResults
    .where('validationRunId')
    .anyOf(runIds)
    .toArray();

  const auditEvents = await db.auditEvents
    .where('workspaceId')
    .equals(workspaceId)
    .toArray();

  const exportPayload: WorkspaceExportData = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    workspaceId,
    tables: {
      workspaces,
      companies,
      tenders,
      tenderVersions,
      sourceDocuments: serializedSourceDocs,
      extractedPages,
      requirements,
      requirementVersions,
      evidenceDocuments: serializedEvidenceDocs,
      evidenceMappings,
      projectExperiences,
      validationRuns,
      validationResults,
      auditEvents,
    },
  };

  await logAuditEvent({
    workspaceId,
    eventType: 'BACKUP_EXPORTED',
    entityType: 'Workspace',
    entityId: workspaceId,
    details: `Exported workspace backup with ${tenders.length} tenders, ${companies.length} companies, and ${evidenceDocs.length} evidence docs`,
  });

  return JSON.stringify(exportPayload, null, 2);
}

export async function importWorkspaceData(
  jsonString: string
): Promise<{ success: boolean; message: string; counts: Record<string, number> }> {
  const data: WorkspaceExportData = JSON.parse(jsonString);
  if (!data.tables || !data.workspaceId) {
    throw new Error('Invalid BIDGUARD workspace backup file.');
  }

  const counts: Record<string, number> = {};

  await db.transaction(
    'rw',
    [
      db.workspaces,
      db.companies,
      db.tenders,
      db.tenderVersions,
      db.sourceDocuments,
      db.extractedPages,
      db.requirements,
      db.requirementVersions,
      db.evidenceDocuments,
      db.evidenceMappings,
      db.projectExperiences,
      db.validationRuns,
      db.validationResults,
      db.auditEvents,
    ],
    async () => {
      // 1. Workspaces
      if (data.tables.workspaces?.length) {
        await db.workspaces.bulkPut(data.tables.workspaces as any);
        counts.workspaces = data.tables.workspaces.length;
      }
      // 2. Companies
      if (data.tables.companies?.length) {
        await db.companies.bulkPut(data.tables.companies as any);
        counts.companies = data.tables.companies.length;
      }
      // 3. Tenders
      if (data.tables.tenders?.length) {
        await db.tenders.bulkPut(data.tables.tenders as any);
        counts.tenders = data.tables.tenders.length;
      }
      // 4. Tender Versions
      if (data.tables.tenderVersions?.length) {
        await db.tenderVersions.bulkPut(data.tables.tenderVersions as any);
        counts.tenderVersions = data.tables.tenderVersions.length;
      }
      // 5. Source Documents
      if (data.tables.sourceDocuments?.length) {
        const deserializedDocs = await Promise.all(
          (data.tables.sourceDocuments as any[]).map(async (doc) => {
            let fileBlob: Blob | undefined;
            if (doc.fileBlobBase64) {
              try {
                fileBlob = await base64ToBlob(doc.fileBlobBase64);
              } catch {
                fileBlob = undefined;
              }
            }
            const { fileBlobBase64: _discard1, ...rest } = doc;
            return { ...rest, fileBlob };
          })
        );
        await db.sourceDocuments.bulkPut(deserializedDocs as any);
        counts.sourceDocuments = deserializedDocs.length;
      }
      // 6. Extracted Pages
      if (data.tables.extractedPages?.length) {
        await db.extractedPages.bulkPut(data.tables.extractedPages as any);
        counts.extractedPages = data.tables.extractedPages.length;
      }
      // 7. Requirements
      if (data.tables.requirements?.length) {
        await db.requirements.bulkPut(data.tables.requirements as any);
        counts.requirements = data.tables.requirements.length;
      }
      // 8. Requirement Versions
      if (data.tables.requirementVersions?.length) {
        await db.requirementVersions.bulkPut(data.tables.requirementVersions as any);
        counts.requirementVersions = data.tables.requirementVersions.length;
      }
      // 9. Evidence Documents
      if (data.tables.evidenceDocuments?.length) {
        const deserializedEvidence = await Promise.all(
          (data.tables.evidenceDocuments as any[]).map(async (doc) => {
            let fileBlob: Blob | undefined;
            if (doc.fileBlobBase64) {
              try {
                fileBlob = await base64ToBlob(doc.fileBlobBase64);
              } catch {
                fileBlob = undefined;
              }
            }
            const { fileBlobBase64: _discard1, ...rest } = doc;
            return { ...rest, fileBlob };
          })
        );
        await db.evidenceDocuments.bulkPut(deserializedEvidence as any);
        counts.evidenceDocuments = deserializedEvidence.length;
      }
      // 10. Mappings
      if (data.tables.evidenceMappings?.length) {
        await db.evidenceMappings.bulkPut(data.tables.evidenceMappings as any);
        counts.evidenceMappings = data.tables.evidenceMappings.length;
      }
      // 11. Project Experiences
      if (data.tables.projectExperiences?.length) {
        await db.projectExperiences.bulkPut(data.tables.projectExperiences as any);
        counts.projectExperiences = data.tables.projectExperiences.length;
      }
      // 12. Runs & Results
      if (data.tables.validationRuns?.length) {
        await db.validationRuns.bulkPut(data.tables.validationRuns as any);
        counts.validationRuns = data.tables.validationRuns.length;
      }
      if (data.tables.validationResults?.length) {
        await db.validationResults.bulkPut(data.tables.validationResults as any);
        counts.validationResults = data.tables.validationResults.length;
      }
      // 13. Audit Events
      if (data.tables.auditEvents?.length) {
        await db.auditEvents.bulkPut(data.tables.auditEvents as any);
        counts.auditEvents = data.tables.auditEvents.length;
      }
    }
  );

  await logAuditEvent({
    workspaceId: data.workspaceId,
    eventType: 'BACKUP_RESTORED',
    entityType: 'Workspace',
    entityId: data.workspaceId,
    details: `Restored workspace backup from ${data.exportedAt}`,
  });

  return { success: true, message: 'Workspace restored successfully.', counts };
}
