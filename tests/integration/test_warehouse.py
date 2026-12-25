"""Integration tests for DuckDB warehouse build and data quality checks."""

from __future__ import annotations

import pandas as pd

from where_to_next.ingestion.snapshots import create_snapshot_dir, write_snapshot_artifacts
from where_to_next.validation.quality_checks import run_quality_report
from where_to_next.warehouse.build import build_warehouse
from where_to_next.warehouse.queries import get_economic_summary, get_imf_outlook


def _seed_synthetic_snapshots(raw_dir) -> None:
    countries = pd.DataFrame(
        [
            {
                "country_iso3": iso,
                "country_iso2": iso[:2],
                "country_name": name,
                "region_name": "East Asia & Pacific",
                "income_level": "Upper middle income",
                "capital_city": "Capital",
                "longitude": 100.0,
                "latitude": 1.0,
            }
            for iso, name in [
                ("IDN", "Indonesia"),
                ("MYS", "Malaysia"),
                ("THA", "Thailand"),
                ("VNM", "Vietnam"),
                ("PHL", "Philippines"),
                ("SGP", "Singapore"),
            ]
        ]
    )

    wb_rows = []
    indicators = [
        ("NY.GDP.MKTP.CD", 5e11),
        ("NY.GDP.PCAP.CD", 5000.0),
        ("SP.POP.TOTL", 1e8),
        ("SP.URB.TOTL.IN.ZS", 58.0),
        ("NY.GDP.MKTP.KD.ZG", 5.0),
        ("NY.GDP.PCAP.KD.ZG", 4.0),
        ("NY.GDP.PCAP.PP.CD", 15000.0),
        ("NY.GNP.PCAP.CD", 4800.0),
        ("FP.CPI.TOTL.ZG", 3.2),
        ("SL.UEM.TOTL.ZS", 4.5),
        ("GC.DOD.TOTL.GD.ZS", 40.0),
        ("BN.CAB.XOKA.GD.ZS", 0.5),
        ("NE.TRD.GNFS.ZS", 80.0),
        ("BX.KLT.DINV.WD.GD.ZS", 3.0),
        ("SP.POP.GROW", 1.1),
        ("SP.URB.GROW", 2.0),
        ("SL.TLF.CACT.ZS", 68.0),
        ("IT.NET.USER.ZS", 75.0),
    ]
    for idx, iso in enumerate(["IDN", "MYS", "THA", "VNM", "PHL", "SGP"]):
        for code, base in indicators:
            for year in range(2015, 2025):
                val = base * (1.0 + 0.05 * idx + 0.01 * (year - 2015))
                if iso == "VNM" and code == "GC.DOD.TOTL.GD.ZS":
                    val = None
                wb_rows.append(
                    {
                        "country_iso3": iso,
                        "country_name": iso,
                        "indicator_code": code,
                        "indicator_name": code,
                        "year": year,
                        "value": val,
                        "source_last_updated": "2026-01-15",
                    }
                )

    meta_df = pd.DataFrame(
        [
            {
                "indicator_code": code,
                "indicator_name": code,
                "source_id": "2",
                "source_name": "WDI",
                "source_note": "Synthetic test indicator",
                "source_organization": "World Bank",
            }
            for code, _ in indicators
        ]
    )

    wb_dir = create_snapshot_dir("world_bank", base_raw_dir=raw_dir)
    write_snapshot_artifacts(
        wb_dir,
        {
            "countries": countries,
            "indicator_metadata": meta_df,
            "observations": pd.DataFrame(wb_rows),
        },
        {"source": "world_bank_wdi"},
    )

    imf_rows = [
        {
            "country_iso3": iso,
            "indicator_code": "GGXWDG_NGDP",
            "indicator_name": "General government gross debt (% of GDP)",
            "unit": "percent_gdp",
            "year": year,
            "value": 38.0 + idx * 4.0,
            "is_projection": year > 2024,
        }
        for idx, iso in enumerate(["IDN", "MYS", "THA", "VNM", "PHL", "SGP"])
        for year in range(2020, 2028)
    ]
    imf_dir = create_snapshot_dir("imf_weo", base_raw_dir=raw_dir)
    write_snapshot_artifacts(
        imf_dir,
        {"observations": pd.DataFrame(imf_rows)},
        {"source": "imf_weo"},
    )


def test_warehouse_build_and_quality_checks(tmp_path) -> None:
    raw_dir = tmp_path / "raw"
    db_path = tmp_path / "test_warehouse.duckdb"
    _seed_synthetic_snapshots(raw_dir)

    built_path = build_warehouse(db_path=db_path, base_raw_dir=raw_dir)
    assert built_path.exists()

    summary = get_economic_summary(db_path=db_path)
    assert len(summary) == 6
    vnm_row = summary[summary["country_iso3"] == "VNM"].iloc[0]
    assert vnm_row["fiscal_debt_source"] == "IMF WEO (General Govt Gross Debt)"
    assert pd.notna(vnm_row["fiscal_debt_proxy_pct_gdp"])

    imf_outlook = get_imf_outlook(db_path=db_path)
    assert (imf_outlook["observation_type"] == "IMF Projection").any()

    report = run_quality_report(db_path=db_path)
    assert report["schema_valid"] is True
    assert report["duplicate_keys"] == 0
    assert report["missing_countries"] == []
