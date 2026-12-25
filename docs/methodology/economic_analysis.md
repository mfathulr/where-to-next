# Economic Analysis Methodology

## Why One-Year Snapshots Mislead

Looking at a single year of GDP growth or inflation often reflects a temporary shock (a commodity boom, a pandemic rebound, or a one-off fiscal stimulus) rather than how an economy behaves over a 3 to 5 year business horizon.

To avoid that trap, we evaluate every country over a consistent multi-year window (default: 2015 to 2024) and pair every level metric with a consistency metric:

- **Average Real GDP Growth:** mean annual `%` change across the observation window.
- **Growth Volatility:** sample standard deviation (`ddof=1`) of annual GDP growth over the same window.
- **Inflation Stability:** mean CPI inflation, standard deviation, peak annual inflation, count of years above a configurable threshold (default `5.0%`), and recent direction (latest year compared against the prior 3-year average).

## Period Consistency Rule

Cross-country rankings always use the same start and end years. If a country is missing observations inside that window, the average is computed on available years only and `coverage_pct` is displayed right next to the number so reviewers immediately see the gap.
