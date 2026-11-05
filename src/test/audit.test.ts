import { describe, it, expect } from 'vitest';
import {
  computeAuditEventHash,
  GENESIS_HASH,
  verifyEventListIntegrity,
} from '../services/audit-service.ts';
import type { AuditEvent } from '../types/index.ts';

describe('Audit Trail & Cryptographic Chain Integrity', () => {
  it('should compute deterministic SHA-256 hash for audit events and verify valid chain', async () => {
    const timestamp1 = '2025-01-01T10:00:00Z';
    const id1 = 'audit-1';
    const hash1 = await computeAuditEventHash({
      id: id1,
      eventType: 'TENDER_CREATED',
      entityType: 'Tender',
      entityId: 'tnd-1',
      timestamp: timestamp1,
      details: 'Created tender',
      previousHash: GENESIS_HASH,
    });

    const ev1: AuditEvent = {
      id: id1,
      workspaceId: 'ws-1',
      eventType: 'TENDER_CREATED',
      entityType: 'Tender',
      entityId: 'tnd-1',
      details: 'Created tender',
      previousHash: GENESIS_HASH,
      currentHash: hash1,
      timestamp: timestamp1,
    };

    const timestamp2 = '2025-01-01T10:05:00Z';
    const id2 = 'audit-2';
    const hash2 = await computeAuditEventHash({
      id: id2,
      eventType: 'DOCUMENT_UPLOADED',
      entityType: 'SourceDocument',
      entityId: 'doc-1',
      timestamp: timestamp2,
      details: 'Uploaded RFP PDF',
      previousHash: hash1,
    });

    const ev2: AuditEvent = {
      id: id2,
      workspaceId: 'ws-1',
      eventType: 'DOCUMENT_UPLOADED',
      entityType: 'SourceDocument',
      entityId: 'doc-1',
      details: 'Uploaded RFP PDF',
      previousHash: hash1,
      currentHash: hash2,
      timestamp: timestamp2,
    };

    const result = await verifyEventListIntegrity([ev1, ev2]);
    expect(result.isValid).toBe(true);
    expect(result.verifiedCount).toBe(2);
  });

  it('should detect when an audit record details or previousHash has been tampered with', async () => {
    const timestamp = '2025-01-01T10:00:00Z';
    const id = 'audit-tamper-1';
    const validHash = await computeAuditEventHash({
      id,
      eventType: 'VALIDATION_RUN',
      entityType: 'ValidationRun',
      entityId: 'run-1',
      timestamp,
      details: 'Legitimate evaluation',
      previousHash: GENESIS_HASH,
    });

    const tamperedEvent: AuditEvent = {
      id,
      workspaceId: 'ws-1',
      eventType: 'VALIDATION_RUN',
      entityType: 'ValidationRun',
      entityId: 'run-1',
      details: 'FORGED / MODIFIED COMPLIANCE STATUS',
      previousHash: GENESIS_HASH,
      currentHash: validHash,
      timestamp,
    };

    const result = await verifyEventListIntegrity([tamperedEvent]);
    expect(result.isValid).toBe(false);
    expect(result.brokenEventId).toBe(id);
  });
});
