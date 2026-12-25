"""Normalization helpers for cross-country scoring (0 to 100 scale)."""

from __future__ import annotations

import numpy as np
import pandas as pd

from where_to_next.utils.exceptions import ScoringError


def percentile_score(series: pd.Series, inverse: bool = False) -> pd.Series:
    """Convert raw numeric values into a 0-100 percentile rank score.

    Uses average rank for ties and keeps missing values as NaN.
    With n non-null observations, the lowest value maps to 0 and the highest to 100
    (or 50 if all non-null observations are identical).
    """
    valid = series.dropna()
    out = pd.Series(np.nan, index=series.index, dtype="float64")
    n = len(valid)
    if n == 0:
        return out
    if n == 1 or valid.nunique() == 1:
        out.loc[valid.index] = 50.0
        return out

    ranks = valid.rank(method="average", ascending=True)
    scaled = (ranks - 1.0) / (n - 1.0) * 100.0
    if inverse:
        scaled = 100.0 - scaled
    out.loc[valid.index] = scaled.astype("float64")
    return out


def min_max_score(series: pd.Series, inverse: bool = False) -> pd.Series:
    """Convert raw numeric values into a 0-100 min-max scaled score."""
    valid = series.dropna()
    out = pd.Series(np.nan, index=series.index, dtype="float64")
    if valid.empty:
        return out

    vmin = float(valid.min())
    vmax = float(valid.max())
    if np.isclose(vmax, vmin):
        out.loc[valid.index] = 50.0
        return out

    scaled = (valid - vmin) / (vmax - vmin) * 100.0
    if inverse:
        scaled = 100.0 - scaled
    out.loc[valid.index] = scaled.astype("float64")
    return out


def target_range_distance(
    series: pd.Series,
    low: float = 1.0,
    high: float = 4.0,
) -> pd.Series:
    """Compute absolute distance outside a target comfort band (0 if inside [low, high])."""
    out = pd.Series(np.nan, index=series.index, dtype="float64")
    valid = series.dropna()
    if valid.empty:
        return out
    below = (low - valid).clip(lower=0.0)
    above = (valid - high).clip(lower=0.0)
    out.loc[valid.index] = (below + above).astype("float64")
    return out


def normalize_series(
    series: pd.Series,
    method: str = "percentile",
    inverse: bool = False,
) -> pd.Series:
    """Dispatch normalization by method name ('percentile' or 'min_max')."""
    if method == "percentile":
        return percentile_score(series, inverse=inverse)
    if method == "min_max":
        return min_max_score(series, inverse=inverse)
    raise ScoringError(f"Unsupported normalization method: '{method}'")
