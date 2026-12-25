"""Country Risk scoring, Risk-Adjusted Attractiveness (RAA), and four-quadrant positioning."""

from __future__ import annotations

import pandas as pd

from where_to_next.analytics.attractiveness import compute_market_attractiveness
from where_to_next.transformation.normalization import normalize_series, target_range_distance
from where_to_next.utils.config import load_scoring_weights
from where_to_next.utils.exceptions import ScoringError

RISK_DIMENSIONS = (
    "inflation_risk",
    "growth_volatility",
    "unemployment_risk",
    "fiscal_risk",
    "external_balance_risk",
)


def _validate_risk_weights(weights: dict[str, float | int]) -> None:
    if set(weights.keys()) != set(RISK_DIMENSIONS):
        raise ScoringError(f"Risk weights keys mismatch: {sorted(weights.keys())}")
    total = sum(float(v) for v in weights.values())
    if abs(total - 100.0) > 1e-6:
        raise ScoringError(f"Risk weights must sum to 100, got {total}")


def compute_country_risk(
    summary_df: pd.DataFrame,
    risk_weights: dict[str, float | int] | None = None,
    method: str = "percentile",
) -> pd.DataFrame:
    """Calculate Country Risk Score (0 to 100, higher value means higher macroeconomic risk)."""
    cfg = load_scoring_weights()
    active_weights = dict(risk_weights or cfg["country_risk"])
    _validate_risk_weights(active_weights)
    params = cfg["parameters"]

    result = summary_df[["country_iso3", "country_name", "fiscal_debt_source"]].copy()

    # Inflation risk combines distance from comfort band (1-4%) and CPI volatility.
    cpi_dist = target_range_distance(
        summary_df["inflation_avg_pct"],
        low=float(params["inflation_target_low_pct"]),
        high=float(params["inflation_target_high_pct"]),
    )
    cpi_dist_score = normalize_series(cpi_dist, method=method, inverse=False)
    cpi_vol_score = normalize_series(
        summary_df["inflation_volatility_pct"], method=method, inverse=False
    )
    result["risk_inflation_risk"] = pd.concat([cpi_dist_score, cpi_vol_score], axis=1).mean(axis=1)

    result["risk_growth_volatility"] = normalize_series(
        summary_df["gdp_growth_volatility_pct"], method=method, inverse=False
    )
    result["risk_unemployment_risk"] = normalize_series(
        summary_df["unemployment_avg_pct"], method=method, inverse=False
    )
    result["risk_fiscal_risk"] = normalize_series(
        summary_df["fiscal_debt_proxy_pct_gdp"], method=method, inverse=False
    )
    # Lower/more negative current account balance means higher external risk -> inverse=True
    result["risk_external_balance_risk"] = normalize_series(
        summary_df["current_account_avg_pct_gdp"], method=method, inverse=True
    )

    scores: list[float] = []
    missing_counts: list[int] = []
    for _, row in result.iterrows():
        avail_weight = 0.0
        weighted_sum = 0.0
        missing_dims = 0
        for dim_name, w in active_weights.items():
            val = row[f"risk_{dim_name}"]
            if pd.isna(val):
                missing_dims += 1
            else:
                avail_weight += float(w)
                weighted_sum += float(val) * float(w)
        score = (weighted_sum / avail_weight) if avail_weight > 0 else 50.0
        scores.append(round(max(0.0, min(100.0, score)), 2))
        missing_counts.append(missing_dims)

    result["missing_risk_dims"] = missing_counts
    result["risk_score"] = scores
    result["risk_rank_safest"] = result["risk_score"].rank(ascending=True, method="min").astype(int)

    for dim_name in RISK_DIMENSIONS:
        result[f"risk_{dim_name}"] = result[f"risk_{dim_name}"].round(2)

    return result.sort_values("risk_score", ascending=True).reset_index(drop=True)


def assign_quadrant(
    attractiveness: float,
    risk: float,
    attractiveness_cutoff: float,
    risk_cutoff: float,
) -> tuple[str, str]:
    """Classify a country into one of four strategic positioning quadrants."""
    high_attr = attractiveness >= attractiveness_cutoff
    low_risk = risk <= risk_cutoff
    if high_attr and low_risk:
        return "Strong Candidate", "Prioritize commercial due diligence"
    if high_attr and not low_risk:
        return "High Potential, Risky", "Conduct deeper macro and risk due diligence"
    if not high_attr and low_risk:
        return "Stable but Limited", "Monitor for niche or secondary entry"
    return "Weak Candidate", "Deprioritize for current horizon"


def compute_market_assessment(
    summary_df: pd.DataFrame,
    attractiveness_weights: dict[str, float | int] | None = None,
    risk_weights: dict[str, float | int] | None = None,
    method: str = "percentile",
) -> pd.DataFrame:
    """Combine independent Attractiveness and Risk scores into RAA and quadrant positioning."""
    attr_df = compute_market_attractiveness(
        summary_df, weights=attractiveness_weights, method=method
    )
    risk_df = compute_country_risk(summary_df, risk_weights=risk_weights, method=method)

    merged = attr_df.merge(
        risk_df.drop(columns=["country_name"]),
        on="country_iso3",
        how="inner",
    )
    merged["raa_score"] = (
        merged["attractiveness_score"] * (1.0 - merged["risk_score"] / 100.0)
    ).round(2)
    merged["raa_rank"] = merged["raa_score"].rank(ascending=False, method="min").astype(int)

    attr_cut = float(merged["attractiveness_score"].median())
    risk_cut = float(merged["risk_score"].median())
    quads = merged.apply(
        lambda r: assign_quadrant(r["attractiveness_score"], r["risk_score"], attr_cut, risk_cut),
        axis=1,
    )
    merged["quadrant"] = [q[0] for q in quads]
    merged["suggested_action"] = [q[1] for q in quads]
    merged["attractiveness_cutoff"] = round(attr_cut, 2)
    merged["risk_cutoff"] = round(risk_cut, 2)

    return merged.sort_values("raa_score", ascending=False).reset_index(drop=True)
