import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock,
  FolderKanban,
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
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { MetricCard } from '../components/ui/MetricCard';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { useTheme } from '../contexts/ThemeContext';
import type { DashboardAnalyticsResponse } from '../types/api';
import { formatDateTime, formatMoney, formatPct } from '../utils/format';

export function OverviewPage() {
  const { chartPalette } = useTheme();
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
      setError(err instanceof Error ? err.message : 'Unable to load workspace overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading && !data) {
    return <LoadingState message="Loading your financial workspace overview..." />;
  }

  if (error || !data) {
    return <ErrorState message={error ?? 'Overview unavailable'} onRetry={() => void load()} />;
  }

  const primaryCurve = data.featuredCurves[0];
  const curveData =
    primaryCurve?.points.map((p) => ({
      tenor: p.tenorLabel,
      ratePct: Number((p.rate * 100).toFixed(3)),
    })) ?? [];

  return (
    <div className="space-y-6">
      {/* Editorial Top Banner with Quick Action */}
      <Card className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight text-ink">
            Fixed-Income Overview
          </h2>
          <p className="text-sm sm:text-base text-ink-muted">
            Monitor bond catalogue coverage, synthetic yield benchmarks, and your private valuation
            activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link to="/app/catalogue">
            <Button variant="secondary" size="sm">
              <FolderKanban className="w-4 h-4" />
              Browse Catalogue
            </Button>
          </Link>
          <Link to="/app/calculator">
            <Button size="sm">
              <Calculator className="w-4 h-4" />
              New Valuation
            </Button>
          </Link>
        </div>
      </Card>

      {/* Hierarchical KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          emphasis="primary"
          label="Bonds in Catalogue"
          value={String(data.summary.totalBonds)}
          description="Shared synthetic + your custom bonds"
          icon={<FolderKanban className="w-4 h-4 text-accent" />}
        />
        <MetricCard
          emphasis="primary"
          label="Your Valuations Logged"
          value={String(data.summary.totalCalculations)}
          description={`${data.summary.successCount} succeeded · ${data.summary.errorCount} failed`}
          icon={<Layers className="w-4 h-4 text-positive" />}
        />
        <MetricCard
          label="Average Compute Time"
          value={`${data.summary.averageProcessingTimeMs.toFixed(2)} ms`}
          description={`p95 latency: ${data.summary.p95ProcessingTimeMs.toFixed(2)} ms`}
          icon={<Clock className="w-4 h-4 text-accent" />}
        />
        <MetricCard
          label="Financial Alerts"
          value={`${data.summary.errorCount + data.summary.warningCount}`}
          description={`${data.summary.errorCount} errors · ${data.summary.warningCount} warnings`}
          icon={
            <AlertTriangle
              className={`w-4 h-4 ${
                data.summary.errorCount > 0 ? 'text-negative' : 'text-warning'
              }`}
            />
          }
        />
      </div>

      {/* Market Yield Curve & Benchmarks + Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>{primaryCurve ? primaryCurve.name : 'Market Yield Curve'}</CardTitle>
              <CardDescription>
                As of {primaryCurve?.asOfDate ?? '—'} · Term structure benchmark yields (%)
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <SyntheticBadge />
              <Link
                to="/app/market-data"
                className="text-sm font-medium text-accent hover:underline inline-flex items-center gap-1"
              >
                Market Data <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curveData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="tenor" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
                  <YAxis
                    stroke={chartPalette.axis}
                    tick={{ fontSize: 12 }}
                    domain={['auto', 'auto']}
                    tickFormatter={(v: number) => `${v.toFixed(2)}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartPalette.tooltipBg,
                      border: `1px solid ${chartPalette.tooltipBorder}`,
                      color: chartPalette.tooltipText,
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                    formatter={(v: number) => [`${v.toFixed(3)}%`, 'Yield']}
                  />
                  <Line
                    type="monotone"
                    dataKey="ratePct"
                    stroke={chartPalette.primary}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: chartPalette.primary }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-5 pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.marketObservations.slice(0, 4).map((obs) => (
                <div
                  key={obs._id}
                  className="rounded-lg border border-line bg-surface-muted px-3.5 py-2.5"
                >
                  <div className="text-xs text-ink-muted truncate">
                    {obs.name.replace(' (Synthetic)', '')}
                  </div>
                  <div className="mt-1 text-base font-mono font-semibold tabular-nums text-ink">
                    {obs.unit === 'DECIMAL_RATE' ? formatPct(obs.value, 2) : `${obs.value} bps`}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Calculation Activity</CardTitle>
              <CardDescription>Your runs by valuation mode</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            {data.activityByType.length > 0 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.activityByType}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                    <XAxis dataKey="type" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
                    <YAxis
                      stroke={chartPalette.axis}
                      tick={{ fontSize: 12 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartPalette.tooltipBg,
                        border: `1px solid ${chartPalette.tooltipBorder}`,
                        color: chartPalette.tooltipText,
                        borderRadius: 8,
                        fontSize: 13,
                      }}
                    />
                    <Bar dataKey="count" fill={chartPalette.primary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                title="No activity yet"
                description="Run your first bond pricing or YTM solve in the Calculator to record activity."
                action={
                  <Link to="/app/calculator">
                    <Button size="sm">Open Calculator</Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Valuations & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Recent Valuations</CardTitle>
              <CardDescription>Latest persisted calculations in your workspace</CardDescription>
            </div>
            <Link to="/app/history" className="text-sm font-medium text-accent hover:underline">
              View all history →
            </Link>
          </CardHeader>

          {data.recentValuations.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Your valuation history is empty"
                description="Price any bond from the Catalogue or Bond Calculator to populate your personal audit log."
                action={
                  <Link to="/app/calculator">
                    <Button size="sm">Calculate a Bond</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted border-b border-line text-ink-muted text-[13px]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Bond</th>
                    <th className="px-4 py-3 font-medium">Mode</th>
                    <th className="px-4 py-3 font-medium text-right">Clean Price</th>
                    <th className="px-4 py-3 font-medium text-right">YTM</th>
                    <th className="px-4 py-3 font-medium text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recentValuations.map((log) => {
                    const out = log.outputSnapshot as {
                      cleanPrice?: number;
                      currency?: string;
                      yieldToMaturity?: number;
                      pricingStatus?: 'PAR' | 'PREMIUM' | 'DISCOUNT' | 'MATURED';
                    };
                    return (
                      <tr key={log._id} className="hover:bg-surface-muted/70 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-ink">
                          {log.bondId ? (
                            <Link
                              to={`/app/bonds/${log.bondId}`}
                              className="hover:text-accent hover:underline"
                            >
                              {log.bondName}
                            </Link>
                          ) : (
                            log.bondName
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[13px] text-ink-muted">
                          {log.calculationType}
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
                        <td className="px-4 py-3.5 text-center">
                          {out.pricingStatus ? (
                            <PricingStatusBadge status={out.pricingStatus} />
                          ) : (
                            <LogStatusBadge status={log.status} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Financial Alerts & Warnings</CardTitle>
              <CardDescription>Validation rejects and irregular schedule notes</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 flex-1 overflow-y-auto max-h-96">
            {data.errorsAndWarnings.map((item) => (
              <div
                key={item._id}
                className={`p-3.5 rounded-lg border text-sm ${
                  item.status === 'ERROR'
                    ? 'bg-negative-soft border-negative/25 text-negative'
                    : 'bg-warning-soft border-warning/25 text-warning'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-semibold truncate">{item.bondName}</span>
                  <LogStatusBadge status={item.status} />
                </div>
                <p className="text-[13px] leading-snug">
                  {item.errorMessage ?? item.warnings.join('; ')}
                </p>
                <p className="text-xs opacity-80 mt-1">{formatDateTime(item.createdAt)}</p>
              </div>
            ))}
            {data.errorsAndWarnings.length === 0 && (
              <p className="text-sm text-ink-muted py-6 text-center">
                No alerts or validation errors recorded in your workspace.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
