import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Layers,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useAuth } from '../contexts/AuthContext';

const HERO_SCHEDULE = [
  { year: 'Year 1', coupon: 800, principal: 0, pv: 744.19, pctHeight: 22 },
  { year: 'Year 2', coupon: 800, principal: 0, pv: 692.27, pctHeight: 20 },
  { year: 'Year 3', coupon: 800, principal: 0, pv: 643.97, pctHeight: 19 },
  { year: 'Year 4', coupon: 800, principal: 0, pv: 599.04, pctHeight: 18 },
  { year: 'Year 5', coupon: 800, principal: 10000, pv: 7522.82, pctHeight: 100 },
];

const TERMINOLOGY: Array<{
  term: string;
  summary: string;
  example: string;
}> = [
  {
    term: 'FACE VALUE',
    summary: 'The original amount that will be returned to the investor when the bond matures.',
    example: 'If you invest ₹10,000 in a corporate bond at par, the issuer repays ₹10,000 on the maturity date.',
  },
  {
    term: 'COUPON RATE',
    summary: 'The interest percentage the bond promises to pay each year relative to its face value.',
    example: 'An 8% coupon rate on a ₹10,000 face value pays ₹800 per year (or ₹400 every six months).',
  },
  {
    term: 'YIELD TO MATURITY',
    summary:
      'The estimated annual return if the bond is purchased at its current price and held until maturity, subject to its contractual assumptions.',
    example: 'Buying a ₹10,000, 8% bond for ₹9,600 lifts your annual return above 8% because you also gain ₹400 at maturity.',
  },
  {
    term: 'CLEAN PRICE',
    summary: 'The quoted bond price excluding interest accumulated since the previous coupon payment.',
    example: 'Bond desks quote ₹10,159.65 clean price so day-to-day market moves are separated from daily interest accrual.',
  },
  {
    term: 'DIRTY PRICE',
    summary: 'The full settlement price a buyer actually pays, including accumulated interest.',
    example: 'If clean price is ₹10,159.65 and ₹189.47 of interest has built up since the last coupon, dirty price is ₹10,349.12.',
  },
  {
    term: 'ACCRUED INTEREST',
    summary: 'Interest earned since the previous coupon payment date that belongs to the seller.',
    example: 'Halfway through a ₹800 annual coupon period, roughly ₹400 has accrued and is compensated at settlement.',
  },
  {
    term: 'DURATION',
    summary: 'An estimate of how sensitive a bond’s price is to changes in market interest rates.',
    example: 'A modified duration of 4.0 means a 1.00% rise in yield lowers the bond’s price by roughly 4.0%.',
  },
  {
    term: 'CONVEXITY',
    summary: 'A measure that explains how a bond’s price sensitivity curves as interest rates move significantly.',
    example: 'Because bond prices curve upward, convexity captures the extra price gain when yields fall and smaller drop when yields rise.',
  },
  {
    term: 'DAY-COUNT CONVENTION',
    summary: 'A contractual calendar rule determining exactly how interest accrues between two dates.',
    example: 'ACT/365 divides actual elapsed days by 365, while 30/360 treats every month as 30 days in a 360-day year.',
  },
];

export function LandingPage() {
  const { isAuthenticated, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [selectedTermIdx, setSelectedTermIdx] = useState(0);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    document.title = 'Wrappit — Precision Fixed-Income Valuation';
  }, []);

  const handleDemoStart = async () => {
    setDemoLoading(true);
    try {
      await loginDemo();
      navigate('/app');
    } finally {
      setDemoLoading(false);
    }
  };

  const activeTerm = TERMINOLOGY[selectedTermIdx]!;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Public Editorial Navbar */}
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-accent text-accent-fg flex items-center justify-center font-semibold text-sm tracking-tight">
              WR
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-ink">Wrappit</span>
              <span className="hidden sm:inline-block ml-2 text-xs text-ink-muted">
                Fixed-Income Analytics
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted">
            <a href="#what-is-a-bond" className="hover:text-ink transition-colors">
              How Bonds Work
            </a>
            <a href="#capabilities" className="hover:text-ink transition-colors">
              Capabilities
            </a>
            <a href="#terminology" className="hover:text-ink transition-colors">
              Terminology
            </a>
            <a href="#transparency" className="hover:text-ink transition-colors">
              Methodology
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeToggle compact />
            </div>
            {isAuthenticated ? (
              <Link to="/app">
                <Button size="sm" className="whitespace-nowrap">Open Workspace</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="whitespace-nowrap px-2.5 sm:px-3.5">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" className="whitespace-nowrap px-3 sm:px-3.5">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Section 1: Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-line bg-surface text-xs font-medium text-ink-muted">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" />
              40-Digit Deterministic Decimal Arithmetic · Synthetic Sample Feeds
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-ink leading-[1.15]">
              Precision in Every Bond Valuation.
            </h1>
            <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
              Understand what fixed-income investments are worth with transparent pricing, detailed
              cash-flow analysis and reliable yield analytics.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                size="lg"
                onClick={() => navigate(isAuthenticated ? '/app' : '/login')}
              >
                Explore Wrappit
                <ArrowRight className="w-4 h-4" />
              </Button>
              <a href="#what-is-a-bond">
                <Button variant="outline" size="lg">
                  Learn How Bond Pricing Works
                </Button>
              </a>
            </div>
            <div className="pt-2 flex flex-wrap gap-6 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-positive" />
                Clean + Accrued = Dirty Exact
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-positive" />
                ACT/ACT, ACT/360, ACT/365, 30/360
              </span>
            </div>
          </div>

          {/* Restrained Financial Cash-Flow & PV Visualization */}
          <div className="lg:col-span-6">
            <Card className="p-6 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Illustrative Valuation · 5-Year 8% Annual Bond
                  </p>
                  <h2 className="text-xl font-semibold text-ink mt-1">
                    Present Value vs. Future Cash Flows
                  </h2>
                </div>
                <div className="text-right">
                  <div className="text-xs text-ink-muted">Fair Value @ 7.50% Yield</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-accent">
                    ₹10,202.29
                  </div>
                </div>
              </div>

              <div className="space-y-3" aria-label="Bond payment schedule and present value chart">
                {HERO_SCHEDULE.map((row) => {
                  const total = row.coupon + row.principal;
                  const couponWidth = row.principal > 0 ? 7.4 : (row.coupon / 10800) * 100;
                  const principalWidth = row.principal > 0 ? 92.6 : 0;
                  return (
                    <div key={row.year} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-ink">{row.year}</span>
                        <div className="font-mono tabular-nums text-ink-muted flex items-center gap-4">
                          <span>Cash Flow: ₹{total.toLocaleString('en-IN')}</span>
                          <span className="text-accent font-medium">
                            PV: ₹{row.pv.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <div className="h-3 w-full rounded-md bg-surface-muted border border-line overflow-hidden flex">
                        <div
                          className="h-full bg-sage"
                          style={{ width: `${Math.max(couponWidth, 8)}%` }}
                          title={`Coupon: ₹${row.coupon}`}
                        />
                        {principalWidth > 0 && (
                          <div
                            className="h-full bg-accent"
                            style={{ width: `${principalWidth}%` }}
                            title={`Principal: ₹${row.principal}`}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sage inline-block" /> Coupon Interest
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-accent inline-block" /> Principal
                    Repayment
                  </span>
                </div>
                <span className="font-mono">Sum of PVs = ₹10,202.29</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Section 2: What is a bond? */}
      <section id="what-is-a-bond" className="border-t border-line bg-surface py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Section 01 · Fundamentals
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              What is a bond?
            </h2>
            <p className="text-base text-ink-muted leading-relaxed">
              A bond is essentially a loan. When you purchase a bond, you lend money to a government
              or organization. In return, the issuer promises to pay you regular interest (coupons)
              and return your original principal amount when the bond matures.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card className="p-6 bg-surface-muted">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Day 0 · Initial Investment
              </div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-ink">
                ₹10,000
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                You lend ₹10,000 (the <strong>face value</strong>) to the issuing organization for a
                fixed 5-year term at an 8% annual interest rate.
              </p>
            </Card>

            <Card className="p-6 bg-surface-muted">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Years 1 to 4 · Periodic Interest
              </div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-positive">
                ₹800 / year
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                Each year, the borrower pays 8% of ₹10,000 = ₹800 in scheduled coupon interest
                payments directly to you.
              </p>
            </Card>

            <Card className="p-6 bg-surface-muted">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Year 5 · Final Maturity Payout
              </div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-accent">
                ₹10,800
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                At maturity, you receive your final ₹800 interest payment plus the original ₹10,000
                principal back in full.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Section 3: Why does bond pricing matter? */}
      <section className="border-t border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Section 02 · Market Dynamics
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Why does a bond’s fair price change over time?
            </h2>
            <p className="text-base text-ink-muted leading-relaxed">
              Imagine holding an existing 5-year bond that pays <strong>8% interest</strong>. If
              market interest rates rise and newly issued bonds now offer <strong>10%</strong>, a
              new buyer will not pay the full ₹10,000 for your older 8% bond.
            </p>
            <p className="text-base text-ink-muted leading-relaxed">
              Instead, your bond trades at a <strong>discount</strong> (around ₹9,241.84) so the
              buyer’s total return matches the new 10% market yield. Beyond interest rates,
              remaining maturity, coupon frequency, and contractual day-count rules all shape exact
              fair value.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="p-5">
              <div className="text-xs font-medium text-ink-muted">If Market Yield = 8% (At Par)</div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-ink">
                ₹10,000.00
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                Coupon matches market rates; bond trades at exact face value.
              </p>
            </Card>
            <Card className="p-5 border-negative/30">
              <div className="text-xs font-medium text-negative">
                If Market Yield Rises to 10% (Discount)
              </div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-negative">
                ₹9,241.84
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                Price adjusts downward by 7.58% so yield-to-maturity equals 10%.
              </p>
            </Card>
            <Card className="p-5 border-positive/30">
              <div className="text-xs font-medium text-positive">
                If Market Yield Falls to 6% (Premium)
              </div>
              <div className="mt-2 text-2xl font-mono font-semibold tabular-nums text-positive">
                ₹10,842.47
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                Higher 8% coupons command a premium above face value.
              </p>
            </Card>
            <Card className="p-5">
              <div className="text-xs font-medium text-ink-muted">4 Core Pricing Drivers</div>
              <ul className="mt-2 space-y-1 text-sm text-ink-muted">
                <li>1. Prevailing market yield</li>
                <li>2. Time remaining to maturity</li>
                <li>3. Coupon payment frequency</li>
                <li>4. Day-count & calendar rules</li>
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* Section 4: How Wrappit works */}
      <section className="border-t border-line bg-surface py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Section 03 · Valuation Pipeline
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              How Wrappit computes fair value
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Enter bond details',
                desc: 'Specify face value, coupon rate, issue, settlement, and maturity dates.',
              },
              {
                step: '02',
                title: 'Generate payment schedules',
                desc: 'Roll contractual coupon periods backward from maturity, handling irregular stubs.',
              },
              {
                step: '03',
                title: 'Apply financial conventions',
                desc: 'Compute exact year fractions via ACT/ACT, ACT/360, ACT/365, or 30/360 and holiday calendars.',
              },
              {
                step: '04',
                title: 'Discount future payments',
                desc: 'Present-value every cash flow in 40-digit Decimal arithmetic with periodic or continuous discounting.',
              },
              {
                step: '05',
                title: 'Calculate the bond’s value',
                desc: 'Reconcile Dirty Price, Accrued Interest, and Clean Price to zero rounding drift.',
              },
              {
                step: '06',
                title: 'Analyze yield and sensitivity',
                desc: 'Solve YTM via safeguarded Newton-Bisection and evaluate duration, convexity, and rate shocks.',
              },
            ].map((item) => (
              <Card key={item.step} className="p-6">
                <div className="text-xs font-mono font-semibold text-accent">STEP {item.step}</div>
                <h3 className="mt-2 text-lg font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 text-sm text-ink-muted leading-relaxed">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: Core capabilities */}
      <section id="capabilities" className="border-t border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Section 04 · Platform Capabilities
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Institutional analytics without spreadsheet fragility
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: Calculator, title: 'Bond pricing', desc: 'Arbitrary-precision DCF valuation for par, premium, discount, and zero-coupon instruments.' },
              { icon: FileSpreadsheet, title: 'Cash-flow schedules', desc: 'Annual, semiannual, quarterly, and irregular stub schedules with business-day adjustments.' },
              { icon: Calendar, title: 'Day-count conventions', desc: 'ACT/ACT (ICMA & ISDA), ACT/360, ACT/365 Fixed, 30/360 US, and 30E/360 with leap-year rules.' },
              { icon: TrendingUp, title: 'Yield-to-maturity calculations', desc: 'Safeguarded Newton-Raphson + Bisection solver guaranteeing convergence across extreme yields.' },
              { icon: Scale, title: 'Accrued interest', desc: 'Exact period-fraction interest accrual from previous coupon to settlement date.' },
              { icon: Layers, title: 'Clean and dirty prices', desc: 'Transparent decomposition ensuring Clean Price + Accrued Interest equals Dirty Price.' },
              { icon: BookOpen, title: 'Duration and convexity', desc: 'Analytical Macaulay Duration, Modified Duration, Effective metrics, DV01, and Convexity.' },
              { icon: ShieldCheck, title: 'Yield sensitivity analysis', desc: 'Parallel rate shock tables comparing exact repricing against Taylor approximations.' },
              { icon: History, title: 'Calculation history', desc: 'User-isolated MongoDB audit trail storing full input/output snapshots and compute timings.' },
            ].map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} className="p-5 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-ink">{cap.title}</h3>
                    <p className="mt-1 text-sm text-ink-muted leading-relaxed">{cap.desc}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 6: Understand the terminology */}
      <section id="terminology" className="border-t border-line bg-surface py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Section 05 · Interactive Glossary
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Understand the terminology
            </h2>
            <p className="text-base text-ink-muted">
              Select any concept below to read a plain-English explanation and concrete example.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 flex flex-wrap lg:flex-col gap-2">
              {TERMINOLOGY.map((item, idx) => {
                const active = idx === selectedTermIdx;
                return (
                  <button
                    key={item.term}
                    type="button"
                    onClick={() => setSelectedTermIdx(idx)}
                    className={`text-left px-4 py-3 rounded-lg border text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-surface-muted text-ink border-line hover:border-accent/40'
                    }`}
                  >
                    {item.term}
                  </button>
                );
              })}
            </div>

            <Card className="lg:col-span-7 p-6 sm:p-8 space-y-4">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-accent">
                Fixed-Income Concept
              </div>
              <h3 className="text-2xl font-bold text-ink">{activeTerm.term}</h3>
              <p className="text-base text-ink leading-relaxed">{activeTerm.summary}</p>
              <div className="rounded-lg border border-line bg-surface-muted p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Simple Example
                </div>
                <p className="text-sm text-ink leading-relaxed">{activeTerm.example}</p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Section 7: Transparency and methodology */}
      <section id="transparency" className="border-t border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card className="p-8 sm:p-10 bg-surface">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Section 06 · Transparency & Auditability
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                  Honest, deterministic methodology
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  Every valuation in Wrappit runs on an isolated TypeScript engine verified against
                  independent closed-form financial reference formulas.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {[
                  {
                    title: 'Deterministic calculations',
                    text: 'Identical bond and yield inputs always yield identical 40-digit Decimal results.',
                  },
                  {
                    title: 'Documented financial assumptions',
                    text: 'Every day-count rule, stub proration, and compounding assumption is displayed alongside results.',
                  },
                  {
                    title: 'Reproducible results',
                    text: 'Every run logs an immutable input and output JSON snapshot in your private history.',
                  },
                  {
                    title: 'Synthetic sample market data',
                    text: 'Preloaded yield curves, benchmarks, and spreads are clearly labelled synthetic reference data—Wrappit does not claim live exchange feeds.',
                  },
                ].map((box) => (
                  <div key={box.title} className="p-4 rounded-lg border border-line bg-surface-muted">
                    <div className="font-semibold text-ink">{box.title}</div>
                    <p className="mt-1 text-ink-muted leading-relaxed">{box.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Section 8: Call to action */}
      <section className="border-t border-line bg-accent text-accent-fg py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Explore the mathematics behind every bond price.
          </h2>
          <p className="text-base opacity-90 max-w-2xl mx-auto">
            Inspect 12 pre-seeded synthetic sovereign and corporate instruments, or sign in with the
            one-click demonstration workspace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to={isAuthenticated ? '/app' : '/login'}>
              <Button
                size="lg"
                className="bg-surface text-ink hover:bg-surface-muted border border-transparent"
              >
                Open Wrappit
              </Button>
            </Link>
            <Button
              size="lg"
              variant="outline"
              disabled={demoLoading}
              onClick={() => void handleDemoStart()}
              className="bg-transparent border-accent-fg/40 text-accent-fg hover:bg-white/10"
            >
              {demoLoading ? 'Starting Demo...' : 'Try the Demo'}
            </Button>
          </div>
        </div>
      </section>

      {/* Section 9: Footer */}
      <footer className="border-t border-line bg-surface py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="space-y-2">
            <div className="font-bold text-base text-ink">Wrappit</div>
            <p className="text-ink-muted leading-relaxed">
              High-Precision Institutional Bond Pricing Engine built for Yubi Engineering Challenge
              (Problem Statement 1).
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-ink">Product</div>
            <ul className="space-y-1.5 text-ink-muted">
              <li><a href="#capabilities" className="hover:text-ink">Product features</a></li>
              <li><a href="#terminology" className="hover:text-ink">Financial terminology</a></li>
              <li><a href="#transparency" className="hover:text-ink">Methodology & Docs</a></li>
            </ul>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-ink">Access</div>
            <ul className="space-y-1.5 text-ink-muted">
              <li><Link to="/login" className="hover:text-ink">Login</Link></li>
              <li><Link to="/register" className="hover:text-ink">Register</Link></li>
              <li><Link to="/app" className="hover:text-ink">Workspace</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-ink">Synthetic Data Disclaimer</div>
            <p className="text-xs text-ink-muted leading-relaxed">
              All preloaded market yield curves, benchmark rates, credit spreads, and sample bonds
              are synthetic datasets created solely for deterministic testing and education.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
