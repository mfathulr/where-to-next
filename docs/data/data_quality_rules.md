# Data Quality Rules

Automated checks live in `src/where_to_next/validation/schemas.py` and `src/where_to_next/validation/quality_checks.py`.

## Rules Enforced on Every Build

1. **Country Code Whitelist:** Every row in staging and marts must match one of the six ASEAN-6 ISO3 codes (`IDN`, `MYS`, `THA`, `VNM`, `PHL`, `SGP`).
2. **Primary Key Uniqueness:** Zero duplicate `(country_iso3, indicator_code, year)` records are permitted in `int_macro_panel`.
3. **Year Bounds:** World Bank years must fall between 1960 and 2035; IMF WEO years between 1980 and 2040.
4. **No Silent Imputation:** Missing source values stay `NULL`. Instead of filling gaps with arbitrary averages, we report `coverage_pct` per country and indicator in `int_country_coverage` and apply an explicit missing-dimension penalty when scoring.
5. **Conservative Outlier Flagging:** Observations outside `Q1 - 3.0 * IQR` or `Q3 + 3.0 * IQR` (computed per indicator) are flagged for analyst review in `01_data_exploration.ipynb`. Genuine macroeconomic shocks (such as the 2020 pandemic GDP contraction or Singapore's high trade-to-GDP ratio) are kept, not removed.
6. **Freshness Tracking:** Every warehouse build records both `retrieved_at_utc` (when our script pulled the API) and `source_last_updated` (when World Bank last updated that series).
