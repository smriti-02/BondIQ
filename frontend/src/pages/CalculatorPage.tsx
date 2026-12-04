import { useEffect, useState } from 'react';
import { CheckCircle2, Play, Save, Sparkles } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { PricingStatusBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Field';
import { MetricCard } from '../components/ui/MetricCard';
import type {
  BondInput,
  BondValuationResult,
  MarketCurveRecord,
  YtmSolveResult,
} from '../types/api';
import { formatMoney, formatNum, formatPct } from '../utils/format';

type CalcMode = 'PRICE' | 'YTM' | 'CURVE';

interface FormState {
  name: string;
  issuer: string;
  faceValue: string;
  couponRatePct: string;
  issueDate: string;
  settlementDate: string;
  maturityDate: string;
  firstCouponDate: string;
  couponFrequency: BondInput['couponFrequency'];
  currency: string;
  dayCountConvention: BondInput['dayCountConvention'];
  paymentCalendar: BondInput['paymentCalendar'];
  businessDayConvention: NonNullable<BondInput['businessDayConvention']>;
  compounding: NonNullable<BondInput['compounding']>;
  marketYieldPct: string;
  targetPrice: string;
  priceType: 'CLEAN' | 'DIRTY';
  curveId: string;
  creditSpreadBps: string;
  liquiditySpreadBps: string;
}

const DEFAULT_FORM: FormState = {
  name: 'Yubi 5Y 8% Benchmark Bond',
  issuer: 'Yubi Capital Markets',
  faceValue: '10000',
  couponRatePct: '8',
  issueDate: '2025-01-15',
  settlementDate: '2025-01-15',
  maturityDate: '2030-01-15',
  firstCouponDate: '',
  couponFrequency: 'ANNUAL',
  currency: 'INR',
  dayCountConvention: 'ACT/ACT',
  paymentCalendar: 'NONE',
  businessDayConvention: 'UNADJUSTED',
  compounding: 'PERIODIC',
  marketYieldPct: '8',
  targetPrice: '10000',
  priceType: 'CLEAN',
  curveId: '',
  creditSpreadBps: '75',
  liquiditySpreadBps: '15',
};

export function CalculatorPage({
  initialDraft,
  onBondSaved,
}: {
  initialDraft?: Partial<BondInput> | null;
  onBondSaved?: (bondId: string) => void;
}) {
  const [mode, setMode] = useState<CalcMode>('PRICE');
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [curves, setCurves] = useState<MarketCurveRecord[]>([]);
  const [valuation, setValuation] = useState<BondValuationResult | null>(null);
  const [ytmResult, setYtmResult] = useState<YtmSolveResult | null>(null);
  const [curveMeta, setCurveMeta] = useState<{
    curveName: string;
    benchmarkRate: number;
    totalSpreadBps: number;
    allInYield: number;
    remainingTenorYears: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCurves()
      .then((res) => {
        setCurves(res.curves);
        if (res.curves[0]) {
          setForm((prev) => ({ ...prev, curveId: prev.curveId || res.curves[0]!._id }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!initialDraft) return;
    setForm((prev) => ({
      ...prev,
      name: initialDraft.name ?? prev.name,
      issuer: initialDraft.issuer ?? prev.issuer,
      faceValue:
        initialDraft.faceValue !== undefined ? String(initialDraft.faceValue) : prev.faceValue,
      couponRatePct:
        initialDraft.couponRate !== undefined
          ? String(Number((Number(initialDraft.couponRate) * 100).toFixed(6)))
          : prev.couponRatePct,
      issueDate: initialDraft.issueDate ?? prev.issueDate,
      settlementDate: initialDraft.settlementDate ?? prev.settlementDate,
      maturityDate: initialDraft.maturityDate ?? prev.maturityDate,
      firstCouponDate: initialDraft.firstCouponDate ?? '',
      couponFrequency: initialDraft.couponFrequency ?? prev.couponFrequency,
      currency: initialDraft.currency ?? prev.currency,
      dayCountConvention: initialDraft.dayCountConvention ?? prev.dayCountConvention,
      paymentCalendar: initialDraft.paymentCalendar ?? prev.paymentCalendar,
      businessDayConvention: initialDraft.businessDayConvention ?? prev.businessDayConvention,
      compounding: initialDraft.compounding ?? prev.compounding,
      marketYieldPct:
        initialDraft.marketYield !== undefined
          ? String(Number((Number(initialDraft.marketYield) * 100).toFixed(6)))
          : prev.marketYieldPct,
    }));
  }, [initialDraft]);

  const buildBondPayload = (): Omit<BondInput, 'marketYield'> => ({
    name: form.name.trim() || 'Custom Bond',
    issuer: form.issuer.trim() || 'Custom Issuer',
    faceValue: Number(form.faceValue),
    couponRate: Number(form.couponRatePct) / 100,
    issueDate: form.issueDate,
    settlementDate: form.settlementDate,
    maturityDate: form.maturityDate,
    firstCouponDate: form.firstCouponDate.trim() || undefined,
    couponFrequency: form.couponFrequency,
    currency: form.currency.toUpperCase(),
    dayCountConvention: form.dayCountConvention,
    paymentCalendar: form.paymentCalendar,
    businessDayConvention: form.businessDayConvention,
    compounding: form.compounding,
  });

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaveNotice(null);
    setCurveMeta(null);

    try {
      const baseBond = buildBondPayload();
      if (mode === 'PRICE') {
        const res = await api.calculatePrice({
          ...baseBond,
          marketYield: Number(form.marketYieldPct) / 100,
        });
        setValuation(res.valuation);
        setYtmResult(null);
      } else if (mode === 'YTM') {
        const res = await api.solveYtm({
          bond: baseBond,
          targetPrice: Number(form.targetPrice),
          priceType: form.priceType,
        });
        setYtmResult(res.ytm);
        setValuation(res.ytm.valuation);
      } else {
        if (!form.curveId) throw new Error('Select a market yield curve first');
        const res = await api.priceWithCurve({
          bond: baseBond,
          curveId: form.curveId,
          creditSpreadBps: Number(form.creditSpreadBps),
          marketLiquiditySpreadBps: Number(form.liquiditySpreadBps),
        });
        setValuation(res.valuation);
        setYtmResult(null);
        setCurveMeta({
          curveName: res.curveName,
          benchmarkRate: res.benchmarkRate,
          totalSpreadBps: res.totalSpreadBps,
          allInYield: res.allInYield,
          remainingTenorYears: res.remainingTenorYears,
        });
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Calculation failed'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToCatalogue = async () => {
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      const base = buildBondPayload();
      const marketYield = valuation?.marketYield ?? Number(form.marketYieldPct) / 100;
      const created = await api.createBond({ ...base, marketYield });
      setSaveNotice(`Saved "${created.bond.name}" to your private catalogue.`);
      onBondSaved?.(created.bond._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save bond');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Logically Grouped Input Form */}
      <form onSubmit={(e) => void handleCalculate(e)} className="xl:col-span-5 space-y-5">
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-ink">Bond Calculator</h2>
              <p className="text-sm text-ink-muted">40-digit Decimal DCF & YTM workbench</p>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setForm({ ...DEFAULT_FORM, curveId: form.curveId })}
              >
                5Y Par
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm({
                    ...DEFAULT_FORM,
                    name: 'Zero-Coupon 7Y Strip',
                    faceValue: '100000',
                    couponRatePct: '0',
                    issueDate: '2025-01-01',
                    settlementDate: '2025-05-19',
                    maturityDate: '2032-01-01',
                    couponFrequency: 'ZERO',
                    dayCountConvention: 'ACT/365',
                    marketYieldPct: '7.10',
                    curveId: form.curveId,
                  })
                }
              >
                Zero
              </Button>
            </div>
          </div>

          {/* Calculation Mode Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg border border-line bg-surface-muted text-xs sm:text-sm">
            {[
              { id: 'PRICE' as const, label: 'Price from Yield' },
              { id: 'YTM' as const, label: 'Solve YTM' },
              { id: 'CURVE' as const, label: 'Curve + Spread' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`py-2 px-2 rounded-md font-medium transition-colors ${
                  mode === m.id
                    ? 'bg-surface text-ink shadow-sm border border-line'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Group 1: Bond Information */}
          <fieldset className="space-y-3 pt-2 border-t border-line">
            <legend className="text-xs font-semibold uppercase tracking-wider text-accent">
              1. Bond Information
            </legend>
            <Input
              label="Bond Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Face Value"
                tooltip="The principal repaid at maturity (e.g., ₹10,000)."
                type="number"
                step="any"
                required
                className="font-mono"
                value={form.faceValue}
                onChange={(e) => setForm({ ...form, faceValue: e.target.value })}
              />
              <Input
                label="Coupon Rate (%)"
                tooltip="Annual interest rate paid as a percentage of face value."
                type="number"
                step="any"
                required
                className="font-mono"
                value={form.couponRatePct}
                onChange={(e) => setForm({ ...form, couponRatePct: e.target.value })}
              />
            </div>
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="JPY">JPY (¥)</option>
            </Select>
          </fieldset>

          {/* Group 2: Payment Structure */}
          <fieldset className="space-y-3 pt-3 border-t border-line">
            <legend className="text-xs font-semibold uppercase tracking-wider text-accent">
              2. Payment Structure
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Coupon Frequency"
                value={form.couponFrequency}
                onChange={(e) =>
                  setForm({
                    ...form,
                    couponFrequency: e.target.value as BondInput['couponFrequency'],
                  })
                }
              >
                <option value="ANNUAL">Annual (1/yr)</option>
                <option value="SEMIANNUAL">Semiannual (2/yr)</option>
                <option value="QUARTERLY">Quarterly (4/yr)</option>
                <option value="ZERO">Zero-Coupon</option>
              </Select>

              <Select
                label="Day-Count Convention"
                tooltip="Calendar rule determining how interest accrues between coupon dates."
                value={form.dayCountConvention}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dayCountConvention: e.target.value as BondInput['dayCountConvention'],
                  })
                }
              >
                <option value="ACT/ACT">ACT/ACT (ICMA)</option>
                <option value="ACT/ACT_ISDA">ACT/ACT (ISDA)</option>
                <option value="ACT/365">ACT/365 Fixed</option>
                <option value="ACT/360">ACT/360</option>
                <option value="30/360">30/360 (US SIA)</option>
                <option value="30E/360">30E/360 (Eurobond)</option>
              </Select>
            </div>
          </fieldset>

          {/* Group 3: Settlement Details */}
          <fieldset className="space-y-3 pt-3 border-t border-line">
            <legend className="text-xs font-semibold uppercase tracking-wider text-accent">
              3. Settlement & Schedule Dates
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Issue Date"
                type="date"
                required
                className="font-mono"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
              <Input
                label="Settlement Date"
                tooltip="Trade settlement date from which future cash flows are discounted."
                type="date"
                required
                className="font-mono"
                value={form.settlementDate}
                onChange={(e) => setForm({ ...form, settlementDate: e.target.value })}
              />
              <Input
                label="Maturity Date"
                type="date"
                required
                className="font-mono"
                value={form.maturityDate}
                onChange={(e) => setForm({ ...form, maturityDate: e.target.value })}
              />
              <Input
                label="First Coupon (Optional Stub)"
                type="date"
                className="font-mono"
                value={form.firstCouponDate}
                onChange={(e) => setForm({ ...form, firstCouponDate: e.target.value })}
              />
            </div>

            <Select
              label="Holiday Calendar"
              value={form.paymentCalendar}
              onChange={(e) =>
                setForm({
                  ...form,
                  paymentCalendar: e.target.value as BondInput['paymentCalendar'],
                })
              }
            >
              <option value="NONE">NONE (Unadjusted)</option>
              <option value="MUMBAI_IN">MUMBAI_IN</option>
              <option value="NYSE">NYSE</option>
              <option value="LONDON_UK">LONDON_UK</option>
              <option value="TARGET">TARGET</option>
            </Select>
          </fieldset>

          {/* Group 4: Market Assumptions */}
          <fieldset className="space-y-3 pt-3 border-t border-line">
            <legend className="text-xs font-semibold uppercase tracking-wider text-accent">
              4. Market Assumptions
            </legend>
            <Select
              label="Compounding Method"
              value={form.compounding}
              onChange={(e) =>
                setForm({
                  ...form,
                  compounding: e.target.value as NonNullable<BondInput['compounding']>,
                })
              }
            >
              <option value="PERIODIC">Periodic Street Convention</option>
              <option value="CONTINUOUS">Continuous exp(-yT)</option>
            </Select>

            {mode === 'PRICE' && (
              <Input
                label="Market Yield (%)"
                tooltip="Annualized required market return used to discount future cash flows."
                type="number"
                step="any"
                required
                className="font-mono"
                value={form.marketYieldPct}
                onChange={(e) => setForm({ ...form, marketYieldPct: e.target.value })}
              />
            )}

            {mode === 'YTM' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Target Price"
                  type="number"
                  step="any"
                  required
                  className="font-mono"
                  value={form.targetPrice}
                  onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
                />
                <Select
                  label="Price Basis"
                  value={form.priceType}
                  onChange={(e) =>
                    setForm({ ...form, priceType: e.target.value as 'CLEAN' | 'DIRTY' })
                  }
                >
                  <option value="CLEAN">Clean Price</option>
                  <option value="DIRTY">Dirty Price</option>
                </Select>
              </div>
            )}

            {mode === 'CURVE' && (
              <div className="space-y-3">
                <Select
                  label="Synthetic Yield Curve"
                  value={form.curveId}
                  onChange={(e) => setForm({ ...form, curveId: e.target.value })}
                >
                  {curves.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </Select>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Credit Spread (bps)"
                    type="number"
                    step="any"
                    className="font-mono"
                    value={form.creditSpreadBps}
                    onChange={(e) => setForm({ ...form, creditSpreadBps: e.target.value })}
                  />
                  <Input
                    label="Liquidity Spread (bps)"
                    type="number"
                    step="any"
                    className="font-mono"
                    value={form.liquiditySpreadBps}
                    onChange={(e) => setForm({ ...form, liquiditySpreadBps: e.target.value })}
                  />
                </div>
              </div>
            )}
          </fieldset>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-negative/30 bg-negative-soft p-3 text-sm text-negative"
            >
              {error}
            </div>
          )}

          {saveNotice && (
            <div className="rounded-lg border border-positive/30 bg-positive-soft p-3 text-sm text-positive flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button type="submit" className="flex-1" disabled={loading}>
              <Play className="w-4 h-4" />
              {loading ? 'Calculating...' : mode === 'YTM' ? 'Solve YTM' : 'Calculate Valuation'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void handleSaveToCatalogue()}
            >
              <Save className="w-4 h-4" />
              Save Bond
            </Button>
          </div>
        </Card>
      </form>

      {/* Dedicated Valuation Result Section */}
      <div className="xl:col-span-7 space-y-5">
        {!valuation ? (
          <Card className="p-12 text-center space-y-3">
            <Sparkles className="w-9 h-9 text-accent mx-auto" />
            <h3 className="text-xl font-semibold text-ink">Ready for Valuation</h3>
            <p className="text-sm sm:text-base text-ink-muted max-w-md mx-auto">
              Complete the bond parameters on the left and click Calculate Valuation to inspect
              clean/dirty prices, accrued interest reconciliation, and discounted cash flows.
            </p>
          </Card>
        ) : (
          <>
            {curveMeta && (
              <Card className="p-4 bg-accent-soft border-accent/30 text-sm flex flex-wrap justify-between gap-2">
                <span className="font-medium text-ink">
                  {curveMeta.curveName} ({curveMeta.remainingTenorYears.toFixed(2)}Y)
                </span>
                <span className="font-mono text-accent font-semibold">
                  Benchmark {formatPct(curveMeta.benchmarkRate, 2)} + {curveMeta.totalSpreadBps} bps
                  = {formatPct(curveMeta.allInYield, 3)}
                </span>
              </Card>
            )}

            {ytmResult && (
              <Card className="p-4 bg-positive-soft border-positive/30 text-sm flex flex-wrap justify-between gap-2">
                <span className="font-medium text-positive">
                  YTM Solver Converged ({ytmResult.solverMethod}, {ytmResult.iterations} iterations)
                </span>
                <span className="font-mono text-lg font-bold text-positive">
                  {ytmResult.yieldToMaturityPercent.toFixed(4)}%
                </span>
              </Card>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <MetricCard
                emphasis="primary"
                label="Clean Price"
                value={formatMoney(valuation.cleanPrice, valuation.currency, 2)}
                description={`Exact: ${formatMoney(valuation.cleanPrice, valuation.currency, 4)}`}
                icon={<PricingStatusBadge status={valuation.pricingStatus} />}
              />
              <MetricCard
                emphasis="primary"
                label="Accrued Interest"
                value={formatMoney(valuation.accruedInterest, valuation.currency, 2)}
                description={`${valuation.accruedDetails.accrualDays}/${valuation.accruedDetails.periodDays} days (${valuation.schedule.bondSummary.dayCountConvention})`}
              />
              <MetricCard
                emphasis="primary"
                label="Dirty (Full) Price"
                value={formatMoney(valuation.dirtyPrice, valuation.currency, 2)}
                description={`Reconciliation diff: ${valuation.breakdown.reconciliationDiffExact}`}
                valueClassName="text-accent"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <MetricCard label="YTM" value={formatPct(valuation.yieldToMaturity, 2)} />
              <MetricCard label="Macaulay Dur" value={`${formatNum(valuation.macaulayDuration, 2)}y`} />
              <MetricCard label="Modified Dur" value={formatNum(valuation.modifiedDuration, 2)} />
              <MetricCard label="Convexity" value={formatNum(valuation.convexity, 2)} />
              <MetricCard label="DV01" value={formatMoney(valuation.dv01, valuation.currency, 2)} />
            </div>

            <Card className="overflow-hidden">
              <CardHeader>
                <div>
                  <CardTitle>DCF Calculation Breakdown</CardTitle>
                  <CardDescription>
                    {valuation.breakdown.pvFormula} · Computed in{' '}
                    {valuation.computeTimeMs.toFixed(3)} ms
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-lg border border-line bg-surface-muted space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Present Value Summary
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">PV of Coupons</span>
                      <span className="font-mono text-ink">
                        {formatMoney(valuation.breakdown.sumPvCoupons, valuation.currency, 2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">PV of Principal</span>
                      <span className="font-mono text-ink">
                        {formatMoney(valuation.breakdown.pvPrincipal, valuation.currency, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border border-line bg-surface-muted space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Exact Precision Check
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Clean Exact (8dp)</span>
                      <span className="font-mono text-ink">{valuation.breakdown.cleanPriceExact}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Dirty Exact (8dp)</span>
                      <span className="font-mono text-ink">{valuation.breakdown.dirtyPriceExact}</span>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto border border-line rounded-lg">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
                      <tr>
                        <th className="px-4 py-3 font-medium">Period</th>
                        <th className="px-4 py-3 font-medium">Payment Date</th>
                        <th className="px-4 py-3 font-medium text-right">Cash Flow</th>
                        <th className="px-4 py-3 font-medium text-right">Discount Factor</th>
                        <th className="px-4 py-3 font-medium text-right">Present Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {valuation.schedule.futureCashFlows.map((cf) => (
                        <tr key={cf.periodIndex} className="hover:bg-surface-muted/60">
                          <td className="px-4 py-3 font-mono text-ink-muted">#{cf.periodIndex}</td>
                          <td className="px-4 py-3 font-mono text-ink">{cf.paymentDate}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                            {formatMoney(cf.totalCashFlow, valuation.currency, 2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-muted">
                            {cf.discountFactor !== undefined ? cf.discountFactor.toFixed(6) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-accent">
                            {cf.presentValue !== undefined
                              ? formatMoney(cf.presentValue, valuation.currency, 2)
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
