"""Read-only analytical queries against the DuckDB warehouse."""

from __future__ import annotations

from pathlib import Path

import pandas as pd

from where_to_next.warehouse.connection import connect_warehouse


def query_df(sql: str, db_path: Path | None = None) -> pd.DataFrame:
    with connect_warehouse(db_path=db_path, read_only=True) as conn:
        return conn.execute(sql).df()


def get_countries(db_path: Path | None = None) -> pd.DataFrame:
    return query_df("SELECT * FROM stg_countries ORDER BY is_baseline DESC, country_name", db_path)


def get_indicators(db_path: Path | None = None) -> pd.DataFrame:
    return query_df(
        "SELECT * FROM stg_indicators ORDER BY category_label, indicator_name",
        db_path,
    )


def get_macro_panel(
    start_year: int | None = None,
    end_year: int | None = None,
    db_path: Path | None = None,
) -> pd.DataFrame:
    clauses = []
    if start_year is not None:
        clauses.append(f"year >= {int(start_year)}")
    if end_year is not None:
        clauses.append(f"year <= {int(end_year)}")
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return query_df(
        f"SELECT * FROM int_macro_panel {where} ORDER BY country_iso3, indicator_code, year",
        db_path,
    )


def get_country_coverage(db_path: Path | None = None) -> pd.DataFrame:
    return query_df(
        "SELECT * FROM int_country_coverage ORDER BY country_iso3, category, indicator_code",
        db_path,
    )


def get_economic_summary(db_path: Path | None = None) -> pd.DataFrame:
    return query_df("SELECT * FROM mart_economic_summary ORDER BY country_name", db_path)


def get_imf_outlook(db_path: Path | None = None) -> pd.DataFrame:
    return query_df(
        "SELECT * FROM mart_imf_outlook ORDER BY country_iso3, indicator_code, year",
        db_path,
    )


def get_ingestion_metadata(db_path: Path | None = None) -> pd.DataFrame:
    return query_df("SELECT * FROM meta_ingestion_runs ORDER BY source", db_path)
