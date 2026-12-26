import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChart } from "../components/EChart";
import { PageHeader } from "../components/PageHeader";
import { SortableTh, type SortDir } from "../components/SortableTh";
import { COUNTRY_COLORS, fmtNum } from "../lib/palette";
import { getChartTheme } from "../theme";
import type {
  CountryWindowSummary,
  MarketAssessmentRow,
  MarketIntelligenceBundle,
} from "../types/data";

interface Props {
  bundle: MarketIntelligenceBundle;
  summaries: CountryWindowSummary[];
  assessed: MarketAssessmentRow[];
  startYear: number;
  endYear: number;
  isDark: boolean;
  onChangeWindow: (start: number, end: number) => void;
  onDrillCountry: (iso3: string) => void;
}

type OverviewSortKey =
  | "country_name"
  | "gdp"
  | "ppp"
  | "growth"
  | "imf_proj"
  | "volatility"
  | "cpi"
  | "coverage";

export function RegionalOverview({
  bundle,
  summaries,
  assessed,
  startYear,
  endYear,
  isDark,
  onChangeWindow,
  onDrillCountry,
}: Props) {
  const ct = useMemo(() => getChartTheme(isDark), [isDark]);
  const [sortKey, setSortKey] = useState<OverviewSortKey>("gdp");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = (key: OverviewSortKey) => {
    if (key === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "country_name" ? "asc" : "desc");
    }
  };

  const imfProjectedGdp = useMemo(() => {
    const map = new Map<string, number>();
    summaries.forEach((s) => {
      const vals = bundle.imf_outlook
        .filter(
          (r) =>
            r.country_iso3 === s.country_iso3 &&
            r.indicator_code === "NGDP_RPCH" &&
            r.year >= 2026 &&
            r.year <= 2030 &&
            r.value !== null,
        )
        .map((r) => r.value as number);
      if (vals.length > 0) {
        map.set(s.country_iso3, vals.reduce((a, b) => a + b, 0) / vals.length);
      }
    });
    return map;
  }, [bundle.imf_outlook, summaries]);

  const totalGdp = useMemo(
    () => summaries.reduce((acc, s) => acc + (s.gdp_current_usd_latest ?? 0), 0),
    [summaries],
  );
  const totalPop = useMemo(
    () => summaries.reduce((acc, s) => acc + (s.population_latest ?? 0), 0),
    [summaries],
  );
  const baseline = useMemo(
    () => summaries.find((s) => s.is_baseline) ?? summaries[0],
    [summaries],
  );
  const idnGdpSharePct =
    totalGdp > 0 && baseline?.gdp_current_usd_latest
      ? (baseline.gdp_current_usd_latest / totalGdp) * 100
      : null;
  const idnPopSharePct =
    totalPop > 0 && baseline?.population_latest
      ? (baseline.population_latest / totalPop) * 100
      : null;

  const avgRegionalGrowth = useMemo(() => {
    const vals = summaries
      .map((s) => s.gdp_growth_avg_pct)
      .filter((v): v is number => v !== null);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }, [summaries]);

  const fastest = useMemo(
    () =>
      [...summaries].sort(
        (a, b) => (b.gdp_growth_avg_pct ?? -99) - (a.gdp_growth_avg_pct ?? -99),
      )[0],
    [summaries],
  );
  const topCandidate = assessed[0];
  const secondCandidate = assessed[1];

  const sortedSummaries = useMemo(() => {
    const factor = sortDir === "asc" ? 1 : -1;
    return [...summaries].sort((a, b) => {
      if (sortKey === "country_name") {
        return a.country_name.localeCompare(b.country_name) * factor;
      }
      const getVal = (s: CountryWindowSummary): number => {
        switch (sortKey) {
          case "gdp":
            return s.gdp_current_usd_latest ?? -Infinity;
          case "ppp":
            return s.gdp_per_capita_ppp_latest ?? -Infinity;
          case "growth":
            return s.gdp_growth_avg_pct ?? -Infinity;
          case "imf_proj":
            return imfProjectedGdp.get(s.country_iso3) ?? -Infinity;
          case "volatility":
            return s.gdp_growth_volatility_pct ?? -Infinity;
          case "cpi":
            return s.inflation_avg_pct ?? -Infinity;
          case "coverage":
            return s.overall_coverage_pct;
        }
      };
      return (getVal(a) - getVal(b)) * factor;
    });
  }, [summaries, sortKey, sortDir, imfProjectedGdp]);

  const scatterOption: EChartsOption = useMemo(() => {
    const valid = summaries.filter(
      (s) => s.gdp_per_capita_ppp_latest !== null && s.gdp_growth_avg_pct !== null,
    );
    return {
      tooltip: {
        trigger: "item",
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { data: { summary: CountryWindowSummary } };
          const s = p.data.summary;
          const gdpBn = s.gdp_current_usd_latest ? s.gdp_current_usd_latest / 1e9 : null;
          const proj = imfProjectedGdp.get(s.country_iso3);
          return [
            `<strong>${s.country_name}</strong> (${s.analysis_role})`,
            `GDP per capita PPP: Intl$ ${fmtNum(s.gdp_per_capita_ppp_latest, 0)}`,
            `Avg real GDP growth (${startYear}-${endYear}): ${fmtNum(s.gdp_growth_avg_pct, 1, "%")}`,
            `IMF 2026-2030 proj growth: ${fmtNum(proj, 1, "%")}`,
            `Growth volatility: ${fmtNum(s.gdp_growth_volatility_pct, 1, " pp")}`,
            `Nominal GDP: US$ ${fmtNum(gdpBn, 0, " Bn")}`,
            `Coverage: ${fmtNum(s.overall_coverage_pct, 1, "%")}`,
          ].join("<br/>");
        },
      },
      grid: { left: 60, right: 28, top: 24, bottom: 50 },
      xAxis: {
        type: "value",
        name: "GDP per capita, PPP (Intl $)",
        nameLocation: "middle",
        nameGap: 32,
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      yAxis: {
        type: "value",
        name: "Avg real GDP growth (%)",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      series: [
        {
          type: "scatter",
          data: valid.map((s) => {
            const gdpBn = (s.gdp_current_usd_latest ?? 200e9) / 1e9;
            return {
              name: s.country_name,
              value: [s.gdp_per_capita_ppp_latest, s.gdp_growth_avg_pct],
              symbolSize: Math.max(18, Math.min(52, Math.sqrt(gdpBn) * 1.4)),
              itemStyle: {
                color: COUNTRY_COLORS[s.country_name] ?? ct.accent,
                opacity: 0.9,
                borderColor: ct.surfaceBorder,
                borderWidth: 1.5,
              },
              label: {
                show: true,
                position: "top",
                formatter: s.country_name,
                color: ct.textPrimary,
                fontSize: 12,
                fontWeight: 500,
              },
              summary: s,
            };
          }),
        },
      ],
    };
  }, [summaries, imfProjectedGdp, startYear, endYear, ct]);

  const outlookOption: EChartsOption = useMemo(() => {
    const ordered = [...summaries].sort(
      (a, b) =>
        (imfProjectedGdp.get(a.country_iso3) ?? 0) - (imfProjectedGdp.get(b.country_iso3) ?? 0),
    );
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      legend: { bottom: 0, textStyle: { color: ct.textMuted, fontSize: 12 } },
      grid: { left: 96, right: 24, top: 16, bottom: 42 },
      xAxis: {
        type: "value",
        name: "% / yr",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((s) => s.country_name),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textPrimary, fontSize: 12 },
      },
      series: [
        {
          name: `Historical (${startYear}-${endYear})`,
          type: "bar",
          barMaxWidth: 14,
          itemStyle: { color: ct.neutralBar, borderRadius: [0, 3, 3, 0] },
          data: ordered.map((s) =>
            s.gdp_growth_avg_pct !== null ? Number(s.gdp_growth_avg_pct.toFixed(1)) : 0,
          ),
        },
        {
          name: "IMF Outlook (2026-2030)",
          type: "bar",
          barMaxWidth: 14,
          itemStyle: { color: ct.accent, borderRadius: [0, 3, 3, 0] },
          data: ordered.map((s) => {
            const v = imfProjectedGdp.get(s.country_iso3);
            return v !== undefined ? Number(v.toFixed(1)) : 0;
          }),
        },
      ],
    };
  }, [summaries, imfProjectedGdp, startYear, endYear, ct]);

  const cpiBarOption: EChartsOption = useMemo(() => {
    const ordered = [...summaries].sort(
      (a, b) => (a.inflation_avg_pct ?? 0) - (b.inflation_avg_pct ?? 0),
    );
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        textStyle: { color: ct.tooltipText, fontSize: 12 },
      },
      grid: { left: 96, right: 24, top: 20, bottom: 32 },
      xAxis: {
        type: "value",
        name: "Avg CPI (%)",
        nameTextStyle: { color: ct.textMuted, fontSize: 11 },
        axisLabel: { color: ct.textMuted, fontFamily: "IBM Plex Mono", fontSize: 11 },
        splitLine: { lineStyle: { color: ct.gridLine } },
      },
      yAxis: {
        type: "category",
        data: ordered.map((s) => s.country_name),
        axisLine: { lineStyle: { color: ct.axisLine } },
        axisLabel: { color: ct.textPrimary, fontSize: 12 },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 20,
          data: ordered.map((s) => ({
            value: s.inflation_avg_pct !== null ? Number(s.inflation_avg_pct.toFixed(1)) : 0,
            itemStyle: {
              color: (s.inflation_avg_pct ?? 0) > 4.0 ? ct.alert : ct.neutralBar,
              borderRadius: [0, 3, 3, 0],
            },
          })),
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: ct.alert, type: "dashed" },
            label: { formatter: "4% comfort ceiling", color: ct.alert, fontSize: 11 },
            data: [{ xAxis: 4.0 }],
          },
        },
      ],
    };
  }, [summaries, ct]);

  const growthDeltaVsAvg =
    fastest?.gdp_growth_avg_pct !== null &&
    fastest?.gdp_growth_avg_pct !== undefined &&
    avgRegionalGrowth !== null
      ? fastest.gdp_growth_avg_pct - avgRegionalGrowth
      : null;

  const raaLeadMargin =
    topCandidate && secondCandidate
      ? topCandidate.raa_score - secondCandidate.raa_score
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Regional Overview (${startYear}-${endYear})`}
        subtitle="ASEAN-6 macroeconomic scale, realized growth, price stability, and IMF 2026-2030 outlook"
        rightControl={
          <div className="flex items-center gap-2 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-lg px-3 py-1.5 text-xs">
            <span className="text-[var(--app-ink-muted)] font-medium">Window</span>
            <select
              aria-label="Start year"
              value={startYear}
              onChange={(e) =>
                onChangeWindow(
                  Number(e.target.value),
                  Math.max(Number(e.target.value) + 1, endYear),
                )
              }
              className="tabular-nums border border-[var(--app-border)] rounded px-2 py-1 text-[var(--app-ink-primary)] bg-[var(--app-bg)]"
            >
              {Array.from({ length: 17 }, (_, i) => 2005 + i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <span className="text-[var(--app-ink-muted)]">to</span>
            <select
              aria-label="End year"
              value={endYear}
              onChange={(e) =>
                onChangeWindow(
                  Math.min(startYear, Number(e.target.value) - 1),
                  Number(e.target.value),
                )
              }
              className="tabular-nums border border-[var(--app-border)] rounded px-2 py-1 text-[var(--app-ink-primary)] bg-[var(--app-bg)]"
            >
              {Array.from({ length: 16 }, (_, i) => 2010 + i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Layer 1: Anchored KPI Cards (Above the Fold) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Top RAA Candidate</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {topCandidate?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-good)]">
              {fmtNum(topCandidate?.raa_score, 1)}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            +{fmtNum(raaLeadMargin, 1)} pts vs. #2 {secondCandidate?.country_name ?? ""}
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Fastest Real Growth</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-xl font-semibold text-[var(--app-ink-primary)]">
              {fastest?.country_name ?? "N/A"}
            </p>
            <span className="text-lg font-semibold tabular-nums text-[var(--app-accent)]">
              {fmtNum(fastest?.gdp_growth_avg_pct, 1, "%")}
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            +{fmtNum(growthDeltaVsAvg, 1, " pp")} vs. ASEAN-6 avg ({fmtNum(avgRegionalGrowth, 1, "%")})
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Combined ASEAN-6 GDP</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            US$ {fmtNum(totalGdp / 1e12, 2)}T
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            Indonesia baseline: {fmtNum(idnGdpSharePct, 1, "%")} of regional total
          </p>
        </div>

        <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-4">
          <p className="text-xs text-[var(--app-ink-muted)]">Combined Population</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
            {fmtNum(totalPop / 1e6, 0)}M
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--app-ink-muted)]">
            Indonesia baseline: {fmtNum(idnPopSharePct, 1, "%")} of ASEAN-6 base
          </p>
        </div>
      </div>

      {/* Layer 2: Diagnostic & Trend Charts */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
        <div className="mb-2">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Purchasing power (PPP) vs. real GDP growth ({startYear}-{endYear})
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)]">
            Bubble area scales with nominal GDP (US$). Hover any market for IMF 2026-2030 growth and
            volatility
          </p>
        </div>
        <EChart option={scatterOption} height={360} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Historical growth vs. IMF 2026-2030 outlook
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Realized World Bank growth compared against official IMF medium-term projections
          </p>
          <EChart option={outlookOption} height={300} />
        </div>

        <div className="lg:col-span-5 bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)] mb-1">
            Average annual CPI inflation
          </h2>
          <p className="text-xs text-[var(--app-ink-muted)] mb-3">
            Dashed line marks the 4% comfort ceiling used in the risk score
          </p>
          <EChart option={cpiBarOption} height={300} />
        </div>
      </div>

      {/* Layer 3: Sortable & Drillable Detail Table */}
      <div className="bg-[var(--app-surface)] border border-[var(--app-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--app-border)] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            ASEAN-6 comparison table ({startYear}-{endYear} + IMF outlook)
          </h2>
          <span className="text-xs text-[var(--app-ink-muted)]">
            Click headers to sort · Click a row to open country profile
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--app-surface-subtle)] text-[var(--app-ink-secondary)] border-b border-[var(--app-border)]">
              <tr>
                <SortableTh
                  label="Country"
                  sortKey="country_name"
                  activeKey={sortKey}
                  direction={sortDir}
                  onSort={handleSort}
                />
                <th className="py-2.5 px-4 font-medium">Role</th>
                <SortableTh
                  label="GDP ($Bn)"
                  sortKey="gdp"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="GDP/Cap PPP"
                  sortKey="ppp"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="Hist growth"
                  sortKey="growth"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="IMF 26-30"
                  sortKey="imf_proj"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="Volatility"
                  sortKey="volatility"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="Avg CPI"
                  sortKey="cpi"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
                <SortableTh
                  label="Coverage"
                  sortKey="coverage"
                  activeKey={sortKey}
                  direction={sortDir}
                  align="right"
                  onSort={handleSort}
                />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)]">
              {sortedSummaries.map((s) => (
                <tr
                  key={s.country_iso3}
                  onClick={() => onDrillCountry(s.country_iso3)}
                  className="hover:bg-[var(--app-surface-subtle)] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-medium text-[var(--app-ink-primary)]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block w-2 h-2 rounded-full"
                        style={{ backgroundColor: COUNTRY_COLORS[s.country_name] ?? ct.accent }}
                      />
                      {s.country_name}
                      <span className="tabular-nums text-xs text-[var(--app-ink-muted)]">
                        {s.country_iso3}
                      </span>
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-[var(--app-ink-secondary)]">
                    {s.analysis_role}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(s.gdp_current_usd_latest ? s.gdp_current_usd_latest / 1e9 : null, 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(s.gdp_per_capita_ppp_latest, 0)}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(s.gdp_growth_avg_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[var(--app-accent)] font-medium">
                    {fmtNum(imfProjectedGdp.get(s.country_iso3), 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(s.gdp_growth_volatility_pct, 1, " pp")}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {fmtNum(s.inflation_avg_pct, 1, "%")}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[var(--app-ink-muted)]">
                    {fmtNum(s.overall_coverage_pct, 1, "%")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
