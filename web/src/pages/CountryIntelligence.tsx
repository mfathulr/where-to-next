import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { COUNTRY_COLORS, fmtNum } from "../lib/palette";
import { getChartTheme } from "../theme";
import type { CountryWindowSummary, MarketIntelligenceBundle } from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  summaries: CountryWindowSummary[];
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
  isDark: boolean;
}

export function CountryIntelligence({
  bundle,
  summaries,
  selectedIso,
  onSelectIso,
  isDark,
}: Props) {
  const [selectedInd, setSelectedInd] = useState<string>("NY.GDP.MKTP.KD.ZG");
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);

  const activeCountry = useMemo(
    () => summaries.find((s) => s.country_iso3 === selectedIso) ?? summaries[0],
    [summaries, selectedIso],
  );
  const baseline = useMemo(
    () => summaries.find((s) => s.is_baseline) ?? summaries[0],
    [summaries],
  );
  const indicatorMeta = useMemo(
    () => bundle.indicators.find((i) => i.code === selectedInd) ?? bundle.indicators[0],
    [bundle.indicators, selectedInd],
  );

  const histOption: EChartsOption = useMemo(() => {
    const rows = bundle.panel
      .filter((r) => r.country_iso3 === selectedIso && r.indicator_code === selectedInd)
      .sort((a, b) => a.year - b.year);
    const color = COUNTRY_COLORS[activeCountry?.country_name ?? ""] ?? ct.accent;
    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      grid: { left: 60, right: 24, top: 24, bottom: 36 },
      xAxis: {
        type: "category",
        data: rows.map((r) => r.year),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: [
        {
          name: indicatorMeta?.name ?? selectedInd,
          type: "line",
          smooth: false,
          symbolSize: 7,
          data: rows.map((r) => (r.value !== null ? Number(r.value.toFixed(2)) : null)),
          lineStyle: { width: 2.5, color },
          itemStyle: { color },
          areaStyle: { color, opacity: 0.08 },
        },
      ],
    };
  }, [bundle.panel, selectedIso, selectedInd, activeCountry, indicatorMeta, ct]);

  const buildImfOption = (code: string, label: string): EChartsOption => {
    const rows = bundle.imf_outlook
      .filter((r) => r.country_iso3 === selectedIso && r.indicator_code === code && r.year >= 2015)
      .sort((a, b) => a.year - b.year);
    const years = rows.map((r) => r.year);
    const lastHistIdx = rows.reduce((acc, r, idx) => (!r.is_projection ? idx : acc), -1);

    const histSeries = rows.map((r) =>
      !r.is_projection && r.value !== null ? Number(r.value.toFixed(2)) : null,
    );
    const projSeries = rows.map((r, idx) => {
      if (idx === lastHistIdx && r.value !== null) return Number(r.value.toFixed(2));
      return r.is_projection && r.value !== null ? Number(r.value.toFixed(2)) : null;
    });

    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: { bottom: 0, textStyle: { color: ct.textMuted, fontSize: 12 } },
      grid: { left: 52, right: 20, top: 20, bottom: 42 },
      xAxis: {
        type: "category",
        data: years,
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "%",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: [
        {
          name: `${label} (Historical)`,
          type: "line",
          data: histSeries,
          symbolSize: 6,
          lineStyle: { width: 2.5, color: ct.accent },
          itemStyle: { color: ct.accent },
        },
        {
          name: `${label} (IMF Projection)`,
          type: "line",
          data: projSeries,
          symbolSize: 6,
          lineStyle: { width: 2.5, type: "dashed", color: ct.warn },
          itemStyle: { color: ct.warn },
        },
      ],
    };
  };

  const imfGdpOption = useMemo(
    () => buildImfOption("NGDP_RPCH", "Real GDP growth"),
    [bundle.imf_outlook, selectedIso, ct],
  );
  const imfCpiOption = useMemo(
    () => buildImfOption("PCPIPCH", "CPI inflation"),
    [bundle.imf_outlook, selectedIso, ct],
  );

  if (!activeCountry) return null;

  const gdpRatio =
    activeCountry.gdp_current_usd_latest && baseline?.gdp_current_usd_latest
      ? activeCountry.gdp_current_usd_latest / baseline.gdp_current_usd_latest
      : null;
  const pppRatio =
    activeCountry.gdp_per_capita_ppp_latest && baseline?.gdp_per_capita_ppp_latest
      ? activeCountry.gdp_per_capita_ppp_latest / baseline.gdp_per_capita_ppp_latest
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Country Intelligence: ${activeCountry.country_name} (${activeCountry.country_iso3})`}
        subtitle="Historical World Bank series, baseline ratios vs. Indonesia, and official IMF projections through 2031"
        rightControl={
          <div className="flex flex-wrap gap-1.5">
            {summaries.map((s) => {
              const active = s.country_iso3 === selectedIso;
              return (
                <button
                  key={s.country_iso3}
                  type="button"
                  onClick={() => onSelectIso(s.country_iso3)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--app-accent)] text-white border-transparent font-medium"
                      : "bg-[var(--app-surface)] text-[var(--app-ink-secondary)] border-[var(--app-border)] hover:bg-[var(--app-surface-subtle)]"
                  }`}
                >
                  {s.country_name}
                </button>
              );
            })}
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Nominal GDP (latest)</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            US${" "}
            {fmtNum(
              activeCountry.gdp_current_usd_latest
                ? activeCountry.gdp_current_usd_latest / 1e9
                : null,
              1,
              " Bn",
            )}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            {fmtNum(gdpRatio, 2, "x")} vs. Indonesia baseline
          </p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">GDP per capita (PPP)</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            Intl$ {fmtNum(activeCountry.gdp_per_capita_ppp_latest, 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            {fmtNum(pppRatio, 2, "x")} vs. Indonesia baseline
          </p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Trade openness & FDI</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {fmtNum(activeCountry.trade_openness_avg_pct_gdp, 1, "% GDP")}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            FDI inflows: {fmtNum(activeCountry.fdi_inflows_avg_pct_gdp, 2, "% GDP")}
          </p>
        </div>
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Digital & fiscal snapshot</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {fmtNum(activeCountry.internet_users_pct_latest, 1, "% online")}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            Debt proxy: {fmtNum(activeCountry.fiscal_debt_proxy_pct_gdp, 1, "% GDP")}
          </p>
        </div>
      </div>

      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
              Historical World Bank series ({activeCountry.country_name})
            </h2>
            <p className="text-xs text-[var(--app-ink-muted)]">{indicatorMeta?.note}</p>
          </div>
          <select
            aria-label="Select indicator"
            value={selectedInd}
            onChange={(e) => setSelectedInd(e.target.value)}
            className="text-xs border border-[var(--app-border)] rounded-lg px-3 py-1.5 bg-[var(--app-bg)] text-[var(--app-ink-primary)] max-w-sm"
          >
            {bundle.indicators.map((ind) => (
              <option key={ind.code} value={ind.code}>
                {ind.name} ({ind.code})
              </option>
            ))}
          </select>
        </div>
        <EChart option={histOption} height={350} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            IMF WEO real GDP growth: actual vs. projection
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Solid line marks historical actuals; dashed amber line marks official IMF projections
          </p>
          <EChart option={imfGdpOption} height={310} />
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            IMF WEO CPI inflation: actual vs. projection
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Forward-looking inflation trajectory published by the IMF World Economic Outlook
          </p>
          <EChart option={imfCpiOption} height={310} />
        </div>
      </div>
    </div>
  );
}
