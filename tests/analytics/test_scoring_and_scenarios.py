"""Unit and analytics validation tests for normalization, scoring, risk, and scenarios."""

from __future__ import annotations

import pandas as pd
import pytest

from where_to_next.analytics.attractiveness import (
    compute_market_attractiveness,
    get_attractiveness_contributions,
)
from where_to_next.analytics.country_benchmarking import benchmark_against_baseline
from where_to_next.analytics.country_risk import compute_country_risk, compute_market_assessment
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)
from where_to_next.transformation.normalization import (
    min_max_score,
    percentile_score,
    target_range_distance,
)
from where_to_next.utils.exceptions import ScoringError


def _sample_summary() -> pd.DataFrame:
    return pd.DataFrame(
        [
            {
                "country_iso3": "IDN",
                "country_name": "Indonesia",
                "analysis_role": "Home market benchmark",
                "is_baseline": True,
                "gdp_current_usd_latest": 1.37e12,
                "population_latest": 2.77e8,
                "urban_pop_pct_latest": 58.6,
                "gdp_growth_avg_pct": 4.9,
                "gdp_growth_volatility_pct": 2.4,
                "gdp_per_capita_growth_avg_pct": 3.9,
                "gdp_per_capita_ppp_latest": 15800.0,
                "gni_per_capita_atlas_latest": 4870.0,
                "inflation_avg_pct": 3.4,
                "inflation_volatility_pct": 1.2,
                "unemployment_avg_pct": 4.1,
                "fiscal_debt_proxy_pct_gdp": 39.0,
                "fiscal_debt_source": "World Bank (Central Debt)",
                "current_account_avg_pct_gdp": -1.2,
                "trade_openness_avg_pct_gdp": 42.0,
                "fdi_inflows_avg_pct_gdp": 1.8,
                "pop_growth_avg_pct": 0.9,
                "urban_growth_avg_pct": 2.1,
                "labor_participation_avg_pct": 67.5,
                "internet_users_pct_latest": 69.0,
                "overall_coverage_pct": 95.0,
            },
            {
                "country_iso3": "VNM",
                "country_name": "Vietnam",
                "analysis_role": "Growth opportunity",
                "is_baseline": False,
                "gdp_current_usd_latest": 4.3e11,
                "population_latest": 9.9e7,
                "urban_pop_pct_latest": 39.5,
                "gdp_growth_avg_pct": 6.1,
                "gdp_growth_volatility_pct": 2.1,
                "gdp_per_capita_growth_avg_pct": 5.2,
                "gdp_per_capita_ppp_latest": 15200.0,
                "gni_per_capita_atlas_latest": 4180.0,
                "inflation_avg_pct": 3.1,
                "inflation_volatility_pct": 0.9,
                "unemployment_avg_pct": 2.1,
                "fiscal_debt_proxy_pct_gdp": 34.0,
                "fiscal_debt_source": "IMF WEO (General Govt Gross Debt)",
                "current_account_avg_pct_gdp": 2.4,
                "trade_openness_avg_pct_gdp": 170.0,
                "fdi_inflows_avg_pct_gdp": 4.4,
                "pop_growth_avg_pct": 0.8,
                "urban_growth_avg_pct": 2.7,
                "labor_participation_avg_pct": 74.0,
                "internet_users_pct_latest": 78.0,
                "overall_coverage_pct": 92.0,
            },
            {
                "country_iso3": "SGP",
                "country_name": "Singapore",
                "analysis_role": "High-income benchmark",
                "is_baseline": False,
                "gdp_current_usd_latest": 5.0e11,
                "population_latest": 5.9e6,
                "urban_pop_pct_latest": 100.0,
                "gdp_growth_avg_pct": 3.1,
                "gdp_growth_volatility_pct": 3.6,
                "gdp_per_capita_growth_avg_pct": 2.2,
                "gdp_per_capita_ppp_latest": 141500.0,
                "gni_per_capita_atlas_latest": 70590.0,
                "inflation_avg_pct": 2.1,
                "inflation_volatility_pct": 2.3,
                "unemployment_avg_pct": 3.2,
                "fiscal_debt_proxy_pct_gdp": 165.0,
                "fiscal_debt_source": "World Bank (Central Debt)",
                "current_account_avg_pct_gdp": 17.5,
                "trade_openness_avg_pct_gdp": 320.0,
                "fdi_inflows_avg_pct_gdp": 26.0,
                "pop_growth_avg_pct": 0.9,
                "urban_growth_avg_pct": 0.9,
                "labor_participation_avg_pct": 70.0,
                "internet_users_pct_latest": 94.0,
                "overall_coverage_pct": 98.0,
            },
            {
                "country_iso3": "PHL",
                "country_name": "Philippines",
                "analysis_role": "Demographic opportunity",
                "is_baseline": False,
                "gdp_current_usd_latest": 4.4e11,
                "population_latest": 1.17e8,
                "urban_pop_pct_latest": 48.2,
                "gdp_growth_avg_pct": 5.2,
                "gdp_growth_volatility_pct": 4.8,
                "gdp_per_capita_growth_avg_pct": 3.8,
                "gdp_per_capita_ppp_latest": 10750.0,
                "gni_per_capita_atlas_latest": 4230.0,
                "inflation_avg_pct": 3.9,
                "inflation_volatility_pct": 1.8,
                "unemployment_avg_pct": 3.1,
                "fiscal_debt_proxy_pct_gdp": 56.0,
                "fiscal_debt_source": "World Bank (Central Debt)",
                "current_account_avg_pct_gdp": -2.5,
                "trade_openness_avg_pct_gdp": 65.0,
                "fdi_inflows_avg_pct_gdp": 2.2,
                "pop_growth_avg_pct": 1.5,
                "urban_growth_avg_pct": 2.2,
                "labor_participation_avg_pct": 60.5,
                "internet_users_pct_latest": 75.0,
                "overall_coverage_pct": 96.0,
            },
        ]
    )


def test_normalization_bounds_and_inversion() -> None:
    s = pd.Series([10.0, 20.0, 30.0, None])
    pct = percentile_score(s)
    assert pct.iloc[0] == 0.0
    assert pct.iloc[2] == 100.0
    assert pd.isna(pct.iloc[3])

    mm_inv = min_max_score(s, inverse=True)
    assert mm_inv.iloc[0] == 100.0
    assert mm_inv.iloc[2] == 0.0


def test_target_range_distance() -> None:
    s = pd.Series([-0.5, 2.5, 6.0])
    dist = target_range_distance(s, low=1.0, high=4.0)
    assert dist.iloc[0] == pytest.approx(1.5)
    assert dist.iloc[1] == pytest.approx(0.0)
    assert dist.iloc[2] == pytest.approx(2.0)


def test_attractiveness_risk_and_raa_formula() -> None:
    df = _sample_summary()
    assessed = compute_market_assessment(df, method="percentile")
    assert len(assessed) == 4
    for _, row in assessed.iterrows():
        expected_raa = round(row["attractiveness_score"] * (1.0 - row["risk_score"] / 100.0), 2)
        assert row["raa_score"] == pytest.approx(expected_raa, abs=0.02)

    contribs = get_attractiveness_contributions(assessed)
    assert len(contribs) == 4 * 6


def test_bad_weights_rejected() -> None:
    df = _sample_summary()
    with pytest.raises(ScoringError):
        compute_market_attractiveness(df, weights={"market_size": 100})
    with pytest.raises(ScoringError):
        compute_country_risk(df, risk_weights={"inflation_risk": 100})


def test_scenario_comparison_and_monte_carlo_reproducible() -> None:
    df = _sample_summary()
    comp = run_scenario_comparison(df)
    assert set(comp["scenario"].unique()) == {"Balanced", "Growth-Oriented", "Risk-Averse"}

    mc1 = run_weight_sensitivity_monte_carlo(df, n_simulations=50, seed=123)
    mc2 = run_weight_sensitivity_monte_carlo(df, n_simulations=50, seed=123)
    pd.testing.assert_frame_equal(mc1, mc2)
    assert (mc1["top_2_prob_pct"] >= 0).all()
    assert (mc1["top_2_prob_pct"] <= 100).all()


def test_benchmark_against_baseline() -> None:
    df = _sample_summary()
    bench = benchmark_against_baseline(df, baseline_iso3="IDN")
    idn_row = bench[bench["country_iso3"] == "IDN"].iloc[0]
    assert idn_row["gdp_ratio_vs_baseline"] == pytest.approx(1.0)
    assert idn_row["gdp_growth_diff_pp"] == pytest.approx(0.0)
