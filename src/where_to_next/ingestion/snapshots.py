"""Immutable raw snapshot storage helpers."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd

from where_to_next.utils.paths import get_data_dir


def create_snapshot_dir(source: str, base_raw_dir: Path | None = None) -> Path:
    """Create a unique UTC-timestamped snapshot directory without overwriting existing runs."""
    raw_root = (base_raw_dir or (get_data_dir() / "raw")) / source
    raw_root.mkdir(parents=True, exist_ok=True)

    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    candidate = raw_root / stamp
    suffix = 1
    while candidate.exists():
        candidate = raw_root / f"{stamp}_{suffix:02d}"
        suffix += 1
    candidate.mkdir(parents=True, exist_ok=False)
    return candidate


def write_snapshot_artifacts(
    snapshot_dir: Path,
    tables: dict[str, pd.DataFrame],
    metadata: dict[str, Any],
) -> Path:
    """Persist parquet tables and a JSON metadata manifest into an immutable snapshot folder."""
    manifest = dict(metadata)
    manifest["retrieved_at_utc"] = datetime.now(timezone.utc).isoformat()
    manifest["tables"] = {}

    for table_name, df in tables.items():
        parquet_path = snapshot_dir / f"{table_name}.parquet"
        df.to_parquet(parquet_path, index=False)
        manifest["tables"][table_name] = {
            "rows": int(len(df)),
            "columns": list(df.columns),
            "file": parquet_path.name,
        }

    meta_path = snapshot_dir / "metadata.json"
    with meta_path.open("w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2, ensure_ascii=False)
    return meta_path


def get_latest_snapshot_dir(source: str, base_raw_dir: Path | None = None) -> Path | None:
    """Return the most recent snapshot directory for a given source, or None if absent."""
    source_root = (base_raw_dir or (get_data_dir() / "raw")) / source
    if not source_root.exists():
        return None
    dirs = sorted(
        [d for d in source_root.iterdir() if d.is_dir() and (d / "metadata.json").exists()],
        key=lambda p: p.name,
    )
    return dirs[-1] if dirs else None
