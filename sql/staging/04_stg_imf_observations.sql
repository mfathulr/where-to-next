-- Typed IMF World Economic Outlook historical and projected series.
CREATE OR REPLACE TABLE stg_imf_observations AS
SELECT
    TRIM(CAST(country_iso3 AS VARCHAR)) AS country_iso3,
    TRIM(CAST(indicator_code AS VARCHAR)) AS indicator_code,
    CAST(indicator_name AS VARCHAR) AS indicator_name,
    CAST(unit AS VARCHAR) AS unit,
    CAST(year AS INTEGER) AS year,
    CAST(value AS DOUBLE) AS value,
    CAST(is_projection AS BOOLEAN) AS is_projection
FROM raw_imf_observations
WHERE country_iso3 IS NOT NULL
  AND indicator_code IS NOT NULL
  AND year IS NOT NULL;
