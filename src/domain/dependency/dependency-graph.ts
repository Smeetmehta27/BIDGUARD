import { db } from '../../db/database.ts';

export interface DependencyNode {
  requirementId: string;
  evidenceDocumentIds: string[];
  projectExperienceIds: string[];
  lastValidationStatus?: string;
  isStale: boolean;
}

export class EvidenceDependencyGraph {
  private tenderId: string;

  constructor(tenderId: string) {
    this.tenderId = tenderId;
  }

  /**
   * Builds the current dependency graph for the tender from database mappings.
   */
  async buildGraph(): Promise<Map<string, DependencyNode>> {
    const graph = new Map<string, DependencyNode>();

    const requirements = await db.requirements.where('tenderId').equals(this.tenderId).toArray();
    const mappings = await db.evidenceMappings.where('tenderId').equals(this.tenderId).toArray();

    // Map evidence docs by requirement
    const evidenceByReq: Record<string, string[]> = {};
    for (const m of mappings) {
      if (!evidenceByReq[m.requirementId]) evidenceByReq[m.requirementId] = [];
      evidenceByReq[m.requirementId].push(m.evidenceDocumentId);
    }

    for (const req of requirements) {
      graph.set(req.id, {
        requirementId: req.id,
        evidenceDocumentIds: evidenceByReq[req.id] || [],
        projectExperienceIds: [],
        isStale: false,
      });
    }

    return graph;
  }

  /**
   * Finds all requirements affected by an updated or replaced evidence document.
   */
  async getRequirementsAffectedByEvidence(evidenceDocumentId: string): Promise<string[]> {
    const mappings = await db.evidenceMappings
      .where('evidenceDocumentId')
      .equals(evidenceDocumentId)
      .toArray();

    const affectedReqIds = mappings
      .filter((m) => m.tenderId === this.tenderId)
      .map((m) => m.requirementId);

    return Array.from(new Set(affectedReqIds));
  }

  /**
   * Marks affected requirements as stale when a corrigendum changes a requirement version.
   */
  async getRequirementsAffectedByAmendment(requirementId: string): Promise<string[]> {
    return [requirementId];
  }
}

