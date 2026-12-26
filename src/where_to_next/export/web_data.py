"""Export DuckDB warehouse tables and YAML configs into a JSON bundle for the React web app."""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

from where_to_next.utils.config import (
    flatten_world_bank_indicators,
    load_countries,
    load_scenarios,
    load_scoring_weights,
    load_settings,
)
from where_to_next.utils.logging import get_logger
from where_to_next.utils.paths import get_project_root
from where_to_next.warehouse.queries import (
    get_countries,
    get_country_coverage,
    get_imf_outlook,
    get_indicators,
    get_ingestion_metadata,
    get_macro_panel,
)

logger = get_logger(__name__)


def _clean_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    """Convert DataFrame to JSON-safe records replacing NaN/Inf with None."""
    records = df.to_dict(orient="records")
    cleaned: list[dict[str, Any]] = []
    for row in records:
        out: dict[str, Any] = {}
        for k, v in row.items():
            if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
                out[k] = None
            elif pd.isna(v):
                out[k] = None
            else:
                out[k] = v
        cleaned.append(out)
    return cleaned


def export_web_bundle(output_path: Path | None = None) -> Path:
    """Write a complete, self-contained JSON payload for the React + ECharts web app."""
    target = output_path or (
        get_project_root() / "web" / "public" / "data" / "market_intelligence.json"
    )
    target.parent.mkdir(parents=True, exist_ok=True)

    panel = get_macro_panel()
    imf = get_imf_outlook()
    coverage = get_country_coverage()
    countries = get_countries()
    indicators_df = get_indicators()
    metadata = get_ingestion_metadata()

    source_labels = {
        "world_bank_wdi": "World Bank WDI",
        "imf_weo": "IMF World Economic Outlook",
    }
    if not metadata.empty:
        metadata = metadata.copy()
        metadata["source_label"] = metadata["source"].map(lambda s: source_labels.get(s, s))

    indicators_out = (
        _clean_records(
            indicators_df.rename(
                columns={
                    "indicator_code": "code",
                    "indicator_name": "name",
                    "analyst_note": "note",
                }
            )[
                [
                    "code",
                    "name",
                    "category",
                    "category_label",
                    "unit",
                    "unit_label",
                    "direction",
                    "scoring_group",
                    "scoring_group_label",
                    "dimension",
                    "note",
                ]
            ]
        )
        if not indicators_df.empty
        else flatten_world_bank_indicators()
    )

    # Keep only the columns the web client needs to keep the JSON lean and fast.
    panel_lean = panel[
        [
            "country_iso3",
            "country_name",
            "indicator_code",
            "indicator_name",
            "category",
            "unit",
            "year",
            "value",
        ]
    ]
    imf_lean = imf[
        [
            "country_iso3",
            "country_name",
            "indicator_code",
            "indicator_name",
            "unit",
            "year",
            "value",
            "is_projection",
            "observation_type",
        ]
    ]

    payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "settings": load_settings(),
        "countries": _clean_records(countries) if not countries.empty else load_countries(),
        "indicators": indicators_out,
        "scoring_weights": load_scoring_weights(),
        "scenarios": load_scenarios(),
        "ingestion_metadata": _clean_records(metadata),
        "coverage": _clean_records(coverage),
        "panel": _clean_records(panel_lean),
        "imf_outlook": _clean_records(imf_lean),
    }

    with target.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))

    size_kb = target.stat().st_size / 1024
    logger.info("Exported web JSON bundle to %s (%.1f KB)", target, size_kb)
    return target


if __name__ == "__main__":
    export_web_bundle()
