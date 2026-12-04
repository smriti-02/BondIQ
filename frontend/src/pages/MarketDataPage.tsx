import { useEffect, useState } from 'react';
import { AlertTriangle, Plus, Trash2, Upload } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { SyntheticBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Field';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useTheme } from '../contexts/ThemeContext';
import type { MarketCurveRecord, MarketObservationRecord } from '../types/api';
import { formatPct } from '../utils/format';

export function MarketDataPage() {
  const { chartPalette } = useTheme();
  const [curves, setCurves] = useState<MarketCurveRecord[]>([]);
  const [observations, setObservations] = useState<MarketObservationRecord[]>([]);
  const [selectedCurveId, setSelectedCurveId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Upload curve form
  const [curveName, setCurveName] = useState('Custom Corporate AA Curve (Synthetic)');
  const [curveCurrency, setCurveCurrency] = useState('INR');
  const [curveType, setCurveType] = useState<'SOVEREIGN' | 'CORPORATE' | 'SWAP'>('CORPORATE');
  const [asOfDate, setAsOfDate] = useState('2025-05-19');
  const [pointsText, setPointsText] = useState(
    '0.5, 6M, 0.068\n1, 1Y, 0.071\n3, 3Y, 0.075\n5, 5Y, 0.0785\n10, 10Y, 0.0825'
  );

  // Add observation form
  const [obsType, setObsType] = useState<'BENCHMARK_RATE' | 'CREDIT_SPREAD' | 'MARKET_SPREAD'>(
    'CREDIT_SPREAD'
  );
  const [obsName, setObsName] = useState('Custom AA- 5Y Spread (Synthetic)');
  const [obsCurrency, setObsCurrency] = useState('INR');
  const [obsRating, setObsRating] = useState('AA-');
  const [obsTenorLabel, setObsTenorLabel] = useState('5Y');
  const [obsTenorYears, setObsTenorYears] = useState('5');
  const [obsValue, setObsValue] = useState('165');
  const [obsUnit, setObsUnit] = useState<'DECIMAL_RATE' | 'BPS'>('BPS');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, oRes] = await Promise.all([api.listCurves(), api.listObservations()]);
      setCurves(cRes.curves);
      setObservations(oRes.observations);
      if (cRes.curves.length > 0 && !cRes.curves.some((c) => c._id === selectedCurveId)) {
        setSelectedCurveId(cRes.curves[0]!._id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load market data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadCurve = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const points = pointsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [yearsStr, labelStr, rateStr] = line.split(',').map((s) => s.trim());
          return {
            tenorYears: Number(yearsStr),
            tenorLabel: labelStr || `${yearsStr}Y`,
            rate: Number(rateStr),
          };
        });
      const created = await api.createCurve({
        name: curveName,
        currency: curveCurrency,
        curveType,
        asOfDate,
        points,
      });
      await loadAll();
      setSelectedCurveId(created.curve._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload curve');
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createObservation({
        observationType: obsType,
        name: obsName,
        currency: obsCurrency,
        rating: obsRating || undefined,
        tenorLabel: obsTenorLabel,
        tenorYears: Number(obsTenorYears),
        value: Number(obsValue),
        unit: obsUnit,
        observedAt: new Date().toISOString(),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record observation');
    }
  };

  if (loading && curves.length === 0) {
    return <LoadingState message="Loading synthetic yield curves and benchmarks..." />;
  }

  const selectedCurve = curves.find((c) => c._id === selectedCurveId) ?? curves[0];
  const chartData =
    selectedCurve?.points.map((p) => ({
      tenor: p.tenorLabel,
      ratePct: Number((p.rate * 100).toFixed(4)),
    })) ?? [];

  return (
    <div className="space-y-6">
      <Card className="p-4 bg-warning-soft border-warning/30 flex items-start gap-3 text-sm text-warning">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <strong>Synthetic & Sample Market Data Notice:</strong> All pre-seeded yield curves,
          benchmark policy rates, and credit spreads are synthetic reference datasets created for
          deterministic testing. Uploaded curves and observations remain isolated to your account.
        </div>
      </Card>

      {error && <ErrorState message={error} />}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Yield Curves ({curves.length})</CardTitle>
              <CardDescription>
                Term-structure reference curves for spread-adjusted bond pricing
              </CardDescription>
            </div>
            <SyntheticBadge />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select yield curve"
                value={selectedCurveId}
                onChange={(e) => setSelectedCurveId(e.target.value)}
                className="flex-1 h-[42px] rounded-lg border border-line bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {curves.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.currency} · {c.curveType})
                  </option>
                ))}
              </select>
              {selectedCurve && !selectedCurve.isSharedSample && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void api.deleteCurve(selectedCurve._id).then(loadAll)}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </Button>
              )}
            </div>

            {selectedCurve && (
              <>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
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
                      />
                      <Line
                        type="monotone"
                        dataKey="ratePct"
                        name="Yield (%)"
                        stroke={chartPalette.primary}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: chartPalette.primary }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-sm">
                  {selectedCurve.points.map((pt) => (
                    <div
                      key={pt.tenorLabel}
                      className="p-3 rounded-lg border border-line bg-surface-muted flex items-center justify-between"
                    >
                      <span className="font-mono text-ink-muted">{pt.tenorLabel}</span>
                      <span className="font-mono font-semibold text-accent">
                        {formatPct(pt.rate, 2)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Upload Custom Yield Curve</CardTitle>
              <CardDescription>Saved privately to your user account</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleUploadCurve(e)} className="space-y-3.5">
              <Input
                label="Curve Name"
                required
                value={curveName}
                onChange={(e) => setCurveName(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-2.5">
                <Input
                  label="Currency"
                  maxLength={3}
                  className="font-mono"
                  value={curveCurrency}
                  onChange={(e) => setCurveCurrency(e.target.value.toUpperCase())}
                />
                <Select
                  label="Type"
                  value={curveType}
                  onChange={(e) =>
                    setCurveType(e.target.value as 'SOVEREIGN' | 'CORPORATE' | 'SWAP')
                  }
                >
                  <option value="SOVEREIGN">Sovereign</option>
                  <option value="CORPORATE">Corporate</option>
                  <option value="SWAP">Swap</option>
                </Select>
                <Input
                  label="As-Of Date"
                  type="date"
                  className="font-mono"
                  value={asOfDate}
                  onChange={(e) => setAsOfDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-ink">
                  Points (tenorYears, tenorLabel, decimalRate)
                </label>
                <textarea
                  rows={5}
                  value={pointsText}
                  onChange={(e) => setPointsText(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface p-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <Button type="submit" className="w-full">
                <Upload className="w-4 h-4" />
                Save Yield Curve
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Observations Table & Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-8 overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Timestamped Market Observations ({observations.length})</CardTitle>
              <CardDescription>
                Benchmark policy rates, credit rating spreads, and liquidity spreads
              </CardDescription>
            </div>
            <SyntheticBadge />
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Observation</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Tenor / Rating</th>
                  <th className="px-4 py-3 font-medium text-right">Value</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {observations.map((obs) => (
                  <tr key={obs._id} className="hover:bg-surface-muted/60">
                    <td className="px-4 py-3 font-medium text-ink">{obs.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                      {obs.observationType}
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-ink-muted">
                      {obs.currency} · {obs.tenorLabel}
                      {obs.rating ? ` · ${obs.rating}` : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-accent">
                      {obs.unit === 'DECIMAL_RATE'
                        ? formatPct(obs.value, 2)
                        : `${obs.value} bps`}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!obs.isSharedSample ? (
                        <button
                          type="button"
                          aria-label={`Delete ${obs.name}`}
                          onClick={() => void api.deleteObservation(obs._id).then(loadAll)}
                          className="p-1.5 rounded-lg text-negative hover:bg-negative-soft"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-xs text-ink-muted">Shared</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <div>
              <CardTitle>Add Market Observation</CardTitle>
              <CardDescription>Private observation saved to your account</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleAddObservation(e)} className="space-y-3.5">
              <Select
                label="Category"
                value={obsType}
                onChange={(e) =>
                  setObsType(
                    e.target.value as 'BENCHMARK_RATE' | 'CREDIT_SPREAD' | 'MARKET_SPREAD'
                  )
                }
              >
                <option value="BENCHMARK_RATE">Benchmark Rate</option>
                <option value="CREDIT_SPREAD">Credit Spread</option>
                <option value="MARKET_SPREAD">Market Liquidity Spread</option>
              </Select>
              <Input
                label="Observation Name"
                required
                value={obsName}
                onChange={(e) => setObsName(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="CCY"
                  maxLength={3}
                  className="font-mono"
                  value={obsCurrency}
                  onChange={(e) => setObsCurrency(e.target.value.toUpperCase())}
                />
                <Input
                  label="Rating"
                  className="font-mono"
                  value={obsRating}
                  onChange={(e) => setObsRating(e.target.value)}
                />
                <Input
                  label="Tenor"
                  className="font-mono"
                  value={obsTenorLabel}
                  onChange={(e) => setObsTenorLabel(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Years"
                  type="number"
                  step="any"
                  className="font-mono"
                  value={obsTenorYears}
                  onChange={(e) => setObsTenorYears(e.target.value)}
                />
                <Input
                  label="Value"
                  type="number"
                  step="any"
                  className="font-mono"
                  value={obsValue}
                  onChange={(e) => setObsValue(e.target.value)}
                />
                <Select
                  label="Unit"
                  value={obsUnit}
                  onChange={(e) => setObsUnit(e.target.value as 'DECIMAL_RATE' | 'BPS')}
                >
                  <option value="BPS">bps</option>
                  <option value="DECIMAL_RATE">rate</option>
                </Select>
              </div>
              <Button type="submit" variant="secondary" className="w-full">
                <Plus className="w-4 h-4" />
                Record Observation
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
