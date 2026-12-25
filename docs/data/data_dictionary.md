# Data Dictionary

## World Bank WDI Indicators (`stg_indicators`)

All 22 indicators tracked in `configs/indicators.yaml` are grouped into six business categories. Directionality determines how each metric enters normalization:

- `higher_is_better`: larger value maps to a higher score (0 to 100).
- `lower_is_better`: smaller value maps to a higher score (inverted in Attractiveness, or direct in Risk).
- `target_range`: distance from the configured inflation band (1% to 4%) drives inflation risk.
- `neutral`: contextual series shown in trends and profiles without entering composite scores.

| Category | Code | Indicator | Unit | Scoring Group | Dimension |
| --- | --- | --- | --- | --- | --- |
| Market Size | `NY.GDP.MKTP.CD` | GDP (current US$) | `current_usd` | Attractiveness | `market_size` |
| Market Size | `NY.GDP.PCAP.CD` | GDP per capita (current US$) | `current_usd` | Context | `market_size` |
| Market Size | `SP.POP.TOTL` | Population, total | `persons` | Attractiveness | `market_size` |
| Market Size | `SP.URB.TOTL.IN.ZS` | Urban population (% of total) | `percent` | Attractiveness | `market_size` |
| Economic Growth | `NY.GDP.MKTP.KD.ZG` | GDP growth (annual %) | `percent` | Attractiveness | `economic_growth` |
| Economic Growth | `NY.GDP.PCAP.KD.ZG` | GDP per capita growth (annual %) | `percent` | Attractiveness | `economic_growth` |
| Economic Growth | `NV.IND.TOTL.KD.ZG` | Industry value added growth (annual %) | `percent` | Context | `economic_growth` |
| Economic Growth | `NV.SRV.TOTL.KD.ZG` | Services value added growth (annual %) | `percent` | Context | `economic_growth` |
| Purchasing Power | `NY.GDP.PCAP.PP.CD` | GDP per capita, PPP (current intl $) | `international_usd` | Attractiveness | `purchasing_power` |
| Purchasing Power | `NY.GNP.PCAP.CD` | GNI per capita, Atlas method (current US$) | `current_usd` | Attractiveness | `purchasing_power` |
| Stability & Risk | `FP.CPI.TOTL.ZG` | Inflation, consumer prices (annual %) | `percent` | Risk | `inflation_risk` |
| Stability & Risk | `SL.UEM.TOTL.ZS` | Unemployment, total (% labor force) | `percent` | Risk | `unemployment_risk` |
| Stability & Risk | `GC.DOD.TOTL.GD.ZS` | Central government debt (% of GDP) | `percent_gdp` | Risk | `fiscal_risk` |
| Stability & Risk | `BN.CAB.XOKA.GD.ZS` | Current account balance (% of GDP) | `percent_gdp` | Risk | `external_balance_risk` |
| Trade & Investment | `NE.TRD.GNFS.ZS` | Trade (% of GDP) | `percent_gdp` | Attractiveness | `trade_investment` |
| Trade & Investment | `BX.KLT.DINV.WD.GD.ZS` | FDI net inflows (% of GDP) | `percent_gdp` | Attractiveness | `trade_investment` |
| Trade & Investment | `NE.EXP.GNFS.ZS` | Exports of goods and services (% GDP) | `percent_gdp` | Context | `trade_investment` |
| Trade & Investment | `NE.IMP.GNFS.ZS` | Imports of goods and services (% GDP) | `percent_gdp` | Context | `trade_investment` |
| Demographic & Digital | `SP.POP.GROW` | Population growth (annual %) | `percent` | Attractiveness | `demographic_potential` |
| Demographic & Digital | `SP.URB.GROW` | Urban population growth (annual %) | `percent` | Attractiveness | `demographic_potential` |
| Demographic & Digital | `SL.TLF.CACT.ZS` | Labor force participation (% ages 15+) | `percent` | Attractiveness | `demographic_potential` |
| Demographic & Digital | `IT.NET.USER.ZS` | Individuals using the Internet (% pop) | `percent` | Attractiveness | `digital_readiness` |

## IMF WEO Series (`mart_imf_outlook`)

| Code | Indicator | Unit | Notes |
| --- | --- | --- | --- |
| `NGDP_RPCH` | Real GDP growth (annual %) | `percent` | Historical + ~5-year official projection |
| `PCPIPCH` | Average CPI inflation (annual %) | `percent` | Historical + ~5-year official projection |
| `LUR` | Unemployment rate (% labor force) | `percent` | Available where IMF publishes national series |
| `GGXWDG_NGDP` | General government gross debt (% GDP) | `percent_gdp` | Consistent fiscal debt fallback across ASEAN-6 |
| `BCA_NGDPD` | Current account balance (% GDP) | `percent_gdp` | Historical + projected external balance |
