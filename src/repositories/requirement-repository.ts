import { db } from '../db/database.ts';
import type {
  CriteriaConfig,
  Requirement,
  RequirementCategory,
  RequirementRuleType,
  RequirementVersion,
} from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export interface RequirementWithVersion extends Requirement {
  activeVersion?: RequirementVersion;
}

export const requirementRepository = {
  async getByTender(tenderId: string): Promise<RequirementWithVersion[]> {
    const reqs = await db.requirements.where('tenderId').equals(tenderId).toArray();
    const result: RequirementWithVersion[] = [];

    for (const req of reqs) {
      let activeVersion: RequirementVersion | undefined;
      if (req.activeVersionId) {
        activeVersion = await db.requirementVersions.get(req.activeVersionId);
      }
      result.push({ ...req, activeVersion });
    }

    return result;
  },

  async getById(id: string): Promise<RequirementWithVersion | undefined> {
    const req = await db.requirements.get(id);
    if (!req) return undefined;
    let activeVersion: RequirementVersion | undefined;
    if (req.activeVersionId) {
      activeVersion = await db.requirementVersions.get(req.activeVersionId);
    }
    return { ...req, activeVersion };
  },

  async getVersions(requirementId: string): Promise<RequirementVersion[]> {
    return db.requirementVersions
      .where('requirementId')
      .equals(requirementId)
      .sortBy('versionNumber');
  },

  async createCandidate(data: {
    tenderId: string;
    tenderVersionId: string;
    category: RequirementCategory;
    title: string;
    description: string;
    isMandatory?: boolean;
    sourceDocumentId?: string;
    sourcePageNumber?: number;
    sourceSnippet?: string;
    ruleType: RequirementRuleType;
    criteriaConfig: CriteriaConfig;
    sourcePage?: string;
  }): Promise<{ requirement: Requirement; version: RequirementVersion }> {
    const now = new Date().toISOString();
    const reqId = 'req-' + Math.random().toString(36).substring(2, 10);
    const verId = 'reqver-' + Math.random().toString(36).substring(2, 10);

    const version: RequirementVersion = {
      id: verId,
      requirementId: reqId,
      tenderVersionId: data.tenderVersionId,
      versionNumber: 1,
      ruleType: data.ruleType,
      criteriaConfig: data.criteriaConfig,
      sourcePage: data.sourcePage || (data.sourcePageNumber ? `Page ${data.sourcePageNumber}` : undefined),
      createdAt: now,
    };

    const requirement: Requirement = {
      id: reqId,
      tenderId: data.tenderId,
      category: data.category,
      title: data.title,
      description: data.description,
      isMandatory: data.isMandatory !== false,
      sourceDocumentId: data.sourceDocumentId,
      sourcePageNumber: data.sourcePageNumber,
      sourceSnippet: data.sourceSnippet,
      reviewStatus: 'CANDIDATE',
      activeVersionId: verId,
      createdAt: now,
      updatedAt: now,
    };

    await db.transaction('rw', [db.requirements, db.requirementVersions], async () => {
      await db.requirementVersions.add(version);
      await db.requirements.add(requirement);
    });

    await logAuditEvent({
      eventType: 'REQUIREMENT_CREATED',
      entityType: 'Requirement',
      entityId: reqId,
      details: `Generated candidate requirement: ${requirement.title} (${requirement.category})`,
    });

    return { requirement, version };
  },

  async approveCandidate(id: string): Promise<void> {
    const existing = await db.requirements.get(id);
    if (!existing) return;
    await db.requirements.update(id, {
      reviewStatus: 'APPROVED',
      updatedAt: new Date().toISOString(),
    });
    await logAuditEvent({
      eventType: 'REQUIREMENT_APPROVED',
      entityType: 'Requirement',
      entityId: id,
      details: `Approved requirement: ${existing.title}`,
    });
  },

  async rejectCandidate(id: string): Promise<void> {
    const existing = await db.requirements.get(id);
    if (!existing) return;
    await db.requirements.update(id, {
      reviewStatus: 'REJECTED',
      updatedAt: new Date().toISOString(),
    });
    await logAuditEvent({
      eventType: 'REQUIREMENT_REJECTED',
      entityType: 'Requirement',
      entityId: id,
      details: `Rejected requirement: ${existing.title}`,
    });
  },

  async updateRequirement(
    id: string,
    updates: Partial<Pick<Requirement, 'title' | 'description' | 'category' | 'isMandatory' | 'reviewStatus'>>,
    criteriaUpdates?: Partial<CriteriaConfig>
  ): Promise<void> {
    const existing = await db.requirements.get(id);
    if (!existing) return;

    await db.transaction('rw', [db.requirements, db.requirementVersions], async () => {
      await db.requirements.update(id, {
        ...updates,
        updatedAt: new Date().toISOString(),
      });

      if (criteriaUpdates && existing.activeVersionId) {
        const ver = await db.requirementVersions.get(existing.activeVersionId);
        if (ver) {
          await db.requirementVersions.update(existing.activeVersionId, {
            criteriaConfig: { ...ver.criteriaConfig, ...criteriaUpdates } as CriteriaConfig,
          });
        }
      }
    });

    await logAuditEvent({
      eventType: 'REQUIREMENT_UPDATED',
      entityType: 'Requirement',
      entityId: id,
      details: `Updated requirement criteria for: ${existing.title}`,
    });
  },

  async addAmendedVersion(data: {
    requirementId: string;
    tenderVersionId: string;
    ruleType: RequirementRuleType;
    criteriaConfig: CriteriaConfig;
    rationale: string;
    sourcePage?: string;
    updatedTitle?: string;
    updatedDescription?: string;
  }): Promise<RequirementVersion> {
    const req = await db.requirements.get(data.requirementId);
    if (!req) throw new Error('Requirement not found');

    const existingVersions = await db.requirementVersions
      .where('requirementId')
      .equals(data.requirementId)
      .toArray();

    const nextVerNumber = existingVersions.length + 1;
    const verId = 'reqver-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();

    const newVersion: RequirementVersion = {
      id: verId,
      requirementId: data.requirementId,
      tenderVersionId: data.tenderVersionId,
      versionNumber: nextVerNumber,
      ruleType: data.ruleType,
      criteriaConfig: data.criteriaConfig,
      rationale: data.rationale,
      sourcePage: data.sourcePage,
      createdAt: now,
    };

    const reqUpdates: Partial<Requirement> = {
      activeVersionId: verId,
      updatedAt: now,
    };
    if (data.updatedTitle) reqUpdates.title = data.updatedTitle;
    if (data.updatedDescription) reqUpdates.description = data.updatedDescription;

    await db.transaction('rw', [db.requirements, db.requirementVersions], async () => {
      await db.requirementVersions.add(newVersion);
      await db.requirements.update(data.requirementId, reqUpdates);
    });

    await logAuditEvent({
      eventType: 'AMENDMENT_CONFIRMED',
      entityType: 'RequirementVersion',
      entityId: verId,
      details: `Applied amendment v${nextVerNumber} to ${data.updatedTitle || req.title}: ${data.rationale}`,
    });

    return newVersion;
  },

  async delete(id: string): Promise<void> {
    await db.transaction(
      'rw',
      [db.requirements, db.requirementVersions, db.evidenceMappings, db.validationResults],
      async () => {
        await db.requirements.delete(id);
        await db.requirementVersions.where('requirementId').equals(id).delete();
        await db.evidenceMappings.where('requirementId').equals(id).delete();
        await db.validationResults.where('requirementId').equals(id).delete();
      }
    );
  },
};
