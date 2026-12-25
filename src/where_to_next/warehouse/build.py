"""Build the DuckDB analytical warehouse from the latest immutable raw snapshots."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from where_to_next.ingestion.snapshots import get_latest_snapshot_dir
from where_to_next.utils.config import (
    flatten_world_bank_indicators,
    load_countries,
    load_settings,
)
from where_to_next.utils.exceptions import WarehouseError
from where_to_next.utils.logging import get_logger
from where_to_next.utils.paths import get_sql_dir, get_warehouse_path
from where_to_next.warehouse.connection import connect_warehouse

logger = get_logger(__name__)


def _execute_sql_folder(conn, folder: Path, replacements: dict[str, str]) -> list[str]:
    executed: list[str] = []
    if not folder.exists():
        return executed
    for sql_file in sorted(folder.glob("*.sql")):
        sql_text = sql_file.read_text(encoding="utf-8")
        for key, value in replacements.items():
            sql_text = sql_text.replace(f"{{{{{key}}}}}", value)
        conn.execute(sql_text)
        executed.append(sql_file.name)
    return executed


def build_warehouse(
    db_path: Path | None = None,
    base_raw_dir: Path | None = None,
    sql_dir: Path | None = None,
) -> Path:
    """Load latest raw Parquet snapshots into DuckDB and run staging, intermediate, and mart SQL."""
    wb_snapshot = get_latest_snapshot_dir("world_bank", base_raw_dir=base_raw_dir)
    if wb_snapshot is None:
        raise WarehouseError(
            "No World Bank raw snapshot found. "
            "Run `uv run python -m where_to_next.ingestion.world_bank` first."
        )

    imf_snapshot = get_latest_snapshot_dir("imf_weo", base_raw_dir=base_raw_dir)
    settings = load_settings()
    window = settings["data_window"]
    start_year = int(window["default_analysis_start_year"])
    end_year = int(window["default_analysis_end_year"])

    ref_countries_df = pd.DataFrame(load_countries())
    ref_indicators_df = pd.DataFrame(flatten_world_bank_indicators())

    wb_meta = json.loads((wb_snapshot / "metadata.json").read_text(encoding="utf-8"))
    run_records = [
        {
            "source": "world_bank_wdi",
            "snapshot_id": wb_snapshot.name,
            "retrieved_at_utc": wb_meta.get("retrieved_at_utc"),
            "observation_rows": wb_meta.get("tables", {}).get("observations", {}).get("rows", 0),
        }
    ]
    if imf_snapshot is not None:
        imf_meta = json.loads((imf_snapshot / "metadata.json").read_text(encoding="utf-8"))
        imf_rows = imf_meta.get("tables", {}).get("observations", {}).get("rows", 0)
        run_records.append(
            {
                "source": "imf_weo",
                "snapshot_id": imf_snapshot.name,
                "retrieved_at_utc": imf_meta.get("retrieved_at_utc"),
                "observation_rows": imf_rows,
            }
        )
    meta_runs_df = pd.DataFrame(run_records)

    target_db = db_path or get_warehouse_path()
    sql_root = sql_dir or get_sql_dir()
    replacements = {
        "ANALYSIS_START_YEAR": str(start_year),
        "ANALYSIS_END_YEAR": str(end_year),
    }

    with connect_warehouse(db_path=target_db, read_only=False) as conn:
        wb_countries_pq = (wb_snapshot / "countries.parquet").as_posix()
        wb_meta_pq = (wb_snapshot / "indicator_metadata.parquet").as_posix()
        wb_obs_pq = (wb_snapshot / "observations.parquet").as_posix()

        conn.execute(
            f"CREATE OR REPLACE TABLE raw_wb_countries AS "
            f"SELECT * FROM read_parquet('{wb_countries_pq}')"
        )
        conn.execute(
            f"CREATE OR REPLACE TABLE raw_wb_indicator_metadata AS "
            f"SELECT * FROM read_parquet('{wb_meta_pq}')"
        )
        conn.execute(
            f"CREATE OR REPLACE TABLE raw_wb_observations AS "
            f"SELECT * FROM read_parquet('{wb_obs_pq}')"
        )

        if imf_snapshot is not None:
            imf_obs_pq = (imf_snapshot / "observations.parquet").as_posix()
            conn.execute(
                f"CREATE OR REPLACE TABLE raw_imf_observations AS "
                f"SELECT * FROM read_parquet('{imf_obs_pq}')"
            )
        else:
            conn.execute(
                """
                CREATE OR REPLACE TABLE raw_imf_observations (
                    country_iso3 VARCHAR,
                    indicator_code VARCHAR,
                    indicator_name VARCHAR,
                    unit VARCHAR,
                    year INTEGER,
                    value DOUBLE,
                    is_projection BOOLEAN
                )
                """
            )

        conn.register("_ref_countries", ref_countries_df)
        conn.execute("CREATE OR REPLACE TABLE ref_countries AS SELECT * FROM _ref_countries")
        conn.register("_ref_indicators", ref_indicators_df)
        conn.execute("CREATE OR REPLACE TABLE ref_indicators AS SELECT * FROM _ref_indicators")
        conn.register("_meta_runs", meta_runs_df)
        conn.execute("CREATE OR REPLACE TABLE meta_ingestion_runs AS SELECT * FROM _meta_runs")

        for layer in ("staging", "intermediate", "marts"):
            ran = _execute_sql_folder(conn, sql_root / layer, replacements)
            logger.info("Executed %d SQL models in layer '%s': %s", len(ran), layer, ", ".join(ran))

    logger.info("DuckDB warehouse built at %s", target_db)
    return target_db


if __name__ == "__main__":
    build_warehouse()
