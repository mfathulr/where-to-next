"""IMF World Economic Outlook (WEO) DataMapper API v1 ingestion client."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
import pandas as pd

from where_to_next.ingestion.snapshots import create_snapshot_dir, write_snapshot_artifacts
from where_to_next.utils.config import load_countries, load_indicators, load_settings
from where_to_next.utils.exceptions import IngestionError
from where_to_next.utils.logging import get_logger

logger = get_logger(__name__)


class ImfWeoClient:
    """Client for the public IMF DataMapper API v1 (WEO historical + projections)."""

    def __init__(
        self,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        max_retries: int | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        settings = load_settings()
        api_cfg = settings["api"]
        self.base_url = (base_url or api_cfg["imf_datamapper_base_url"]).rstrip("/")
        self.timeout = float(timeout_seconds or api_cfg["timeout_seconds"])
        self.max_retries = int(max_retries or api_cfg["max_retries"])
        self._external_client = http_client

    def _get_json(self, client: httpx.Client, url: str) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = client.get(url, timeout=self.timeout)
                response.raise_for_status()
                payload = response.json()
                if not isinstance(payload, dict):
                    raise IngestionError(f"Expected dict JSON from IMF DataMapper: {url}")
                return payload
            except (httpx.HTTPError, ValueError, IngestionError) as exc:
                last_error = exc
                logger.warning(
                    "IMF WEO request failed (attempt %d/%d) for %s: %s",
                    attempt,
                    self.max_retries,
                    url,
                    exc,
                )
                if attempt < self.max_retries:
                    time.sleep(1.5 * attempt)
        raise IngestionError(
            f"IMF WEO request failed after {self.max_retries} attempts: {last_error}"
        )

    def fetch_observations(
        self,
        iso3_codes: list[str],
        indicator_specs: list[dict[str, Any]],
        min_year: int = 2005,
        historical_cutoff_year: int | None = None,
    ) -> pd.DataFrame:
        cutoff = historical_cutoff_year or (datetime.now(timezone.utc).year - 1)
        rows: list[dict[str, Any]] = []

        close_after = self._external_client is None
        client = self._external_client or httpx.Client(follow_redirects=True)
        try:
            country_segment = "/".join(iso3_codes)
            for spec in indicator_specs:
                code = spec["code"]
                url = f"{self.base_url}/{code}/{country_segment}"
                payload = self._get_json(client, url)
                values_by_indicator = payload.get("values", {}).get(code, {})
                for iso3 in iso3_codes:
                    yearly = values_by_indicator.get(iso3, {})
                    for year_str, val in yearly.items():
                        try:
                            year = int(year_str)
                        except (TypeError, ValueError):
                            continue
                        if year < min_year:
                            continue
                        rows.append(
                            {
                                "country_iso3": iso3,
                                "indicator_code": code,
                                "indicator_name": spec.get("name", code),
                                "unit": spec.get("unit"),
                                "year": year,
                                "value": float(val) if val is not None else None,
                                "is_projection": year > cutoff,
                            }
                        )
        finally:
            if close_after:
                client.close()

        return pd.DataFrame(rows)


def ingest_imf_weo(base_raw_dir: Path | None = None) -> Path:
    """Run an IMF WEO snapshot ingestion for ASEAN-6 countries."""
    settings = load_settings()
    countries = load_countries()
    indicators = load_indicators().get("imf_weo", [])

    iso3_codes = [c["iso3"] for c in countries]
    min_year = int(settings["data_window"]["ingestion_start_year"])
    cutoff_year = int(settings["data_window"]["default_analysis_end_year"])

    logger.info(
        "Starting IMF WEO ingestion: %d countries, %d indicators (from %d)",
        len(iso3_codes),
        len(indicators),
        min_year,
    )

    client = ImfWeoClient()
    observations_df = client.fetch_observations(
        iso3_codes=iso3_codes,
        indicator_specs=indicators,
        min_year=min_year,
        historical_cutoff_year=cutoff_year,
    )

    snapshot_dir = create_snapshot_dir("imf_weo", base_raw_dir=base_raw_dir)
    write_snapshot_artifacts(
        snapshot_dir=snapshot_dir,
        tables={"observations": observations_df},
        metadata={
            "source": "imf_weo",
            "api_version": "datamapper_v1",
            "countries": iso3_codes,
            "indicator_codes": [i["code"] for i in indicators],
            "min_year": min_year,
            "historical_cutoff_year": cutoff_year,
        },
    )
    logger.info(
        "IMF WEO snapshot written to %s (%d observation rows)",
        snapshot_dir,
        len(observations_df),
    )
    return snapshot_dir


if __name__ == "__main__":
    ingest_imf_weo()
