"""Project path helpers anchored to the repository root."""

from __future__ import annotations

import os
from pathlib import Path


def get_project_root() -> Path:
    """Resolve the repository root by walking up until pyproject.toml is found."""
    current = Path(__file__).resolve()
    for parent in current.parents:
        if (parent / "pyproject.toml").exists():
            return parent
    return Path.cwd()


def get_configs_dir() -> Path:
    return get_project_root() / "configs"


def get_data_dir() -> Path:
    override = os.getenv("WTN_DATA_DIR")
    if override:
        path = Path(override)
        return path if path.is_absolute() else get_project_root() / path
    return get_project_root() / "data"


def get_warehouse_path() -> Path:
    override = os.getenv("WTN_WAREHOUSE_PATH")
    if override:
        path = Path(override)
        return path if path.is_absolute() else get_project_root() / path
    return get_data_dir() / "warehouse" / "where_to_next.duckdb"


def get_sql_dir() -> Path:
    return get_project_root() / "sql"
