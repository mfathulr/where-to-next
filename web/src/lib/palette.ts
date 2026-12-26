import type { AttractivenessDim, RiskDim } from "../types/data";

export const COUNTRY_COLORS: Record<string, string> = {
  Indonesia: "#047857",
  Vietnam: "#d97706",
  Singapore: "#2563eb",
  Malaysia: "#0891b2",
  Thailand: "#9333ea",
  Philippines: "#dc2626",
};

export const DIMENSION_LABELS: Record<AttractivenessDim, string> = {
  market_size: "Market size",
  economic_growth: "Economic growth",
  purchasing_power: "Purchasing power",
  demographic_potential: "Demographic potential",
  trade_investment: "Trade & investment",
  digital_readiness: "Digital readiness",
};

export const DIMENSION_COLORS: Record<AttractivenessDim, string> = {
  market_size: "#1d4ed8",
  economic_growth: "#047857",
  purchasing_power: "#0891b2",
  demographic_potential: "#d97706",
  trade_investment: "#6366f1",
  digital_readiness: "#64748b",
};

export const RISK_LABELS: Record<RiskDim, string> = {
  inflation_risk: "Inflation risk",
  growth_volatility: "Growth volatility",
  unemployment_risk: "Unemployment risk",
  fiscal_risk: "Fiscal risk",
  external_balance_risk: "External balance risk",
};

export function quadrantBadgeStyle(quadrant: string): {
  color: string;
  backgroundColor: string;
} {
  switch (quadrant) {
    case "Strong Candidate":
      return { color: "var(--app-good)", backgroundColor: "var(--app-good-soft)" };
    case "High Potential, Risky":
      return { color: "var(--app-warn)", backgroundColor: "var(--app-warn-soft)" };
    case "Stable but Limited":
      return { color: "var(--app-ink-secondary)", backgroundColor: "var(--app-surface-subtle)" };
    default:
      return { color: "var(--app-alert)", backgroundColor: "var(--app-alert-soft)" };
  }
}

export function fmtNum(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "N/A";
  return `${val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}${suffix}`;
}
