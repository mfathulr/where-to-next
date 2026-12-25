# Where to Next?

A practical macroeconomic and market intelligence toolkit for comparing regional expansion candidates across ASEAN-6 (Indonesia, Malaysia, Thailand, Vietnam, Philippines, and Singapore).

## Why This Project Exists

Comparing countries by putting GDP and inflation side by side on a chart rarely helps a leadership team decide where to expand. A country with fast GDP growth can still carry high macro volatility, weak purchasing power, or uneven data coverage.

**Where to Next?** approaches the problem as a structured screening exercise for a regional consumer goods and digital commerce company weighing a 3 to 5 year expansion into Southeast Asia. The main question is simple:

> Where should we expand next, why does that market stand out, and what macroeconomic risks do we need to watch?

## What Is Inside

- **Reproducible data pipeline:** Pulls historical indicators from the World Bank WDI API v2 and official macroeconomic projections from IMF WEO, storing immutable raw snapshots before loading them into DuckDB.
- **SQL + Notebook workflow:** Core transformations live in layered DuckDB SQL (`staging`, `intermediate`, `marts`), while step-by-step exploratory and analytical notebooks in `notebooks/` walk through the reasoning behind every finding.
- **Separate Attractiveness and Risk models:** Opportunity and risk are scored independently (0 to 100) before calculating Risk-Adjusted Attractiveness (RAA) and placing each market in a four-quadrant matrix.
- **Interactive Scenario Lab:** A five-page Streamlit app lets users adjust dimension weights, switch between Balanced, Growth-Oriented, and Risk-Averse profiles, and test how sensitive country rankings are to different priorities.
- **Executive reporting:** Generates evidence-backed regional summaries and country profiles with explicit data coverage notes and methodological boundaries.

## Scope Boundary

Macroeconomic screening (Level 1) narrows the shortlist; it does not replace commercial due diligence (Level 2). Before committing capital, any shortlisted country still requires industry sizing, household expenditure analysis, regulatory checks, logistics review, and competitor mapping.

## Repository Layout

```text
where-to-next/
├── configs/                # Countries, indicator catalog, weights, scenarios, runtime settings
├── docs/                   # Business charter, data dictionary, methodology, architecture
├── sql/                    # DuckDB SQL models (staging, intermediate, marts)
├── src/where_to_next/      # Ingestion, validation, warehouse, analytics, reporting
├── notebooks/              # Step-by-step analysis notebooks
├── app/                    # 5-page Streamlit intelligence application
├── reports/                # Executive briefs and country profiles
└── tests/                  # Unit, integration, and analytics tests
```

## Quick Start

Requirements: Python 3.12+ and [uv](https://docs.astral.sh/uv/).

```bash
# 1. Install dependencies
uv sync --extra dev

# 2. Run test suite
uv run pytest

# 3. Check code style
uv run ruff check src tests
```

Pipeline and Streamlit run commands will be expanded as each implementation phase lands.

## License

Released under the [MIT License](LICENSE).
