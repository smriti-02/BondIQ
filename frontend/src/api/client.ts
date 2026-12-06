import type {
  BondInput,
  BondValuationResult,
  BondWithValuation,
  CalculationLogRecord,
  DashboardAnalyticsResponse,
  DemandElasticityConfig,
  DemandElasticityResult,
  MarketCurveRecord,
  MarketObservationRecord,
  SensitivityAnalysisResult,
  YtmSolveResult,
} from '../types/api';
import type { AuthUser } from '../contexts/AuthContext';
import type { ThemePreference } from '../contexts/ThemeContext';

export function resolveApiBase(): string {
  if (import.meta.env.PROD) {
    return '/api';
  }
  const raw = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  if (!raw) return '/api';
  const normalized = raw.replace(/\/+$/, '');
  if (normalized.startsWith('http') && !normalized.endsWith('/api')) {
    return `${normalized}/api`;
  }
  return normalized || '/api';
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let getTokenFn: () => string | null = () => null;
let onUnauthorizedFn: (() => Promise<string | null>) | null = null;
let inflightRefresh: Promise<AuthResponse | null> | null = null;

export function setAuthTokenProvider(provider: () => string | null): void {
  getTokenFn = provider;
}

export function setUnauthorizedHandler(handler: () => Promise<string | null>): void {
  onUnauthorizedFn = handler;
}

async function request<T>(
  path: string,
  init?: RequestInit,
  options: { skipAuthRetry?: boolean } = {}
): Promise<T> {
  const token = getTokenFn();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (
    res.status === 401 &&
    !options.skipAuthRetry &&
    !path.startsWith('/auth/') &&
    onUnauthorizedFn
  ) {
    const newToken = await onUnauthorizedFn();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      const retry = await fetch(`${API_BASE}${path}`, {
        ...init,
        credentials: 'include',
        headers,
      });
      if (retry.status === 204) return null as T;
      const retryData = (await retry.json().catch(() => ({}))) as {
        error?: { code?: string; message?: string; details?: Array<{ path: string; message: string }> };
      };
      if (!retry.ok) {
        const detailMsg = retryData.error?.details
          ?.map((d) => `${d.path}: ${d.message}`)
          .join('; ');
        throw new ApiError(
          retry.status,
          retryData.error?.code ?? 'API_ERROR',
          detailMsg
            ? `${retryData.error?.message ?? 'Error'} (${detailMsg})`
            : retryData.error?.message ?? `HTTP ${retry.status}`
        );
      }
      return retryData as T;
    }
  }

  if (res.status === 204) {
    return null as T;
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string; details?: Array<{ path: string; message: string }> };
  };

  if (!res.ok) {
    const detailMsg = data.error?.details?.map((d) => `${d.path}: ${d.message}`).join('; ');
    const message = detailMsg
      ? `${data.error?.message ?? 'Error'} (${detailMsg})`
      : data.error?.message ?? `HTTP ${res.status}`;
    throw new ApiError(res.status, data.error?.code ?? 'API_ERROR', message);
  }

  return data as T;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export const api = {
  health: () => request<{ status: string; engineVersion: string; timestamp: string }>('/health'),

  // Authentication
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) =>
    request<AuthResponse>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuthRetry: true }
    ),
  login: (payload: { email: string; password: string; rememberSession?: boolean }) =>
    request<AuthResponse>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuthRetry: true }
    ),
  loginDemo: () =>
    request<AuthResponse>('/auth/demo', { method: 'POST' }, { skipAuthRetry: true }),
  refresh: (): Promise<AuthResponse | null> => {
    if (!inflightRefresh) {
      inflightRefresh = request<AuthResponse | null>(
        '/auth/refresh',
        { method: 'POST' },
        { skipAuthRetry: true }
      )
        .then((res) => res ?? null)
        .finally(() => {
          inflightRefresh = null;
        });
    }
    return inflightRefresh;
  },
  logout: () => request<void>('/auth/logout', { method: 'POST' }, { skipAuthRetry: true }),
  me: () => request<{ user: AuthUser }>('/auth/me'),
  updatePreferences: (payload: { themePreference?: ThemePreference; fullName?: string }) =>
    request<{ user: AuthUser }>('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Dashboard & Bonds
  getDashboard: () => request<DashboardAnalyticsResponse>('/analytics/dashboard'),
  listBonds: () => request<{ bonds: BondWithValuation[] }>('/bonds'),
  getBond: (id: string) => request<BondWithValuation>(`/bonds/${id}`),
  createBond: (bond: BondInput & { rating?: string; sector?: string }) =>
    request<BondWithValuation>('/bonds', { method: 'POST', body: JSON.stringify(bond) }),
  deleteBond: (id: string) => request<void>(`/bonds/${id}`, { method: 'DELETE' }),

  // Pricing
  calculatePrice: (bond: BondInput, options?: { bondId?: string; saveHistory?: boolean }) =>
    request<{ valuation: BondValuationResult; logId?: string }>('/pricing/calculate', {
      method: 'POST',
      body: JSON.stringify({ bond, ...options }),
    }),

  solveYtm: (payload: {
    bond: Omit<BondInput, 'marketYield'>;
    targetPrice: number;
    priceType: 'CLEAN' | 'DIRTY';
    saveHistory?: boolean;
  }) =>
    request<{ ytm: YtmSolveResult; logId?: string }>('/pricing/ytm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Sensitivity
  analyzeSensitivity: (payload: {
    bond: BondInput;
    shocksBps?: number[];
    curveMinYield?: number;
    curveMaxYield?: number;
    curveSteps?: number;
    saveHistory?: boolean;
  }) =>
    request<{ sensitivity: SensitivityAnalysisResult }>('/sensitivity/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  modelDemandElasticity: (config: DemandElasticityConfig) =>
    request<{ demandElasticity: DemandElasticityResult }>('/sensitivity/demand-elasticity', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  // Market Data
  listCurves: () => request<{ curves: MarketCurveRecord[] }>('/market-data/curves'),
  createCurve: (payload: {
    name: string;
    currency: string;
    curveType: 'SOVEREIGN' | 'CORPORATE' | 'SWAP';
    asOfDate: string;
    points: Array<{ tenorYears: number; tenorLabel: string; rate: number }>;
  }) =>
    request<{ curve: MarketCurveRecord }>('/market-data/curves', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCurve: (id: string) => request<void>(`/market-data/curves/${id}`, { method: 'DELETE' }),

  listObservations: () =>
    request<{ observations: MarketObservationRecord[] }>('/market-data/observations'),
  createObservation: (payload: {
    observationType: 'BENCHMARK_RATE' | 'CREDIT_SPREAD' | 'MARKET_SPREAD';
    name: string;
    currency: string;
    rating?: string;
    tenorLabel: string;
    tenorYears: number;
    value: number;
    unit: 'DECIMAL_RATE' | 'BPS';
    observedAt: string;
  }) =>
    request<{ observation: MarketObservationRecord }>('/market-data/observations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteObservation: (id: string) =>
    request<void>(`/market-data/observations/${id}`, { method: 'DELETE' }),

  priceWithCurve: (payload: {
    bond: Omit<BondInput, 'marketYield'>;
    curveId: string;
    creditSpreadBps: number;
    marketLiquiditySpreadBps: number;
    saveHistory?: boolean;
  }) =>
    request<{
      curveName: string;
      remainingTenorYears: number;
      benchmarkRate: number;
      totalSpreadBps: number;
      allInYield: number;
      valuation: BondValuationResult;
    }>('/market-data/price-with-curve', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // History
  listHistory: (params?: { limit?: number; status?: string; type?: string }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.type && params.type !== 'ALL') qs.set('type', params.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ history: CalculationLogRecord[] }>(`/history${suffix}`);
  },
  getHistoryItem: (id: string) => request<{ record: CalculationLogRecord }>(`/history/${id}`),
};
