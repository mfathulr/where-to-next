"""Page 2: Country Intelligence deep-dive."""

from __future__ import annotations

import plotly.express as px
import streamlit as st

from app.components.charts import COUNTRY_COLORS
from app.components.data_loader import load_imf_cached, load_panel_cached, warehouse_ready

st.set_page_config(page_title="Country Intelligence | Where to Next?", layout="wide")
st.title("Country Intelligence")
st.caption("Historical trends, trade & FDI dynamics, and official IMF WEO projections.")

if not warehouse_ready():
    st.error("DuckDB warehouse not found. Build the warehouse first.")
    st.stop()

panel = load_panel_cached()
imf = load_imf_cached()

country_names = sorted(panel["country_name"].unique().tolist())
selected_country = st.selectbox(
    "Select Country",
    country_names,
    index=country_names.index("Vietnam") if "Vietnam" in country_names else 0,
)

country_panel = panel[panel["country_name"] == selected_country]
country_imf = imf[imf["country_name"] == selected_country]

ind_options = (
    country_panel[["indicator_code", "indicator_name"]]
    .drop_duplicates()
    .sort_values("indicator_name")
)
label_map = dict(zip(ind_options["indicator_name"], ind_options["indicator_code"]))
selected_ind_name = st.selectbox("Inspect Historical World Bank Indicator", list(label_map.keys()))
selected_code = label_map[selected_ind_name]

series_df = country_panel[country_panel["indicator_code"] == selected_code].sort_values("year")
fig_hist = px.line(
    series_df,
    x="year",
    y="value",
    markers=True,
    title=f"{selected_country}: {selected_ind_name}",
    color_discrete_sequence=[COUNTRY_COLORS.get(selected_country, "#2B6CB0")],
    labels={"year": "Year", "value": series_df["unit"].iloc[0] if not series_df.empty else "Value"},
)
fig_hist.update_layout(plot_bgcolor="white", paper_bgcolor="white")
st.plotly_chart(fig_hist, use_container_width=True)

st.subheader("IMF World Economic Outlook: Historical vs. Official Projections")
if country_imf.empty:
    st.info("No IMF WEO records loaded for this country.")
else:
    c1, c2 = st.columns(2)
    for col_box, code, title in [
        (c1, "NGDP_RPCH", "Real GDP Growth (%) - IMF WEO"),
        (c2, "PCPIPCH", "CPI Inflation (%) - IMF WEO"),
    ]:
        sub = country_imf[country_imf["indicator_code"] == code].sort_values("year")
        fig_imf = px.line(
            sub,
            x="year",
            y="value",
            color="observation_type",
            markers=True,
            title=f"{selected_country}: {title}",
            color_discrete_map={"Historical": "#2B6CB0", "IMF Projection": "#C53030"},
        )
        fig_imf.update_layout(plot_bgcolor="white", paper_bgcolor="white")
        col_box.plotly_chart(fig_imf, use_container_width=True)
