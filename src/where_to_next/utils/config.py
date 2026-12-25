"""YAML configuration loaders with basic structural validation."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from where_to_next.utils.exceptions import ConfigError
from where_to_next.utils.paths import get_configs_dir


def _load_yaml(filename: str, configs_dir: Path | None = None) -> dict[str, Any]:
    base_dir = configs_dir or get_configs_dir()
    path = base_dir / filename
    if not path.exists():
        raise ConfigError(f"Config file not found: {path}")
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ConfigError(f"Expected a YAML mapping in {path}")
    return data


def _validate_weight_sum(weights: dict[str, float | int], label: str) -> None:
    total = sum(weights.values())
    if abs(total - 100) > 1e-6:
        raise ConfigError(f"Weights for '{label}' must sum to 100, got {total}")


def load_settings(configs_dir: Path | None = None) -> dict[str, Any]:
    return _load_yaml("settings.yaml", configs_dir)


def load_countries(configs_dir: Path | None = None) -> list[dict[str, Any]]:
    data = _load_yaml("countries.yaml", configs_dir)
    countries = data.get("countries")
    if not isinstance(countries, list) or not countries:
        raise ConfigError("countries.yaml must define a non-empty 'countries' list")
    return countries


def load_indicators(configs_dir: Path | None = None) -> dict[str, Any]:
    return _load_yaml("indicators.yaml", configs_dir)


def flatten_world_bank_indicators(configs_dir: Path | None = None) -> list[dict[str, Any]]:
    """Return a flat list of World Bank indicators with their category attached."""
    catalog = load_indicators(configs_dir)
    wb_groups = catalog.get("world_bank", {})
    rows: list[dict[str, Any]] = []
    for category, items in wb_groups.items():
        for item in items:
            row = dict(item)
            row["category"] = category
            rows.append(row)
    return rows


def load_scoring_weights(configs_dir: Path | None = None) -> dict[str, Any]:
    data = _load_yaml("scoring_weights.yaml", configs_dir)
    _validate_weight_sum(data["market_attractiveness"], "market_attractiveness")
    _validate_weight_sum(data["country_risk"], "country_risk")
    return data


def load_scenarios(configs_dir: Path | None = None) -> dict[str, Any]:
    data = _load_yaml("scenarios.yaml", configs_dir)
    scenarios = data.get("scenarios", {})
    if not scenarios:
        raise ConfigError("scenarios.yaml must define at least one scenario")
    for name, spec in scenarios.items():
        _validate_weight_sum(spec["weights"], f"scenario:{name}")
    return scenarios
