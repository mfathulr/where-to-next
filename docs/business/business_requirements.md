# Business Requirements

## Core Functional Requirements

1. **Consistent Multi-Country Comparison:** All cross-country rankings and averages must use the exact same observation window (default: 2015 to 2024). When a country has missing years inside that window, the system must display data coverage alongside the metric.
2. **Historical vs. Projected Separation:** Actual historical observations (World Bank WDI and IMF historical) must be visually and structurally separated from official IMF WEO projections.
3. **Independent Opportunity and Risk Scoring:** Market Attractiveness (0 to 100, higher is better) and Country Risk (0 to 100, higher is riskier) must be calculated independently before combining them into Risk-Adjusted Attractiveness (RAA).
4. **Configurable Assumptions:** Scoring weights, normalization methods (`percentile` vs `min_max`), and inflation thresholds must be stored in YAML config files and exposed interactively in the Scenario Lab.
5. **Auditability:** Every indicator shown in charts, notebooks, or tables must trace back to an official source code, unit, directionality rule, and retrieval timestamp.

## Analytical Requirements

- Measure growth **consistency** (average GDP growth paired with standard deviation), not just a single headline average.
- Measure inflation **stability** (average, volatility, peak rate, years above threshold, and recent direction).
- Compare purchasing power using **GDP per capita (PPP)** rather than relying only on nominal USD, while explicitly noting that GDP per capita is not median household income.
- Run **sensitivity analysis** to identify which country rankings hold steady across strategy shifts and which ones flip easily when weights change.

## Non-Functional Requirements

- **Local-first reproducibility:** Anyone cloning the repo should be able to install dependencies via `uv`, pull fresh API data, rebuild DuckDB, run notebooks, and launch Streamlit locally.
- **No silent imputation:** Missing values stay missing in raw and staging layers; any scoring adjustment for missing dimensions must be documented and visible to the user.
- **Clear separation of logic:** Analytical math stays in `src/where_to_next/` and `sql/`, never copy-pasted separately inside UI files.
