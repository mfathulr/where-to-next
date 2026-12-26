export interface ChartTheme {
  textPrimary: string;
  textMuted: string;
  gridLine: string;
  axisLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  accent: string;
  good: string;
  warn: string;
  alert: string;
  neutralBar: string;
  quadrantShade: string;
  surfaceBorder: string;
}

export function getChartTheme(isDark: boolean): ChartTheme {
  if (isDark) {
    return {
      textPrimary: "#e6edf3",
      textMuted: "#9da7b3",
      gridLine: "rgba(240, 246, 252, 0.08)",
      axisLine: "rgba(240, 246, 252, 0.18)",
      tooltipBg: "#161b22",
      tooltipBorder: "rgba(240, 246, 252, 0.16)",
      tooltipText: "#e6edf3",
      accent: "#60a5fa",
      good: "#34d399",
      warn: "#fbbf24",
      alert: "#f87171",
      neutralBar: "#475569",
      quadrantShade: "rgba(52, 211, 153, 0.08)",
      surfaceBorder: "#161b22",
    };
  }
  return {
    textPrimary: "#0f172a",
    textMuted: "#64748b",
    gridLine: "rgba(15, 23, 42, 0.08)",
    axisLine: "rgba(15, 23, 42, 0.18)",
    tooltipBg: "#ffffff",
    tooltipBorder: "rgba(15, 23, 42, 0.12)",
    tooltipText: "#0f172a",
    accent: "#1d4ed8",
    good: "#047857",
    warn: "#b45309",
    alert: "#b91c1c",
    neutralBar: "#94a3b8",
    quadrantShade: "rgba(4, 120, 87, 0.06)",
    surfaceBorder: "#ffffff",
  };
}
