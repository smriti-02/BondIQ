import { useState } from 'react';
import { CheckCircle2, ShieldCheck, User } from 'lucide-react';
import { api } from '../api/client';
import { ThemeToggle } from '../components/ThemeToggle';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Field';
import { useAuth } from '../contexts/AuthContext';
import { formatDateTime } from '../utils/format';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await api.updatePreferences({ fullName: fullName.trim() });
      setSavedMsg('Profile updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-accent" />
            <div>
              <CardTitle>Analyst Profile</CardTitle>
              <CardDescription>Account identity and role metadata</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleSaveName(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input label="Email" value={user?.email ?? ''} disabled className="opacity-75" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3.5 rounded-lg border border-line bg-surface-muted">
                <div className="text-xs text-ink-muted">Account Role</div>
                <div className="mt-1 font-mono font-semibold text-ink">
                  {user?.role === 'DEMO' ? 'DEMO (Restricted Demonstration)' : 'USER (Standard)'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg border border-line bg-surface-muted">
                <div className="text-xs text-ink-muted">Member Since</div>
                <div className="mt-1 font-mono text-ink">
                  {user ? formatDateTime(user.createdAt) : '—'}
                </div>
              </div>
            </div>

            {savedMsg && (
              <div className="text-sm text-positive flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {savedMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </Button>
              <Button variant="danger" onClick={() => void logout()}>
                Sign Out
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Appearance & Theme</CardTitle>
            <CardDescription>
              Choose Light mode (warm ivory), Dark mode (charcoal-green), or follow your OS
              preference
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-ink-muted">
            Your selection is persisted across reloads and synced to your analyst profile.
          </div>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card className="p-5 bg-surface-muted flex items-start gap-3 text-sm">
        <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
        <div className="text-ink-muted leading-relaxed">
          <strong className="text-ink">Data Isolation & Authentication:</strong> Sessions use
          short-lived JWT access tokens paired with rotating HttpOnly refresh cookies. Your custom
          bonds, uploaded curves, and calculation history are isolated server-side to your user ID.
        </div>
      </Card>
    </div>
  );
}
