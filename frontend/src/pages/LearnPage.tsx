import { Card } from '../components/ui/Card';

const CONCEPTS = [
  {
    term: 'Face Value (Par Value)',
    meaning: 'The principal amount repaid by the issuer on the maturity date.',
    example: 'A ₹10,000 bond returns ₹10,000 principal on its final maturity date.',
  },
  {
    term: 'Coupon Rate',
    meaning: 'The annual contractual interest rate expressed as a percentage of face value.',
    example: 'An 8% semiannual ₹10,000 bond pays ₹400 every six months (₹800/year).',
  },
  {
    term: 'Yield to Maturity (YTM)',
    meaning:
      'The annualized internal rate of return if the bond is held to maturity and coupons are reinvested at the same yield.',
    example: 'Buying a ₹10,000, 8% bond at ₹9,600 increases YTM above 8% because you earn both coupons and a ₹400 capital gain.',
  },
  {
    term: 'Clean Price vs Dirty Price',
    meaning:
      'Clean Price excludes interest accrued since the last coupon; Dirty Price equals Clean Price plus Accrued Interest and is the cash settled.',
    example: 'If Clean Price is ₹10,159.65 and Accrued Interest is ₹189.47, the buyer pays ₹10,349.12 (Dirty Price).',
  },
  {
    term: 'Accrued Interest',
    meaning:
      'Coupon interest earned by the seller between the previous coupon date and the trade settlement date.',
    example: 'Settling 90 days into a 180-day ₹400 coupon period results in ₹200 accrued interest.',
  },
  {
    term: 'Macaulay & Modified Duration',
    meaning:
      'Macaulay Duration is the present-value-weighted average time to cash flows (years). Modified Duration estimates percentage price change per 1% yield move.',
    example: 'With Modified Duration = 4.0, a +0.50% (50 bps) yield rise reduces price by roughly 2.0%.',
  },
  {
    term: 'Convexity',
    meaning:
      'Second-order curvature of the price-yield relationship, improving large-shock accuracy beyond linear duration.',
    example: 'Positive convexity means prices rise slightly faster when yields fall than they drop when yields rise.',
  },
  {
    term: 'Day-Count Convention',
    meaning:
      'Calendar fraction rules: ACT/ACT (ICMA/ISDA), ACT/360, ACT/365 Fixed, and 30/360 (US SIA).',
    example: 'During leap year 2024, ACT/365 divides 366 actual days by 365, while ACT/ACT ICMA scales by the exact coupon period.',
  },
];

export function LearnPage() {
  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-7">
        <h2 className="text-2xl font-bold tracking-tight text-ink">Learn Financial Concepts</h2>
        <p className="text-sm sm:text-base text-ink-muted mt-1 max-w-3xl">
          Practical fixed-income definitions and worked examples underlying every calculation inside
          Wrappit.
        </p>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {CONCEPTS.map((c) => (
          <Card key={c.term} className="p-6 space-y-3">
            <h3 className="text-lg font-semibold text-ink">{c.term}</h3>
            <p className="text-sm sm:text-[15px] text-ink-muted leading-relaxed">{c.meaning}</p>
            <div className="rounded-lg border border-line bg-surface-muted p-3.5 text-sm text-ink">
              <span className="font-semibold text-accent">Example: </span>
              {c.example}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
