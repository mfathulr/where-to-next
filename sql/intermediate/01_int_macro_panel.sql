-- Country-indicator-year analytical panel joining World Bank observations with metadata.
CREATE OR REPLACE TABLE int_macro_panel AS
SELECT
    o.country_iso3,
    c.country_name,
    c.analysis_role,
    c.is_baseline,
    c.income_level,
    o.indicator_code,
    i.indicator_name,
    i.category,
    i.unit,
    i.direction,
    i.scoring_group,
    i.dimension,
    o.year,
    o.value,
    o.source_last_updated
FROM stg_world_bank_observations o
INNER JOIN stg_countries c
    ON o.country_iso3 = c.country_iso3
INNER JOIN stg_indicators i
    ON o.indicator_code = i.indicator_code;
