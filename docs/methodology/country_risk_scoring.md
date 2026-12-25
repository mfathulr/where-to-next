# Country Risk Scoring and Risk-Adjusted Attractiveness

## Why Risk Stays Separate

Combining attractiveness and risk into a single black-box index hides the exact trade-off executives need to debate. A market with 85 attractiveness and 65 risk demands a very different entry plan than a market with 70 attractiveness and 25 risk.

## Risk Dimensions (0 to 100, Higher = Riskier)

| Dimension | Default Weight | Basis |
| --- | --- | --- |
| Inflation Risk | 25% | Distance outside the 1% to 4% CPI comfort band + CPI volatility |
| Growth Volatility | 25% | Sample standard deviation of annual real GDP growth |
| Unemployment Risk | 15% | Window average unemployment rate (% of labor force) |
| Fiscal Risk | 20% | Government debt (% of GDP), with transparent IMF fallback when World Bank central debt is missing |
| External Balance Risk | 15% | Inverted current account balance (% of GDP); deeper deficits score as higher risk |

## Risk-Adjusted Attractiveness (RAA)

Once both scores are computed independently, we summarize the trade-off using:

```text
RAA = Attractiveness * (1 - Risk / 100)
```

RAA is an internal screening metric designed for this project, not an official World Bank or IMF index.

## Four-Quadrant Positioning

Countries are plotted on Risk (x-axis) vs. Attractiveness (y-axis) split at the group medians:

- **Strong Candidate** (High Attractiveness, Low Risk): prioritize for commercial due diligence.
- **High Potential, Risky** (High Attractiveness, High Risk): run deeper macro and risk stress-testing before committing capital.
- **Stable but Limited** (Low Attractiveness, Low Risk): monitor for niche or secondary expansion.
- **Weak Candidate** (Low Attractiveness, High Risk): deprioritize for the current 3 to 5 year horizon.
