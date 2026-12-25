# Project Charter: Where to Next?

- **Project Code:** DA05
- **Owner:** Fathul Radhiansyah
- **Domain:** Strategic Analytics / Macroeconomic & Market Intelligence
- **Target Universe:** ASEAN-6 (Indonesia, Malaysia, Thailand, Vietnam, Philippines, Singapore)
- **Planning Horizon:** 3 to 5 years

## 1. Problem Statement

A regional consumer goods and digital commerce company wants to expand into one or two Southeast Asian markets over the next 3 to 5 years. Expansion capital is limited, so management cannot enter every market at once or rely on surface-level impressions like headline GDP growth.

Right now, public macroeconomic numbers from the World Bank and IMF are scattered across tables with different units, reporting lags, and revision cycles. Without a repeatable framework, debates over where to expand tend to drift toward whichever single chart someone brings to the meeting.

## 2. Objective

Build a transparent, reproducible screening platform that answers one practical question:

> Where should we expand next, why does that country stand out, and what macroeconomic risks should we prepare for?

The output is a Level 1 Macroeconomic Screening package:
1. A clean, versioned data pipeline and DuckDB warehouse.
2. Step-by-step analytical notebooks showing how each conclusion is reached.
3. Separate Market Attractiveness and Country Risk scores, combined into Risk-Adjusted Attractiveness (RAA) and a four-quadrant positioning matrix.
4. An interactive Streamlit app with a Scenario Lab so decision-makers can test how rankings shift when priorities change.
5. An executive summary report and individual country profiles.

## 3. Scope and Boundaries

### In Scope (Level 1: Macroeconomic Screening)
- Historical macroeconomic performance across ASEAN-6 (2005 to latest available year, with a consistent comparison window such as 2015 to 2024).
- Official medium-term macroeconomic projections from IMF World Economic Outlook (WEO).
- Transparent, configurable weighted scoring for Attractiveness and Risk.
- Sensitivity testing across preset strategies (Balanced, Growth-Oriented, Risk-Averse) and custom weights.

### Out of Scope (Level 2: Commercial Due Diligence)
- Category-specific retail market sizing or brand share estimates.
- Household-level survey microdata, consumer interviews, or pricing elasticity studies.
- Custom econometric GDP forecasting (ARIMA/Prophet); we rely on official IMF projections and evaluate actual-vs-forecast gaps instead.
- Legal, tax, import tariff, and local licensing reviews.

## 4. Success Criteria

The project succeeds when:
1. Every dataset can be pulled and rebuilt from scratch on a clean machine without manual spreadsheet edits.
2. Missing values and reporting lags are surfaced explicitly rather than silently imputed.
3. Attractiveness and Risk are scored separately so high-growth, high-volatility markets are never disguised as safe bets.
4. Another analyst or stakeholder can audit every formula, weight, and data source from the documentation and notebooks.
