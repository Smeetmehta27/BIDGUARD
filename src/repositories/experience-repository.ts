import { db } from '../db/database.ts';
import type { ProjectExperience } from '../types/index.ts';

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

