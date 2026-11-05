import { useEffect, useState, useCallback } from 'react';
import { History, ShieldCheck, AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import { db } from '../../db/database.ts';
import { verifyAuditChain } from '../../services/audit-service.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import type { AuditEvent } from '../../types/index.ts';

export function AuditPage() {
  const { success, error } = useToast();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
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
    } catch (err) {
      console.error(err);
      error('Failed to load audit events');
    }
  }, [error]);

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
        success(`Audit hash chain intact: ${res.verifiedCount} events verified.`);
      } else {
        error(`Audit chain broken at event: ${res.brokenEventId}`);
      }
    } catch (err) {
      console.error(err);
      error('Chain verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const filteredEvents = events.filter((ev) => {
    const q = searchQuery.toLowerCase();
    return (
      ev.eventType.toLowerCase().includes(q) ||
      ev.entityType.toLowerCase().includes(q) ||
      ev.details.toLowerCase().includes(q) ||
      ev.currentHash.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit Trail & Integrity</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tamper-evident log of document modifications, requirement approvals, and verification executions.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleVerifyChain}
          isLoading={isVerifying}
          icon={<ShieldCheck className="w-4 h-4" />}
        >
          Verify Cryptographic Hash Chain
        </Button>
      </div>

      {integrityStatus?.tested && (
        <div
          className={`p-4 rounded-xl border flex items-start space-x-3 text-xs ${
            integrityStatus.isValid
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {integrityStatus.isValid ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h4 className="font-bold">
              {integrityStatus.isValid
                ? `Cryptographic Integrity Confirmed (${integrityStatus.count} Events Verified)`
                : `Audit Chain Discontinuity Detected`}
            </h4>
            <p className="text-[11px] leading-relaxed">
              {integrityStatus.isValid
                ? 'All event hashes match the deterministic SHA-256 sequence computed from event payloads and preceding block hashes.'
                : `Hash mismatch at event ID: ${integrityStatus.brokenId}. Data may have been manually altered.`}
            </p>
          </div>
        </div>
      )}

      {/* Search */}
      <Card noPadding className="p-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by event type, entity, hash, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </Card>

      {/* Events Timeline Table */}
      <Card noPadding>
        {filteredEvents.length === 0 ? (
          <EmptyState
            title="No Audit Events Recorded"
            description="System activities such as document uploads, mappings, and validations are automatically recorded here."
            icon={<History className="w-6 h-6" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Event & Entity</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Hash Provenance (SHA-256)</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{ev.eventType}</div>
                      <span className="text-[10px] text-slate-400">{ev.entityType} ({ev.entityId.slice(0, 10)})</span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-sm">
                      <div className="line-clamp-2">{ev.details}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-500">
                      <div>Current: {ev.currentHash.slice(0, 16)}...</div>
                      <div className="text-slate-400">Prev: {ev.previousHash.slice(0, 16)}...</div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDate(ev.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
