import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Database,
  Layers,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { LogStatusBadge, PricingStatusBadge, SyntheticBadge } from '../components/StatusBadge';
import type { DashboardAnalyticsResponse, PageId } from '../types/api';
import { formatDateTime, formatMoney, formatPct } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
  onInspectBond: (bondId: string) => void;
}

export function DashboardPage({ onNavigate, onInspectBond }: DashboardPageProps) {
  const [data, setData] = useState<DashboardAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading && !data) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        Loading institutional dashboard telemetry...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200 flex items-center justify-between">
        <span>{error ?? 'Dashboard unavailable'}</span>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-xs font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const primaryCurve = data.featuredCurves[0];
  const curveData =
    primaryCurve?.points.map((p) => ({
      tenor: p.tenorLabel,
      ratePct: Number((p.rate * 100).toFixed(3)),
    })) ?? [];

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Portfolio & Engine Telemetry</h2>
          <p className="text-xs text-slate-400">
            Live metrics aggregated from MongoDB valuation logs and `@bondiq/engine`
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-navy-700 bg-navy-900 hover:bg-navy-800 text-xs font-medium text-slate-200 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Cataloged Bonds</span>
            <Database className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
            {data.summary.totalBonds}
          </div>
          <div className="mt-1 text-xs text-slate-400 flex items-center justify-between">
            <span>Synthetic + Custom</span>
            <button
              type="button"
              onClick={() => onNavigate('details')}
              className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-0.5"
            >
              View book <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Valuations Logged</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
            {data.summary.totalCalculations}
          </div>
          <div className="mt-1 text-xs text-emerald-400 tabular-nums">
            {data.summary.successCount} succeeded
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg Processing Time</span>
            <Clock className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums font-mono text-white">
            {data.summary.averageProcessingTimeMs.toFixed(3)} ms
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
            p95: {data.summary.p95ProcessingTimeMs.toFixed(3)} ms
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Errors & Warnings</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                data.summary.errorCount > 0 ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
            {data.summary.errorCount} / {data.summary.warningCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            <span className="text-rose-400">{data.summary.errorCount} errors</span> ·{' '}
            <span className="text-amber-300">{data.summary.warningCount} warnings</span>
          </div>
        </div>
      </div>

      {/* Charts Row: Yield Curve & Calculation Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-xl border border-navy-700 bg-navy-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {primaryCurve ? primaryCurve.name : 'Benchmark Yield Curve'}
              </h3>
              <p className="text-xs text-slate-400">
                As of {primaryCurve?.asOfDate ?? '—'} · Tenor term structure (%)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <SyntheticBadge />
              <button
                type="button"
                onClick={() => onNavigate('market-data')}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Manage Curves →
              </button>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="tenor" stroke="#94A3B8" tick={{ fontSize: 11 }} />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fontSize: 11 }}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `${v.toFixed(2)}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1120',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v.toFixed(3)}%`, 'Zero/Par Yield']}
                />
                <Line
                  type="monotone"
                  dataKey="ratePct"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#38BDF8' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Calculation Activity</h3>
              <p className="text-xs text-slate-400">Executions by engine mode</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calculator')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              Open Pricer →
            </button>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.activityByType} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="type" stroke="#94A3B8" tick={{ fontSize: 10 }} />
                <YAxis stroke="#94A3B8" tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1120',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t border-navy-700 space-y-1.5 text-xs">
            {data.marketObservations.slice(0, 4).map((obs) => (
              <div key={obs._id} className="flex items-center justify-between text-slate-300">
                <span className="truncate pr-2">{obs.name.replace(' (Synthetic)', '')}</span>
                <span className="font-mono tabular-nums text-sky-300 shrink-0">
                  {obs.unit === 'DECIMAL_RATE' ? formatPct(obs.value, 2) : `${obs.value} bps`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Valuations & Errors/Warnings */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-xl border border-navy-700 bg-navy-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-navy-700 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Recent Valuations</h3>
              <p className="text-xs text-slate-400">Latest deterministic runs persisted in MongoDB</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              Full History →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-950/60 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-medium">Bond</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 font-medium text-right">Clean Price</th>
                  <th className="px-4 py-3 font-medium text-right">YTM</th>
                  <th className="px-4 py-3 font-medium text-center">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800">
                {data.recentValuations.map((log) => {
                  const out = log.outputSnapshot as {
                    cleanPrice?: number;
                    currency?: string;
                    yieldToMaturity?: number;
                    pricingStatus?: 'PAR' | 'PREMIUM' | 'DISCOUNT' | 'MATURED';
                  };
                  return (
                    <tr
                      key={log._id}
                      onClick={() => {
                        if (log.bondId) {
                          onInspectBond(log.bondId);
                        } else {
                          onNavigate('history');
                        }
                      }}
                      className="hover:bg-navy-800/60 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-slate-200 max-w-[220px] truncate">
                        {log.bondName}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">{log.calculationType}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                        {out.cleanPrice !== undefined
                          ? formatMoney(out.cleanPrice, out.currency ?? 'INR', 2)
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-sky-300">
                        {out.yieldToMaturity !== undefined
                          ? formatPct(out.yieldToMaturity, 3)
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {out.pricingStatus ? (
                          <PricingStatusBadge status={out.pricingStatus} />
                        ) : (
                          <LogStatusBadge status={log.status} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-400">
                        {log.processingTimeMs.toFixed(3)} ms
                      </td>
                    </tr>
                  );
                })}
                {data.recentValuations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No valuations logged yet. Run a calculation in the Bond Calculator.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-navy-700">
            <h3 className="text-sm font-semibold text-white">Errors & Warnings Feed</h3>
            <p className="text-xs text-slate-400">Validation rejects & edge-condition flags</p>
          </div>
          <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-80">
            {data.errorsAndWarnings.map((item) => (
              <div
                key={item._id}
                className={`p-3 rounded-lg border text-xs ${
                  item.status === 'ERROR'
                    ? 'bg-rose-500/5 border-rose-500/25 text-rose-200'
                    : 'bg-amber-500/5 border-amber-500/25 text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-semibold truncate">{item.bondName}</span>
                  <LogStatusBadge status={item.status} />
                </div>
                <div className="text-[11px] opacity-90">
                  {item.errorMessage ?? item.warnings.join('; ')}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  {formatDateTime(item.createdAt)}
                </div>
              </div>
            ))}
            {data.errorsAndWarnings.length === 0 && (
              <div className="text-xs text-slate-400 py-6 text-center">
                No errors or warnings recorded. All recent calculations passed cleanly.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
