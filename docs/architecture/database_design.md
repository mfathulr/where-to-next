# Database Design

The analytical warehouse runs on DuckDB (`data/warehouse/where_to_next.duckdb`) and is rebuilt cleanly from the latest raw Parquet snapshots whenever new data is ingested.

## Layer Overview

| Layer | Prefix | Purpose |
| --- | --- | --- |
| Raw | `raw_*`, `ref_*`, `meta_*` | Direct load of immutable Parquet snapshots and YAML reference configs |
| Staging | `stg_*` | Type casting, deduplication, and joining official metadata without imputing nulls |
| Intermediate | `int_*` | Analytical country-indicator-year panel and observation coverage calculations |
| Marts | `mart_*` | Analysis-ready country summary metrics and IMF historical/forecast outlook |

## Core Tables

### Staging
- `stg_countries`: ASEAN-6 country list with business roles, baseline flag (`IDN`), World Bank income level, and coordinates.
- `stg_indicators`: 22 World Bank indicators mapped to business categories, units, directionality, and official World Bank source notes.
- `stg_world_bank_observations`: Deduplicated `(country_iso3, indicator_code, year)` observations with `NULL` values preserved as reported.
- `stg_imf_observations`: Typed IMF WEO historical and projected observations with `is_projection` flag.

### Intermediate
- `int_macro_panel`: Main long-format panel combining `stg_world_bank_observations`, `stg_countries`, and `stg_indicators`.
- `int_country_coverage`: Counts expected vs. non-null years per `(country_iso3, indicator_code)` across the active analysis window (default 2015 to 2024).

### Marts
- `mart_economic_summary`: One row per ASEAN-6 country summarizing latest market scale, 10-year growth averages and standard deviations, inflation stability metrics, purchasing power, trade/FDI, digital readiness, and overall coverage percentage. Includes a transparent `fiscal_debt_source` column that falls back to IMF General Government Gross Debt only when World Bank Central Debt is unavailable.
- `mart_imf_outlook`: Long-format IMF WEO series explicitly tagged as `Historical` vs. `IMF Projection`.
