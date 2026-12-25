"""Pandera schemas for validating raw and staged macroeconomic tables."""

from __future__ import annotations

import pandera.pandas as pa

VALID_ASEAN_ISO3 = {"IDN", "MYS", "THA", "VNM", "PHL", "SGP"}

world_bank_observations_schema = pa.DataFrameSchema(
    {
        "country_iso3": pa.Column(
            str,
            checks=pa.Check.isin(VALID_ASEAN_ISO3),
            nullable=False,
        ),
        "indicator_code": pa.Column(str, nullable=False),
        "year": pa.Column(
            int,
            checks=pa.Check.in_range(1960, 2035),
            nullable=False,
            coerce=True,
        ),
        "value": pa.Column(float, nullable=True, coerce=True),
    },
    strict=False,
)

imf_observations_schema = pa.DataFrameSchema(
    {
        "country_iso3": pa.Column(
            str,
            checks=pa.Check.isin(VALID_ASEAN_ISO3),
            nullable=False,
        ),
        "indicator_code": pa.Column(str, nullable=False),
        "year": pa.Column(
            int,
            checks=pa.Check.in_range(1980, 2040),
            nullable=False,
            coerce=True,
        ),
        "value": pa.Column(float, nullable=True, coerce=True),
        "is_projection": pa.Column(bool, nullable=False),
    },
    strict=False,
)
