"""Executive report and country profile generator (Markdown + PDF)."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from fpdf import FPDF

from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)
from where_to_next.utils.logging import get_logger
from where_to_next.utils.paths import get_project_root
from where_to_next.warehouse.queries import (
    get_economic_summary,
    get_ingestion_metadata,
)

logger = get_logger(__name__)


def _fmt(val: float | None, suffix: str = "", digits: int = 2) -> str:
    if val is None or pd.isna(val):
        return "N/A"
    return f"{float(val):,.{digits}f}{suffix}"


def build_executive_markdown(
    summary_df: pd.DataFrame,
    assessed_df: pd.DataFrame,
    scenario_df: pd.DataFrame,
    mc_df: pd.DataFrame,
    metadata_df: pd.DataFrame,
) -> str:
    """Render an evidence-backed regional market intelligence brief in Markdown."""
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    top1 = assessed_df.iloc[0]
    top2 = assessed_df.iloc[1] if len(assessed_df) > 1 else top1

    lines = [
        "# Regional Market Intelligence Brief: ASEAN-6 Expansion Screening",
        "",
        f"Generated: {now_str} | Scope: Level 1 Macroeconomic Screening (2016-2025 window)",
        "",
        "## 1. Executive Summary",
        "",
        (
            f"Under the default Balanced strategy (percentile normalization), "
            f"**{top1['country_name']}** "
            f"(RAA: {top1['raa_score']:.2f}, Attractiveness: {top1['attractiveness_score']:.2f}, "
            f"Risk: {top1['risk_score']:.2f}) and **{top2['country_name']}** "
            f"(RAA: {top2['raa_score']:.2f}, Attractiveness: {top2['attractiveness_score']:.2f}, "
            f"Risk: {top2['risk_score']:.2f}) lead the ASEAN-6 screening shortlist."
        ),
        "",
        (
            "These results do not automatically authorize market entry. They narrow the 6-country "
            "universe down to 1 or 2 markets that justify Level 2 commercial due diligence "
            "(category sizing, local pricing, import tariffs, logistics, and competitor mapping)."
        ),
        "",
        "## 2. Market Assessment Ranking (Balanced Strategy)",
        "",
        "| Rank | Country | Attractiveness | Risk | RAA | Quadrant | Coverage (%) |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]

    for _, r in assessed_df.iterrows():
        lines.append(
            f"| {int(r['raa_rank'])} | {r['country_name']} | {r['attractiveness_score']:.2f} | "
            f"{r['risk_score']:.2f} | {r['raa_score']:.2f} | {r['quadrant']} | "
            f"{r['overall_coverage_pct']:.1f}% |"
        )

    lines.extend(
        [
            "",
            "## 3. Core Macroeconomic Snapshot (2016-2025)",
            "",
            "| Country | Nominal GDP (US$ Bn) | GDP/Cap PPP (Intl $) | Avg GDP Growth (%) | "
            "Growth Vol (pp) | Avg CPI (%) | Internet (%) |",
            "| --- | --- | --- | --- | --- | --- | --- |",
        ]
    )

    for _, r in summary_df.sort_values("gdp_current_usd_latest", ascending=False).iterrows():
        gdp_bn = (
            r["gdp_current_usd_latest"] / 1e9 if pd.notna(r["gdp_current_usd_latest"]) else None
        )
        lines.append(
            f"| {r['country_name']} | {_fmt(gdp_bn, '', 1)} | "
            f"{_fmt(r['gdp_per_capita_ppp_latest'], '', 0)} | "
            f"{_fmt(r['gdp_growth_avg_pct'], '%')} | "
            f"{_fmt(r['gdp_growth_volatility_pct'], '')} | "
            f"{_fmt(r['inflation_avg_pct'], '%')} | "
            f"{_fmt(r['internet_users_pct_latest'], '%', 1)} |"
        )

    lines.extend(
        [
            "",
            "## 4. Strategy Sensitivity (Monte Carlo, 250 Random Weight Draws)",
            "",
            "| Country | Mean Rank | Rank Std | Best | Worst | Top-2 Probability |",
            "| --- | --- | --- | --- | --- | --- |",
        ]
    )
    for _, r in mc_df.iterrows():
        lines.append(
            f"| {r['country_name']} | {r['mean_rank']:.2f} | {r['rank_std']:.2f} | "
            f"{int(r['best_rank'])} | {int(r['worst_rank'])} | {r['top_2_prob_pct']:.1f}% |"
        )

    lines.extend(
        [
            "",
            "## 5. Strategy Profile Rank Comparison",
            "",
            "| Country | Balanced | Growth-Oriented | Risk-Averse |",
            "| --- | --- | --- | --- |",
        ]
    )
    piv = scenario_df.pivot(index="country_name", columns="scenario", values="raa_rank")
    for country_name, row in piv.iterrows():
        b_rk = int(row.get("Balanced", 0))
        g_rk = int(row.get("Growth-Oriented", 0))
        r_rk = int(row.get("Risk-Averse", 0))
        lines.append(f"| {country_name} | #{b_rk} | #{g_rk} | #{r_rk} |")

    lines.extend(
        [
            "",
            "## 6. Assumptions, Limitations, and Next Steps",
            "",
            (
                "- **Level 1 vs. Level 2:** Macroeconomic health does not prove "
                "category-level product demand."
            ),
            (
                "- **GDP per capita caveat:** GDP per capita (even in PPP) is an "
                "average, not median household income."
            ),
            (
                "- **Missing data:** No missing source values were silently imputed; "
                "coverage is tracked per country."
            ),
            "- **Data sources:** World Bank WDI API v2 and IMF World Economic Outlook.",
        ]
    )

    if not metadata_df.empty:
        lines.extend(["", "### Snapshot Metadata", ""])
        for _, m in metadata_df.iterrows():
            lines.append(
                f"- `{m['source']}`: snapshot `{m['snapshot_id']}` "
                f"(retrieved `{m['retrieved_at_utc']}`, rows: {m['observation_rows']})"
            )

    return "\n".join(lines) + "\n"


def write_simple_pdf(markdown_text: str, pdf_path: Path) -> Path:
    """Render the executive brief into a clean, readable PDF report."""
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    pdf.set_font("Helvetica", size=10)

    for raw_line in markdown_text.splitlines():
        line = raw_line.encode("latin-1", errors="replace").decode("latin-1")
        if line.startswith("# "):
            pdf.set_font("Helvetica", "B", 15)
            pdf.multi_cell(pdf.epw, 8, line[2:].strip(), new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2)
            pdf.set_font("Helvetica", size=10)
        elif line.startswith("## "):
            pdf.ln(3)
            pdf.set_font("Helvetica", "B", 12)
            pdf.multi_cell(pdf.epw, 7, line[3:].strip(), new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", size=10)
        elif line.startswith("### "):
            pdf.ln(2)
            pdf.set_font("Helvetica", "B", 10)
            pdf.multi_cell(pdf.epw, 6, line[4:].strip(), new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", size=10)
        elif line.strip() == "":
            pdf.ln(2)
        else:
            clean = line.replace("**", "").replace("`", "")
            pdf.multi_cell(pdf.epw, 5.5, clean, new_x="LMARGIN", new_y="NEXT")

    pdf_path.parent.mkdir(parents=True, exist_ok=True)
    pdf.output(str(pdf_path))
    return pdf_path


def generate_executive_reports(output_dir: Path | None = None) -> tuple[Path, Path]:
    """Generate the Regional Market Intelligence Brief (Markdown and PDF) from DuckDB."""
    summary_df = get_economic_summary()
    metadata_df = get_ingestion_metadata()
    assessed_df = compute_market_assessment(summary_df, method="percentile")
    scenario_df = run_scenario_comparison(summary_df, method="percentile")
    mc_df = run_weight_sensitivity_monte_carlo(summary_df, n_simulations=250, seed=42)

    md_text = build_executive_markdown(summary_df, assessed_df, scenario_df, mc_df, metadata_df)
    target_dir = output_dir or (get_project_root() / "reports" / "executive")
    target_dir.mkdir(parents=True, exist_ok=True)

    md_path = target_dir / "regional_market_intelligence_brief.md"
    pdf_path = target_dir / "regional_market_intelligence_brief.pdf"
    md_path.write_text(md_text, encoding="utf-8")
    write_simple_pdf(md_text, pdf_path)

    logger.info("Executive reports generated at %s and %s", md_path, pdf_path)
    return md_path, pdf_path


if __name__ == "__main__":
    generate_executive_reports()
