import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info } from 'lucide-react';
import { ApiError } from '../api/client';
import { DemoAccountCard } from '../components/DemoAccountCard';
import { ThemeToggle } from '../components/ThemeToggle';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Field';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [showForgotNote, setShowForgotNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Sign in — Wrappit';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await login({ email: email.trim(), password, rememberSession });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to sign in. Please check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="border-b border-line bg-canvas">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent text-accent-fg flex items-center justify-center font-semibold text-sm">
              WR
            </div>
            <span className="text-lg font-bold tracking-tight text-ink">Wrappit</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle compact />
            <Link to="/register" className="text-sm font-medium text-accent hover:underline">
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Sign in to Wrappit
            </h1>
            <p className="text-sm text-ink-muted">
              Access your isolated fixed-income valuation workspace
            </p>
          </div>

          <Card className="p-6 sm:p-7 space-y-5">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="analyst@institution.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-[13px] font-medium text-ink">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotNote((v) => !v)}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-[42px] rounded-lg border border-line bg-surface pl-3.5 pr-10 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {showForgotNote && (
                <div className="rounded-lg border border-line bg-surface-muted p-3 text-xs text-ink-muted flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 text-accent mt-0.5" />
                  <span>
                    Automated password-reset email delivery is not configured in this local
                    environment. You can register a new analyst account or use the demonstration
                    account below.
                  </span>
                </div>
              )}

              <label className="flex items-center gap-2 text-sm text-ink-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="rounded border-line accent-accent w-4 h-4"
                />
                Keep session active via HttpOnly refresh cookie
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-negative/30 bg-negative-soft p-3 text-sm text-negative"
                >
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <p className="text-center text-sm text-ink-muted">
              New to Wrappit?{' '}
              <Link to="/register" className="font-semibold text-accent hover:underline">
                Create an account
              </Link>
            </p>
          </Card>

          <DemoAccountCard redirectTo={redirectTo} onError={setError} />
        </div>
      </main>
    </div>
  );
}
