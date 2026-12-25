# System Architecture

## Design Choices

The project runs local-first on Python 3.12 and DuckDB. Macroeconomic datasets for six countries over 20 years are small enough to process in milliseconds on a laptop, so standing up Postgres, Airflow, or a separate REST backend would only add maintenance overhead without improving the analysis.

Three rules guide how the pieces fit together:

1. **Raw snapshots never get overwritten.** Every API pull writes a dated snapshot under `data/raw/` along with retrieval metadata. If the World Bank revises a past GDP number next quarter, we can compare old and new runs directly.
2. **Configuration lives outside Python code.** Country lists, indicator codes, scoring weights, and scenario presets live in `configs/*.yaml`. Analytical functions take those configs as inputs rather than burying numbers inside Python files.
3. **One analytical core serves notebooks, SQL, and Streamlit.** Data cleaning and mart tables happen in DuckDB SQL; scoring and scenario math live in `src/where_to_next/analytics/`. Notebooks and Streamlit pages call those same modules instead of copy-pasting formulas.

## Data Flow

```text
World Bank WDI API v2       IMF WEO DataMapper API
         |                            |
         +-------------+--------------+
                       |
                       v
        Python Ingestion (httpx + retries)
                       |
                       v
     Immutable Raw Snapshots (data/raw/<source>/<date>/)
                       |
                       v
        Pandera Validation & Quality Checks
                       |
                       v
      DuckDB Warehouse (data/warehouse/where_to_next.duckdb)
         - staging: typed, standardized observations
         - intermediate: rolling stats, volatility, coverage
         - marts: country profiles, regional summaries
                       |
          +------------+------------+
          |            |            |
          v            v            v
     Notebooks   Analytics Engine  Executive Reports
   (step-by-step  (scoring, risk,  (Markdown / PDF)
    walkthrough)    scenarios)
                       |
                       v
               Streamlit App (5 pages)
```

## Storage Policy

- `data/raw/` and `data/warehouse/*.duckdb` are ignored by Git so the repository stays light and reproducible from fresh API runs.
- `configs/` and `sql/` are version-controlled so anyone cloning the repo can rebuild the exact same warehouse locally.
