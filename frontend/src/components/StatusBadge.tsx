export function PricingStatusBadge({
  status,
}: {
  status: 'PAR' | 'PREMIUM' | 'DISCOUNT' | 'MATURED';
}) {
  const styles: Record<typeof status, string> = {
    PAR: 'bg-accent-soft text-accent border-accent/25',
    PREMIUM: 'bg-positive-soft text-positive border-positive/25',
    DISCOUNT: 'bg-negative-soft text-negative border-negative/25',
    MATURED: 'bg-surface-muted text-ink-muted border-line',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function SyntheticBadge({ label = 'Synthetic Data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-warning-soft text-warning border border-warning/25">
      {label}
    </span>
  );
}

export function LogStatusBadge({ status }: { status: 'SUCCESS' | 'ERROR' }) {
  return status === 'SUCCESS' ? (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-positive-soft text-positive border border-positive/25">
      SUCCESS
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-negative-soft text-negative border border-negative/25">
      ERROR
    </span>
  );
}
