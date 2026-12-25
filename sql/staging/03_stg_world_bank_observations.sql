-- Typed, deduplicated World Bank observations preserving NULL values as reported.
CREATE OR REPLACE TABLE stg_world_bank_observations AS
WITH ranked AS (
    SELECT
        TRIM(CAST(country_iso3 AS VARCHAR)) AS country_iso3,
        TRIM(CAST(indicator_code AS VARCHAR)) AS indicator_code,
        CAST(year AS INTEGER) AS year,
        CAST(value AS DOUBLE) AS value,
        CAST(source_last_updated AS VARCHAR) AS source_last_updated,
        ROW_NUMBER() OVER (
            PARTITION BY country_iso3, indicator_code, year
            ORDER BY source_last_updated DESC NULLS LAST
        ) AS rn
    FROM raw_wb_observations
    WHERE country_iso3 IS NOT NULL
      AND indicator_code IS NOT NULL
      AND year IS NOT NULL
)
SELECT
    country_iso3,
    indicator_code,
    year,
    value,
    source_last_updated
FROM ranked
WHERE rn = 1;
