import { db } from '../db/database.ts';
import type { ValidationResult, ValidationRun, ValidationSummary } from '../types/index.ts';
import { logAuditEvent } from '../services/audit-service.ts';

export interface ValidationRunWithResults {
  run: ValidationRun;
  results: ValidationResult[];
}

export const validationRepository = {
  async getLatestRun(tenderId: string): Promise<ValidationRunWithResults | undefined> {
    const run = await db.validationRuns
      .where('tenderId')
      .equals(tenderId)
      .reverse()
      .sortBy('executedAt');

    if (!run || run.length === 0) return undefined;
    const latestRun = run[0];
    const results = await db.validationResults
      .where('validationRunId')
      .equals(latestRun.id)
      .toArray();

    return { run: latestRun, results };
  },

  async getRunsByTender(tenderId: string): Promise<ValidationRun[]> {
    return db.validationRuns
      .where('tenderId')
      .equals(tenderId)
      .reverse()
      .sortBy('executedAt');
  },

  async saveValidationRun(data: {
    tenderId: string;
    tenderVersionId: string;
    companyId: string;
    summary: ValidationSummary;
    results: Array<Omit<ValidationResult, 'id' | 'validationRunId' | 'evaluatedAt'>>;
  }): Promise<ValidationRunWithResults> {
    const runId = 'run-' + Math.random().toString(36).substring(2, 10);
    const now = new Date().toISOString();

    const run: ValidationRun = {
      id: runId,
      tenderId: data.tenderId,
      tenderVersionId: data.tenderVersionId,
      companyId: data.companyId,
      executedAt: now,
      summary: data.summary,
    };

    const results: ValidationResult[] = data.results.map((r) => ({
      ...r,
      id: 'res-' + Math.random().toString(36).substring(2, 10),
      validationRunId: runId,
      evaluatedAt: now,
    }));

    await db.transaction('rw', [db.validationRuns, db.validationResults], async () => {
      await db.validationRuns.add(run);
      await db.validationResults.bulkAdd(results);
    });

    await logAuditEvent({
      eventType: 'VALIDATION_RUN',
      entityType: 'ValidationRun',
      entityId: runId,
      details: `Executed compliance validation: ${data.summary.passed}/${data.summary.total} Passed, ${data.summary.failed} Failed, ${data.summary.missing} Missing, ${data.summary.conflict} Conflicts`,
    });

    return { run, results };
  },
};

