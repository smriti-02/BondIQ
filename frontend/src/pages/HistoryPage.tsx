import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calculator, Eye, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { LogStatusBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState, LoadingState } from '../components/ui/States';
import type { BondInput, CalculationLogRecord } from '../types/api';
import { formatDateTime, formatMoney, formatPct } from '../utils/format';

export function HistoryPage({
  onLoadSnapshotInCalculator,
}: {
  onLoadSnapshotInCalculator: (bond: BondInput) => void;
}) {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<CalculationLogRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [selected, setSelected] = useState<CalculationLogRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.listHistory({
        limit: 100,
        status: statusFilter,
        type: typeFilter,
      });
      setLogs(res.history);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const tryExtractBondInput = (snapshot: Record<string, unknown>): BondInput | null => {
    const candidate =
      snapshot['bond'] && typeof snapshot['bond'] === 'object'
        ? (snapshot['bond'] as Record<string, unknown>)
        : snapshot;
    if (
      typeof candidate['faceValue'] !== 'undefined' &&
      typeof candidate['issueDate'] === 'string' &&
      typeof candidate['maturityDate'] === 'string'
    ) {
      return candidate as unknown as BondInput;
    }
    return null;
  };

  if (loading && logs.length === 0) {
    return <LoadingState message="Loading your private calculation history..." />;
  }

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Calculation History</h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Private audit log scoped exclusively to your authenticated account
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by calculation type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Modes</option>
            <option value="PRICE">PRICE</option>
            <option value="YTM">YTM</option>
            <option value="SENSITIVITY">SENSITIVITY</option>
            <option value="BATCH">BATCH</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="ERROR">ERROR</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </Card>

      {logs.length === 0 ? (
        <EmptyState
          title="No calculation records yet"
          description="Only your own calculations appear here. Run a pricing or YTM calculation to record a snapshot."
          action={
            <Link to="/app/calculator">
              <Button>Open Bond Calculator</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
                <tr>
                  <th className="px-4 py-3.5 font-medium">Timestamp</th>
                  <th className="px-4 py-3.5 font-medium">Bond / Valuation</th>
                  <th className="px-4 py-3.5 font-medium">Mode</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium text-right">Clean Price</th>
                  <th className="px-4 py-3.5 font-medium text-right">YTM</th>
                  <th className="px-4 py-3.5 font-medium text-right">Time</th>
                  <th className="px-4 py-3.5 font-medium text-right">Snapshot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => {
                  const out = log.outputSnapshot as {
                    cleanPrice?: number;
                    currency?: string;
                    yieldToMaturity?: number;
                  };
                  return (
                    <tr
                      key={log._id}
                      onClick={() => setSelected(log)}
                      className="hover:bg-surface-muted/70 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-muted">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-ink max-w-[260px] truncate">
                        {log.bondName}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-muted">
                        {log.calculationType}
                      </td>
                      <td className="px-4 py-3.5">
                        <LogStatusBadge status={log.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink">
                        {out.cleanPrice !== undefined
                          ? formatMoney(out.cleanPrice, out.currency ?? 'INR', 2)
                          : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-accent">
                        {out.yieldToMaturity !== undefined
                          ? formatPct(out.yieldToMaturity, 2)
                          : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-muted">
                        {log.processingTimeMs.toFixed(2)} ms
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(log);
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.bondName ?? 'Snapshot'}
        subtitle={
          selected
            ? `${formatDateTime(selected.createdAt)} · ${selected.processingTimeMs.toFixed(3)} ms`
            : undefined
        }
        footer={
          selected && (
            <>
              {(() => {
                const bondDraft = tryExtractBondInput(selected.inputSnapshot);
                if (!bondDraft) return null;
                return (
                  <Button
                    onClick={() => {
                      onLoadSnapshotInCalculator(bondDraft);
                      setSelected(null);
                      navigate('/app/calculator');
                    }}
                  >
                    <Calculator className="w-4 h-4" />
                    Reload in Calculator
                  </Button>
                );
              })()}
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-sm">
            {selected.errorMessage && (
              <div className="p-3.5 rounded-lg border border-negative/30 bg-negative-soft text-negative">
                <strong>{selected.errorCode}:</strong> {selected.errorMessage}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  Input Snapshot
                </div>
                <pre className="p-3.5 rounded-lg border border-line bg-surface-muted font-mono text-xs text-ink overflow-x-auto max-h-80">
                  {JSON.stringify(selected.inputSnapshot, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
                  Output Snapshot
                </div>
                <pre className="p-3.5 rounded-lg border border-line bg-surface-muted font-mono text-xs text-accent overflow-x-auto max-h-80">
                  {JSON.stringify(selected.outputSnapshot, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
