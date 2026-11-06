import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import type { Company, ProjectExperience, Workspace } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export const workspaceRepository = {
  async get(id = DEFAULT_WORKSPACE_ID): Promise<Workspace | undefined> {
    return db.workspaces.get(id);
  },
  async update(id: string, updates: Partial<Workspace>): Promise<void> {
    await db.workspaces.update(id, { ...updates, updatedAt: new Date().toISOString() });
  },
};

export const companyRepository = {
  async getAll(workspaceId = DEFAULT_WORKSPACE_ID): Promise<Company[]> {
    return db.companies.where('workspaceId').equals(workspaceId).sortBy('name');
  },
  async getById(id: string): Promise<Company | undefined> {
    return db.companies.get(id);
  },
  async create(company: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>): Promise<Company> {
    const now = new Date().toISOString();
    const id = 'comp-' + Math.random().toString(36).substring(2, 10);
    const newCompany: Company = {
      ...company,
      id,
      createdAt: now,
      updatedAt: now,
    };
    await db.companies.add(newCompany);
    await logAuditEvent({
      workspaceId: company.workspaceId,
      eventType: 'TENDER_CREATED', // profile creation
      entityType: 'Company',
      entityId: id,
      details: `Created company profile: ${newCompany.name} (${newCompany.legalName})`,
    });
    return newCompany;
  },
  async update(id: string, updates: Partial<Company>): Promise<void> {
    const existing = await db.companies.get(id);
    if (!existing) return;
    await db.companies.update(id, { ...updates, updatedAt: new Date().toISOString() });
    await logAuditEvent({
      workspaceId: existing.workspaceId,
      eventType: 'TENDER_UPDATED',
      entityType: 'Company',
      entityId: id,
      details: `Updated company profile: ${updates.name || existing.name}`,
    });
  },
  async delete(id: string): Promise<void> {
    const existing = await db.companies.get(id);
    if (!existing) return;
    await db.transaction('rw', [db.companies, db.evidenceDocuments, db.projectExperiences], async () => {
      await db.companies.delete(id);
      await db.evidenceDocuments.where('companyId').equals(id).delete();
      await db.projectExperiences.where('companyId').equals(id).delete();
    });
  },
};

export const experienceRepository = {
  async getByCompany(companyId: string): Promise<ProjectExperience[]> {
    return db.projectExperiences.where('companyId').equals(companyId).sortBy('completionDate');
  },
  async getById(id: string): Promise<ProjectExperience | undefined> {
    return db.projectExperiences.get(id);
  },
  async create(exp: Omit<ProjectExperience, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProjectExperience> {
    const now = new Date().toISOString();
    const id = 'proj-' + Math.random().toString(36).substring(2, 10);
    const newExp: ProjectExperience = {
      ...exp,
      id,
      createdAt: now,
      updatedAt: now,
    };
    await db.projectExperiences.add(newExp);
    return newExp;
  },
  async update(id: string, updates: Partial<ProjectExperience>): Promise<void> {
    await db.projectExperiences.update(id, { ...updates, updatedAt: new Date().toISOString() });
  },
  async delete(id: string): Promise<void> {
    await db.projectExperiences.delete(id);
  },
};

