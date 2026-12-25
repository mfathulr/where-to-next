"""Page 1: Regional Overview for executive decision-makers."""

from __future__ import annotations

import plotly.express as px
import streamlit as st

from app.components.charts import COUNTRY_COLORS, chart_growth_vs_income
from app.components.data_loader import (
    load_imf_cached,
    load_panel_cached,
    warehouse_ready,
)
from where_to_next.analytics.economic_performance import compute_window_summary

st.set_page_config(page_title="Regional Overview | Where to Next?", layout="wide")
st.title("Regional Overview (ASEAN-6)")
st.caption(
    "Macroeconomic scale, real growth, inflation, and purchasing power on a consistent period."
)

if not warehouse_ready():
    st.error("DuckDB warehouse not found. Build the warehouse first.")
    st.stop()

panel = load_panel_cached()
imf = load_imf_cached()

col_a, col_b = st.columns(2)
with col_a:
    start_year, end_year = st.slider(
        "Comparison Window (Years)",
        min_value=2005,
        max_value=2024,
        value=(2015, 2024),
    )

summary = compute_window_summary(panel, imf_df=imf, start_year=start_year, end_year=end_year)

total_gdp_tn = summary["gdp_current_usd_latest"].sum() / 1e12
total_pop_m = summary["population_latest"].sum() / 1e6
fastest = summary.sort_values("gdp_growth_avg_pct", ascending=False).iloc[0]
lowest_cpi = summary.sort_values("inflation_avg_pct", ascending=True).iloc[0]

k1, k2, k3, k4 = st.columns(4)
k1.metric("Combined ASEAN-6 GDP", f"US$ {total_gdp_tn:.2f}T")
k2.metric("Combined Population", f"{total_pop_m:.0f}M")
k3.metric(
    "Fastest Avg GDP Growth",
    f"{fastest['country_name']}",
    f"{fastest['gdp_growth_avg_pct']:.2f}% / yr",
)
k4.metric(
    "Lowest Avg Inflation",
    f"{lowest_cpi['country_name']}",
    f"{lowest_cpi['inflation_avg_pct']:.2f}% / yr",
)

st.plotly_chart(chart_growth_vs_income(summary), use_container_width=True)

c1, c2 = st.columns(2)
with c1:
    fig_growth = px.bar(
        summary.sort_values("gdp_growth_avg_pct", ascending=True),
        x="gdp_growth_avg_pct",
        y="country_name",
        orientation="h",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        error_x="gdp_growth_volatility_pct",
        title=f"Average Real GDP Growth +/- 1 StdDev ({start_year}-{end_year})",
        labels={"gdp_growth_avg_pct": "Avg GDP Growth (%)", "country_name": ""},
    )
    fig_growth.update_layout(showlegend=False, plot_bgcolor="white", paper_bgcolor="white")
    st.plotly_chart(fig_growth, use_container_width=True)

with c2:
    fig_cpi = px.bar(
        summary.sort_values("inflation_avg_pct", ascending=True),
        x="inflation_avg_pct",
        y="country_name",
        orientation="h",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        title=f"Average Annual CPI Inflation ({start_year}-{end_year})",
        labels={"inflation_avg_pct": "Avg CPI Inflation (%)", "country_name": ""},
    )
    fig_cpi.add_vline(x=4.0, line_dash="dot", line_color="#C53030", annotation_text="4% upper band")
    fig_cpi.update_layout(showlegend=False, plot_bgcolor="white", paper_bgcolor="white")
    st.plotly_chart(fig_cpi, use_container_width=True)

st.subheader("Regional Comparison Table")
display_cols = [
    "country_name",
    "analysis_role",
    "gdp_current_usd_latest",
    "gdp_per_capita_ppp_latest",
    "gdp_growth_avg_pct",
    "gdp_growth_volatility_pct",
    "inflation_avg_pct",
    "internet_users_pct_latest",
    "overall_coverage_pct",
]
st.dataframe(summary[display_cols].round(2), use_container_width=True, hide_index=True)
