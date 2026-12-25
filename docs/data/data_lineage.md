# Data Lineage

Every number displayed in a notebook, report, or Streamlit page can be traced back to its upstream API pull:

```text
World Bank API v2                  IMF DataMapper API v1
       |                                     |
       v                                     v
data/raw/world_bank/<timestamp>/    data/raw/imf_weo/<timestamp>/
  - countries.parquet                 - observations.parquet
  - indicator_metadata.parquet        - metadata.json
  - observations.parquet
  - metadata.json
       |                                     |
       +------------------+------------------+
                          |
                          v
          DuckDB Raw & Reference Tables
   (raw_wb_*, raw_imf_observations, ref_*, meta_ingestion_runs)
                          |
                          v
          Staging SQL (sql/staging/01..04)
  (stg_countries, stg_indicators, stg_world_bank_observations, stg_imf_observations)
                          |
                          v
       Intermediate SQL (sql/intermediate/01..02)
         (int_macro_panel, int_country_coverage)
                          |
                          v
             Mart SQL (sql/marts/01..02)
        (mart_economic_summary, mart_imf_outlook)
                          |
        +-----------------+-----------------+
        |                                   |
        v                                   v
Jupyter Notebooks                 Python Analytics Engine
(notebooks/01..05)                (src/where_to_next/analytics/)
                                            |
                                            v
                               Streamlit App & Reports
```

## Audit Trail Guarantees

1. `meta_ingestion_runs` records the exact snapshot folder name, UTC retrieval timestamp, and row counts loaded into DuckDB.
2. `stg_world_bank_observations.source_last_updated` preserves the World Bank publication timestamp separately from our local retrieval time.
3. Missing values are kept as `NULL` all the way into `int_macro_panel` and `mart_economic_summary`; coverage is exposed via `int_country_coverage` and `overall_coverage_pct`.
