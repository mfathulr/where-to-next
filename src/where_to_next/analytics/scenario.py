"""Scenario comparison and Monte Carlo weight sensitivity analysis."""

from __future__ import annotations

import numpy as np
import pandas as pd

from where_to_next.analytics.attractiveness import ATTRACTIVENESS_DIMENSIONS
from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.utils.config import load_scenarios


def run_scenario_comparison(
    summary_df: pd.DataFrame,
    method: str = "percentile",
    custom_weights: dict[str, float | int] | None = None,
) -> pd.DataFrame:
    """Compare country RAA scores and rankings across all preset strategy profiles."""
    scenarios = load_scenarios()
    profiles: dict[str, dict[str, float | int]] = {
        spec["label"]: spec["weights"] for spec in scenarios.values()
    }
    if custom_weights is not None:
        profiles["Custom"] = custom_weights

    frames: list[pd.DataFrame] = []
    for label, weights in profiles.items():
        assessed = compute_market_assessment(
            summary_df,
            attractiveness_weights=weights,
            method=method,
        )
        assessed["scenario"] = label
        frames.append(
            assessed[
                [
                    "scenario",
                    "country_iso3",
                    "country_name",
                    "attractiveness_score",
                    "risk_score",
                    "raa_score",
                    "raa_rank",
                    "quadrant",
                ]
            ]
        )

    return pd.concat(frames, ignore_index=True)


def run_weight_sensitivity_monte_carlo(
    summary_df: pd.DataFrame,
    n_simulations: int = 250,
    method: str = "percentile",
    seed: int = 42,
) -> pd.DataFrame:
    """Perturb attractiveness weights via Dirichlet sampling to test ranking stability.

    Returns mean rank, best/worst rank, rank standard deviation, and top-2 probability
    for each country.
    """
    rng = np.random.default_rng(seed)
    dims = list(ATTRACTIVENESS_DIMENSIONS.keys())
    alpha = np.full(len(dims), 2.0)

    rank_records: list[pd.DataFrame] = []
    for sim_idx in range(n_simulations):
        sampled = rng.dirichlet(alpha) * 100.0
        weights = {dim: float(val) for dim, val in zip(dims, sampled)}
        assessed = compute_market_assessment(
            summary_df,
            attractiveness_weights=weights,
            method=method,
        )
        rank_records.append(
            assessed[["country_iso3", "country_name", "raa_score", "raa_rank"]].assign(sim=sim_idx)
        )

    all_sims = pd.concat(rank_records, ignore_index=True)
    summary = (
        all_sims.groupby(["country_iso3", "country_name"], as_index=False)
        .agg(
            mean_raa=("raa_score", "mean"),
            std_raa=("raa_score", "std"),
            mean_rank=("raa_rank", "mean"),
            rank_std=("raa_rank", "std"),
            best_rank=("raa_rank", "min"),
            worst_rank=("raa_rank", "max"),
            top_2_prob_pct=("raa_rank", lambda s: 100.0 * (s <= 2).mean()),
            rank_1_prob_pct=("raa_rank", lambda s: 100.0 * (s == 1).mean()),
        )
        .sort_values("mean_rank", ascending=True)
        .reset_index(drop=True)
    )

    round_cols = (
        "mean_raa",
        "std_raa",
        "mean_rank",
        "rank_std",
        "top_2_prob_pct",
        "rank_1_prob_pct",
    )
    for col in round_cols:
        summary[col] = summary[col].round(2)
    return summary
