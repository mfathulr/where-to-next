-- Indicator catalog enriched with official World Bank metadata and clean business labels.
CREATE OR REPLACE TABLE stg_indicators AS
SELECT
    TRIM(r.code) AS indicator_code,
    TRIM(COALESCE(m.indicator_name, r.name)) AS indicator_name,
    TRIM(r.category) AS category,
    CASE TRIM(r.category)
        WHEN 'market_size' THEN 'Market Size'
        WHEN 'economic_growth' THEN 'Economic Growth'
        WHEN 'purchasing_power' THEN 'Purchasing Power'
        WHEN 'stability_risk' THEN 'Stability & Risk'
        WHEN 'trade_investment' THEN 'Trade & Investment'
        WHEN 'demographic_digital' THEN 'Demographics & Digital'
        ELSE TRIM(r.category)
    END AS category_label,
    TRIM(r.unit) AS unit,
    CASE TRIM(r.unit)
        WHEN 'current_usd' THEN 'Current US$'
        WHEN 'international_usd' THEN 'Intl$ (PPP)'
        WHEN 'persons' THEN 'Population'
        WHEN 'percent' THEN 'Percent (%)'
        WHEN 'percent_gdp' THEN '% of GDP'
        ELSE TRIM(r.unit)
    END AS unit_label,
    TRIM(r.direction) AS direction,
    TRIM(r.scoring_group) AS scoring_group,
    CASE TRIM(r.scoring_group)
        WHEN 'attractiveness' THEN 'Attractiveness'
        WHEN 'risk' THEN 'Country Risk'
        WHEN 'context' THEN 'Context'
        ELSE TRIM(r.scoring_group)
    END AS scoring_group_label,
    TRIM(r.dimension) AS dimension,
    TRIM(r.note) AS analyst_note,
    m.source_name,
    m.source_note,
    m.source_organization
FROM ref_indicators r
LEFT JOIN raw_wb_indicator_metadata m
    ON r.code = m.indicator_code;
