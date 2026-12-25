"""World Bank World Development Indicators (WDI) API v2 ingestion client."""

from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import httpx
import pandas as pd

from where_to_next.ingestion.snapshots import create_snapshot_dir, write_snapshot_artifacts
from where_to_next.utils.config import (
    flatten_world_bank_indicators,
    load_countries,
    load_settings,
)
from where_to_next.utils.exceptions import IngestionError
from where_to_next.utils.logging import get_logger

logger = get_logger(__name__)


class WorldBankClient:
    """Minimal paginated client for World Bank Indicators API v2."""

    def __init__(
        self,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        max_retries: int | None = None,
        per_page: int | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        settings = load_settings()
        api_cfg = settings["api"]
        self.base_url = (base_url or api_cfg["world_bank_base_url"]).rstrip("/")
        self.timeout = float(timeout_seconds or api_cfg["timeout_seconds"])
        self.max_retries = int(max_retries or api_cfg["max_retries"])
        self.per_page = int(per_page or api_cfg["per_page"])
        self._external_client = http_client

    def _request_json(self, client: httpx.Client, url: str, params: dict[str, Any]) -> Any:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = client.get(url, params=params, timeout=self.timeout)
                response.raise_for_status()
                return response.json()
            except (httpx.HTTPError, ValueError) as exc:
                last_error = exc
                logger.warning(
                    "World Bank request failed (attempt %d/%d) for %s: %s",
                    attempt,
                    self.max_retries,
                    url,
                    exc,
                )
                if attempt < self.max_retries:
                    time.sleep(1.5 * attempt)
        raise IngestionError(
            f"World Bank API request failed after {self.max_retries} attempts: {last_error}"
        )

    def _fetch_paginated(
        self,
        url: str,
        params: dict[str, Any],
        client: httpx.Client | None = None,
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        """Collect all pages from a World Bank v2 endpoint."""
        records: list[dict[str, Any]] = []
        header: dict[str, Any] = {}
        page = 1

        active_client = client or self._external_client
        close_after = active_client is None
        session = active_client or httpx.Client(
            follow_redirects=True,
            headers={"User-Agent": "where-to-next/0.1.0"},
        )
        try:
            while True:
                req_params = {
                    **params,
                    "format": "json",
                    "per_page": self.per_page,
                    "page": page,
                }
                payload = self._request_json(session, url, req_params)
                if not isinstance(payload, list) or len(payload) < 2:
                    raise IngestionError(
                        f"Unexpected World Bank payload structure from {url}: {payload}"
                    )
                header = payload[0] or {}
                batch = payload[1] or []
                records.extend(batch)

                total_pages = int(header.get("pages", 1) or 1)
                if page >= total_pages:
                    break
                page += 1
        finally:
            if close_after:
                session.close()

        return header, records

    def fetch_countries(self, iso3_codes: list[str]) -> pd.DataFrame:
        joined = ";".join(iso3_codes)
        url = f"{self.base_url}/country/{joined}"
        _, rows = self._fetch_paginated(url, {})
        parsed = [
            {
                "country_iso3": r.get("id"),
                "country_iso2": r.get("iso2Code"),
                "country_name": r.get("name"),
                "region_name": (r.get("region") or {}).get("value"),
                "income_level": (r.get("incomeLevel") or {}).get("value"),
                "capital_city": r.get("capitalCity"),
                "longitude": _safe_float(r.get("longitude")),
                "latitude": _safe_float(r.get("latitude")),
            }
            for r in rows
        ]
        return pd.DataFrame(parsed)

    def fetch_indicator_metadata(self, indicator_codes: list[str]) -> pd.DataFrame:
        def _fetch_one(code: str) -> dict[str, Any] | None:
            url = f"{self.base_url}/indicator/{code}"
            _, rows = self._fetch_paginated(url, {})
            if not rows:
                return None
            r = rows[0]
            return {
                "indicator_code": r.get("id"),
                "indicator_name": r.get("name"),
                "source_id": (r.get("source") or {}).get("id"),
                "source_name": (r.get("source") or {}).get("value"),
                "source_note": r.get("sourceNote"),
                "source_organization": r.get("sourceOrganization"),
            }

        parsed: list[dict[str, Any]] = []
        if self._external_client is not None:
            for code in indicator_codes:
                item = _fetch_one(code)
                if item is not None:
                    parsed.append(item)
        else:
            with ThreadPoolExecutor(max_workers=6) as pool:
                futures = {pool.submit(_fetch_one, code): code for code in indicator_codes}
                for fut in as_completed(futures):
                    item = fut.result()
                    if item is not None:
                        parsed.append(item)
        return pd.DataFrame(parsed)

    def fetch_observations(
        self,
        iso3_codes: list[str],
        indicator_codes: list[str],
        start_year: int,
        end_year: int,
    ) -> tuple[pd.DataFrame, dict[str, str | None]]:
        joined = ";".join(iso3_codes)
        date_range = f"{start_year}:{end_year}"
        all_rows: list[dict[str, Any]] = []
        source_last_updated: dict[str, str | None] = {}

        def _fetch_one(code: str) -> tuple[str, str | None, list[dict[str, Any]]]:
            url = f"{self.base_url}/country/{joined}/indicator/{code}"
            header, rows = self._fetch_paginated(url, {"date": date_range})
            parsed_rows: list[dict[str, Any]] = []
            for r in rows:
                year_raw = r.get("date")
                if year_raw is None:
                    continue
                parsed_rows.append(
                    {
                        "country_iso3": (
                            r.get("countryiso3code") or (r.get("country") or {}).get("id")
                        ),
                        "country_name": (r.get("country") or {}).get("value"),
                        "indicator_code": (r.get("indicator") or {}).get("id") or code,
                        "indicator_name": (r.get("indicator") or {}).get("value"),
                        "year": int(year_raw),
                        "value": _safe_float(r.get("value")),
                        "source_last_updated": header.get("lastupdated"),
                    }
                )
            return code, header.get("lastupdated"), parsed_rows

        if self._external_client is not None:
            for code in indicator_codes:
                ind_code, updated, rows = _fetch_one(code)
                source_last_updated[ind_code] = updated
                all_rows.extend(rows)
        else:
            with ThreadPoolExecutor(max_workers=6) as pool:
                futures = {pool.submit(_fetch_one, code): code for code in indicator_codes}
                for fut in as_completed(futures):
                    ind_code, updated, rows = fut.result()
                    source_last_updated[ind_code] = updated
                    all_rows.extend(rows)

        return pd.DataFrame(all_rows), source_last_updated


def _safe_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def ingest_world_bank(base_raw_dir: Path | None = None) -> Path:
    """Run a full World Bank WDI snapshot ingestion for configured ASEAN-6 countries."""
    settings = load_settings()
    countries = load_countries()
    indicators = flatten_world_bank_indicators()

    iso3_codes = [c["iso3"] for c in countries]
    indicator_codes = [i["code"] for i in indicators]
    start_year = int(settings["data_window"]["ingestion_start_year"])
    end_year = int(settings["data_window"]["ingestion_end_year"])

    logger.info(
        "Starting World Bank WDI ingestion: %d countries, %d indicators (%d-%d)",
        len(iso3_codes),
        len(indicator_codes),
        start_year,
        end_year,
    )

    client = WorldBankClient()
    countries_df = client.fetch_countries(iso3_codes)
    indicator_meta_df = client.fetch_indicator_metadata(indicator_codes)
    observations_df, last_updated_map = client.fetch_observations(
        iso3_codes=iso3_codes,
        indicator_codes=indicator_codes,
        start_year=start_year,
        end_year=end_year,
    )

    snapshot_dir = create_snapshot_dir("world_bank", base_raw_dir=base_raw_dir)
    write_snapshot_artifacts(
        snapshot_dir=snapshot_dir,
        tables={
            "countries": countries_df,
            "indicator_metadata": indicator_meta_df,
            "observations": observations_df,
        },
        metadata={
            "source": "world_bank_wdi",
            "api_version": "v2",
            "countries": iso3_codes,
            "indicator_count": len(indicator_codes),
            "start_year": start_year,
            "end_year": end_year,
            "source_last_updated_by_indicator": last_updated_map,
        },
    )
    logger.info(
        "World Bank snapshot written to %s (%d observation rows)",
        snapshot_dir,
        len(observations_df),
    )
    return snapshot_dir


if __name__ == "__main__":
    ingest_world_bank()
