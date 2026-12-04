import type {
  BondInput,
  BondValuationResult,
  DemandElasticityConfig,
  DemandElasticityResult,
  SensitivityAnalysisResult,
  YtmSolveResult,
} from '@bondiq/engine';

export type PageId =
  | 'dashboard'
  | 'calculator'
  | 'details'
  | 'sensitivity'
  | 'market-data'
  | 'history';

export interface BondRecord extends BondInput {
  _id: string;
  name: string;
  isin?: string;
  issuer: string;
  rating: string;
  sector: string;
  faceValue: number;
  couponRate: number;
  marketYield: number;
  isSynthetic: boolean;
  isSharedSample?: boolean;
  sourceLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface BondWithValuation {
  bond: BondRecord;
  valuation: BondValuationResult;
}

export interface MarketCurvePointDto {
  tenorYears: number;
  tenorLabel: string;
  rate: number;
}

export interface MarketCurveRecord {
  _id: string;
  name: string;
  currency: string;
  curveType: 'SOVEREIGN' | 'CORPORATE' | 'SWAP';
  asOfDate: string;
  isSynthetic: boolean;
  isSharedSample?: boolean;
  sourceLabel: string;
  points: MarketCurvePointDto[];
  createdAt: string;
}

export interface MarketObservationRecord {
  _id: string;
  observationType: 'BENCHMARK_RATE' | 'CREDIT_SPREAD' | 'MARKET_SPREAD';
  name: string;
  currency: string;
  rating?: string;
  tenorLabel: string;
  tenorYears: number;
  value: number;
  unit: 'DECIMAL_RATE' | 'BPS';
  observedAt: string;
  isSynthetic: boolean;
  isSharedSample?: boolean;
  sourceLabel: string;
}

export interface CalculationLogRecord {
  _id: string;
  bondId?: string;
  bondName: string;
  calculationType: 'PRICE' | 'YTM' | 'SENSITIVITY' | 'BATCH' | 'DEMAND_ELASTICITY';
  status: 'SUCCESS' | 'ERROR';
  errorCode?: string;
  errorMessage?: string;
  warnings: string[];
  inputSnapshot: Record<string, unknown>;
  outputSnapshot: Record<string, unknown>;
  processingTimeMs: number;
  createdAt: string;
}

export interface DashboardAnalyticsResponse {
  summary: {
    totalBonds: number;
    totalCalculations: number;
    successCount: number;
    errorCount: number;
    warningCount: number;
    averageProcessingTimeMs: number;
    p95ProcessingTimeMs: number;
  };
  recentValuations: CalculationLogRecord[];
  activityByType: Array<{ type: string; count: number; avgMs: number }>;
  errorsAndWarnings: CalculationLogRecord[];
  featuredCurves: MarketCurveRecord[];
  marketObservations: MarketObservationRecord[];
}

export type {
  BondInput,
  BondValuationResult,
  DemandElasticityConfig,
  DemandElasticityResult,
  SensitivityAnalysisResult,
  YtmSolveResult,
};
