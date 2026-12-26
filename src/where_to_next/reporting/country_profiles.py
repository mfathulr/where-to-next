"""Generate individual ASEAN-6 country profiles and an executive presentation deck."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from where_to_next.analytics.country_benchmarking import (
    benchmark_against_baseline,
    summarize_imf_outlook,
)
from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)
from where_to_next.utils.logging import get_logger
from where_to_next.utils.paths import get_project_root
from where_to_next.warehouse.queries import (
    get_economic_summary,
    get_imf_outlook,
)

logger = get_logger(__name__)


def _fmt(val: float | None, suffix: str = "", digits: int = 2) -> str:
    if val is None or pd.isna(val):
        return "N/A"
    return f"{float(val):,.{digits}f}{suffix}"


def _build_single_country_profile(
    summary_row: pd.Series,
    assessed_row: pd.Series,
    bench_row: pd.Series,
    imf_rows: pd.DataFrame,
    mc_row: pd.Series,
) -> str:
    name = summary_row["country_name"]
    iso3 = summary_row["country_iso3"]
    role = summary_row["analysis_role"]
    gdp_bn = (
        summary_row["gdp_current_usd_latest"] / 1e9
        if pd.notna(summary_row["gdp_current_usd_latest"])
        else None
    )
    pop_m = (
        summary_row["population_latest"] / 1e6
        if pd.notna(summary_row["population_latest"])
        else None
    )

    gdp_outlook = imf_rows[imf_rows["indicator_code"] == "NGDP_RPCH"]
    cpi_outlook = imf_rows[imf_rows["indicator_code"] == "PCPIPCH"]
    proj_gdp = (
        _fmt(gdp_outlook["projected_avg_pct"].iloc[0], "%") if not gdp_outlook.empty else "N/A"
    )
    proj_cpi = (
        _fmt(cpi_outlook["projected_avg_pct"].iloc[0], "%") if not cpi_outlook.empty else "N/A"
    )

    ppp_val = _fmt(summary_row["gdp_per_capita_ppp_latest"], "", 0)
    vol_val = _fmt(summary_row["gdp_growth_volatility_pct"], " pp")
    cab_val = _fmt(summary_row["current_account_avg_pct_gdp"], "%")
    net_val = _fmt(summary_row["internet_users_pct_latest"], "%", 1)

    lines = [
        f"# Country Opportunity Profile: {name} ({iso3})",
        "",
        f"- **Analysis Role:** {role}",
        f"- **Strategic Quadrant:** {assessed_row['quadrant']}",
        f"- **Suggested Action:** {assessed_row['suggested_action']}",
        f"- **Balanced RAA Rank:** #{int(assessed_row['raa_rank'])} of 6 "
        f"(RAA: {assessed_row['raa_score']:.2f})",
        f"- **Data Coverage (2015-2024):** {summary_row['overall_coverage_pct']:.1f}%",
        "",
        "## 1. Scoring Summary (0-100 Scale)",
        "",
        "| Metric | Score | Notes |",
        "| --- | --- | --- |",
        f"| Market Attractiveness | {assessed_row['attractiveness_score']:.2f} | "
        f"Rank #{int(assessed_row['attractiveness_rank'])} (higher is better) |",
        f"| Country Risk | {assessed_row['risk_score']:.2f} | "
        f"Safest rank #{int(assessed_row['risk_rank_safest'])} (higher is riskier) |",
        f"| Risk-Adjusted Attractiveness (RAA) | {assessed_row['raa_score']:.2f} | "
        f"Attractiveness x (1 - Risk / 100) |",
        f"| Monte Carlo Top-2 Probability | {mc_row['top_2_prob_pct']:.1f}% | "
        f"Mean rank {mc_row['mean_rank']:.2f} (std {mc_row['rank_std']:.2f}) |",
        "",
        "## 2. Core Macroeconomic Indicators (2015-2024)",
        "",
        "| Indicator | Value | Comparison vs. Indonesia Baseline |",
        "| --- | --- | --- |",
        f"| Nominal GDP (Latest) | US$ {_fmt(gdp_bn, ' Bn', 1)} | "
        f"{_fmt(bench_row['gdp_ratio_vs_baseline'], 'x')} of Indonesia |",
        f"| Population (Latest) | {_fmt(pop_m, 'M', 1)} | "
        f"Urban share: {_fmt(summary_row['urban_pop_pct_latest'], '%', 1)} |",
        f"| GDP per Capita, PPP (Latest) | Intl$ {ppp_val} | "
        f"{_fmt(bench_row['ppp_ratio_vs_baseline'], 'x')} of Indonesia |",
        f"| Avg Real GDP Growth | {_fmt(summary_row['gdp_growth_avg_pct'], '%')} | "
        f"{_fmt(bench_row['gdp_growth_diff_pp'], ' pp')} vs. Indonesia |",
        f"| GDP Growth Volatility (StdDev) | {vol_val} | Lower means steadier expansion |",
        f"| Avg CPI Inflation | {_fmt(summary_row['inflation_avg_pct'], '%')} | "
        f"{_fmt(bench_row['inflation_diff_pp'], ' pp')} vs. Indonesia |",
        f"| Fiscal Debt Proxy (% GDP) | {_fmt(summary_row['fiscal_debt_proxy_pct_gdp'], '%')} | "
        f"Source: {summary_row['fiscal_debt_source']} |",
        f"| Current Account Balance (% GDP) | {cab_val} | External balance cushion |",
        f"| Trade Openness (% GDP) | {_fmt(summary_row['trade_openness_avg_pct_gdp'], '%', 1)} | "
        f"FDI inflows: {_fmt(summary_row['fdi_inflows_avg_pct_gdp'], '%')} of GDP |",
        f"| Internet Penetration (Latest) | {net_val} | "
        f"{_fmt(bench_row['internet_diff_pp'], ' pp')} vs. Indonesia |",
        "",
        "## 3. IMF WEO Medium-Term Outlook",
        "",
        f"- **Projected Avg Real GDP Growth:** {proj_gdp}",
        f"- **Projected Avg CPI Inflation:** {proj_cpi}",
        "",
        "## 4. Level 2 Commercial Due Diligence Checklist",
        "",
        "Before making any capital commitment in this market, the expansion team should verify:",
        "- Category-specific consumer demand and local price elasticity.",
        "- Import duties, product registration timelines, and local licensing rules.",
        "- Modern trade vs. e-commerce channel share and last-mile fulfillment costs.",
        "- Incumbent local and regional competitor positioning.",
    ]
    return "\n".join(lines) + "\n"


def _build_presentation_deck(
    summary_df: pd.DataFrame,
    assessed_df: pd.DataFrame,
    scenario_df: pd.DataFrame,
    mc_df: pd.DataFrame,
) -> str:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    top1 = assessed_df.iloc[0]
    top2 = assessed_df.iloc[1]
    fastest = summary_df.sort_values("gdp_growth_avg_pct", ascending=False).iloc[0]
    safest = assessed_df.sort_values("risk_score", ascending=True).iloc[0]
    piv = scenario_df.pivot(index="country_name", columns="scenario", values="raa_rank")

    lines = [
        "# Executive Presentation: Where to Next? (ASEAN-6 Expansion Screening)",
        "",
        f"Date: {now_str} | Audience: CEO, Strategy, Finance & Expansion Leadership",
        "",
        "---",
        "",
        "## Slide 1: Decision Context",
        "- **Question:** Where should we expand in the next 3 to 5 years, why, and what risks?",
        "- **Constraint:** Finite expansion budget allows prioritizing 1 to 2 ASEAN markets.",
        "- **Scope:** Level 1 Macroeconomic Screening across ASEAN-6 (Indonesia baseline).",
        "",
        "---",
        "",
        "## Slide 2: Executive Takeaway",
        f"- **Top Screening Candidates (Balanced Strategy):** {top1['country_name']} "
        f"(RAA {top1['raa_score']:.1f}) and {top2['country_name']} (RAA {top2['raa_score']:.1f}).",
        f"- **Fastest 10-Year Growth:** {fastest['country_name']} "
        f"({_fmt(fastest['gdp_growth_avg_pct'], '%')} avg real GDP growth, 2015-2024).",
        f"- **Lowest Macro Risk Score:** {safest['country_name']} "
        f"(Risk {safest['risk_score']:.1f}/100).",
        "- **Action:** Advance top 1 to 2 candidates into Level 2 commercial due diligence.",
        "",
        "---",
        "",
        "## Slide 3: Methodology at a Glance",
        "- **Sources:** World Bank WDI API v2 (historical) + IMF WEO (5-year projections).",
        "- **Consistency:** All cross-country comparisons locked to the 2015-2024 window.",
        (
            "- **Separation of Concerns:** Market Attractiveness (6 dims) and Country Risk "
            "(5 dims) scored independently on a 0-100 percentile scale before RAA."
        ),
        (
            "- **Transparency:** No silent imputation; coverage percentage and debt source "
            "are displayed on every table."
        ),
        "",
        "---",
        "",
        "## Slide 4: Regional Economic Landscape (2015-2024)",
        "",
        "| Country | GDP (US$ Bn) | GDP/Cap PPP | Avg Growth (%) | Growth Vol | Avg CPI (%) |",
        "| --- | --- | --- | --- | --- | --- |",
    ]

    for _, r in summary_df.sort_values("gdp_current_usd_latest", ascending=False).iterrows():
        gdp_bn = (
            r["gdp_current_usd_latest"] / 1e9 if pd.notna(r["gdp_current_usd_latest"]) else None
        )
        lines.append(
            f"| {r['country_name']} | {_fmt(gdp_bn, '', 1)} | "
            f"{_fmt(r['gdp_per_capita_ppp_latest'], '', 0)} | "
            f"{_fmt(r['gdp_growth_avg_pct'], '%')} | "
            f"{_fmt(r['gdp_growth_volatility_pct'], '')} | "
            f"{_fmt(r['inflation_avg_pct'], '%')} |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## Slide 5: Market Attractiveness vs. Country Risk",
            "",
            "| Rank | Country | Attractiveness | Risk | RAA | Quadrant |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for _, r in assessed_df.iterrows():
        lines.append(
            f"| #{int(r['raa_rank'])} | {r['country_name']} | {r['attractiveness_score']:.1f} | "
            f"{r['risk_score']:.1f} | {r['raa_score']:.1f} | {r['quadrant']} |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## Slide 6: Strategy Sensitivity (Balanced vs. Growth vs. Risk-Averse)",
            "",
            "| Country | Balanced | Growth-Oriented | Risk-Averse |",
            "| --- | --- | --- | --- |",
        ]
    )
    for cname, row in piv.iterrows():
        lines.append(
            f"| {cname} | #{int(row.get('Balanced', 0))} | "
            f"#{int(row.get('Growth-Oriented', 0))} | #{int(row.get('Risk-Averse', 0))} |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## Slide 7: Monte Carlo Rank Stability (250 Weight Draws)",
            "",
            "| Country | Mean Rank | Rank Std | Best | Worst | Top-2 Probability |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for _, r in mc_df.iterrows():
        lines.append(
            f"| {r['country_name']} | {r['mean_rank']:.2f} | {r['rank_std']:.2f} | "
            f"#{int(r['best_rank'])} | #{int(r['worst_rank'])} | {r['top_2_prob_pct']:.1f}% |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## Slide 8: Key Risks & Watchlist",
            (
                "- **Growth Volatility:** Deeper pandemic contractions raise historical "
                "volatility and signal cyclical exposure."
            ),
            (
                "- **Inflation & Purchasing Power:** Persistent CPI above 4% compresses "
                "mass-market consumer margins."
            ),
            (
                "- **Fiscal & External Cushion:** Monitor sovereign debt levels and "
                "current account deficits."
            ),
            "",
            "---",
            "",
            "## Slide 9: Scope Boundaries (What Macro Data Cannot Prove)",
            (
                "- High GDP per capita does not equal high median household spending "
                "in our specific product category."
            ),
            (
                "- Import tariffs, product licensing, and local logistics networks can "
                "flip unit economics."
            ),
            "- Macro screening is Gate 1, not a substitute for local commercial fieldwork.",
            "",
            "---",
            "",
            "## Slide 10: Recommended Next Steps (Next 60 Days)",
            (
                f"1. Approve Level 2 commercial due diligence for **{top1['country_name']}** "
                f"and **{top2['country_name']}**."
            ),
            (
                "2. Commission category market sizing, retail channel audit, and "
                "regulatory import assessment."
            ),
            (
                "3. Re-run the Scenario Lab in Streamlit with Finance to finalize risk "
                "thresholds before budget sign-off."
            ),
        ]
    )
    return "\n".join(lines) + "\n"


def generate_profiles_and_deck(
    profiles_dir: Path | None = None,
    executive_dir: Path | None = None,
) -> tuple[list[Path], Path]:
    """Generate 6 country profile Markdown files and the 10-slide executive presentation."""
    summary_df = get_economic_summary()
    imf_df = get_imf_outlook()
    assessed_df = compute_market_assessment(summary_df, method="percentile")
    bench_df = benchmark_against_baseline(summary_df, baseline_iso3="IDN")
    outlook_df = summarize_imf_outlook(imf_df, hist_start=2015, hist_end=2024)
    scenario_df = run_scenario_comparison(summary_df, method="percentile")
    mc_df = run_weight_sensitivity_monte_carlo(summary_df, n_simulations=250, seed=42)

    p_dir = profiles_dir or (get_project_root() / "reports" / "country_profiles")
    e_dir = executive_dir or (get_project_root() / "reports" / "executive")
    p_dir.mkdir(parents=True, exist_ok=True)
    e_dir.mkdir(parents=True, exist_ok=True)

    written_profiles: list[Path] = []
    for _, s_row in summary_df.iterrows():
        iso3 = s_row["country_iso3"]
        a_row = assessed_df[assessed_df["country_iso3"] == iso3].iloc[0]
        b_row = bench_df[bench_df["country_iso3"] == iso3].iloc[0]
        m_row = mc_df[mc_df["country_iso3"] == iso3].iloc[0]
        i_rows = outlook_df[outlook_df["country_iso3"] == iso3]

        md = _build_single_country_profile(s_row, a_row, b_row, i_rows, m_row)
        out_file = p_dir / f"{iso3.lower()}_profile.md"
        out_file.write_text(md, encoding="utf-8")
        written_profiles.append(out_file)

    deck_md = _build_presentation_deck(summary_df, assessed_df, scenario_df, mc_df)
    deck_path = e_dir / "executive_presentation.md"
    deck_path.write_text(deck_md, encoding="utf-8")

    logger.info(
        "Generated %d country profiles and presentation deck at %s",
        len(written_profiles),
        deck_path,
    )
    return written_profiles, deck_path


if __name__ == "__main__":
    generate_profiles_and_deck()
