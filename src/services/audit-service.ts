import { db, DEFAULT_WORKSPACE_ID } from '../db/database.ts';
import { computeSHA256 } from '../lib/crypto.ts';
import type { AuditEvent, AuditEventType } from '../types/index.ts';

export const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

export async function computeAuditEventHash(event: {
  id: string;
  eventType: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  details: string;
  previousHash: string;
}): Promise<string> {
  const payloadToHash = `${event.id}|${event.eventType}|${event.entityType}|${event.entityId}|${event.timestamp}|${event.details}|${event.previousHash}`;
  return computeSHA256(payloadToHash);
}

export async function verifyEventListIntegrity(
  events: AuditEvent[]
): Promise<{ isValid: boolean; verifiedCount: number; brokenEventId?: string }> {
  let expectedPrev = GENESIS_HASH;
  for (const ev of events) {
    if (ev.previousHash !== expectedPrev) {
      return { isValid: false, verifiedCount: events.length, brokenEventId: ev.id };
    }
    const calculatedHash = await computeAuditEventHash(ev);
    if (calculatedHash !== ev.currentHash) {
      return { isValid: false, verifiedCount: events.length, brokenEventId: ev.id };
    }
    expectedPrev = ev.currentHash;
  }
  return { isValid: true, verifiedCount: events.length };
}

export async function logAuditEvent(params: {
  workspaceId?: string;
  eventType: AuditEventType;
  entityType: string;
  entityId: string;
  details: string;
}): Promise<AuditEvent> {
  const workspaceId = params.workspaceId || DEFAULT_WORKSPACE_ID;
  let previousHash = GENESIS_HASH;

  try {
    const lastEvent = await db.auditEvents
      .where('workspaceId')
      .equals(workspaceId)
      .reverse()
      .sortBy('timestamp');

    if (lastEvent.length > 0 && lastEvent[0].currentHash) {
      previousHash = lastEvent[0].currentHash;
    }
  } catch {
    // If running in environment without IndexedDB, previousHash remains GENESIS_HASH
  }

  const id = 'audit-' + Math.random().toString(36).substring(2, 11) + '-' + Date.now();
  const timestamp = new Date().toISOString();

  const currentHash = await computeAuditEventHash({
    id,
    eventType: params.eventType,
    entityType: params.entityType,
    entityId: params.entityId,
    timestamp,
    details: params.details,
    previousHash,
  });

  const event: AuditEvent = {
    id,
    workspaceId,
    eventType: params.eventType,
    entityType: params.entityType,
    entityId: params.entityId,
    details: params.details,
    previousHash,
    currentHash,
    timestamp,
  };

  try {
    await db.auditEvents.add(event);
  } catch {
    // Graceful fallback for non-browser/test runners without IndexedDB
  }

  return event;
}

export async function verifyAuditChain(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<{ isValid: boolean; verifiedCount: number; brokenEventId?: string }> {
  try {
    const events = await db.auditEvents
      .where('workspaceId')
      .equals(workspaceId)
      .sortBy('timestamp');

    return verifyEventListIntegrity(events);
  } catch (err) {
    return { isValid: false, verifiedCount: 0, brokenEventId: String(err) };
  }
}
