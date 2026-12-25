"""Cross-country benchmarking relative to the Indonesia home-market baseline."""

from __future__ import annotations

import pandas as pd


def benchmark_against_baseline(
    summary_df: pd.DataFrame,
    baseline_iso3: str = "IDN",
) -> pd.DataFrame:
    """Compare key indicators for each country against the baseline country."""
    if summary_df.empty:
        return pd.DataFrame()
    if baseline_iso3 not in set(summary_df["country_iso3"]):
        raise ValueError(f"Baseline country '{baseline_iso3}' not present in summary table")

    base = summary_df[summary_df["country_iso3"] == baseline_iso3].iloc[0]
    df = summary_df[
        [
            "country_iso3",
            "country_name",
            "analysis_role",
            "gdp_current_usd_latest",
            "gdp_growth_avg_pct",
            "gdp_growth_volatility_pct",
            "gdp_per_capita_ppp_latest",
            "inflation_avg_pct",
            "trade_openness_avg_pct_gdp",
            "fdi_inflows_avg_pct_gdp",
            "internet_users_pct_latest",
            "overall_coverage_pct",
        ]
    ].copy()

    df["gdp_ratio_vs_baseline"] = df["gdp_current_usd_latest"] / base["gdp_current_usd_latest"]
    df["ppp_ratio_vs_baseline"] = (
        df["gdp_per_capita_ppp_latest"] / base["gdp_per_capita_ppp_latest"]
    )
    df["gdp_growth_diff_pp"] = df["gdp_growth_avg_pct"] - base["gdp_growth_avg_pct"]
    df["inflation_diff_pp"] = df["inflation_avg_pct"] - base["inflation_avg_pct"]
    df["internet_diff_pp"] = df["internet_users_pct_latest"] - base["internet_users_pct_latest"]

    df["growth_rank"] = df["gdp_growth_avg_pct"].rank(ascending=False, method="min").astype("Int64")
    df["ppp_rank"] = (
        df["gdp_per_capita_ppp_latest"].rank(ascending=False, method="min").astype("Int64")
    )
    return df.sort_values("gdp_growth_avg_pct", ascending=False).reset_index(drop=True)


def summarize_imf_outlook(
    imf_df: pd.DataFrame,
    hist_start: int = 2015,
    hist_end: int = 2024,
) -> pd.DataFrame:
    """Compare historical averages against medium-term IMF projections for GDP growth and CPI."""
    if imf_df.empty:
        return pd.DataFrame()

    target_codes = ["NGDP_RPCH", "PCPIPCH"]
    sub = imf_df[imf_df["indicator_code"].isin(target_codes)].copy()

    hist = (
        sub[(~sub["is_projection"]) & (sub["year"] >= hist_start) & (sub["year"] <= hist_end)]
        .groupby(["country_iso3", "country_name", "indicator_code"], as_index=False)["value"]
        .mean()
        .rename(columns={"value": "historical_avg_pct"})
    )
    proj = (
        sub[sub["is_projection"]]
        .groupby(["country_iso3", "country_name", "indicator_code"], as_index=False)
        .agg(
            projected_avg_pct=("value", "mean"),
            proj_start_year=("year", "min"),
            proj_end_year=("year", "max"),
        )
    )

    merged = hist.merge(proj, on=["country_iso3", "country_name", "indicator_code"], how="outer")
    merged["outlook_shift_pp"] = merged["projected_avg_pct"] - merged["historical_avg_pct"]
    return merged.sort_values(["indicator_code", "projected_avg_pct"], ascending=[True, False])
