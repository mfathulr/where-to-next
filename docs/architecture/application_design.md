# Application Design

The primary interactive interface lives in `web/` and is built with **React 19 + Vite + TypeScript + Tailwind CSS v4 + Apache ECharts**.

## Architecture Choice: Static JSON Bundle from DuckDB

Rather than running a separate FastAPI backend for a 6-country macroeconomic dataset, `src/where_to_next/export/web_data.py` exports the DuckDB analytical tables and YAML configurations into `web/public/data/market_intelligence.json` (~860 KB).

The React client mirrors the Python scoring and sensitivity math in `web/src/lib/scoring.ts`:
- Changing the observation window (2005 to 2024) recalculates averages, growth volatility, and coverage immediately.
- Toggling `Percentile` vs. `Min-Max` updates the four-quadrant matrix and dimension contribution bars in real time.
- Adjusting Scenario Lab sliders runs custom Attractiveness weights and 250-draw seeded Monte Carlo sensitivity right in the browser with zero network lag.

## Five Views

1. **Regional Overview:** Observation window controls, regional KPIs, PPP vs. real GDP growth bubble chart, growth vs. volatility bar chart, CPI vs. 4% comfort ceiling, and comparison table.
2. **Country Intelligence:** ASEAN-6 switcher, baseline ratios vs. Indonesia, World Bank historical indicator explorer, and IMF WEO historical vs. 5-year official projection charts.
3. **Market Assessment:** Four-quadrant Strategic Positioning Matrix, RAA ranking bar chart, dimension contribution stacked bar, normalization toggle, and full coverage/fiscal debt transparency table.
4. **Scenario Lab:** Strategy profile presets (Balanced, Growth-Oriented, Risk-Averse), six custom weight sliders with 100% rebalance button, cross-strategy rank shift chart, and 250-run Monte Carlo Top-2 probability chart and stability table.
5. **Data & Methodology:** Snapshot freshness manifest, 22x6 observation coverage heatmap, and searchable indicator dictionary.

A lightweight Streamlit prototype also remains under `app/` for Python-only environments.
