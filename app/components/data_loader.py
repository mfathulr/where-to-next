"""Cached DuckDB data loaders for the Streamlit intelligence app."""

from __future__ import annotations

import pandas as pd
import streamlit as st

from where_to_next.utils.config import load_countries, load_scenarios, load_scoring_weights
from where_to_next.utils.paths import get_warehouse_path
from where_to_next.warehouse.queries import (
    get_countries,
    get_country_coverage,
    get_economic_summary,
    get_imf_outlook,
    get_ingestion_metadata,
    get_macro_panel,
)


def warehouse_ready() -> bool:
    return get_warehouse_path().exists()


@st.cache_data(ttl=600)
def load_panel_cached() -> pd.DataFrame:
    return get_macro_panel()


@st.cache_data(ttl=600)
def load_summary_cached() -> pd.DataFrame:
    return get_economic_summary()


@st.cache_data(ttl=600)
def load_coverage_cached() -> pd.DataFrame:
    return get_country_coverage()


@st.cache_data(ttl=600)
def load_imf_cached() -> pd.DataFrame:
    return get_imf_outlook()


@st.cache_data(ttl=600)
def load_countries_cached() -> pd.DataFrame:
    return get_countries()


@st.cache_data(ttl=600)
def load_metadata_cached() -> pd.DataFrame:
    return get_ingestion_metadata()


@st.cache_data(ttl=600)
def load_configs_cached() -> tuple[list[dict], dict, dict]:
    return load_countries(), load_scoring_weights(), load_scenarios()
