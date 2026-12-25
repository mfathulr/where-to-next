"""Unit tests for the executive Markdown and PDF report generator."""

from __future__ import annotations

import pandas as pd

from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)
from where_to_next.reporting.executive_report import (
    build_executive_markdown,
    write_simple_pdf,
)


def test_build_executive_markdown_and_pdf(tmp_path) -> None:
    summary = pd.DataFrame(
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
        ]
    )
    assessed = compute_market_assessment(summary)
    scenarios = run_scenario_comparison(summary)
    mc = run_weight_sensitivity_monte_carlo(summary, n_simulations=25, seed=42)
    meta = pd.DataFrame(
        [
            {
                "source": "world_bank_wdi",
                "snapshot_id": "20261225_160000",
                "retrieved_at_utc": "2026-12-25T16:00:00+00:00",
                "observation_rows": 2772,
            }
        ]
    )

    md = build_executive_markdown(summary, assessed, scenarios, mc, meta)
    assert "Regional Market Intelligence Brief" in md
    assert "\u2014" not in md

    pdf_out = write_simple_pdf(md, tmp_path / "brief.pdf")
    assert pdf_out.exists()
    assert pdf_out.stat().st_size > 1000
