import React, { useId } from 'react';
import { Tooltip } from './Tooltip';

interface BaseFieldProps {
  label: string;
  hint?: string;
  tooltip?: string;
  error?: string;
  id?: string;
}

export function Input({
  label,
  hint,
  tooltip,
  error,
  id,
  className = '',
  ...rest
}: BaseFieldProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="flex items-center gap-0.5 text-[13px] font-medium text-ink whitespace-nowrap"
      >
        <span>{label}</span>
        {tooltip && <Tooltip label={label} content={tooltip} />}
      </label>
      <input
        id={fieldId}
        className={`w-full h-[42px] rounded-lg border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-accent focus:outline-none ${
          error ? 'border-negative' : 'border-line'
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Select({
  label,
  hint,
  tooltip,
  error,
  id,
  className = '',
  children,
  ...rest
}: BaseFieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="flex items-center gap-0.5 text-[13px] font-medium text-ink whitespace-nowrap"
      >
        <span>{label}</span>
        {tooltip && <Tooltip label={label} content={tooltip} />}
      </label>
      <select
        id={fieldId}
        className={`w-full h-[42px] rounded-lg border bg-surface px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none ${
          error ? 'border-negative' : 'border-line'
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs text-negative">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}
