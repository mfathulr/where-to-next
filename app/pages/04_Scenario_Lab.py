"""Page 4: Interactive Scenario Lab and Monte Carlo sensitivity testing."""

from __future__ import annotations

import streamlit as st

from app.components.charts import chart_scenario_ranks
from app.components.data_loader import (
    load_configs_cached,
    load_imf_cached,
    load_panel_cached,
    warehouse_ready,
)
from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.economic_performance import compute_window_summary
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)

st.set_page_config(page_title="Scenario Lab | Where to Next?", layout="wide")
st.title("Scenario Lab")
st.caption(
    "Decision simulation tool: test how company priorities change country rankings. "
    "Changing weights alters strategic preference, not underlying country fundamentals."
)

if not warehouse_ready():
    st.error("DuckDB warehouse not found. Build the warehouse first.")
    st.stop()

panel = load_panel_cached()
imf = load_imf_cached()
_, _, scenarios_cfg = load_configs_cached()

preset_keys = list(scenarios_cfg.keys())
selected_preset = st.selectbox(
    "Start from a Strategy Profile",
    options=preset_keys,
    format_func=lambda k: f"{scenarios_cfg[k]['label']} ({scenarios_cfg[k]['description']})",
)
base_weights = scenarios_cfg[selected_preset]["weights"]

norm_method = st.radio("Normalization", ["percentile", "min_max"], horizontal=True)

st.subheader("Custom Attractiveness Weights (Must Sum to 100%)")
w_cols = st.columns(3)
custom_weights = {}
for idx, (dim, default_val) in enumerate(base_weights.items()):
    custom_weights[dim] = w_cols[idx % 3].slider(
        dim.replace("_", " ").title(),
        min_value=0,
        max_value=60,
        value=int(default_val),
        step=5,
    )

total_w = sum(custom_weights.values())
if total_w != 100:
    st.warning(f"Current weight total is {total_w}%. Adjust sliders so total equals 100%.")
    st.stop()

summary = compute_window_summary(panel, imf_df=imf, start_year=2015, end_year=2024)
custom_assessed = compute_market_assessment(
    summary, attractiveness_weights=custom_weights, method=norm_method
)
scenario_df = run_scenario_comparison(summary, method=norm_method, custom_weights=custom_weights)

st.plotly_chart(chart_scenario_ranks(scenario_df), use_container_width=True)

st.subheader("Custom Scenario Result")
st.dataframe(
    custom_assessed[
        ["raa_rank", "country_name", "attractiveness_score", "risk_score", "raa_score", "quadrant"]
    ],
    use_container_width=True,
    hide_index=True,
)

st.subheader("Monte Carlo Weight Sensitivity (250 Random Weight Draws)")
mc_df = run_weight_sensitivity_monte_carlo(summary, n_simulations=250, method=norm_method, seed=42)
st.dataframe(mc_df, use_container_width=True, hide_index=True)
