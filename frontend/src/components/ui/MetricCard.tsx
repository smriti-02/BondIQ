import React from 'react';
import { Card } from './Card';

export function MetricCard({
  label,
  value,
  description,
  icon,
  emphasis = 'default',
  valueClassName = '',
}: {
  label: string;
  value: string;
  description?: string;
  icon?: React.ReactNode;
  emphasis?: 'primary' | 'default';
  valueClassName?: string;
}) {
  return (
    <Card
      className={`p-5 ${
        emphasis === 'primary' ? 'bg-surface border-accent/30' : 'bg-surface'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-ink-muted">
        <span>{label}</span>
        {icon}
      </div>
      <div
        className={`mt-2 font-mono tabular-nums font-semibold tracking-tight text-ink ${
          emphasis === 'primary' ? 'text-2xl sm:text-[28px] leading-tight' : 'text-xl sm:text-2xl'
        } ${valueClassName}`}
      >
        {value}
      </div>
      {description && <p className="mt-1.5 text-[13px] text-ink-muted">{description}</p>}
    </Card>
  );
}
