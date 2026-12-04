import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, ArrowUpDown, Calculator } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { PricingStatusBadge, SyntheticBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { MetricCard } from '../components/ui/MetricCard';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useTheme } from '../contexts/ThemeContext';
import type { BondInput, BondWithValuation } from '../types/api';
import { formatMoney, formatNum, formatPct, formatReadableDate } from '../utils/format';

type ChartView = 'COUPON_VS_PRINCIPAL' | 'PV_COMPARISON' | 'CUMULATIVE';
type ScheduleSortKey = 'periodIndex' | 'paymentDate' | 'totalCashFlow' | 'presentValue';

export function BondDetailsPage({
  selectedBondId,
  onSelectBond,
  onOpenInCalculator,
}: {
  selectedBondId: string | null;
  onSelectBond: (id: string) => void;
  onOpenInCalculator: (bond: BondInput) => void;
}) {
  const { id: routeId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { chartPalette } = useTheme();

  const [allBonds, setAllBonds] = useState<BondWithValuation[]>([]);
  const [data, setData] = useState<BondWithValuation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartView, setChartView] = useState<ChartView>('COUPON_VS_PRINCIPAL');
  const [sortKey, setSortKey] = useState<ScheduleSortKey>('periodIndex');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const targetId = routeId ?? selectedBondId;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    api
      .listBonds()
      .then(async (listRes) => {
        if (!active) return;
        setAllBonds(listRes.bonds);
        const resolvedId = targetId ?? listRes.bonds[0]?.bond._id;
        if (!resolvedId) {
          setData(null);
          return;
        }
        onSelectBond(resolvedId);
        const detail = await api.getBond(resolvedId);
        if (!active) return;
        setData(detail);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load bond details');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetId, onSelectBond]);

  const sortedSchedule = useMemo(() => {
    if (!data) return [];
    const copy = [...data.valuation.schedule.cashFlows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'periodIndex') cmp = a.periodIndex - b.periodIndex;
      else if (sortKey === 'paymentDate') cmp = a.paymentDate.localeCompare(b.paymentDate);
      else if (sortKey === 'totalCashFlow') cmp = a.totalCashFlow - b.totalCashFlow;
      else if (sortKey === 'presentValue') cmp = (a.presentValue ?? 0) - (b.presentValue ?? 0);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [data, sortKey, sortDir]);

  const chartSeries = useMemo(() => {
    if (!data) return [];
    let runningTotal = 0;
    return data.valuation.schedule.cashFlows.map((cf) => {
      runningTotal += cf.totalCashFlow;
      return {
        label: cf.paymentDate.slice(0, 7),
        fullDate: cf.paymentDate,
        Coupon: cf.couponAmount,
        Principal: cf.principalAmount,
        Total: cf.totalCashFlow,
        PresentValue: cf.presentValue ?? 0,
        Cumulative: Number(runningTotal.toFixed(2)),
      };
    });
  }, [data]);

  if (loading && !data) {
    return <LoadingState message="Loading bond specification and payment schedule..." />;
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error ?? 'Bond not found'}
        onRetry={() => navigate('/app/catalogue')}
      />
    );
  }

  const { bond, valuation } = data;

  const toggleSort = (key: ScheduleSortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Back + Quick Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/app/catalogue"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Bond Catalogue
        </Link>

        <div className="flex items-center gap-2">
          <label htmlFor="detail-bond-switch" className="text-xs font-medium text-ink-muted">
            Switch Bond:
          </label>
          <select
            id="detail-bond-switch"
            value={bond._id}
            onChange={(e) => {
              onSelectBond(e.target.value);
              navigate(`/app/bonds/${e.target.value}`);
            }}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none max-w-[260px]"
          >
            {allBonds.map((b) => (
              <option key={b.bond._id} value={b.bond._id}>
                {b.bond.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Redesigned Uncrowded Editorial Bond Header */}
      <Card className="p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <PricingStatusBadge status={valuation.pricingStatus} />
              {bond.isSynthetic && <SyntheticBadge />}
              <span className="text-xs font-mono text-ink-muted">
                {bond.currency} · Rating {bond.rating}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {bond.name}
            </h2>
            <p className="text-sm sm:text-base text-ink-muted">
              {bond.issuer} · {bond.sector}
              {bond.isin ? ` · ISIN ${bond.isin}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              onClick={() => {
                onOpenInCalculator({
                  name: bond.name,
                  issuer: bond.issuer,
                  faceValue: bond.faceValue,
                  couponRate: bond.couponRate,
                  issueDate: bond.issueDate,
                  settlementDate: bond.settlementDate,
                  maturityDate: bond.maturityDate,
                  firstCouponDate: bond.firstCouponDate,
                  couponFrequency: bond.couponFrequency,
                  currency: bond.currency,
                  dayCountConvention: bond.dayCountConvention,
                  paymentCalendar: bond.paymentCalendar,
                  businessDayConvention: bond.businessDayConvention,
                  compounding: bond.compounding,
                  marketYield: bond.marketYield,
                });
                navigate('/app/calculator');
              }}
            >
              <Calculator className="w-4 h-4" />
              Open in Calculator
            </Button>
            <Button
              onClick={() => {
                onSelectBond(bond._id);
                navigate('/app/sensitivity');
              }}
            >
              <Activity className="w-4 h-4" />
              Analyze Sensitivity
            </Button>
          </div>
        </div>
      </Card>

      {/* Primary Valuation Hierarchy (3 Hero Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          emphasis="primary"
          label="Clean Price (Quoted)"
          value={formatMoney(valuation.cleanPrice, bond.currency, 2)}
          description={`Exact: ${formatMoney(valuation.cleanPrice, bond.currency, 4)} · ${valuation.pricePercentOfPar.toFixed(2)}% of par`}
        />
        <MetricCard
          emphasis="primary"
          label="Dirty Price (Settlement)"
          value={formatMoney(valuation.dirtyPrice, bond.currency, 2)}
          description={`Clean + Accrued (${formatMoney(valuation.accruedInterest, bond.currency, 2)})`}
        />
        <MetricCard
          emphasis="primary"
          label="Yield to Maturity (YTM)"
          value={formatPct(valuation.yieldToMaturity, 2)}
          description={`Exact: ${formatPct(valuation.yieldToMaturity, 4)} · Current yield ${formatPct(valuation.currentYield, 2)}`}
          valueClassName="text-accent"
        />
      </div>

      {/* Secondary Contractual & Risk Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Face Value"
          value={formatMoney(bond.faceValue, bond.currency, 0)}
          description="Principal at maturity"
        />
        <MetricCard
          label="Coupon Rate"
          value={formatPct(bond.couponRate, 2)}
          description={`${bond.couponFrequency.toLowerCase()} schedule`}
        />
        <MetricCard
          label="Accrued Interest"
          value={formatMoney(valuation.accruedInterest, bond.currency, 2)}
          description={`${valuation.accruedDetails.accrualDays}/${valuation.accruedDetails.periodDays} days`}
        />
        <MetricCard
          label="Modified Duration"
          value={`${formatNum(valuation.modifiedDuration, 2)} yrs`}
          description={`Macaulay: ${formatNum(valuation.macaulayDuration, 2)} yrs`}
        />
        <MetricCard
          label="Convexity & DV01"
          value={formatNum(valuation.convexity, 2)}
          description={`DV01: ${formatMoney(valuation.dv01, bond.currency, 2)}`}
        />
      </div>

      {/* Bond Metadata Panel */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-ink mb-4">Contractual Metadata & Conventions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
          <div>
            <div className="text-xs text-ink-muted">Issue Date</div>
            <div className="mt-1 font-medium text-ink">{formatReadableDate(bond.issueDate)}</div>
            <div className="text-xs font-mono text-ink-muted">{bond.issueDate}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">Settlement Date</div>
            <div className="mt-1 font-medium text-ink">
              {formatReadableDate(bond.settlementDate)}
            </div>
            <div className="text-xs font-mono text-ink-muted">{bond.settlementDate}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">Maturity Date</div>
            <div className="mt-1 font-medium text-ink">{formatReadableDate(bond.maturityDate)}</div>
            <div className="text-xs font-mono text-ink-muted">{bond.maturityDate}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">Day-Count Convention</div>
            <div className="mt-1 font-mono font-medium text-ink">{bond.dayCountConvention}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">Payment Frequency</div>
            <div className="mt-1 font-medium text-ink">{bond.couponFrequency}</div>
          </div>
          <div>
            <div className="text-xs text-ink-muted">Holiday Calendar</div>
            <div className="mt-1 font-mono font-medium text-ink">{bond.paymentCalendar}</div>
            <div className="text-xs text-ink-muted">{bond.businessDayConvention}</div>
          </div>
        </div>
      </Card>

      {/* Improved Cash-Flow Visualization */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Cash-Flow & Present Value Visualization</CardTitle>
            <CardDescription>
              Switch views to inspect periodic coupon payments clearly without principal-scale
              distortion
            </CardDescription>
          </div>
          <div className="inline-flex rounded-lg border border-line bg-surface-muted p-0.5 text-xs">
            {[
              { id: 'COUPON_VS_PRINCIPAL' as const, label: 'Coupons vs Principal (Dual Axis)' },
              { id: 'PV_COMPARISON' as const, label: 'Cash Flow vs PV' },
              { id: 'CUMULATIVE' as const, label: 'Cumulative Flow' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartView(tab.id)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  chartView === tab.id
                    ? 'bg-surface text-ink shadow-sm border border-line'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === 'COUPON_VS_PRINCIPAL' ? (
                <ComposedChart
                  data={chartSeries}
                  margin={{ top: 10, right: 20, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="label" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
                  <YAxis
                    yAxisId="coupon"
                    stroke={chartPalette.secondary}
                    tick={{ fontSize: 12 }}
                    label={{
                      value: `Coupons (${bond.currency})`,
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: chartPalette.axis },
                    }}
                  />
                  <YAxis
                    yAxisId="principal"
                    orientation="right"
                    stroke={chartPalette.primary}
                    tick={{ fontSize: 12 }}
                    label={{
                      value: `Principal (${bond.currency})`,
                      angle: 90,
                      position: 'insideRight',
                      style: { fontSize: 11, fill: chartPalette.axis },
                    }}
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
                  <Legend wrapperStyle={{ fontSize: 13 }} />
                  <Bar
                    yAxisId="coupon"
                    dataKey="Coupon"
                    name="Coupon Payment"
                    fill={chartPalette.secondary}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="principal"
                    dataKey="Principal"
                    name="Principal Repayment"
                    fill={chartPalette.primary}
                    radius={[4, 4, 0, 0]}
                  />
                </ComposedChart>
              ) : chartView === 'PV_COMPARISON' ? (
                <BarChart data={chartSeries} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="label" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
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
                  <Legend wrapperStyle={{ fontSize: 13 }} />
                  <Bar dataKey="Total" name="Nominal Cash Flow" fill={chartPalette.tertiary} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="PresentValue" name="Discounted PV" fill={chartPalette.primary} radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={chartSeries} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartPalette.grid} />
                  <XAxis dataKey="label" stroke={chartPalette.axis} tick={{ fontSize: 12 }} />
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
                  <Legend wrapperStyle={{ fontSize: 13 }} />
                  <Area
                    type="monotone"
                    dataKey="Cumulative"
                    name="Cumulative Cash Received"
                    stroke={chartPalette.primary}
                    fill={chartPalette.tertiary}
                    fillOpacity={0.3}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Readable Payment Schedule Table */}
      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>
              Payment Schedule ({valuation.schedule.cashFlows.length} Contractual Periods)
            </CardTitle>
            <CardDescription>
              {valuation.schedule.bondSummary.hasIrregularStub
                ? 'Schedule includes prorated irregular stub period'
                : 'Regular contractual schedule · Final maturity row highlighted'}
            </CardDescription>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
              <tr>
                <th className="px-4 py-3.5 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('paymentDate')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    Payment Date <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('periodIndex')}
                    className="inline-flex items-center gap-1 hover:text-ink"
                  >
                    Period <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-medium text-right">Coupon Payment</th>
                <th className="px-4 py-3.5 font-medium text-right">Principal Repayment</th>
                <th className="px-4 py-3.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalCashFlow')}
                    className="inline-flex items-center gap-1 hover:text-ink ml-auto"
                  >
                    Total Payment <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-medium text-right">Discount Factor</th>
                <th className="px-4 py-3.5 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('presentValue')}
                    className="inline-flex items-center gap-1 hover:text-ink ml-auto"
                  >
                    Present Value <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sortedSchedule.map((cf) => {
                const isMaturity = cf.principalAmount > 0;
                return (
                  <tr
                    key={cf.periodIndex}
                    className={`${
                      isMaturity
                        ? 'bg-accent-soft/50 font-medium'
                        : cf.isFuture
                          ? 'hover:bg-surface-muted/60'
                          : 'opacity-55 bg-surface-muted/40'
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-ink">{formatReadableDate(cf.paymentDate)}</div>
                      <div className="text-xs font-mono text-ink-muted">{cf.paymentDate}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-ink">#{cf.periodIndex}</span>
                      {cf.isStub && (
                        <span className="ml-2 px-2 py-0.5 rounded text-xs bg-warning-soft text-warning">
                          {cf.stubType}
                        </span>
                      )}
                      {isMaturity && (
                        <span className="ml-2 px-2 py-0.5 rounded text-xs bg-accent text-accent-fg">
                          Maturity
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink">
                      {formatMoney(cf.couponAmount, bond.currency, 2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-positive">
                      {cf.principalAmount > 0
                        ? formatMoney(cf.principalAmount, bond.currency, 2)
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-ink">
                      {formatMoney(cf.totalCashFlow, bond.currency, 2)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink-muted">
                      {cf.discountFactor !== undefined ? cf.discountFactor.toFixed(6) : 'Settled'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-medium text-accent">
                      {cf.presentValue !== undefined
                        ? formatMoney(cf.presentValue, bond.currency, 2)
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
