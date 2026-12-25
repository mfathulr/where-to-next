-- Observation coverage per country and indicator across the default analysis window.
CREATE OR REPLACE TABLE int_country_coverage AS
WITH windowed AS (
    SELECT
        country_iso3,
        country_name,
        category,
        indicator_code,
        indicator_name,
        scoring_group,
        dimension,
        year,
        value
    FROM int_macro_panel
    WHERE year BETWEEN {{ANALYSIS_START_YEAR}} AND {{ANALYSIS_END_YEAR}}
)
SELECT
    country_iso3,
    country_name,
    category,
    indicator_code,
    indicator_name,
    scoring_group,
    dimension,
    COUNT(*) AS expected_years,
    COUNT(value) AS available_years,
    ROUND(100.0 * COUNT(value) / NULLIF(COUNT(*), 0), 1) AS coverage_pct,
    MIN(CASE WHEN value IS NOT NULL THEN year END) AS first_available_year,
    MAX(CASE WHEN value IS NOT NULL THEN year END) AS latest_available_year
FROM windowed
GROUP BY 1, 2, 3, 4, 5, 6, 7;
