# Market Attractiveness Scoring

## Purpose

The Market Attractiveness Score (0 to 100, higher is better) summarizes commercial tailwinds visible in public macroeconomic data before accounting for macro risk.

## Dimensions and Default Weights

Weights live in `configs/scoring_weights.yaml` and are never hardcoded in Python:

| Dimension | Default Weight | Input Indicators |
| --- | --- | --- |
| Market Size | 20% | GDP (current US$), Population, Urban population (%) |
| Economic Growth | 25% | Real GDP growth (%), GDP per capita growth (%) |
| Purchasing Power | 20% | GDP per capita (PPP), GNI per capita (Atlas) |
| Demographic Potential | 15% | Population growth (%), Urban growth (%), Labor force participation (%) |
| Trade & Investment Openness | 10% | Trade (% GDP), FDI net inflows (% GDP) |
| Digital Readiness | 10% | Internet users (% of population) |

## Normalization Choice

- **Default: Percentile ranking.** With six ASEAN countries, Singapore's GDP per capita and trade-to-GDP ratio sit far above regional peers. Percentile ranking prevents one extreme outlier from compressing the other five countries into a narrow 0 to 15 point band.
- **Comparison: Min-max scaling.** Available as a toggle in both notebooks and the Scenario Lab so users can verify how much outlier compression affects relative gaps.

## Missing-Dimension Handling

If an entire dimension has no data for a country, remaining weights are re-scaled to 100% and an explicit penalty (`3.0` points per missing dimension by default) is deducted and reported in `attractiveness_penalty`.
