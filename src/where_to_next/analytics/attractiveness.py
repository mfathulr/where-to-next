"""Market Attractiveness scoring engine (0 to 100 scale, higher is more attractive)."""

from __future__ import annotations

from typing import Any

import pandas as pd

from where_to_next.transformation.normalization import normalize_series
from where_to_next.utils.config import load_scoring_weights
from where_to_next.utils.exceptions import ScoringError

ATTRACTIVENESS_DIMENSIONS: dict[str, list[tuple[str, bool]]] = {
    "market_size": [
        ("gdp_current_usd_latest", False),
        ("population_latest", False),
        ("urban_pop_pct_latest", False),
    ],
    "economic_growth": [
        ("gdp_growth_avg_pct", False),
        ("gdp_per_capita_growth_avg_pct", False),
    ],
    "purchasing_power": [
        ("gdp_per_capita_ppp_latest", False),
        ("gni_per_capita_atlas_latest", False),
    ],
    "demographic_potential": [
        ("pop_growth_avg_pct", False),
        ("urban_growth_avg_pct", False),
        ("labor_participation_avg_pct", False),
    ],
    "trade_investment": [
        ("trade_openness_avg_pct_gdp", False),
        ("fdi_inflows_avg_pct_gdp", False),
    ],
    "digital_readiness": [
        ("internet_users_pct_latest", False),
    ],
}


def _validate_weights(weights: dict[str, float | int]) -> None:
    expected = set(ATTRACTIVENESS_DIMENSIONS.keys())
    if set(weights.keys()) != expected:
        raise ScoringError(
            f"Attractiveness weights keys mismatch. Expected {sorted(expected)}, "
            f"got {sorted(weights.keys())}"
        )
    total = sum(float(v) for v in weights.values())
    if abs(total - 100.0) > 1e-6:
        raise ScoringError(f"Attractiveness weights must sum to 100, got {total}")


def compute_market_attractiveness(
    summary_df: pd.DataFrame,
    weights: dict[str, float | int] | None = None,
    method: str = "percentile",
    missing_penalty_per_dim: float | None = None,
) -> pd.DataFrame:
    """Calculate dimension-level and composite Market Attractiveness Scores (0-100)."""
    cfg = load_scoring_weights()
    active_weights = dict(weights or cfg["market_attractiveness"])
    _validate_weights(active_weights)
    penalty_step = (
        float(missing_penalty_per_dim)
        if missing_penalty_per_dim is not None
        else float(cfg["parameters"]["missing_data_penalty_per_missing_dim"])
    )

    result = summary_df[
        ["country_iso3", "country_name", "analysis_role", "overall_coverage_pct"]
    ].copy()
    dim_cols: list[str] = []

    for dim_name, indicator_specs in ATTRACTIVENESS_DIMENSIONS.items():
        norm_cols = []
        for col_name, inverse in indicator_specs:
            if col_name in summary_df.columns:
                norm_cols.append(
                    normalize_series(summary_df[col_name], method=method, inverse=inverse)
                )
        dim_col = f"dim_{dim_name}"
        dim_cols.append(dim_col)
        if norm_cols:
            result[dim_col] = pd.concat(norm_cols, axis=1).mean(axis=1, skipna=True)
        else:
            result[dim_col] = pd.NA

    weighted_scores: list[float] = []
    missing_counts: list[int] = []
    penalties: list[float] = []

    for _, row in result.iterrows():
        avail_weight = 0.0
        weighted_sum = 0.0
        missing_dims = 0
        for dim_name, w in active_weights.items():
            val = row[f"dim_{dim_name}"]
            if pd.isna(val):
                missing_dims += 1
            else:
                avail_weight += float(w)
                weighted_sum += float(val) * float(w)
        base_score = (weighted_sum / avail_weight) if avail_weight > 0 else 0.0
        penalty = missing_dims * penalty_step
        final_score = max(0.0, min(100.0, base_score - penalty))
        weighted_scores.append(round(final_score, 2))
        missing_counts.append(missing_dims)
        penalties.append(round(penalty, 2))

    result["missing_attractiveness_dims"] = missing_counts
    result["attractiveness_penalty"] = penalties
    result["attractiveness_score"] = weighted_scores
    result["attractiveness_rank"] = (
        result["attractiveness_score"].rank(ascending=False, method="min").astype(int)
    )
    result["normalization_method"] = method

    for col in dim_cols:
        result[col] = result[col].round(2)

    return result.sort_values("attractiveness_score", ascending=False).reset_index(drop=True)


def get_attractiveness_contributions(
    attractiveness_df: pd.DataFrame,
    weights: dict[str, float | int] | None = None,
) -> pd.DataFrame:
    """Break down how many points each dimension contributed to a country's attractiveness score."""
    cfg = load_scoring_weights()
    active_weights = dict(weights or cfg["market_attractiveness"])
    rows: list[dict[str, Any]] = []
    for _, row in attractiveness_df.iterrows():
        for dim_name, w in active_weights.items():
            dim_val = row.get(f"dim_{dim_name}")
            contribution = (float(dim_val) * float(w) / 100.0) if pd.notna(dim_val) else 0.0
            rows.append(
                {
                    "country_iso3": row["country_iso3"],
                    "country_name": row["country_name"],
                    "dimension": dim_name,
                    "weight_pct": float(w),
                    "dimension_score": round(float(dim_val), 2) if pd.notna(dim_val) else None,
                    "weighted_contribution": round(contribution, 2),
                }
            )
    return pd.DataFrame(rows)
