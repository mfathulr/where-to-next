"""Unit tests for YAML configuration loading and validation."""

from __future__ import annotations

import pytest

from where_to_next.utils.config import (
    flatten_world_bank_indicators,
    load_countries,
    load_scenarios,
    load_scoring_weights,
    load_settings,
)
from where_to_next.utils.exceptions import ConfigError


def test_load_countries_has_asean_6() -> None:
    countries = load_countries()
    iso3_codes = {c["iso3"] for c in countries}
    assert iso3_codes == {"IDN", "MYS", "THA", "VNM", "PHL", "SGP"}
    baselines = [c for c in countries if c.get("is_baseline")]
    assert len(baselines) == 1
    assert baselines[0]["iso3"] == "IDN"


def test_load_scoring_weights_sum_to_100() -> None:
    weights = load_scoring_weights()
    assert sum(weights["market_attractiveness"].values()) == 100
    assert sum(weights["country_risk"].values()) == 100


def test_load_scenarios_all_valid() -> None:
    scenarios = load_scenarios()
    assert {"balanced", "growth_oriented", "risk_averse"}.issubset(scenarios.keys())
    for spec in scenarios.values():
        assert sum(spec["weights"].values()) == 100


def test_flatten_world_bank_indicators_unique_codes() -> None:
    indicators = flatten_world_bank_indicators()
    codes = [item["code"] for item in indicators]
    assert len(codes) == len(set(codes))
    assert "NY.GDP.MKTP.CD" in codes
    assert "FP.CPI.TOTL.ZG" in codes


def test_load_settings_defaults() -> None:
    settings = load_settings()
    assert settings["normalization"]["default_method"] == "percentile"
    assert settings["data_window"]["default_analysis_start_year"] == 2016
    assert settings["data_window"]["default_analysis_end_year"] == 2025


def test_invalid_weights_raise_config_error(tmp_path) -> None:
    bad_file = tmp_path / "scoring_weights.yaml"
    bad_file.write_text(
        "market_attractiveness:\n  market_size: 50\ncountry_risk:\n  inflation_risk: 100\n",
        encoding="utf-8",
    )
    with pytest.raises(ConfigError):
        load_scoring_weights(configs_dir=tmp_path)
