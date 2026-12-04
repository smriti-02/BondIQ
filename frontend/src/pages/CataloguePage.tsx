import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpDown, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { PricingStatusBadge, SyntheticBadge } from '../components/StatusBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import type { BondWithValuation } from '../types/api';
import { formatMoney, formatPct, formatReadableDate } from '../utils/format';

type SortKey = 'name' | 'couponRate' | 'maturityDate' | 'cleanPrice' | 'yieldToMaturity';

export function CataloguePage({
  selectedBondId,
  onSelectBond,
}: {
  selectedBondId: string | null;
  onSelectBond: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [bonds, setBonds] = useState<BondWithValuation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [maturityFilter, setMaturityFilter] = useState('ALL');
  const [couponFilter, setCouponFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listBonds();
      setBonds(res.bonds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bond catalogue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const currencies = useMemo(
    () => Array.from(new Set(bonds.map((b) => b.bond.currency))).sort(),
    [bonds]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = bonds.filter((item) => {
      const { bond, valuation } = item;
      if (
        q &&
        !bond.name.toLowerCase().includes(q) &&
        !bond.issuer.toLowerCase().includes(q) &&
        !(bond.isin ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (currencyFilter !== 'ALL' && bond.currency !== currencyFilter) return false;
      if (statusFilter !== 'ALL' && valuation.pricingStatus !== statusFilter) return false;

      if (couponFilter === 'ZERO' && bond.couponRate > 0) return false;
      if (couponFilter === 'LOW' && (bond.couponRate === 0 || bond.couponRate >= 0.06)) return false;
      if (couponFilter === 'HIGH' && bond.couponRate < 0.06) return false;

      if (maturityFilter !== 'ALL') {
        const years = Number(bond.maturityDate.slice(0, 4)) - 2025;
        if (maturityFilter === 'SHORT' && years > 3) return false;
        if (maturityFilter === 'MEDIUM' && (years <= 3 || years > 7)) return false;
        if (maturityFilter === 'LONG' && years <= 7) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.bond.name.localeCompare(b.bond.name);
      else if (sortKey === 'couponRate') cmp = a.bond.couponRate - b.bond.couponRate;
      else if (sortKey === 'maturityDate')
        cmp = a.bond.maturityDate.localeCompare(b.bond.maturityDate);
      else if (sortKey === 'cleanPrice') cmp = a.valuation.cleanPrice - b.valuation.cleanPrice;
      else if (sortKey === 'yieldToMaturity')
        cmp = a.valuation.yieldToMaturity - b.valuation.yieldToMaturity;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [bonds, search, currencyFilter, statusFilter, couponFilter, maturityFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleOpenBond = (id: string) => {
    onSelectBond(id);
    navigate(`/app/bonds/${id}`);
  };

  const handleDeleteCustom = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await api.deleteBond(id);
    await load();
  };

  if (loading && bonds.length === 0) {
    return <LoadingState message="Loading bond catalogue..." />;
  }
  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">Bond Catalogue</h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Showing {filtered.length} of {bonds.length} instruments. Select any bond to inspect
              full schedules and valuation metrics.
            </p>
          </div>
          <Link to="/app/calculator">
            <Button>
              <Plus className="w-4 h-4" />
              Create Custom Bond
            </Button>
          </Link>
        </div>

        {/* Search & Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2 relative">
            <label htmlFor="cat-search" className="sr-only">
              Search bonds
            </label>
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="cat-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by bond name, issuer, or ISIN..."
              className="w-full h-[42px] rounded-lg border border-line bg-surface pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by currency"
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value)}
            className="h-[42px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Currencies</option>
            {currencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by maturity horizon"
            value={maturityFilter}
            onChange={(e) => setMaturityFilter(e.target.value)}
            className="h-[42px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Maturities</option>
            <option value="SHORT">Short (≤ 3Y)</option>
            <option value="MEDIUM">Medium (4–7Y)</option>
            <option value="LONG">Long (&gt; 7Y)</option>
          </select>

          <select
            aria-label="Filter by coupon level"
            value={couponFilter}
            onChange={(e) => setCouponFilter(e.target.value)}
            className="h-[42px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Coupons</option>
            <option value="ZERO">Zero-Coupon (0%)</option>
            <option value="LOW">Low (&lt; 6%)</option>
            <option value="HIGH">Standard/High (≥ 6%)</option>
          </select>

          <select
            aria-label="Filter by price status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-[42px] rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAR">Par</option>
            <option value="PREMIUM">Premium</option>
            <option value="DISCOUNT">Discount</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No bonds match these filters"
          description="Try clearing one of the currency, maturity, coupon, or pricing status filters."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('');
                setCurrencyFilter('ALL');
                setStatusFilter('ALL');
                setMaturityFilter('ALL');
                setCouponFilter('ALL');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop / Tablet Spacious Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted border-b border-line text-[13px] text-ink-muted">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        Bond & Issuer <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 font-medium">CCY</th>
                    <th className="px-4 py-3.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('couponRate')}
                        className="inline-flex items-center gap-1 hover:text-ink ml-auto"
                      >
                        Coupon <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('maturityDate')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        Maturity <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('cleanPrice')}
                        className="inline-flex items-center gap-1 hover:text-ink ml-auto"
                      >
                        Clean Price <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('yieldToMaturity')}
                        className="inline-flex items-center gap-1 hover:text-ink ml-auto"
                      >
                        YTM <ArrowUpDown className="w-3.5 h-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 font-medium text-center">Status</th>
                    <th className="px-4 py-3.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map(({ bond, valuation }) => {
                    const isSelected = bond._id === selectedBondId;
                    return (
                      <tr
                        key={bond._id}
                        onClick={() => handleOpenBond(bond._id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-accent-soft/60'
                            : 'hover:bg-surface-muted/70'
                        }`}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-ink">{bond.name}</span>
                            {bond.isSynthetic && <SyntheticBadge label="Synthetic" />}
                          </div>
                          <div className="text-[13px] text-ink-muted mt-0.5">
                            {bond.issuer} · {bond.couponFrequency} · {bond.dayCountConvention}
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono text-sm text-ink">{bond.currency}</td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums text-ink">
                          {formatPct(bond.couponRate, 2)}
                        </td>
                        <td className="px-4 py-4 font-mono text-sm text-ink-muted">
                          {formatReadableDate(bond.maturityDate)}
                        </td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums font-semibold text-ink">
                          {formatMoney(valuation.cleanPrice, bond.currency, 2)}
                        </td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums font-medium text-accent">
                          {formatPct(valuation.yieldToMaturity, 2)}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <PricingStatusBadge status={valuation.pricingStatus} />
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenBond(bond._id);
                              }}
                            >
                              Inspect
                            </Button>
                            {!bond.isSharedSample && (
                              <button
                                type="button"
                                aria-label={`Delete ${bond.name}`}
                                onClick={(e) => void handleDeleteCustom(e, bond._id)}
                                className="p-2 rounded-lg text-negative hover:bg-negative-soft"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map(({ bond, valuation }) => {
              const isSelected = bond._id === selectedBondId;
              return (
                <Card
                  key={bond._id}
                  onClick={() => handleOpenBond(bond._id)}
                  className={`p-4 cursor-pointer space-y-3 ${
                    isSelected ? 'border-accent bg-accent-soft/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-ink">{bond.name}</h3>
                      <p className="text-sm text-ink-muted">{bond.issuer}</p>
                    </div>
                    <PricingStatusBadge status={valuation.pricingStatus} />
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-line text-sm">
                    <div>
                      <div className="text-xs text-ink-muted">Clean Price</div>
                      <div className="font-mono font-semibold tabular-nums text-ink">
                        {formatMoney(valuation.cleanPrice, bond.currency, 2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-ink-muted">YTM / Coupon</div>
                      <div className="font-mono tabular-nums text-accent">
                        {formatPct(valuation.yieldToMaturity, 2)} / {formatPct(bond.couponRate, 2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-ink-muted">Maturity</div>
                      <div className="font-mono text-ink-muted">
                        {formatReadableDate(bond.maturityDate)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-ink-muted">Convention</div>
                      <div className="font-mono text-ink-muted">
                        {bond.currency} · {bond.dayCountConvention}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
