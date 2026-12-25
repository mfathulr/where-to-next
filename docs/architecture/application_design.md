# Application Design

The Streamlit application (`app/Home.py` + `app/pages/`) is a thin interactive interface over the DuckDB warehouse and the Python analytics package.

## Design Rules

- **No business logic in UI code:** All window aggregations, normalizations, scoring, and Monte Carlo simulations live in `src/where_to_next/analytics/`. Pages import those functions directly.
- **Consistent visual language:** ASEAN-6 countries keep fixed colors across all charts (`app/components/charts.py`), so Indonesia, Vietnam, Singapore, Malaysia, Thailand, and the Philippines are instantly recognizable from page to page.
- **Auditability in the interface:** Every assessment table displays `overall_coverage_pct` and `fiscal_debt_source`, while `05_Data_Methodology.py` shows exact ingestion timestamps and a full coverage heatmap.

## Page Map

1. `Home.py`: Executive framing, decision question, live freshness table, and Level 1 vs. Level 2 scope reminder.
2. `01_Regional_Overview.py`: Dynamic year window slider, regional KPIs, PPP vs. GDP growth scatter, growth volatility error bars, and inflation band comparison.
3. `02_Country_Intelligence.py`: Country selector, historical World Bank indicator explorer, and IMF WEO historical vs. official projection comparison.
4. `03_Market_Assessment.py`: Four-quadrant Attractiveness vs. Risk positioning matrix, RAA ranking bar chart, dimension contribution breakdown, and normalization toggle.
5. `04_Scenario_Lab.py`: Preset strategy selector, custom weight sliders (enforced 100% total), cross-strategy rank-shift chart, and 250-run Monte Carlo sensitivity table.
6. `05_Data_Methodology.py`: Snapshot metadata, coverage heatmap, full indicator dictionary, and active YAML weights.
