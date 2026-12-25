"""Page 5: Data Governance, Coverage, and Methodology."""

from __future__ import annotations

import plotly.express as px
import streamlit as st

from app.components.data_loader import (
    load_coverage_cached,
    load_metadata_cached,
    warehouse_ready,
)
from where_to_next.utils.config import flatten_world_bank_indicators, load_scoring_weights

st.set_page_config(page_title="Data & Methodology | Where to Next?", layout="wide")
st.title("Data & Methodology")
st.caption("Source freshness, observation completeness, indicator dictionary, and scoring rules.")

if not warehouse_ready():
    st.error("DuckDB warehouse not found. Build the warehouse first.")
    st.stop()

st.subheader("1. Ingestion Snapshots & Freshness")
st.dataframe(load_metadata_cached(), use_container_width=True, hide_index=True)

st.subheader("2. Data Coverage Heatmap (2015-2024 Window)")
coverage = load_coverage_cached()
pivot = coverage.pivot(index="indicator_name", columns="country_name", values="coverage_pct")
fig_cov = px.imshow(
    pivot,
    text_auto=".0f",
    color_continuous_scale="YlGn",
    zmin=0,
    zmax=100,
    aspect="auto",
    title="Non-Null Observation Coverage (%) per Indicator and Country",
)
st.plotly_chart(fig_cov, use_container_width=True)

st.subheader("3. Configured Indicator Catalog")
st.dataframe(flatten_world_bank_indicators(), use_container_width=True, hide_index=True)

st.subheader("4. Default Scoring Weights & Parameters")
st.json(load_scoring_weights())
