import type { AttractivenessDim, RiskDim } from "../types/data";

export const COUNTRY_COLORS: Record<string, string> = {
  Indonesia: "#0F5132",
  Vietnam: "#C2410C",
  Singapore: "#1D4ED8",
  Malaysia: "#0E7490",
  Thailand: "#A16207",
  Philippines: "#6D28D9",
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
  market_size: "#0F5132",
  economic_growth: "#C2410C",
  purchasing_power: "#1D4ED8",
  demographic_potential: "#0E7490",
  trade_investment: "#A16207",
  digital_readiness: "#6D28D9",
};

export const RISK_LABELS: Record<RiskDim, string> = {
  inflation_risk: "Inflation risk",
  growth_volatility: "Growth volatility",
  unemployment_risk: "Unemployment risk",
  fiscal_risk: "Fiscal risk",
  external_balance_risk: "External balance risk",
};

export function quadrantBadgeClass(quadrant: string): string {
  switch (quadrant) {
    case "Strong Candidate":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "High Potential, Risky":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Stable but Limited":
      return "bg-slate-100 text-slate-700 border-slate-200";
    default:
      return "bg-rose-50 text-rose-800 border-rose-200";
  }
}

export function fmtNum(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "N/A";
  return `${val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}${suffix}`;
}
