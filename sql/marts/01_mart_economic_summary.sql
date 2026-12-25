-- Country-level macroeconomic summary over the consistent analysis window (default 2015-2024).
-- Missing values remain NULL; latest values use the most recent non-null year inside the window.
CREATE OR REPLACE TABLE mart_economic_summary AS
WITH wb_window AS (
    SELECT *
    FROM int_macro_panel
    WHERE year BETWEEN {{ANALYSIS_START_YEAR}} AND {{ANALYSIS_END_YEAR}}
),
wb_agg AS (
    SELECT
        country_iso3,
        country_name,
        analysis_role,
        is_baseline,
        income_level,
        -- Market size (latest non-null within window)
        ARG_MAX(value, CASE WHEN indicator_code = 'NY.GDP.MKTP.CD' AND value IS NOT NULL THEN year END)
            AS gdp_current_usd_latest,
        ARG_MAX(value, CASE WHEN indicator_code = 'NY.GDP.PCAP.CD' AND value IS NOT NULL THEN year END)
            AS gdp_per_capita_usd_latest,
        ARG_MAX(value, CASE WHEN indicator_code = 'SP.POP.TOTL' AND value IS NOT NULL THEN year END)
            AS population_latest,
        ARG_MAX(value, CASE WHEN indicator_code = 'SP.URB.TOTL.IN.ZS' AND value IS NOT NULL THEN year END)
            AS urban_pop_pct_latest,

        -- Growth consistency (window average and sample std dev)
        AVG(CASE WHEN indicator_code = 'NY.GDP.MKTP.KD.ZG' THEN value END)
            AS gdp_growth_avg_pct,
        STDDEV_SAMP(CASE WHEN indicator_code = 'NY.GDP.MKTP.KD.ZG' THEN value END)
            AS gdp_growth_volatility_pct,
        AVG(CASE WHEN indicator_code = 'NY.GDP.PCAP.KD.ZG' THEN value END)
            AS gdp_per_capita_growth_avg_pct,
        AVG(CASE WHEN indicator_code = 'NV.IND.TOTL.KD.ZG' THEN value END)
            AS industry_growth_avg_pct,
        AVG(CASE WHEN indicator_code = 'NV.SRV.TOTL.KD.ZG' THEN value END)
            AS services_growth_avg_pct,

        -- Purchasing power (latest non-null within window)
        ARG_MAX(value, CASE WHEN indicator_code = 'NY.GDP.PCAP.PP.CD' AND value IS NOT NULL THEN year END)
            AS gdp_per_capita_ppp_latest,
        ARG_MAX(value, CASE WHEN indicator_code = 'NY.GNP.PCAP.CD' AND value IS NOT NULL THEN year END)
            AS gni_per_capita_atlas_latest,

        -- Inflation stability
        AVG(CASE WHEN indicator_code = 'FP.CPI.TOTL.ZG' THEN value END)
            AS inflation_avg_pct,
        STDDEV_SAMP(CASE WHEN indicator_code = 'FP.CPI.TOTL.ZG' THEN value END)
            AS inflation_volatility_pct,
        MAX(CASE WHEN indicator_code = 'FP.CPI.TOTL.ZG' THEN value END)
            AS inflation_max_pct,
        SUM(CASE WHEN indicator_code = 'FP.CPI.TOTL.ZG' AND value > 5.0 THEN 1 ELSE 0 END)
            AS inflation_years_above_5pct,

        -- Labor, fiscal, external stability
        AVG(CASE WHEN indicator_code = 'SL.UEM.TOTL.ZS' THEN value END)
            AS unemployment_avg_pct,
        AVG(CASE WHEN indicator_code = 'GC.DOD.TOTL.GD.ZS' THEN value END)
            AS wb_central_debt_avg_pct_gdp,
        AVG(CASE WHEN indicator_code = 'BN.CAB.XOKA.GD.ZS' THEN value END)
            AS current_account_avg_pct_gdp,

        -- Trade & investment
        AVG(CASE WHEN indicator_code = 'NE.TRD.GNFS.ZS' THEN value END)
            AS trade_openness_avg_pct_gdp,
        AVG(CASE WHEN indicator_code = 'BX.KLT.DINV.WD.GD.ZS' THEN value END)
            AS fdi_inflows_avg_pct_gdp,

        -- Demographics & digital readiness
        AVG(CASE WHEN indicator_code = 'SP.POP.GROW' THEN value END)
            AS pop_growth_avg_pct,
        AVG(CASE WHEN indicator_code = 'SP.URB.GROW' THEN value END)
            AS urban_growth_avg_pct,
        AVG(CASE WHEN indicator_code = 'SL.TLF.CACT.ZS' THEN value END)
            AS labor_participation_avg_pct,
        ARG_MAX(value, CASE WHEN indicator_code = 'IT.NET.USER.ZS' AND value IS NOT NULL THEN year END)
            AS internet_users_pct_latest,

        -- Window coverage transparency
        ROUND(100.0 * COUNT(value) / NULLIF(COUNT(*), 0), 1) AS overall_coverage_pct
    FROM wb_window
    GROUP BY 1, 2, 3, 4, 5
),
imf_fiscal AS (
    SELECT
        country_iso3,
        AVG(CASE WHEN indicator_code = 'GGXWDG_NGDP' THEN value END) AS imf_gross_debt_avg_pct_gdp,
        AVG(CASE WHEN indicator_code = 'BCA_NGDPD' THEN value END) AS imf_current_account_avg_pct_gdp
    FROM stg_imf_observations
    WHERE year BETWEEN {{ANALYSIS_START_YEAR}} AND {{ANALYSIS_END_YEAR}}
    GROUP BY 1
)
SELECT
    w.*,
    i.imf_gross_debt_avg_pct_gdp,
    i.imf_current_account_avg_pct_gdp,
    COALESCE(w.wb_central_debt_avg_pct_gdp, i.imf_gross_debt_avg_pct_gdp) AS fiscal_debt_proxy_pct_gdp,
    CASE
        WHEN w.wb_central_debt_avg_pct_gdp IS NOT NULL THEN 'World Bank (Central Debt)'
        WHEN i.imf_gross_debt_avg_pct_gdp IS NOT NULL THEN 'IMF WEO (General Govt Gross Debt)'
        ELSE 'Missing'
    END AS fiscal_debt_source
FROM wb_agg w
LEFT JOIN imf_fiscal i
    ON w.country_iso3 = i.country_iso3;
