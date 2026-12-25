-- Standardized ASEAN-6 country master combining YAML roles with World Bank metadata.
CREATE OR REPLACE TABLE stg_countries AS
SELECT
    r.iso3 AS country_iso3,
    r.iso2 AS country_iso2,
    r.name AS country_name,
    r.role AS analysis_role,
    CAST(r.is_baseline AS BOOLEAN) AS is_baseline,
    wb.region_name,
    wb.income_level,
    wb.capital_city,
    CAST(wb.latitude AS DOUBLE) AS latitude,
    CAST(wb.longitude AS DOUBLE) AS longitude
FROM ref_countries r
LEFT JOIN raw_wb_countries wb
    ON r.iso3 = wb.country_iso3;
