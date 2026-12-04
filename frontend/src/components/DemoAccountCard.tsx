import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

export function DemoAccountCard({
  redirectTo = '/app',
  onError,
}: {
  redirectTo?: string;
  onError?: (message: string) => void;
}) {
  const { loginDemo } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleDemoLogin = async () => {
    setLoading(true);
    try {
      await loginDemo();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Demo sign-in unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-5 bg-surface-muted space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck className="w-4 h-4 text-accent" />
          Try Demo Account
        </div>
        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-warning-soft text-warning border border-warning/25">
          Demo Role · Synthetic Data
        </span>
      </div>
      <p className="text-xs text-ink-muted leading-relaxed">
        Explore the full valuation workbench immediately using the seeded demonstration analyst
        account (<span className="font-mono text-ink">demo@bondiq.app</span> /{' '}
        <span className="font-mono text-ink">BondIQ@Demo2026</span>).
      </p>
      <Button
        variant="secondary"
        className="w-full"
        disabled={loading}
        onClick={() => void handleDemoLogin()}
      >
        {loading ? 'Signing in to Demo...' : 'One-Click Demo Login'}
      </Button>
    </Card>
  );
}
