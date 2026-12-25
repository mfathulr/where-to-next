"""Where to Next? - Streamlit Intelligence Application Entrypoint."""

from __future__ import annotations

import streamlit as st

from app.components.data_loader import load_metadata_cached, warehouse_ready

st.set_page_config(
    page_title="Where to Next? | ASEAN Market Intelligence",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.title("Where to Next?")
st.caption(
    "A practical macroeconomic screening and decision support tool for ASEAN-6 expansion planning."
)

if not warehouse_ready():
    st.error(
        "DuckDB warehouse not found. Run `uv run python -m where_to_next.ingestion.world_bank`, "
        "`uv run python -m where_to_next.ingestion.imf`, and "
        "`uv run python -m where_to_next.warehouse.build` first."
    )
    st.stop()

st.markdown(
    """
    ### Decision Question
    **Where should a regional consumer goods and digital commerce company expand
    over the next 3 to 5 years, why does that market stand out, and what
    macroeconomic risks should we prepare for?**

    Use the sidebar pages to move from a regional overview down to country-level
    trends, independent Attractiveness vs. Risk scoring, interactive scenario
    testing, and full source governance:

    1. **Regional Overview:** Executive read on scale, growth, inflation, and
       purchasing power across ASEAN-6.
    2. **Country Intelligence:** Historical trajectories, trade/FDI profile, and
       IMF projections vs. actuals.
    3. **Market Assessment:** Independent Attractiveness and Country Risk scores,
       Risk-Adjusted Attractiveness (RAA), and four-quadrant positioning.
    4. **Scenario Lab:** Adjust weights, switch normalization methods, compare
       strategy profiles, and inspect Monte Carlo rank stability.
    5. **Data & Methodology:** Data freshness, coverage gaps, indicator
       dictionary, and scoring assumptions.
    """
)

st.subheader("Data Freshness")
meta_df = load_metadata_cached()
st.dataframe(meta_df, use_container_width=True, hide_index=True)

st.info(
    "Scope note: This application covers Level 1 Macroeconomic Screening "
    "(World Bank WDI + IMF WEO). Shortlisted markets still require Level 2 "
    "Commercial Due Diligence (category sizing, tariffs, logistics, and "
    "competitor mapping)."
)
