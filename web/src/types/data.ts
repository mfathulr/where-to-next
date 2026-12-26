export type NormalizationMethod = "percentile" | "min_max";

export type AttractivenessDim =
  | "market_size"
  | "economic_growth"
  | "purchasing_power"
  | "demographic_potential"
  | "trade_investment"
  | "digital_readiness";

export type RiskDim =
  | "inflation_risk"
  | "growth_volatility"
  | "unemployment_risk"
  | "fiscal_risk"
  | "external_balance_risk";

export type AttractivenessWeights = Record<AttractivenessDim, number>;
export type RiskWeights = Record<RiskDim, number>;

export interface CountryMeta {
  country_iso3: string;
  country_iso2: string;
  country_name: string;
  analysis_role: string;
  is_baseline: boolean;
  region_name?: string | null;
  income_level?: string | null;
  capital_city?: string | null;
}

export interface IndicatorMeta {
  code: string;
  name: string;
  category: string;
  category_label?: string;
  unit: string;
  unit_label?: string;
  direction: string;
  scoring_group: string;
  scoring_group_label?: string;
  dimension: string;
  note: string;
}

export interface PanelRow {
  country_iso3: string;
  country_name: string;
  indicator_code: string;
  indicator_name: string;
  category: string;
  unit: string;
  year: number;
  value: number | null;
}

export interface ImfRow {
  country_iso3: string;
  country_name: string;
  indicator_code: string;
  indicator_name: string;
  unit: string;
  year: number;
  value: number | null;
  is_projection: boolean;
  observation_type: "Historical" | "IMF Projection";
}

export interface CoverageRow {
  country_iso3: string;
  country_name: string;
  category: string;
  indicator_code: string;
  indicator_name: string;
  scoring_group: string;
  dimension: string;
  expected_years: number;
  available_years: number;
  coverage_pct: number;
  first_available_year: number | null;
  latest_available_year: number | null;
}

export interface IngestionRun {
  source: string;
  source_label?: string;
  snapshot_id: string;
  retrieved_at_utc: string;
  observation_rows: number;
}

export interface ScenarioSpec {
  label: string;
  description: string;
  weights: AttractivenessWeights;
}

export interface MarketIntelligenceBundle {
  generated_at_utc: string;
  settings: {
    data_window: {
      ingestion_start_year: number;
      ingestion_end_year: number;
      default_analysis_start_year: number;
      default_analysis_end_year: number;
    };
  };
  countries: CountryMeta[];
  indicators: IndicatorMeta[];
  scoring_weights: {
    market_attractiveness: AttractivenessWeights;
    country_risk: RiskWeights;
    parameters: {
      inflation_target_low_pct: number;
      inflation_target_high_pct: number;
      inflation_alert_threshold_pct: number;
      missing_data_penalty_per_missing_dim: number;
    };
  };
  scenarios: Record<string, ScenarioSpec>;
  ingestion_metadata: IngestionRun[];
  coverage: CoverageRow[];
  panel: PanelRow[];
  imf_outlook: ImfRow[];
}

export interface CountryWindowSummary {
  country_iso3: string;
  country_name: string;
  analysis_role: string;
  is_baseline: boolean;
  income_level: string;
  gdp_current_usd_latest: number | null;
  gdp_per_capita_usd_latest: number | null;
  population_latest: number | null;
  urban_pop_pct_latest: number | null;
  gdp_growth_avg_pct: number | null;
  gdp_growth_volatility_pct: number | null;
  gdp_per_capita_growth_avg_pct: number | null;
  gdp_per_capita_ppp_latest: number | null;
  gni_per_capita_atlas_latest: number | null;
  inflation_avg_pct: number | null;
  inflation_volatility_pct: number | null;
  inflation_max_pct: number | null;
  inflation_years_above_threshold: number;
  unemployment_avg_pct: number | null;
  wb_central_debt_avg_pct_gdp: number | null;
  imf_gross_debt_avg_pct_gdp: number | null;
  fiscal_debt_proxy_pct_gdp: number | null;
  fiscal_debt_source: string;
  current_account_avg_pct_gdp: number | null;
  trade_openness_avg_pct_gdp: number | null;
  fdi_inflows_avg_pct_gdp: number | null;
  pop_growth_avg_pct: number | null;
  urban_growth_avg_pct: number | null;
  labor_participation_avg_pct: number | null;
  internet_users_pct_latest: number | null;
  overall_coverage_pct: number;
}

export interface MarketAssessmentRow {
  country_iso3: string;
  country_name: string;
  analysis_role: string;
  overall_coverage_pct: number;
  fiscal_debt_source: string;
  attractiveness_score: number;
  attractiveness_rank: number;
  risk_score: number;
  risk_rank_safest: number;
  raa_score: number;
  raa_rank: number;
  quadrant: string;
  suggested_action: string;
  attractiveness_cutoff: number;
  risk_cutoff: number;
  dimensions: Record<AttractivenessDim, number | null>;
  risk_dimensions: Record<RiskDim, number | null>;
  contributions: Record<AttractivenessDim, number>;
}

export interface ScenarioRankRow {
  scenario: string;
  country_iso3: string;
  country_name: string;
  attractiveness_score: number;
  risk_score: number;
  raa_score: number;
  raa_rank: number;
  quadrant: string;
}

export interface MonteCarloRow {
  country_iso3: string;
  country_name: string;
  mean_raa: number;
  std_raa: number;
  mean_rank: number;
  rank_std: number;
  best_rank: number;
  worst_rank: number;
  top_2_prob_pct: number;
  rank_1_prob_pct: number;
}
