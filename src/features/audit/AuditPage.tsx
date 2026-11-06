import { useEffect, useState, useCallback } from 'react';
import {
  History,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Search,
  RotateCcw,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { verifyAuditChain } from '../../services/audit-service.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import type { AuditEvent } from '../../types/index.ts';

export function AuditPage() {
  const { success, error } = useToast();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [integrityStatus, setIntegrityStatus] = useState<{
    tested: boolean;
    isValid: boolean;
    count: number;
    brokenId?: string;
  } | null>(null);

  const loadAuditEvents = useCallback(async () => {
    try {
      const data = await db.auditEvents.reverse().sortBy('timestamp');
      setEvents(data);
      if (data.length > 0 && (!selectedEventId || !data.some((e) => e.id === selectedEventId))) {
        setSelectedEventId(data[0].id);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load audit history');
    }
  }, [selectedEventId, error]);

  useEffect(() => {
    loadAuditEvents();
  }, [loadAuditEvents]);

  const handleVerifyChain = async () => {
    try {
      setIsVerifying(true);
      const res = await verifyAuditChain();
      setIntegrityStatus({
        tested: true,
        isValid: res.isValid,
        count: res.verifiedCount,
        brokenId: res.brokenEventId,
      });

      if (res.isValid) {
        success(`Hash chain verified (${res.verifiedCount} events)`);
      } else {
        error(`Integrity check failed at event ${res.brokenEventId}`);
      }
    } catch (err) {
      console.error(err);
      error('Hash chain verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const distinctTypes = Array.from(new Set(events.map((e) => e.eventType)));

  const filteredEvents = events.filter((ev) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      ev.eventType.toLowerCase().includes(q) ||
      ev.entityType.toLowerCase().includes(q) ||
      ev.details.toLowerCase().includes(q) ||
      ev.currentHash.toLowerCase().includes(q);
    const matchesType = eventTypeFilter === 'ALL' || ev.eventType === eventTypeFilter;
    return matchesSearch && matchesType;
  });

  const selectedEvent =
    filteredEvents.find((e) => e.id === selectedEventId) ||
    events.find((e) => e.id === selectedEventId) ||
    filteredEvents[0] ||
    null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Activity & Integrity"
        description="Chronological log of workspace operations with SHA-256 hash chain verification."
        actions={
          <Button
            variant="primary"
            onClick={handleVerifyChain}
            isLoading={isVerifying}
            icon={<ShieldCheck size={16} />}
          >
            Verify hash chain
          </Button>
        }
      />

      {/* Integrity Verification Result Banner */}
      {integrityStatus?.tested && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: integrityStatus.isValid
              ? 'var(--status-pass-bg)'
              : 'var(--status-fail-bg)',
            border: `1px solid ${
              integrityStatus.isValid ? 'var(--status-pass-border)' : 'var(--status-fail-border)'
            }`,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            fontSize: 'var(--type-sm)',
            color: 'var(--ink-950)',
          }}
        >
          {integrityStatus.isValid ? (
            <CheckCircle2 size={18} color="var(--status-pass-text)" style={{ marginTop: 2, flexShrink: 0 }} />
          ) : (
            <AlertTriangle size={18} color="var(--status-fail-text)" style={{ marginTop: 2, flexShrink: 0 }} />
          )}
          <div>
            <div style={{ fontWeight: 600 }}>
              {integrityStatus.isValid
                ? `Hash chain verified (${integrityStatus.count} chronological events)`
                : `Integrity check failed at event ${integrityStatus.brokenId}`}
            </div>
            <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {integrityStatus.isValid
                ? 'Every recorded event hash matches the deterministic SHA-256 sequence derived from the preceding event hash and payload.'
                : 'A discontinuity was detected in the local IndexedDB hash sequence.'}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <Card noPadding>
        <div
          style={{
            padding: '14px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            gap: 12,
          }}
        >
          <div style={{ flex: '1 1 260px', minWidth: 220 }}>
            <label htmlFor="audit-search" className="field-label">
              Search audit log
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="audit-search"
                type="search"
                placeholder="Event type, entity, details or SHA-256 hash..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 200 }}>
            <label htmlFor="audit-type-filter" className="field-label">
              Event type
            </label>
            <select
              id="audit-type-filter"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All event types</option>
              {distinctTypes.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {(searchQuery !== '' || eventTypeFilter !== 'ALL') && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setEventTypeFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {filteredEvents.length === 0 ? (
        <EmptyState
          title="No audit events found"
          description="Workspace actions such as tender creation, requirement approval, evidence mapping and verification runs are logged here."
          icon={<History size={20} />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Chronological Audit Table (8 cols) */}
          <div className="lg:col-span-8">
            <Card
              title={`Audit event register (${filteredEvents.length})`}
              subtitle="Select an event to inspect its full payload and SHA-256 hash links"
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Event type</th>
                      <th>Entity affected</th>
                      <th>Details</th>
                      <th>Integrity state</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((ev) => {
                      const isSelected = selectedEvent?.id === ev.id;
                      const isBroken =
                        integrityStatus?.tested &&
                        !integrityStatus.isValid &&
                        integrityStatus.brokenId === ev.id;

                      return (
                        <tr
                          key={ev.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => setSelectedEventId(ev.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)', whiteSpace: 'nowrap' }}>
                            {formatDate(ev.timestamp)}
                          </td>
                          <td>
                            <span
                              style={{
                                fontWeight: 600,
                                fontSize: 'var(--type-xs)',
                                color: 'var(--ink-950)',
                              }}
                            >
                              {ev.eventType.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                            <span>{ev.entityType}</span>{' '}
                            <span className="font-mono" style={{ color: 'var(--ink-500)', fontSize: 11 }}>
                              ({ev.entityId.slice(0, 10)})
                            </span>
                          </td>
                          <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', maxWidth: 280 }}>
                            {ev.details}
                          </td>
                          <td>
                            {integrityStatus?.tested ? (
                              isBroken ? (
                                <Badge status="FAIL">Integrity check failed</Badge>
                              ) : (
                                <Badge status="PASS">Hash chain verified</Badge>
                              )
                            ) : (
                              <Badge variant="neutral" showIcon={false}>
                                {ev.currentHash.slice(0, 10)}…
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right: Event Hash Inspector (4 cols) */}
          <div className="lg:col-span-4">
            {selectedEvent && (
              <Card
                title="Audit event inspector"
                subtitle={selectedEvent.eventType.replace(/_/g, ' ')}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 'var(--type-xs)' }}>
                  <div>
                    <div className="text-helper">Plain-language event summary</div>
                    <div
                      style={{
                        marginTop: 4,
                        padding: 10,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: 'var(--type-sm)',
                        color: 'var(--ink-950)',
                        fontWeight: 500,
                      }}
                    >
                      {selectedEvent.details}
                    </div>
                  </div>

                  <dl
                    style={{
                      margin: 0,
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                    }}
                  >
                    <div>
                      <dt className="text-helper">Entity type</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{selectedEvent.entityType}</dd>
                    </div>
                    <div>
                      <dt className="text-helper">Entity ID</dt>
                      <dd className="font-mono" style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {selectedEvent.entityId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Timestamp (ISO)</dt>
                      <dd className="font-mono tabular-nums" style={{ margin: '2px 0 0' }}>
                        {selectedEvent.timestamp}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Verification status</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {integrityStatus?.tested
                          ? integrityStatus.isValid
                            ? 'Hash chain verified'
                            : 'Integrity check failed'
                          : 'Click "Verify hash chain"'}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <div className="text-helper" style={{ marginBottom: 4 }}>
                      Current event hash (SHA-256)
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-xs)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: 11,
                        wordBreak: 'break-all',
                      }}
                    >
                      {selectedEvent.currentHash}
                    </div>
                  </div>

                  <div>
                    <div className="text-helper" style={{ marginBottom: 4 }}>
                      Preceding event hash (SHA-256)
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-xs)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: 11,
                        wordBreak: 'break-all',
                        color: 'var(--ink-650)',
                      }}
                    >
                      {selectedEvent.previousHash}
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
