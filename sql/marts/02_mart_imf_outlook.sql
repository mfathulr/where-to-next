-- IMF World Economic Outlook historical and projected series joined with ASEAN-6 country labels.
CREATE OR REPLACE TABLE mart_imf_outlook AS
SELECT
    o.country_iso3,
    c.country_name,
    c.analysis_role,
    c.is_baseline,
    o.indicator_code,
    o.indicator_name,
    o.unit,
    o.year,
    o.value,
    o.is_projection,
    CASE WHEN o.is_projection THEN 'IMF Projection' ELSE 'Historical' END AS observation_type
FROM stg_imf_observations o
INNER JOIN stg_countries c
    ON o.country_iso3 = c.country_iso3;
