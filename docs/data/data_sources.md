# Data Sources

This project separates data sources by role instead of forcing one dataset to answer every question.

## 1. World Bank: World Development Indicators (Primary)

- **Role:** Historical macroeconomic, demographic, trade, FDI, and digital readiness series.
- **Access:** World Bank Indicators API v2 (public, no API key required, paginated JSON).
- **Coverage:** Annual observations across 2005 to latest published year for all ASEAN-6 countries.
- **Refresh Cadence:** Monthly check (most WDI series update quarterly or annually).
- **Official Docs:**
  - [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/889392)
  - [Indicator API Queries](https://datahelpdesk.worldbank.org/knowledgebase/articles/898599-indicator-api-queries)
  - [World Bank Metadata API](https://datahelpdesk.worldbank.org/knowledgebase/articles/1886695-metadata-api-queries)

### Known Caveats
- Not every indicator has full coverage for every year or country (for example, `GC.DOD.TOTL.GD.ZS` central government debt often has reporting gaps in ASEAN).
- Past years can be revised in newer World Bank releases. Raw snapshots are saved by retrieval date so historical runs stay reproducible.

## 2. IMF: World Economic Outlook (Secondary)

- **Role:** Forward-looking official macroeconomic projections (~5 years ahead) plus consistent fiscal debt (`GGXWDG_NGDP`) and current account (`BCA_NGDPD`) series.
- **Access:** IMF DataMapper API v1 (`https://www.imf.org/external/datamapper/api/v1/`).
- **Refresh Cadence:** Twice per year following the April and October WEO releases.
- **Official Docs:** [IMF World Economic Outlook](https://data.imf.org/datasets/WEO)

### Known Caveats
- IMF projections reflect baseline assumptions at publication time and are subject to revision. Charts and tables always tag projected years separately from historical actuals.

## 3. UNCTAD: Foreign Direct Investment Statistics (Optional Extension)

- **Role:** Deeper FDI breakdown (greenfield projects, FDI stock vs. flows, cross-border M&A) if a future iteration expands into investment-entry analysis.
- **Official Docs:** [UNCTAD World Investment Report](https://unctad.org/topic/investment/world-investment-report)
- **Status:** Reserved as an optional extension after World Bank + IMF pipelines are complete.
