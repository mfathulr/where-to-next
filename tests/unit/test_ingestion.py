"""Unit tests for World Bank and IMF WEO ingestion clients and snapshot storage."""

from __future__ import annotations

import json

import httpx
import pandas as pd

from where_to_next.ingestion.imf import ImfWeoClient
from where_to_next.ingestion.snapshots import (
    create_snapshot_dir,
    get_latest_snapshot_dir,
    write_snapshot_artifacts,
)
from where_to_next.ingestion.world_bank import WorldBankClient


def test_world_bank_pagination_and_parsing() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params.get("page", "1"))
        if page == 1:
            payload = [
                {"page": 1, "pages": 2, "per_page": 1, "total": 2, "lastupdated": "2025-12-01"},
                [
                    {
                        "indicator": {"id": "NY.GDP.MKTP.KD.ZG", "value": "GDP growth (annual %)"},
                        "country": {"id": "ID", "value": "Indonesia"},
                        "countryiso3code": "IDN",
                        "date": "2023",
                        "value": 5.05,
                    }
                ],
            ]
        else:
            payload = [
                {"page": 2, "pages": 2, "per_page": 1, "total": 2, "lastupdated": "2025-12-01"},
                [
                    {
                        "indicator": {"id": "NY.GDP.MKTP.KD.ZG", "value": "GDP growth (annual %)"},
                        "country": {"id": "VN", "value": "Viet Nam"},
                        "countryiso3code": "VNM",
                        "date": "2023",
                        "value": None,
                    }
                ],
            ]
        return httpx.Response(200, json=payload)

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as mock_client:
        wb = WorldBankClient(http_client=mock_client, max_retries=1)
        df, updated = wb.fetch_observations(["IDN", "VNM"], ["NY.GDP.MKTP.KD.ZG"], 2023, 2023)

    assert len(df) == 2
    assert updated["NY.GDP.MKTP.KD.ZG"] == "2025-12-01"
    idn_val = df.loc[df["country_iso3"] == "IDN", "value"].iloc[0]
    vnm_val = df.loc[df["country_iso3"] == "VNM", "value"].iloc[0]
    assert idn_val == 5.05
    assert pd.isna(vnm_val)


def test_imf_weo_projection_tagging() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = {
            "values": {
                "NGDP_RPCH": {
                    "IDN": {"2024": 5.0, "2025": 5.1, "2026": 5.2},
                    "VNM": {"2024": 6.1, "2025": 6.5},
                }
            }
        }
        return httpx.Response(200, json=payload)

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as mock_client:
        imf = ImfWeoClient(http_client=mock_client, max_retries=1)
        df = imf.fetch_observations(
            iso3_codes=["IDN", "VNM"],
            indicator_specs=[{"code": "NGDP_RPCH", "name": "Real GDP growth", "unit": "percent"}],
            min_year=2024,
            historical_cutoff_year=2024,
        )

    assert len(df) == 5
    hist = df[df["year"] == 2024]
    proj = df[df["year"] > 2024]
    assert (hist["is_projection"] == False).all()  # noqa: E712
    assert (proj["is_projection"] == True).all()  # noqa: E712


def test_snapshots_are_immutable_and_discoverable(tmp_path) -> None:
    dir1 = create_snapshot_dir("world_bank", base_raw_dir=tmp_path)
    write_snapshot_artifacts(
        dir1,
        {"observations": pd.DataFrame({"a": [1, 2]})},
        {"source": "wb"},
    )

    dir2 = create_snapshot_dir("world_bank", base_raw_dir=tmp_path)
    write_snapshot_artifacts(
        dir2,
        {"observations": pd.DataFrame({"a": [1, 2, 3]})},
        {"source": "wb"},
    )

    assert dir1 != dir2
    latest = get_latest_snapshot_dir("world_bank", base_raw_dir=tmp_path)
    assert latest == dir2
    meta = json.loads((latest / "metadata.json").read_text(encoding="utf-8"))
    assert meta["tables"]["observations"]["rows"] == 3
