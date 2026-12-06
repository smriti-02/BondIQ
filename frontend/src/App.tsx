import React, { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { LoadingState } from './components/ui/States';
import { useAuth } from './contexts/AuthContext';
import { BondDetailsPage } from './pages/BondDetailsPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { CataloguePage } from './pages/CataloguePage';
import { HistoryPage } from './pages/HistoryPage';
import { LandingPage } from './pages/LandingPage';
import { LearnPage } from './pages/LearnPage';
import { LoginPage } from './pages/LoginPage';
import { MarketDataPage } from './pages/MarketDataPage';
import { OverviewPage } from './pages/OverviewPage';
import { RegisterPage } from './pages/RegisterPage';
import { SensitivityPage } from './pages/SensitivityPage';
import { SettingsPage } from './pages/SettingsPage';
import type { BondInput } from './types/api';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState message="Restoring secure Wrappit session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

function ShellPage({
  title,
  breadcrumb,
  children,
}: {
  title: string;
  breadcrumb?: string;
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <AppShell pageTitle={title} breadcrumb={breadcrumb}>
        {children}
      </AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  const [selectedBondId, setSelectedBondId] = useState<string | null>(null);
  const [calculatorDraft, setCalculatorDraft] = useState<Partial<BondInput> | null>(null);

  return (
    <Routes>
      {/* Public Landing & Auth Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Authenticated Workspace Routes */}
      <Route
        path="/app"
        element={
          <ShellPage title="Overview" breadcrumb="Overview">
            <OverviewPage />
          </ShellPage>
        }
      />
      <Route
        path="/app/catalogue"
        element={
          <ShellPage title="Bond Catalogue" breadcrumb="Bond Catalogue">
            <CataloguePage
              selectedBondId={selectedBondId}
              onSelectBond={setSelectedBondId}
            />
          </ShellPage>
        }
      />
      <Route
        path="/app/bonds/:id"
        element={
          <ShellPage title="Bond Details" breadcrumb="Catalogue / Bond Details">
            <BondDetailsPage
              selectedBondId={selectedBondId}
              onSelectBond={setSelectedBondId}
              onOpenInCalculator={(bond) => setCalculatorDraft(bond)}
            />
          </ShellPage>
        }
      />
      <Route
        path="/app/calculator"
        element={
          <ShellPage title="Bond Calculator" breadcrumb="Bond Calculator">
            <CalculatorPage
              initialDraft={calculatorDraft}
              onBondSaved={(bondId) => setSelectedBondId(bondId)}
            />
          </ShellPage>
        }
      />
      <Route
        path="/app/sensitivity"
        element={
          <ShellPage title="Sensitivity Analysis" breadcrumb="Sensitivity Analysis">
            <SensitivityPage selectedBondId={selectedBondId} />
          </ShellPage>
        }
      />
      <Route
        path="/app/market-data"
        element={
          <ShellPage title="Market Data" breadcrumb="Market Data">
            <MarketDataPage />
          </ShellPage>
        }
      />
      <Route
        path="/app/history"
        element={
          <ShellPage title="Calculation History" breadcrumb="Calculation History">
            <HistoryPage onLoadSnapshotInCalculator={(bond) => setCalculatorDraft(bond)} />
          </ShellPage>
        }
      />
      <Route
        path="/app/learn"
        element={
          <ShellPage title="Learn Financial Concepts" breadcrumb="Learn">
            <LearnPage />
          </ShellPage>
        }
      />
      <Route
        path="/app/settings"
        element={
          <ShellPage title="Settings" breadcrumb="Settings">
            <SettingsPage />
          </ShellPage>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
