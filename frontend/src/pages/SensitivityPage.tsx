import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Field';
import { MetricCard } from '../components/ui/MetricCard';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useTheme } from '../contexts/ThemeContext';
import type {
  BondRecord,
  DemandElasticityConfig,
  DemandElasticityResult,
  SensitivityAnalysisResult,
} from '../types/api';
import { formatMoney, formatNum, formatPct } from '../utils/format';

export function SensitivityPage({ selectedBondId }: { selectedBondId: string | null }) {
  const { chartPalette } = useTheme();
  const [bonds, setBonds] = useState<BondRecord[]>([]);
  const [activeBondId, setActiveBondId] = useState('');
  const [shockRangeBps, setShockRangeBps] = useState(200);
  const [customShockBps, setCustomShockBps] = useState(100);
  const [sens, setSens] = useState<SensitivityAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Separate Demand Elasticity State
  const [demandMode, setDemandMode] = useState<DemandElasticityConfig['mode']>('CONSTANT_ELASTICITY');
  const [elasticityCoeff, setElasticityCoeff] = useState('-1.35');
  const [baseQuantity, setBaseQuantity] = useState('1000');
  const [observationsText, setObservationsText] = useState(
    '9400, 1180\n9700, 1090\n10000, 1000\n10300, 920\n10600, 845'
  );
  const [demandResult, setDemandResult] = useState<DemandElasticityResult | null>(null);
  const [demandError, setDemandError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listBonds()
      .then((res) => {
        const list = res.bonds.map((b) => b.bond);
        setBonds(list);
        const preferred =
          selectedBondId && list.some((b) => b._id === selectedBondId)
            ? selectedBondId
            : list[0]?._id ?? '';
        setActiveBondId(preferred);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load bonds'));
  }, [selectedBondId]);

  const activeBond = bonds.find((b) => b._id === activeBondId);

  useEffect(() => {
    if (!activeBond) return;
    setLoading(true);
    setError(null);
    const shocks = Array.from(
      new Set([
        -shockRangeBps,
        -Math.round(shockRangeBps / 2),
        -50,
        -25,
        0,
        25,
        50,
        customShockBps,
        Math.round(shockRangeBps / 2),
        shockRangeBps,
      ])
    ).sort((a, b) => a - b);

    api
      .analyzeSensitivity({
        bond: {
          id: activeBond._id,
          name: activeBond.name,
          faceValue: activeBond.faceValue,
          couponRate: activeBond.couponRate,
          issueDate: activeBond.issueDate,
          settlementDate: activeBond.settlementDate,
          maturityDate: activeBond.maturityDate,
          firstCouponDate: activeBond.firstCouponDate,
          lastCouponDate: activeBond.lastCouponDate,
          couponFrequency: activeBond.couponFrequency,
          currency: activeBond.currency,
          dayCountConvention: activeBond.dayCountConvention,
          paymentCalendar: activeBond.paymentCalendar,
          businessDayConvention: activeBond.businessDayConvention,
          compounding: activeBond.compounding,
          compoundingFrequency: activeBond.compoundingFrequency,
          marketYield: activeBond.marketYield,
        },
        shocksBps: shocks,
        curveSteps: 30,
      })
      .then((res) => setSens(res.sensitivity))
      .catch((err) => setError(err instanceof Error ? err.message : 'Sensitivity failed'))
      .finally(() => setLoading(false));
  }, [activeBond, shockRangeBps, customShockBps]);

  const runDemandModel = async () => {
    if (!sens) return;
    setDemandError(null);
    try {
      const obs =
        demandMode === 'CALIBRATED_LOG_LOG'
          ? observationsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l) => {
                const [p, q] = l.split(',').map((s) => Number(s.trim()));
                return { price: p ?? 0, quantity: q ?? 0 };
              })
          : undefined;

      const res = await api.modelDemandElasticity({
        mode: demandMode,
        basePrice: sens.baseValuation.cleanPrice,
        baseQuantity: Number(baseQuantity),
        elasticityCoefficient: Number(elasticityCoeff),
        observations: obs,
      });
      setDemandResult(res.demandElasticity);
    } catch (err) {
      setDemandError(err instanceof Error ? err.message : 'Demand calibration failed');
    }
  };

  useEffect(() => {
    if (sens) {
      void runDemandModel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sens?.baseValuation.cleanPrice, demandMode]);

  if (loading && !sens) {
    return <LoadingState message="Computing interest-rate sensitivity scenarios..." />;
  }
  if (error) {
    return <ErrorState message={error} />;
  }
  if (!sens) return null;

  const customScenario =
    sens.scenarios.find((s) => s.shockBps === customShockBps) ?? sens.scenarios[0];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <Select
              label="Bond to Stress-Test"
              value={activeBondId}
              onChange={(e) => setActiveBondId(e.target.value)}
            >
              {bonds.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.currency} · Yield {formatPct(b.marketYield, 2)})
                </option>
              ))}
            </Select>
          </div>
          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="shock-range" className="block text-[13px] font-medium text-ink">
              Shock Range (±{shockRangeBps} bps)
            </label>
            <input
              id="shock-range"
              type="range"
              min={50}
              max={500}
              step={50}
              value={shockRangeBps}
              onChange={(e) => setShockRangeBps(Number(e.target.value))}
              className="w-full h-[42px] accent-accent"
            />
          </div>
          <div className="md:col-span-3">
            <Input
              label="Focus Shock (bps)"
              type="number"
              className="font-mono"
              value={customShockBps}
              onChange={(e) => setCustomShockBps(Number(e.target.value))}
            />
          </div>
        </div>
      </Card>

      {/* Plain-Language Interpretation + Key Sensitivity Cards */}
      {customScenario && (
        <Card className="p-5 bg-accent-soft border-accent/25 flex items-start gap-3">
          <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
          <div className="text-sm text-ink leading-relaxed">
            <strong>What this means:</strong> At a base dirty price of{' '}
            <span className="font-mono font-semibold">
              {formatMoney(sens.baseValuation.dirtyPrice, sens.baseValuation.currency, 2)}
            </span>
            , a{' '}
            <span className="font-mono font-semibold">
              {customScenario.shockBps >= 0
                ? `+${customScenario.shockBps}`
                : customScenario.shockBps}{' '}
              bps
            </span>{' '}
            ({(customScenario.shockBps / 100).toFixed(2)}%) shift in market yield moves the
            estimated price to{' '}
            <span className="font-mono font-semibold">
              {formatMoney(customScenario.dirtyPrice, sens.baseValuation.currency, 2)}
            </span>{' '}
            (
            <span
              className={`font-mono font-semibold ${
                customScenario.priceChangePercent >= 0 ? 'text-positive' : 'text-negative'
              }`}
            >
              {customScenario.priceChangePercent >= 0 ? '+' : ''}
              {customScenario.priceChangePercent.toFixed(2)}%
            </span>
            ). Modified duration ({formatNum(sens.modifiedDuration, 2)}) drives the linear slope,
            while convexity ({formatNum(sens.convexity, 2)}) captures curvature.
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard
          label="Base Dirty Price"
          value={formatMoney(sens.baseValuation.dirtyPrice, sens.baseValuation.currency, 2)}
        />
        <MetricCard
          label="Yield Change"
          value={`${customShockBps >= 0 ? '+' : ''}${customShockBps} bps`}
        />
        <MetricCard
          label="Estimated Price"
          value={
            customScenario
              ? formatMoney(customScenario.dirtyPrice, sens.baseValuation.currency, 2)
              : '—'
          }
        />
        <MetricCard
          label="% Price Change"
          value={
            customScenario
              ? `${customScenario.priceChangePercent >= 0 ? '+' : ''}${customScenario.priceChangePercent.toFixed(2)}%`
              : '—'
          }
          valueClassName={
            (customScenario?.priceChangePercent ?? 0) >= 0 ? 'text-positive' : 'text-negative'
          }
        />
        <MetricCard label="Modified Duration" value={formatNum(sens.modifiedDuration, 2)} />
        <MetricCard label="Convexity" value={formatNum(sens.convexity, 2)} />
      </div>

      {/* Price-vs-Yield Chart */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Price-versus-Yield Curve</CardTitle>
            <CardDescription>
              Exact revaluation across market yields ({sens.baseValuation.currency})
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={sens.priceYieldCurve}
                margin={{ top: 10, right: 20, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                <XAxis
                  dataKey="yieldPercent"
                  stroke={chartPalette.axis}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v: number) => `${v.toFixed(1)}%`}
                />
                <YAxis stroke={chartPalette.axis} tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartPalette.tooltipBg,
                    border: `1px solid ${chartPalette.tooltipBorder}`,
                    color: chartPalette.tooltipText,
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                  labelFormatter={(v: number) => `Yield: ${Number(v).toFixed(2)}%`}
                />
                <ReferenceLine
                  x={Number((sens.baseValuation.marketYield * 100).toFixed(4))}
                  stroke={chartPalette.accent}
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="cleanPrice"
                  name="Clean Price"
                  stroke={chartPalette.primary}
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="dirtyPrice"
                  name="Dirty Price"
                  stroke={chartPalette.secondary}
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Scenarios Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>Yield Shock Scenarios</CardTitle>
            <CardDescription>Exact DCF prices vs Duration & Convexity approximations</CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Yield Shock</th>
                <th className="px-4 py-3 font-medium text-right">New Yield</th>
                <th className="px-4 py-3 font-medium text-right">Estimated Price</th>
                <th className="px-4 py-3 font-medium text-right">Price Change (%)</th>
                <th className="px-4 py-3 font-medium text-right">Duration + Convexity Approx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sens.scenarios.map((s) => (
                <tr
                  key={s.shockBps}
                  className={s.shockBps === 0 ? 'bg-accent-soft/50 font-medium' : 'hover:bg-surface-muted/60'}
                >
                  <td className="px-4 py-3 font-mono text-ink">
                    {s.shockBps > 0 ? `+${s.shockBps}` : s.shockBps} bps
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-muted">
                    {s.shockedYieldPercent.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                    {formatMoney(s.dirtyPrice, sens.baseValuation.currency, 2)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono tabular-nums font-medium ${
                      s.priceChangePercent > 0
                        ? 'text-positive'
                        : s.priceChangePercent < 0
                          ? 'text-negative'
                          : 'text-ink-muted'
                    }`}
                  >
                    {s.priceChangePercent >= 0 ? '+' : ''}
                    {s.priceChangePercent.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-muted">
                    {formatMoney(s.durationConvexityApproxPrice, sens.baseValuation.currency, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Separate Demand Elasticity Explorer */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Investor Demand Elasticity Explorer (Separate Economic Model)</CardTitle>
            <CardDescription>
              Models investor quantity demanded (%ΔQ / %ΔP) under explicit assumptions — distinct
              from interest-rate duration (dP/dy)
            </CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void runDemandModel()}>
            Recalibrate Model
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <Select
              label="Elasticity Specification"
              value={demandMode}
              onChange={(e) => setDemandMode(e.target.value as DemandElasticityConfig['mode'])}
            >
              <option value="CONSTANT_ELASTICITY">Constant Isoelastic Q = Q0·(P/P0)^Ed</option>
              <option value="LINEAR">Local Linear Demand</option>
              <option value="CALIBRATED_LOG_LOG">Log-Log OLS from Observations</option>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Base Quantity"
                type="number"
                className="font-mono"
                value={baseQuantity}
                onChange={(e) => setBaseQuantity(e.target.value)}
              />
              {demandMode !== 'CALIBRATED_LOG_LOG' && (
                <Input
                  label="Elasticity (E_d)"
                  type="number"
                  step="0.05"
                  className="font-mono"
                  value={elasticityCoeff}
                  onChange={(e) => setElasticityCoeff(e.target.value)}
                />
              )}
            </div>
            {demandMode === 'CALIBRATED_LOG_LOG' && (
              <div className="space-y-1.5">
                <label className="block text-[13px] font-medium text-ink">
                  Observations (price, quantity)
                </label>
                <textarea
                  rows={4}
                  value={observationsText}
                  onChange={(e) => setObservationsText(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface p-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
            )}
            {demandError && <p className="text-xs text-negative">{demandError}</p>}
            {demandResult && (
              <div className="p-3.5 rounded-lg border border-line bg-surface-muted text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Effective Elasticity (E_d)</span>
                  <span className="font-mono font-semibold text-accent">
                    {demandResult.calibratedElasticity}
                  </span>
                </div>
                {demandResult.rSquared !== null && (
                  <div className="flex justify-between">
                    <span className="text-ink-muted">OLS R²</span>
                    <span className="font-mono text-positive">{demandResult.rSquared}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 h-64">
            {demandResult && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={demandResult.points} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="price" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
                  <YAxis stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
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
                    dataKey="estimatedQuantity"
                    name="Estimated Quantity"
                    stroke={chartPalette.accent}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
