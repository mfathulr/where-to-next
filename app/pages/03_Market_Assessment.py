"""Page 3: Market Assessment (Attractiveness, Risk, RAA, and Quadrant Positioning)."""

from __future__ import annotations

import plotly.express as px
import streamlit as st

from app.components.charts import chart_positioning_matrix, chart_raa_ranking
from app.components.data_loader import load_imf_cached, load_panel_cached, warehouse_ready
from where_to_next.analytics.attractiveness import get_attractiveness_contributions
from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.economic_performance import compute_window_summary

st.set_page_config(page_title="Market Assessment | Where to Next?", layout="wide")
st.title("Market Assessment")
st.caption("Independent Market Attractiveness and Country Risk scores combined into RAA.")

if not warehouse_ready():
    st.error("DuckDB warehouse not found. Build the warehouse first.")
    st.stop()

panel = load_panel_cached()
imf = load_imf_cached()

c_win, c_norm = st.columns([2, 1])
with c_win:
    start_year, end_year = st.slider("Analysis Window", 2005, 2024, (2015, 2024))
with c_norm:
    norm_method = st.radio(
        "Normalization Method",
        options=["percentile", "min_max"],
        horizontal=True,
    )

summary = compute_window_summary(panel, imf_df=imf, start_year=start_year, end_year=end_year)
assessed = compute_market_assessment(summary, method=norm_method)

left, right = st.columns([1.3, 1.0])
with left:
    st.plotly_chart(chart_positioning_matrix(assessed), use_container_width=True)
with right:
    st.plotly_chart(chart_raa_ranking(assessed), use_container_width=True)

st.subheader("Score Breakdown and Strategic Action")
cols = [
    "raa_rank",
    "country_name",
    "attractiveness_score",
    "risk_score",
    "raa_score",
    "quadrant",
    "suggested_action",
    "overall_coverage_pct",
    "fiscal_debt_source",
]
st.dataframe(assessed[cols], use_container_width=True, hide_index=True)

st.subheader("Attractiveness Dimension Contributions")
contribs = get_attractiveness_contributions(assessed)
fig_contrib = px.bar(
    contribs,
    x="country_name",
    y="weighted_contribution",
    color="dimension",
    barmode="stack",
    title="Weighted Point Contribution by Dimension",
    labels={
        "country_name": "",
        "weighted_contribution": "Weighted Points",
        "dimension": "Dimension",
    },
)
fig_contrib.update_layout(plot_bgcolor="white", paper_bgcolor="white")
st.plotly_chart(fig_contrib, use_container_width=True)
