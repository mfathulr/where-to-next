# Where to Next?

**Live App:** https://where-to-next-7rr.pages.dev

A macroeconomic and market intelligence platform built to help a regional consumer goods and digital commerce company evaluate expansion markets across ASEAN-6 (Indonesia, Malaysia, Thailand, Vietnam, Philippines, and Singapore).

## The Problem

Putting GDP and inflation side by side on a dashboard rarely settles a market-entry debate. Fast GDP growth can hide heavy macroeconomic volatility, weak purchasing power, or incomplete reporting.

**Where to Next?** frames the work around one practical decision over a 3 to 5 year horizon:

> Where should we expand next, why does that market stand out, and what macroeconomic risks should we prepare for?

## How It Works

1. **Versioned Data Ingestion (`src/where_to_next/ingestion/`):** Pulls historical series from the World Bank WDI API v2 and official medium-term projections from the IMF World Economic Outlook (WEO) DataMapper API. Every run writes an immutable Parquet + JSON snapshot under `data/raw/`.
2. **Layered DuckDB Warehouse (`sql/` & `src/where_to_next/warehouse/`):** Transforms snapshots through `staging`, `intermediate`, and `marts` SQL models without silently imputing missing observations.
3. **Automated Data Quality (`src/where_to_next/validation/`):** Enforces Pandera schemas, primary-key uniqueness, observation coverage tracking, and conservative IQR outlier flagging.
4. **Step-by-Step Analysis Notebooks (`notebooks/`):** Five Jupyter notebooks (written in natural Bahasa Indonesia with English technical terms) walk through data quality, economic performance, Indonesia-baseline benchmarking, Attractiveness vs. Risk scoring, and Monte Carlo sensitivity testing.
5. **Independent Scoring & Scenario Engine (`src/where_to_next/analytics/`):** Scores Market Attractiveness (0-100) and Country Risk (0-100) separately before calculating Risk-Adjusted Attractiveness (RAA) and four-quadrant positioning. Weights live in YAML configs (`configs/`), never hardcoded in Python.
6. **Modern Web App (`web/`):** Built with React 19, Vite, Tailwind CSS v4, and Apache ECharts across five views (Regional Overview, Country Intelligence, Market Assessment, Scenario Lab, and Data & Methodology). Reads a static JSON bundle exported from DuckDB (`where_to_next.export.web_data`) and runs scoring and Monte Carlo sensitivity directly in the browser with zero backend latency.
7. **Executive Reporting (`src/where_to_next/reporting/`):** Generates an evidence-backed Regional Market Intelligence Brief (Markdown + PDF), six country profiles, and a 10-slide presentation deck.

## Scope Boundary

This repository delivers **Level 1 Macroeconomic Screening**. It narrows six ASEAN markets down to 1 or 2 priority candidates. Before committing expansion capital, shortlisted countries still need **Level 2 Commercial Due Diligence** (category sizing, household spending patterns, import tariffs, logistics costs, and local competitor mapping).

## Quick Start (Reproduce from Scratch)

Requirements: Python 3.12+ and [uv](https://docs.astral.sh/uv/).

```bash
# 1. Install dependencies
uv sync --extra dev

# 2. Pull live World Bank WDI and IMF WEO snapshots
uv run python -m where_to_next.ingestion.world_bank
uv run python -m where_to_next.ingestion.imf

# 3. Build the DuckDB analytical warehouse
uv run python -m where_to_next.warehouse.build

# 4. Run tests and linter
uv run pytest
uv run ruff check src tests

# 5. Export warehouse data and launch the web app
uv run python -m where_to_next.export.web_data
cd web && npm install && npm run dev

# 6. Generate executive brief (Markdown + PDF), country profiles, and PPTX deck
uv run python -m where_to_next.reporting.executive_report
uv run python -m where_to_next.reporting.country_profiles
uv run python -m where_to_next.reporting.presentation
```

## Notebooks

Run or inspect the analysis notebooks in order:

1. `notebooks/01_data_exploration.ipynb`: Snapshot audit, SQL panel checks, coverage heatmap, and outlier review.
2. `notebooks/02_economic_performance.ipynb`: Real GDP growth vs. volatility, inflation stability, and trade/FDI trends.
3. `notebooks/03_country_benchmarking.ipynb`: Benchmarking against the Indonesia baseline and IMF WEO official projections.
4. `notebooks/04_market_attractiveness.ipynb`: Dimension contributions, percentile vs. min-max normalization, Risk score, RAA, and 4-quadrant matrix.
5. `notebooks/05_scenario_analysis.ipynb`: Balanced vs. Growth-Oriented vs. Risk-Averse rank shifts and 250-run Monte Carlo weight sensitivity.

## Repository Structure

```text
where-to-next/
├── .github/workflows/      # CI testing and monthly scheduled refresh
├── configs/                # Countries, indicators, weights, scenarios, settings
├── docs/                   # Business requirements, data dictionary, methodology, architecture
├── notebooks/              # 5 step-by-step analysis notebooks
├── reports/                # Executive brief (MD/PDF), 8-slide PPTX deck, and country profiles
├── sql/                    # Layered SQL models (staging, intermediate, marts)
├── src/where_to_next/      # Ingestion, validation, warehouse, analytics, export, reporting
├── tests/                  # Unit, integration, and analytics validation tests
├── web/                    # Interactive web application (static-deploy ready)
├── Makefile
├── PROJECT_CHARTER.md
├── pyproject.toml
└── LICENSE
```

## License

Released under the [MIT License](LICENSE).
