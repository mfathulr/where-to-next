"""Generate an executive PowerPoint (.pptx) deck directly from the DuckDB warehouse."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

from where_to_next.analytics.country_benchmarking import summarize_imf_outlook
from where_to_next.analytics.country_risk import compute_market_assessment
from where_to_next.analytics.scenario import (
    run_scenario_comparison,
    run_weight_sensitivity_monte_carlo,
)
from where_to_next.utils.config import load_settings
from where_to_next.utils.logging import get_logger
from where_to_next.utils.paths import get_project_root
from where_to_next.warehouse.queries import get_economic_summary, get_imf_outlook

logger = get_logger(__name__)

BG_COLOR = RGBColor(0xF7, 0xF8, 0xFA)
INK_DARK = RGBColor(0x0F, 0x17, 0x2A)
INK_MUTED = RGBColor(0x47, 0x55, 0x69)
ACCENT_PINE = RGBColor(0x0F, 0x51, 0x32)
BORDER_LIGHT = RGBColor(0xDD, 0xE3, 0xEA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
HEADER_BG = RGBColor(0xEC, 0xF0, 0xF3)


def _fmt(val: float | None, suffix: str = "", digits: int = 2) -> str:
    if val is None or pd.isna(val):
        return "N/A"
    return f"{float(val):,.{digits}f}{suffix}"


def _style_slide_bg(slide) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = BG_COLOR


def _add_header(slide, title: str, subtitle: str) -> None:
    tb = slide.shapes.add_textbox(Inches(0.6), Inches(0.4), Inches(12.1), Inches(0.9))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.name = "Calibri"
    p.font.size = Pt(24)
    p.font.bold = True
    p.font.color.rgb = INK_DARK

    p2 = tf.add_paragraph()
    p2.text = subtitle
    p2.font.name = "Calibri"
    p2.font.size = Pt(12)
    p2.font.color.rgb = INK_MUTED
    p2.space_before = Pt(4)

    line = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(1.32), Inches(12.1), Inches(0.02)
    )
    line.fill.solid()
    line.fill.fore_color.rgb = BORDER_LIGHT
    line.line.fill.background()


def _add_footer(slide, page_num: int, window_label: str) -> None:
    tb = slide.shapes.add_textbox(Inches(0.6), Inches(7.05), Inches(12.1), Inches(0.3))
    tf = tb.text_frame
    p = tf.paragraphs[0]
    p.text = (
        f"Where to Next? | ASEAN-6 Level 1 Macroeconomic Screening ({window_label}) | "
        f"World Bank WDI & IMF WEO | Slide {page_num}"
    )
    p.font.name = "Calibri"
    p.font.size = Pt(9)
    p.font.color.rgb = INK_MUTED


def _add_bullets(slide, items: list[str], top: float = 1.65, font_size: int = 15) -> None:
    tb = slide.shapes.add_textbox(Inches(0.7), Inches(top), Inches(11.8), Inches(5.0))
    tf = tb.text_frame
    tf.word_wrap = True
    for idx, text in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = f"- {text}"
        p.font.name = "Calibri"
        p.font.size = Pt(font_size)
        p.font.color.rgb = INK_DARK
        p.space_after = Pt(12)


def _add_table(
    slide,
    headers: list[str],
    rows: list[list[str]],
    top: float = 1.65,
    height: float = 4.6,
) -> None:
    table_shape = slide.shapes.add_table(
        len(rows) + 1,
        len(headers),
        Inches(0.6),
        Inches(top),
        Inches(12.1),
        Inches(height),
    )
    table = table_shape.table
    for c_idx, h in enumerate(headers):
        cell = table.cell(0, c_idx)
        cell.fill.solid()
        cell.fill.fore_color.rgb = HEADER_BG
        p = cell.text_frame.paragraphs[0]
        p.text = h
        p.font.name = "Calibri"
        p.font.size = Pt(11)
        p.font.bold = True
        p.font.color.rgb = INK_DARK
        p.alignment = PP_ALIGN.LEFT if c_idx <= 1 else PP_ALIGN.RIGHT

    for r_idx, row in enumerate(rows):
        for c_idx, val in enumerate(row):
            cell = table.cell(r_idx + 1, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = WHITE if r_idx % 2 == 0 else BG_COLOR
            p = cell.text_frame.paragraphs[0]
            p.text = val
            p.font.name = "Calibri"
            p.font.size = Pt(11)
            p.font.color.rgb = ACCENT_PINE if (r_idx == 0 and c_idx == 1) else INK_DARK
            p.font.bold = r_idx == 0 and c_idx <= 1
            p.alignment = PP_ALIGN.LEFT if c_idx <= 1 else PP_ALIGN.RIGHT


def build_executive_pptx(output_path: Path | None = None) -> Path:
    """Build an 8-slide executive PowerPoint deck grounded in current DuckDB metrics."""
    settings = load_settings()
    start_y = int(settings["data_window"]["default_analysis_start_year"])
    end_y = int(settings["data_window"]["default_analysis_end_year"])
    window_label = f"{start_y}-{end_y}"

    summary_df = get_economic_summary()
    imf_df = get_imf_outlook()
    assessed_df = compute_market_assessment(summary_df, method="percentile")
    scenario_df = run_scenario_comparison(summary_df, method="percentile")
    mc_df = run_weight_sensitivity_monte_carlo(summary_df, n_simulations=250, seed=42)
    outlook_df = summarize_imf_outlook(imf_df, hist_start=start_y, hist_end=end_y)

    top1 = assessed_df.iloc[0]
    top2 = assessed_df.iloc[1]
    fastest = summary_df.sort_values("gdp_growth_avg_pct", ascending=False).iloc[0]
    safest = assessed_df.sort_values("risk_score", ascending=True).iloc[0]

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # Slide 1: Cover
    s1 = prs.slides.add_slide(blank)
    _style_slide_bg(s1)
    bar = s1.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(1.8), Inches(0.12), Inches(3.2)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = ACCENT_PINE
    bar.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(1.0), Inches(1.85), Inches(11.0), Inches(3.4))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = "Where to Next?"
    p.font.name = "Calibri"
    p.font.size = Pt(42)
    p.font.bold = True
    p.font.color.rgb = INK_DARK

    p2 = tf.add_paragraph()
    p2.text = "ASEAN-6 Expansion Screening & Macroeconomic Risk Assessment"
    p2.font.name = "Calibri"
    p2.font.size = Pt(20)
    p2.font.color.rgb = ACCENT_PINE
    p2.space_before = Pt(10)

    p3 = tf.add_paragraph()
    p3.text = (
        f"Level 1 Macroeconomic Screening ({window_label} Actuals + IMF 2026-2030 Projections)\n"
        f"Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d')}"
    )
    p3.font.name = "Calibri"
    p3.font.size = Pt(13)
    p3.font.color.rgb = INK_MUTED
    p3.space_before = Pt(24)

    # Slide 2: Situation -> Complication -> Resolution
    s2 = prs.slides.add_slide(blank)
    _style_slide_bg(s2)
    _add_header(
        s2,
        "Executive Summary: Situation, Complication & Resolution",
        f"Strategic framing for a 3 to 5 year ASEAN-6 expansion budget ({window_label})",
    )
    _add_bullets(
        s2,
        [
            (
                "Situation: A regional consumer goods and digital commerce business based in "
                "Indonesia plans to enter 1 to 2 additional Southeast Asian markets over the next "
                "3 to 5 years with finite capital."
            ),
            (
                f"Complication: Headline GDP growth alone misleads. While "
                f"{fastest['country_name']} leads 10-year growth "
                f"({_fmt(fastest['gdp_growth_avg_pct'], '%')}), high-growth markets can carry "
                "sharp volatility or inflation pressure, whereas wealthier markets have smaller "
                "consumer scale."
            ),
            (
                f"Resolution: Scoring Market Attractiveness and Country Risk separately narrows "
                f"the shortlist to {top1['country_name']} (RAA {top1['raa_score']:.1f}, rank #1 "
                f"across all three strategies) as primary candidate, with {top2['country_name']} "
                f"(RAA {top2['raa_score']:.1f}) as benchmark. {safest['country_name']} posts the "
                f"lowest macro risk ({safest['risk_score']:.1f}/100)."
            ),
            (
                "Decision gate: Approve Level 2 commercial due diligence (category sizing, "
                "tariffs, logistics, and local competition) before capital commitment."
            ),
        ],
    )
    _add_footer(s2, 2, window_label)

    # Slide 3: Macroeconomic Snapshot
    s3 = prs.slides.add_slide(blank)
    _style_slide_bg(s3)
    _add_header(
        s3,
        f"ASEAN-6 Macroeconomic Snapshot ({window_label})",
        "Consistent 10-year observation window from World Bank WDI (no silent imputation)",
    )
    macro_rows = []
    for _, r in summary_df.sort_values("gdp_current_usd_latest", ascending=False).iterrows():
        gdp_bn = (
            r["gdp_current_usd_latest"] / 1e9 if pd.notna(r["gdp_current_usd_latest"]) else None
        )
        macro_rows.append(
            [
                r["country_iso3"],
                r["country_name"],
                _fmt(gdp_bn, "", 1),
                _fmt(r["gdp_per_capita_ppp_latest"], "", 0),
                _fmt(r["gdp_growth_avg_pct"], "%"),
                _fmt(r["gdp_growth_volatility_pct"], " pp"),
                _fmt(r["inflation_avg_pct"], "%"),
                _fmt(r["internet_users_pct_latest"], "%", 1),
            ]
        )
    _add_table(
        s3,
        ["ISO3", "Country", "GDP ($Bn)", "GDP/Cap PPP", "Avg Growth", "Vol", "Avg CPI", "Internet"],
        macro_rows,
    )
    _add_footer(s3, 3, window_label)

    # Slide 4: IMF Medium-Term Projections
    s4 = prs.slides.add_slide(blank)
    _style_slide_bg(s4)
    _add_header(
        s4,
        "Forward-Looking Outlook: IMF WEO Projections",
        f"Historical {window_label} average compared against official IMF medium-term projections",
    )
    imf_gdp = outlook_df[outlook_df["indicator_code"] == "NGDP_RPCH"].sort_values(
        "projected_avg_pct", ascending=False
    )
    imf_cpi = outlook_df[outlook_df["indicator_code"] == "PCPIPCH"].set_index("country_iso3")
    imf_rows = []
    for _, r in imf_gdp.iterrows():
        iso = r["country_iso3"]
        cpi_proj = imf_cpi.loc[iso, "projected_avg_pct"] if iso in imf_cpi.index else None
        imf_rows.append(
            [
                iso,
                r["country_name"],
                _fmt(r["historical_avg_pct"], "%"),
                _fmt(r["projected_avg_pct"], "%"),
                _fmt(r["outlook_shift_pp"], " pp"),
                _fmt(cpi_proj, "%"),
            ]
        )
    _add_table(
        s4,
        ["ISO3", "Country", "Hist GDP Growth", "IMF Proj Growth", "Shift", "IMF Proj CPI"],
        imf_rows,
    )
    _add_footer(s4, 4, window_label)

    # Slide 5: Market Assessment & RAA
    s5 = prs.slides.add_slide(blank)
    _style_slide_bg(s5)
    _add_header(
        s5,
        "Market Attractiveness vs. Country Risk (RAA)",
        "Opportunity and risk scored independently on 0-100 percentile scale before RAA",
    )
    raa_rows = [
        [
            f"#{int(r['raa_rank'])}",
            r["country_name"],
            f"{r['attractiveness_score']:.1f}",
            f"{r['risk_score']:.1f}",
            f"{r['raa_score']:.1f}",
            r["quadrant"],
            f"{r['overall_coverage_pct']:.1f}%",
        ]
        for _, r in assessed_df.iterrows()
    ]
    _add_table(
        s5,
        ["Rank", "Country", "Attractiveness", "Risk", "RAA", "Quadrant", "Coverage"],
        raa_rows,
    )
    _add_footer(s5, 5, window_label)

    # Slide 6: Strategy Sensitivity
    s6 = prs.slides.add_slide(blank)
    _style_slide_bg(s6)
    _add_header(
        s6,
        "Strategy & Monte Carlo Rank Sensitivity",
        "Rank comparison across preset strategies and 250 random Dirichlet weight draws (seed 42)",
    )
    piv = scenario_df.pivot(index="country_name", columns="scenario", values="raa_rank")
    sens_rows = []
    for _, r in mc_df.iterrows():
        cname = r["country_name"]
        sens_rows.append(
            [
                r["country_iso3"],
                cname,
                f"#{int(piv.loc[cname, 'Balanced'])}",
                f"#{int(piv.loc[cname, 'Growth-Oriented'])}",
                f"#{int(piv.loc[cname, 'Risk-Averse'])}",
                f"{r['mean_rank']:.2f}",
                f"{r['top_2_prob_pct']:.1f}%",
            ]
        )
    _add_table(
        s6,
        ["ISO3", "Country", "Balanced", "Growth", "Risk-Averse", "MC Mean Rank", "Top-2 Prob"],
        sens_rows,
    )
    _add_footer(s6, 6, window_label)

    # Slide 7: Scope Boundaries & Risks
    s7 = prs.slides.add_slide(blank)
    _style_slide_bg(s7)
    _add_header(
        s7,
        "Methodological Boundaries & Risk Watchlist",
        "What macroeconomic screening proves and what requires local commercial fieldwork",
    )
    _add_bullets(
        s7,
        [
            "GDP per capita (even in PPP) is an average, not median household disposable income.",
            "Macroeconomic stability does not guarantee demand for a specific consumer category.",
            (
                "Import tariffs, product licensing, and local logistics costs can materially "
                "alter unit economics."
            ),
            (
                "World Bank central debt coverage varies across ASEAN; IMF General Government "
                "Gross Debt is used as a documented fallback where needed."
            ),
        ],
    )
    _add_footer(s7, 7, window_label)

    # Slide 8: Next Steps
    s8 = prs.slides.add_slide(blank)
    _style_slide_bg(s8)
    _add_header(
        s8,
        "Recommended Next Steps (Next 60 Days)",
        "Transitioning from Level 1 Macroeconomic Screening to Level 2 Commercial Due Diligence",
    )
    _add_bullets(
        s8,
        [
            (
                f"1. Approve Level 2 commercial due diligence for {top1['country_name']} "
                f"(primary) and {top2['country_name']} (secondary benchmark)."
            ),
            (
                "2. Commission category-level market sizing, modern retail vs. e-commerce "
                "channel split, and competitor price mapping."
            ),
            (
                "3. Review import regulations, product registration timelines, and fulfillment "
                "partner costs with local advisors."
            ),
            (
                "4. Revisit weights in the interactive Scenario Lab with Finance before "
                "locking capital allocation."
            ),
        ],
    )
    _add_footer(s8, 8, window_label)

    target = output_path or (
        get_project_root() / "reports" / "executive" / "where_to_next_executive_deck.pptx"
    )
    target.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(target))
    logger.info("Executive PowerPoint deck written to %s (8 slides)", target)
    return target


if __name__ == "__main__":
    build_executive_pptx()
