# Scenario and Sensitivity Analysis

## What Scenario Lab Does (and Does Not Do)

Changing dimension weights in the Scenario Lab does not alter a country's economic reality. It tests how our **internal prioritization** changes depending on what leadership values most:

- **Balanced:** 20% Market Size, 25% Growth, 20% Purchasing Power, 15% Demographics, 10% Trade/FDI, 10% Digital.
- **Growth-Oriented:** heavier weight on Economic Growth (35%) and Demographics (20%).
- **Risk-Averse:** heavier weight on Purchasing Power (30%) and Market Size (25%).

Risk weights stay constant across strategy profiles so the underlying macro risk profile remains comparable.

## Monte Carlo Weight Sensitivity

To check whether a top-ranked market wins because of genuine all-around strength or because of one lucky weight choice, `run_weight_sensitivity_monte_carlo()` draws random weight vectors from a symmetric Dirichlet distribution (`alpha = 2.0`, default 250 runs, fixed seed `42` for reproducibility) and records:

- Mean RAA and RAA standard deviation.
- Mean rank, rank standard deviation, best rank, and worst rank.
- Probability of finishing in the Top 2 (matching our 1 to 2 country expansion budget).
