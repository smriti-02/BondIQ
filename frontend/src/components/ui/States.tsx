import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';

export function LoadingState({ message = 'Loading financial workspace...' }: { message?: string }) {
  return (
    <Card className="p-10 flex flex-col items-center justify-center text-center gap-3">
      <Loader2 className="w-6 h-6 text-accent animate-spin" />
      <p className="text-sm text-ink-muted">{message}</p>
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-negative/30 bg-negative-soft p-5 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 text-sm text-negative">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-10 text-center flex flex-col items-center gap-3">
      <div className="w-11 h-11 rounded-full bg-surface-muted border border-line flex items-center justify-center text-ink-muted">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}
