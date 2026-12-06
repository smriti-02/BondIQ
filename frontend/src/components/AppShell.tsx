import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  History,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../contexts/AuthContext';

interface AppShellProps {
  pageTitle: string;
  breadcrumb?: string;
  children: React.ReactNode;
}

const SIDEBAR_LINKS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/catalogue', label: 'Bond Catalogue', icon: FolderKanban, end: false },
  { to: '/app/calculator', label: 'Bond Calculator', icon: Calculator, end: false },
  { to: '/app/sensitivity', label: 'Sensitivity Analysis', icon: Activity, end: false },
  { to: '/app/market-data', label: 'Market Data', icon: LineChart, end: false },
  { to: '/app/history', label: 'Calculation History', icon: History, end: false },
  { to: '/app/learn', label: 'Learn Financial Concepts', icon: BookOpen, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
];

export function AppShell({ pageTitle, breadcrumb, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${pageTitle} — Wrappit`;
  }, [pageTitle]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [profileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <nav aria-label="Workspace navigation" className="flex-1 px-3 py-5 space-y-1">
      {SIDEBAR_LINKS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-accent-soft text-accent border border-accent/25'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-muted border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-line bg-surface shrink-0">
        <div className="h-16 px-5 flex items-center justify-between border-b border-line">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent text-accent-fg flex items-center justify-center font-semibold text-sm">
              WR
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-ink">Wrappit</div>
              <div className="text-xs text-ink-muted">Valuation Desk</div>
            </div>
          </Link>
        </div>

        {navContent}

        <div className="p-4 border-t border-line space-y-2 text-xs text-ink-muted">
          <div className="flex items-center justify-between">
            <span>Precision</span>
            <span className="font-mono text-ink font-medium">Decimal-40</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Feed Mode</span>
            <span className="font-medium text-warning">Synthetic</span>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-surface border-r border-line flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-line">
              <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-accent text-accent-fg flex items-center justify-center font-semibold text-sm">
                  WR
                </div>
                <span className="text-base font-bold text-ink">Wrappit</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {navContent}
            <div className="p-4 border-t border-line flex items-center justify-between">
              <span className="text-xs text-ink-muted">Theme</span>
              <ThemeToggle compact />
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-line bg-surface/95 backdrop-blur px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-ink-muted">
                <Link to="/app" className="hover:text-ink">
                  Workspace
                </Link>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="truncate">{breadcrumb ?? pageTitle}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-ink truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:block">
              <ThemeToggle />
            </div>
            <div className="md:hidden">
              <ThemeToggle compact />
            </div>

            {/* Profile Dropdown */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted px-3 py-1.5 text-sm hover:border-accent/40 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-accent text-accent-fg flex items-center justify-center text-xs font-semibold">
                  {user?.fullName?.slice(0, 1).toUpperCase() ?? 'W'}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-ink max-w-[130px] truncate">
                    {user?.fullName ?? 'Analyst'}
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    {user?.role === 'DEMO' ? 'Demo Account' : 'Analyst'}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-ink-muted" />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-xl border border-line bg-surface shadow-lg py-2 z-40"
                >
                  <div className="px-4 py-2 border-b border-line">
                    <div className="text-sm font-semibold text-ink truncate">{user?.fullName}</div>
                    <div className="text-xs text-ink-muted truncate">{user?.email}</div>
                  </div>
                  <Link
                    to="/app/settings"
                    role="menuitem"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink hover:bg-surface-muted"
                  >
                    <Settings className="w-4 h-4 text-ink-muted" />
                    Settings & Preferences
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleLogout()}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-negative hover:bg-negative-soft text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
