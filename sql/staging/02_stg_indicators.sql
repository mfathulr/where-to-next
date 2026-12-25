-- Indicator catalog enriched with official World Bank metadata definitions.
CREATE OR REPLACE TABLE stg_indicators AS
SELECT
    r.code AS indicator_code,
    COALESCE(m.indicator_name, r.name) AS indicator_name,
    r.category,
    r.unit,
    r.direction,
    r.scoring_group,
    r.dimension,
    r.note AS analyst_note,
    m.source_name,
    m.source_note,
    m.source_organization
FROM ref_indicators r
LEFT JOIN raw_wb_indicator_metadata m
    ON r.code = m.indicator_code;
