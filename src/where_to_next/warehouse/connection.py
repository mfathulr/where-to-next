"""DuckDB connection helper for the local analytical warehouse."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import duckdb

from where_to_next.utils.paths import get_warehouse_path


@contextmanager
def connect_warehouse(
    db_path: Path | None = None,
    read_only: bool = False,
) -> Iterator[duckdb.DuckDBPyConnection]:
    """Open a DuckDB connection and ensure parent directories exist for write mode."""
    target = db_path or get_warehouse_path()
    if not read_only:
        target.parent.mkdir(parents=True, exist_ok=True)
    conn = duckdb.connect(str(target), read_only=read_only)
    try:
        yield conn
    finally:
        conn.close()
