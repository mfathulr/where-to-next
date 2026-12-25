"""Shared Plotly chart builders with consistent ASEAN-6 colors and clean layout."""

from __future__ import annotations

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

COUNTRY_COLORS: dict[str, str] = {
    "Indonesia": "#1B4332",
    "Malaysia": "#2B6CB0",
    "Thailand": "#B7791F",
    "Vietnam": "#C53030",
    "Philippines": "#6B46C1",
    "Singapore": "#2D3748",
}


def _apply_clean_layout(fig: go.Figure, title: str, height: int = 420) -> go.Figure:
    fig.update_layout(
        title=dict(text=title, x=0.0, font=dict(size=16)),
        height=height,
        margin=dict(l=48, r=24, t=52, b=44),
        plot_bgcolor="white",
        paper_bgcolor="white",
        legend=dict(orientation="h", yanchor="bottom", y=-0.22, xanchor="left", x=0.0),
    )
    fig.update_xaxes(showgrid=True, gridcolor="#EDF2F7", zerolinecolor="#CBD5E0")
    fig.update_yaxes(showgrid=True, gridcolor="#EDF2F7", zerolinecolor="#CBD5E0")
    return fig


def chart_growth_vs_income(summary_df: pd.DataFrame) -> go.Figure:
    df = summary_df.dropna(subset=["gdp_per_capita_ppp_latest", "gdp_growth_avg_pct"]).copy()
    df["gdp_usd_bn"] = (df["gdp_current_usd_latest"] / 1e9).round(1)
    fig = px.scatter(
        df,
        x="gdp_per_capita_ppp_latest",
        y="gdp_growth_avg_pct",
        size="gdp_usd_bn",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        text="country_iso3",
        hover_data={
            "gdp_usd_bn": ":.1f",
            "gdp_growth_volatility_pct": ":.2f",
            "overall_coverage_pct": ":.1f",
        },
        labels={
            "gdp_per_capita_ppp_latest": "GDP per Capita, PPP (Intl $)",
            "gdp_growth_avg_pct": "Avg Real GDP Growth (%)",
            "country_name": "Country",
            "gdp_usd_bn": "Nominal GDP (US$ Bn)",
        },
    )
    fig.update_traces(textposition="top center")
    return _apply_clean_layout(fig, "Income Level (PPP) vs. Average Real GDP Growth")


def chart_positioning_matrix(assessed_df: pd.DataFrame) -> go.Figure:
    fig = px.scatter(
        assessed_df,
        x="risk_score",
        y="attractiveness_score",
        size="raa_score",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        text="country_name",
        hover_data={
            "raa_score": ":.2f",
            "quadrant": True,
            "overall_coverage_pct": ":.1f",
        },
        labels={
            "risk_score": "Country Risk Score (0-100, higher = riskier)",
            "attractiveness_score": "Market Attractiveness Score (0-100)",
            "country_name": "Country",
        },
    )
    fig.update_traces(textposition="top center", marker=dict(line=dict(width=1, color="white")))

    attr_cut = float(assessed_df["attractiveness_cutoff"].iloc[0])
    risk_cut = float(assessed_df["risk_cutoff"].iloc[0])
    fig.add_hline(y=attr_cut, line_dash="dot", line_color="#718096")
    fig.add_vline(x=risk_cut, line_dash="dot", line_color="#718096")

    fig.add_annotation(
        x=max(5, risk_cut * 0.45),
        y=min(98, attr_cut + (100 - attr_cut) * 0.5),
        text="Strong Candidate",
        showarrow=False,
        font=dict(color="#276749", size=11),
    )
    fig.add_annotation(
        x=min(95, risk_cut + (100 - risk_cut) * 0.5),
        y=min(98, attr_cut + (100 - attr_cut) * 0.5),
        text="High Potential, Risky",
        showarrow=False,
        font=dict(color="#975A16", size=11),
    )
    fig.update_xaxes(range=[0, 100])
    fig.update_yaxes(range=[0, 100])
    return _apply_clean_layout(
        fig, "Strategic Positioning Matrix: Attractiveness vs. Risk", height=460
    )


def chart_raa_ranking(assessed_df: pd.DataFrame) -> go.Figure:
    ordered = assessed_df.sort_values("raa_score", ascending=True)
    fig = px.bar(
        ordered,
        x="raa_score",
        y="country_name",
        orientation="h",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        text="raa_score",
        labels={"raa_score": "Risk-Adjusted Attractiveness (RAA)", "country_name": ""},
    )
    fig.update_traces(texttemplate="%{text:.1f}", textposition="outside")
    fig.update_layout(showlegend=False)
    return _apply_clean_layout(fig, "Risk-Adjusted Attractiveness (RAA) Ranking", height=360)


def chart_scenario_ranks(scenario_df: pd.DataFrame) -> go.Figure:
    fig = px.line(
        scenario_df,
        x="scenario",
        y="raa_rank",
        color="country_name",
        color_discrete_map=COUNTRY_COLORS,
        markers=True,
        labels={
            "scenario": "Strategy Profile",
            "raa_rank": "RAA Rank (1 = Top)",
            "country_name": "",
        },
    )
    fig.update_yaxes(autorange="reversed", dtick=1)
    return _apply_clean_layout(fig, "Ranking Shift Across Strategy Profiles", height=400)
