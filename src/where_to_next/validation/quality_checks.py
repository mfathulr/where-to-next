"""Automated data quality checks against the DuckDB warehouse."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd

from where_to_next.utils.config import load_countries, load_settings
from where_to_next.validation.schemas import (
    imf_observations_schema,
    world_bank_observations_schema,
)
from where_to_next.warehouse.queries import (
    get_countries,
    get_country_coverage,
    get_imf_outlook,
    get_indicators,
    get_ingestion_metadata,
    get_macro_panel,
)


def detect_outliers_iqr(
    panel_df: pd.DataFrame,
    multiplier: float = 3.0,
) -> pd.DataFrame:
    """Flag extreme observations per indicator using a conservative IQR fence (default 3.0x).

    Outliers are surfaced for analyst inspection, never dropped automatically.
    """
    valid = panel_df.dropna(subset=["value"]).copy()
    if valid.empty:
        return pd.DataFrame(
            columns=[
                "country_iso3",
                "indicator_code",
                "year",
                "value",
                "lower_fence",
                "upper_fence",
            ]
        )

    stats = (
        valid.groupby("indicator_code")["value"]
        .agg(
            q1=lambda s: s.quantile(0.25),
            q3=lambda s: s.quantile(0.75),
        )
        .reset_index()
    )
    stats["iqr"] = stats["q3"] - stats["q1"]
    stats["lower_fence"] = stats["q1"] - multiplier * stats["iqr"]
    stats["upper_fence"] = stats["q3"] + multiplier * stats["iqr"]

    merged = valid.merge(stats, on="indicator_code", how="left")
    flagged = merged[
        (merged["iqr"] > 0)
        & ((merged["value"] < merged["lower_fence"]) | (merged["value"] > merged["upper_fence"]))
    ]
    cols = [
        "country_iso3",
        "country_name",
        "indicator_code",
        "indicator_name",
        "year",
        "value",
        "lower_fence",
        "upper_fence",
    ]
    return flagged[cols].reset_index(drop=True)


def check_year_continuity(panel_df: pd.DataFrame, start_year: int, end_year: int) -> pd.DataFrame:
    """Identify any missing year rows inside the expected observation range."""
    expected_years = set(range(start_year, end_year + 1))
    gaps: list[dict[str, Any]] = []
    windowed = panel_df[(panel_df["year"] >= start_year) & (panel_df["year"] <= end_year)]
    for (iso3, ind_code), grp in windowed.groupby(["country_iso3", "indicator_code"]):
        non_null_years = set(grp.dropna(subset=["value"])["year"].astype(int))
        missing = sorted(expected_years - non_null_years)
        if missing:
            gaps.append(
                {
                    "country_iso3": iso3,
                    "indicator_code": ind_code,
                    "missing_count": len(missing),
                    "missing_years": missing,
                }
            )
    return pd.DataFrame(gaps)


def run_quality_report(db_path: Path | None = None) -> dict[str, Any]:
    """Execute schema, duplicate, coverage, continuity, and outlier checks on the warehouse."""
    settings = load_settings()
    start_year = int(settings["data_window"]["default_analysis_start_year"])
    end_year = int(settings["data_window"]["default_analysis_end_year"])
    expected_iso3 = {c["iso3"] for c in load_countries()}

    panel = get_macro_panel(db_path=db_path)
    imf = get_imf_outlook(db_path=db_path)
    coverage = get_country_coverage(db_path=db_path)
    metadata = get_ingestion_metadata(db_path=db_path)
    countries_df = get_countries(db_path=db_path)
    indicators_df = get_indicators(db_path=db_path)

    world_bank_observations_schema.validate(panel)
    if not imf.empty:
        imf_observations_schema.validate(imf)

    duplicate_count = int(panel.duplicated(subset=["country_iso3", "indicator_code", "year"]).sum())
    observed_iso3 = set(panel["country_iso3"].unique())
    missing_countries = sorted(expected_iso3 - observed_iso3)

    hygiene_issues: list[str] = []
    for df_check, col in [
        (countries_df, "analysis_role"),
        (countries_df, "income_level"),
        (indicators_df, "category_label"),
        (indicators_df, "unit_label"),
    ]:
        vals = [str(v) for v in df_check[col].dropna().unique()]
        if any(v != v.strip() for v in vals):
            hygiene_issues.append(f"Leading/trailing whitespace in {col}")
        if len({v.lower() for v in vals}) != len(vals):
            hygiene_issues.append(f"Inconsistent capitalization in {col}")

    gaps_df = check_year_continuity(panel, start_year=start_year, end_year=end_year)
    outliers_df = detect_outliers_iqr(panel, multiplier=3.0)

    overall_completeness_pct = (
        round(float(coverage["coverage_pct"].mean()), 2) if not coverage.empty else 0.0
    )
    country_completeness = (
        coverage.groupby(["country_iso3", "country_name"], as_index=False)["coverage_pct"]
        .mean()
        .round(2)
        .sort_values("coverage_pct", ascending=False)
    )

    return {
        "schema_valid": True,
        "category_hygiene_issues": hygiene_issues,
        "analysis_window": f"{start_year}-{end_year}",
        "total_panel_rows": int(len(panel)),
        "total_imf_rows": int(len(imf)),
        "duplicate_keys": duplicate_count,
        "missing_countries": missing_countries,
        "overall_completeness_pct": overall_completeness_pct,
        "country_completeness": country_completeness,
        "coverage_table": coverage,
        "year_gaps": gaps_df,
        "outliers": outliers_df,
        "ingestion_metadata": metadata,
    }
